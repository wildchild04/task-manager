import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";

import Database from "better-sqlite3";

import type { AccountRepository, AgentTokenRepository } from "~/domain/accounts/account.repository";
import { AccountService } from "~/domain/accounts/account.service";
import { AgentTokenService } from "~/domain/accounts/agent-token.service";
import { AesTokenCipher, type RandomBytes } from "~/domain/accounts/secrets";
import { BlockService } from "~/domain/blocks/block.service";
import type { ProtectionHooks } from "~/domain/blocks/validate";
import type { ProjectResolvers } from "~/domain/library/library.service";
import { LibraryService } from "~/domain/library/library.service";
import type { ChangeFeed } from "~/domain/changes";
import { createChangeFeed } from "~/domain/changes";
import { ChoreService } from "~/domain/chores/chore.service";
import { choresSection, DashboardRegistry, DashboardService, registerCoreSections } from "~/domain/projects/dashboard";
import { ProjectService, projectProtection } from "~/domain/projects/project.service";
import { PROJECT_OWNER_KIND } from "~/domain/projects/types";
import { plainText } from "~/domain/blocks/text";
import type { ContentRepository } from "~/domain/content/content.repository";
import { CommentService, commentProtection } from "~/domain/comments/comment.service";
import { COMMENT_OWNER_KIND } from "~/domain/comments/types";
import type { ReferenceableKinds } from "~/domain/tasks/referenceable";
import { DomainSuggestedActions } from "~/domain/suggestions/suggested-actions";
import { SuggestionService } from "~/domain/suggestions/suggestion.service";
import { TagService } from "~/domain/tags/tag.service";
import { TaskService, taskProtection } from "~/domain/tasks/task.service";
import { TASK_OWNER_KIND } from "~/domain/tasks/types";
import { templateProtection, TemplateService } from "~/domain/templates/template.service";
import { TEMPLATE_OWNER_KIND } from "~/domain/templates/types";
import type { UnitOfWork } from "~/domain/unit-of-work";
import { FsContentRepository } from "~/infra/fs/fs-content.repository";
import { MemoryAccountRepository, MemoryAgentTokenRepository } from "~/infra/memory/memory-account.repository";
import { MemoryBlockRepository } from "~/infra/memory/memory-block.repository";
import { MemoryCommentRepository } from "~/infra/memory/memory-comment.repository";
import { MemoryContentRepository } from "~/infra/memory/memory-content.repository";
import { MemoryProjectRepository } from "~/infra/memory/memory-project.repository";
import { MemorySuggestionRepository } from "~/infra/memory/memory-suggestion.repository";
import { MemoryTagRepository } from "~/infra/memory/memory-tag.repository";
import { MemoryTaskRepository } from "~/infra/memory/memory-task.repository";
import { MemoryTemplateRepository } from "~/infra/memory/memory-template.repository";
import { MemoryUnitOfWork } from "~/infra/memory/memory-unit-of-work";
import { migrate } from "~/infra/sqlite/migrate";
import { SqliteAccountRepository, SqliteAgentTokenRepository } from "~/infra/sqlite/sqlite-account.repository";
import { SqliteBlockRepository } from "~/infra/sqlite/sqlite-block.repository";
import { SqliteCommentRepository } from "~/infra/sqlite/sqlite-comment.repository";
import { SqliteProjectRepository } from "~/infra/sqlite/sqlite-project.repository";
import { SqliteSuggestionRepository } from "~/infra/sqlite/sqlite-suggestion.repository";
import { SqliteTagRepository } from "~/infra/sqlite/sqlite-tag.repository";
import { SqliteTaskRepository } from "~/infra/sqlite/sqlite-task.repository";
import { SqliteTemplateRepository } from "~/infra/sqlite/sqlite-template.repository";
import { SqliteUnitOfWork } from "~/infra/sqlite/sqlite-unit-of-work";

/** Protection hooks registered by owning domains, keyed by owner kind. */
const hooks: ProtectionHooks = {
  [PROJECT_OWNER_KIND]: projectProtection,
  [TASK_OWNER_KIND]: taskProtection,
  [COMMENT_OWNER_KIND]: commentProtection,
  [TEMPLATE_OWNER_KIND]: templateProtection,
};

