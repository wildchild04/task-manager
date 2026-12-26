import { Chip } from "@wildchild/design-system";
import { createContext, useContext } from "react";

export type BadgeView = { id: string; author: string; label: string };

/** The suggestions about each block, by its ID, and how to go to one. Only changes when they do. */
export const SuggestionBadgesContext = createContext<{ byBlock: ReadonlyMap<string, readonly BadgeView[]>; goTo: (id: string) => void }>({
  byBlock: new Map(),
  goTo: () => {},
});

/** Beside a block with suggestions about it: a badge for each, with its author's initial. */
export function SuggestionBadges({ blockId }: { blockId: string }) {
  const { byBlock, goTo } = useContext(SuggestionBadgesContext);
  const badges = byBlock.get(blockId);
  if (!badges) return null;
  return (
    // The caret stays where it is.
    <span className="suggestion-badges" contentEditable={false} onMouseDown={(event) => event.preventDefault()}>
      {badges.map(({ id, author, label }) => (
        <Chip
          key={id}
          size="small"
          color="warning"
          label={
            <>
              <span aria-hidden="true">{`${[...author][0]?.toUpperCase() ?? ""} ✎`}</span>
              <span className="visually-hidden">{`Go to suggestion, ${author}: ${label}`}</span>
            </>
          }
          onClick={() => goTo(id)}
        />
      ))}
    </span>
  );
}
