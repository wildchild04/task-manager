import { DesignSystemProvider } from "@wildchild/design-system";
import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";

import { MentionTargetsContext, RichText } from "../../app/blocks/rich-text";

const render = (mention: { pageId: string; label?: string }) =>
  renderToString(
    <MemoryRouter>
      <DesignSystemProvider mode="light">
        <MentionTargetsContext.Provider value={{ arch: { title: "Architecture of the whole app", href: "/pages/arch" } }}>
          <RichText value={[{ text: "\uFFFC", mention }]} />
        </MentionTargetsContext.Provider>
      </DesignSystemProvider>
    </MemoryRouter>,
  );

describe("a mention, read-only", () => {
  it("shows its label, with the target's title on hover", () => {
    const html = render({ pageId: "arch", label: "Short" });
    expect(html).toContain('title="Architecture of the whole app">Short<');
    expect(html).toContain('href="/pages/arch"');
  });

  it("shows the target's title without a label, and no tooltip", () => {
    const html = render({ pageId: "arch" });
    expect(html).toContain(">Architecture of the whole app<");
    expect(html).not.toContain("title=");
  });

  it("says a missing page is missing, whatever its label", () => {
    const html = render({ pageId: "gone", label: "Short" });
    expect(html).toContain("Missing page");
    expect(html).not.toContain("Short");
  });
});