export type AppServices = {
  blocks: BlockService;
  projects: ProjectService;
  library: LibraryService;
  tasks: TaskService;
  comments: CommentService;
  suggestions: SuggestionService;
  chores: ChoreService;
  /** Tags on pages, tasks' descriptions included. */
  tags: TagService;
  /** What new tasks and pages can start from. */
  templates: TemplateService;
  dashboard: DashboardService;
  /** Uploaded images and other binary content. */
  content: ContentRepository;
  /** Where later changes add dashboard sections. */
  dashboardSections: DashboardRegistry;
  /** Advances after every committed write, whoever made it. */
  changes: ChangeFeed;
  /** The owner's account and sessions; outside the change feed, since signing in isn't a content change. */
  accounts: AccountService;
  /** Registered agents and their tokens. */
  agentTokens: AgentTokenService;
  close(): void;
};

/**
 * Overrides for tests (deterministic IDs and clock), the workspace time zone,
 * and the path the app is served under (for content URLs).
 */
export type ServiceOptions = {
  newId?: () => string;
  now?: () => string;
  timeZone?: string;
  basePath?: string;
  /** Randomness for passwords' salts and tokens. */
  randomBytes?: RandomBytes;
  /** The key agents' tokens are kept encrypted under (`SECRET_KEY`, at least 32 characters); without one they're shown once. */
  secretKey?: string;
};

type AccessRepositories = { accounts: AccountRepository; agentTokens: AgentTokenRepository };

/**
 * Wraps the two write doors, the unit of work and block batches, so the
 * outermost one that returns (and so has committed) advances the feed once.
 */
function countWrites(store: UnitOfWork, blocks: BlockService): { uow: UnitOfWork; changes: ChangeFeed } {
  const { feed, committed } = createChangeFeed();
  let depth = 0;
  function counted<T>(write: () => T): T {
    depth++;
    let result: T;
    try {
      result = write();
    } finally {
      depth--;
    }
    if (depth === 0) committed();
    return result;
  }
  const apply = blocks.apply.bind(blocks);
  blocks.apply = (batch, options) => counted(() => apply(batch, options));
  const uow: UnitOfWork = { repositories: store.repositories, run: (work) => counted(() => store.run(work)) };
  return { uow, changes: feed };
}

/** Follows every block batch, whichever service applies it, with its effect on tags, as one write. */
function keepTags(store: UnitOfWork, tags: TagService): void {
  const { blocks } = store.repositories;
  const apply = blocks.apply.bind(blocks);
  blocks.apply = (batch, options) =>
    store.run((repos) => {
      apply(batch, options);
      tags.afterBatch(repos, batch);
    });
}

