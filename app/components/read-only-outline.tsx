import type { TreeNode } from "~/domain/blocks/types";
import { stateFromTree } from "~/editor/editor-state";
import { foldedToggles } from "~/editor/editor";
import { headingsOf } from "~/editor/outline";
import { countBySection } from "~/editor/suggestion-marks";

import { PageOutline } from "./page-outline";

/** The table of contents before the editor takes over: the same entries, as plain links. */
export function ReadOnlyOutline({ tree }: { tree: TreeNode }) {
  const state = stateFromTree(tree);
  const headings = headingsOf(state, foldedToggles(state));
  return <PageOutline headings={headings} suggestions={countBySection(state, headings)} />;
}
