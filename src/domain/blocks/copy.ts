import type { Batch, TreeNode } from "./types";

/**
 * The operations inserting a copy of `nodes` at the start of `parentId`, with
 * fresh block IDs, keeping order and nesting. Nested pages are copied without
 * their own content; references keep pointing at the same targets.
 */
export function copyOps(nodes: readonly TreeNode[], parentId: string, newId: () => string): Batch[number][] {
  const ops: Batch[number][] = [];
  const copy = (nodes: readonly TreeNode[], parentId: string) => {
    let afterId: string | null = null;
    for (const node of nodes) {
      const id = newId();
      const { type, props, content } = node.block;
      ops.push({ op: "insert", block: { id, type, props, content }, parentId, afterId });
      copy(node.children ?? [], id);
      afterId = id;
    }
  };
  copy(nodes, parentId);
  return ops;
}