function buildServices(
  store: UnitOfWork,
  content: ContentRepository,
  access: AccessRepositories,
  close: () => void,
  options: ServiceOptions,
): AppServices {
  const blocks = new BlockService(store.repositories.blocks);
  const { uow, changes } = countWrites(store, blocks);
  const projects = new ProjectService(uow, options.newId, options.now);
  const { repositories } = uow;
  const resolvers: ProjectResolvers = {
    [PROJECT_OWNER_KIND]: (ownerId) => (repositories.projects.get(ownerId) ? ownerId : undefined),
    [TASK_OWNER_KIND]: (ownerId) => repositories.tasks.get(ownerId)?.projectId,
  };
  const projectOfPage = (pageId: string) => {
    const owner = blocks.rootOf(pageId)?.owner;
    return owner ? resolvers[owner.kind]?.(owner.id) : undefined;
  };
  const tags = new TagService(uow, projectOfPage, options.now);
  keepTags(store, tags);
  const templates = new TemplateService(uow, options.newId, options.now);
  const comments = new CommentService(uow, options.newId, options.now);
  const tasks: TaskService = new TaskService(uow, referenceable(), {
    newId: options.newId,
    now: options.now,
    timeZone: options.timeZone,
    // Returning work posts the reason, plus any extra blocks, as a comment by the same actor.
    onReturn: (repos, { task, actor, reason, commentId, commentBlocks, at }) => {
      const id = commentId ?? crypto.randomUUID();
      const reasonBlock = { id: `${id}-reason`, type: "paragraph" as const, content: [{ text: reason }] };
      comments.addWithin(repos, { id, taskId: task.id, author: actor, blocks: [reasonBlock, ...commentBlocks] }, at);
    },
  });
  const chores = new ChoreService(uow, tasks, options.now);
  // Approving an action suggestion runs it through the same services the human's own controls use.
  const actions = new DomainSuggestedActions({ blocks, projects, tasks, chores });
  const suggestions = new SuggestionService(uow, options.newId, options.now, actions);
  const library = new LibraryService(blocks, projects, resolvers);
  const dashboardSections = new DashboardRegistry();
  registerCoreSections(dashboardSections, { tasks, blocks, projects });
  dashboardSections.replace(choresSection(tasks, chores));
  const dashboard = new DashboardService(dashboardSections, projects);
  const accounts = new AccountService(access.accounts, options.newId, options.now, options.randomBytes);
  const cipher = options.secretKey ? new AesTokenCipher(options.secretKey, options.randomBytes) : undefined;
  const agentTokens = new AgentTokenService(access.agentTokens, options.newId, options.now, options.randomBytes, cipher);
  return {
    blocks,
    projects,
    library,
    tasks,
    comments,
    suggestions,
    chores,
    tags,
    templates,
    dashboard,
    content,
    dashboardSections,
    changes,
    accounts,
    agentTokens,
    close,
  };

  /** Entity kinds a task can reference. Later domains (comments, subtasks) add theirs. */
  function referenceable(): ReferenceableKinds {
    return {
      task: (id) => {
        const task = tasks.get(id);
        return task && { title: task.title };
      },
      block: (id) => {
        const block = repositories.blocks.getBlock(id);
        return block && { title: plainText(block.content) };
      },
      comment: (id) => comments.summary(id),
    };
  }
}

/**
 * The application's services, backed by SQLite, with content as files beside
 * the database (`CONTENT_PATH`, default `<database folder>/content`). The only
 * place concrete repositories are chosen.
 */
export function createServices(
  dbPath = process.env.DATABASE_PATH ?? "data/app.sqlite",
  options: ServiceOptions = { timeZone: process.env.TIME_ZONE || undefined, secretKey: process.env.SECRET_KEY || undefined },
  contentPath = process.env.CONTENT_PATH || join(dirname(dbPath), "content"),
): AppServices {
  if (dbPath !== ":memory:") mkdirSync(dirname(dbPath), { recursive: true });
  const db = new Database(dbPath);
  db.pragma("journal_mode = WAL");
  migrate(db);
  const uow = new SqliteUnitOfWork(db, {
    blocks: new SqliteBlockRepository(db, hooks),
    projects: new SqliteProjectRepository(db),
    tasks: new SqliteTaskRepository(db),
    comments: new SqliteCommentRepository(db),
    suggestions: new SqliteSuggestionRepository(db),
    tags: new SqliteTagRepository(db),
    templates: new SqliteTemplateRepository(db),
  });
  const content =
    dbPath === ":memory:" ? new MemoryContentRepository(options.basePath) : new FsContentRepository(contentPath, options.basePath);
  const access = { accounts: new SqliteAccountRepository(db), agentTokens: new SqliteAgentTokenRepository(db) };
  return buildServices(uow, content, access, () => db.close(), options);
}

/** The same services backed by memory, for tests and spikes. */
export function createInMemoryServices(options: ServiceOptions = {}): AppServices {
  const blocks = new MemoryBlockRepository(hooks);
  const projects = new MemoryProjectRepository();
  const tasks = new MemoryTaskRepository();
  const comments = new MemoryCommentRepository();
  const suggestions = new MemorySuggestionRepository();
  const tags = new MemoryTagRepository();
  const templates = new MemoryTemplateRepository();
  const repositories = { blocks, projects, tasks, comments, suggestions, tags, templates };
  const uow = new MemoryUnitOfWork(repositories, Object.values(repositories));
  const access = { accounts: new MemoryAccountRepository(), agentTokens: new MemoryAgentTokenRepository() };
  return buildServices(uow, new MemoryContentRepository(options.basePath), access, () => {}, options);
}
