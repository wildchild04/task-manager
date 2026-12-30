import { useEffect, useMemo, useSyncExternalStore } from "react";
import type { HighlighterCore, LanguageInput } from "shiki/core";

import { useThemeModeOrLight } from "../theme-mode";

/** The languages with colours, each loaded the first time a block in it is shown. */
const LANGUAGES = {
  typescript: () => import("shiki/langs/typescript.mjs"),
  tsx: () => import("shiki/langs/tsx.mjs"),
  javascript: () => import("shiki/langs/javascript.mjs"),
  json: () => import("shiki/langs/json.mjs"),
  shellscript: () => import("shiki/langs/shellscript.mjs"),
  python: () => import("shiki/langs/python.mjs"),
  go: () => import("shiki/langs/go.mjs"),
  rust: () => import("shiki/langs/rust.mjs"),
  sql: () => import("shiki/langs/sql.mjs"),
  html: () => import("shiki/langs/html.mjs"),
  css: () => import("shiki/langs/css.mjs"),
  yaml: () => import("shiki/langs/yaml.mjs"),
  markdown: () => import("shiki/langs/markdown.mjs"),
} satisfies Record<string, LanguageInput>;
type Language = keyof typeof LANGUAGES;

/** The other names a block's language may have: the language menu's, and those people and agents write. */
const NAMES: Record<string, Language> = {
  ts: "typescript",
  js: "javascript",
  jsx: "tsx",
  sh: "shellscript",
  bash: "shellscript",
  shell: "shellscript",
  zsh: "shellscript",
  py: "python",
  golang: "go",
  rs: "rust",
  yml: "yaml",
  md: "markdown",
};

/** The highlighter's language for a code block's, or `undefined` when it has no colours. */
export function highlightLanguage(name: string): Language | undefined {
  const key = name.trim().toLowerCase();
  return Object.hasOwn(NAMES, key) ? NAMES[key] : Object.hasOwn(LANGUAGES, key) ? (key as Language) : undefined;
}

/** Longer code stays plain: it's coloured again on every key typed in it. */
export const MAX_HIGHLIGHTED = 20_000;

let highlighter: HighlighterCore | undefined;
let creating: Promise<HighlighterCore> | undefined;
const loaded = new Set<Language>();
const loading = new Set<Language>();
const listeners = new Set<() => void>();

const create = () =>
  Promise.all([import("shiki/core"), import("shiki/engine/javascript")]).then(([core, engine]) =>
    core.createHighlighterCore({
      themes: [import("shiki/themes/github-light.mjs"), import("shiki/themes/github-dark.mjs")],
      engine: engine.createJavaScriptRegexEngine(),
    }),
  );

/** Loads a language once. One that can't load leaves its code plain, and is tried again by the next block shown. */
async function load(language: Language) {
  if (loaded.has(language) || loading.has(language)) return;
  loading.add(language);
  try {
    highlighter = await (creating ??= create());
    await highlighter.loadLanguage(LANGUAGES[language]);
    loaded.add(language);
    for (const listener of listeners) listener();
  } catch {
    if (!highlighter) creating = undefined;
  } finally {
    loading.delete(language);
  }
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export type DiffLine = { text: string; kind?: "added" | "removed" | "meta" };

/** A diff's lines, by what each says: added, removed, or where the change is (`@@` and the file headers). */
export function diffLines(code: string): DiffLine[] {
  const lines = code.split("\n");
  return lines.map((text, i) => {
    // A file header is a pair, `---` then `+++`; alone, those are a removed or added line that starts with dashes or pluses.
    const header = (text.startsWith("--- ") && lines[i + 1]?.startsWith("+++ ")) || (text.startsWith("+++ ") && lines[i - 1]?.startsWith("--- "));
    if (header || /^(@@|diff --git |index [0-9a-f]+\.\.)/.test(text)) return { text, kind: "meta" };
    if (text.startsWith("+")) return { text, kind: "added" };
    if (text.startsWith("-")) return { text, kind: "removed" };
    return { text };
  });
}

const isDiff = (language: string) => ["diff", "patch"].includes(language.trim().toLowerCase());

/** A diff with its added and removed lines tinted. Each line keeps its line break, so the text is the code's. */
function DiffHighlight({ code }: { code: string }) {
  const lines = diffLines(code);
  return (
    <pre className="shiki-code">
      {lines.map(({ text, kind }, i) => (
        <span key={i} className={kind ? `diff-line diff-${kind}` : "diff-line"}>
          {i < lines.length - 1 ? `${text}\n` : text}
        </span>
      ))}
    </pre>
  );
}

/** A code block's code as it's shown, read-only and under the editor's text. */
export function CodeHighlight({ code, language }: { code: string; language: string }) {
  return isDiff(language) && code.length <= MAX_HIGHLIGHTED ? <DiffHighlight code={code} /> : <SyntaxHighlight code={code} language={language} />;
}

/**
 * Code in its language's colours, or plain: on the server, until the language
 * has loaded, and for other languages. Once loaded, colours are drawn in the
 * same render as the code: in the editor they're all there is to see of it.
 */
function SyntaxHighlight({ code, language: name }: { code: string; language: string }) {
  const { mode } = useThemeModeOrLight();
  const language = code.length <= MAX_HIGHLIGHTED ? highlightLanguage(name) : undefined;
  const ready = useSyncExternalStore(
    subscribe,
    () => language !== undefined && loaded.has(language),
    () => false,
  );
  useEffect(() => {
    if (language) void load(language);
  }, [language]);
  const html = useMemo(
    () => (ready && language && highlighter ? highlighter.codeToHtml(code, { lang: language, theme: mode === "dark" ? "github-dark" : "github-light" }) : null),
    [ready, language, code, mode],
  );
  return html ? <div className="shiki-code" dangerouslySetInnerHTML={{ __html: html }} /> : <pre className="shiki-code">{code}</pre>;
}
