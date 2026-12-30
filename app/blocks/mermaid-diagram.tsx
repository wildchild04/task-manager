import { createAppTheme, Typography } from "@wildchild/design-system";
import { useEffect, useId, useRef, useState } from "react";

import { useThemeModeOrLight } from "../theme-mode";

export const isMermaid = (language: string) => language.trim().toLowerCase() === "mermaid";

/** How long typing has to stop before the diagram is drawn again. */
const REDRAW_DELAY = 300;

/** Why a diagram can't be drawn, in one line. */
export function diagramError(error: unknown): string {
  const { code, message } = error as { code?: string; message?: string };
  if (code === "UNSUPPORTED_DIAGRAM") return "Start with a kind of diagram, such as “graph TD” or “sequenceDiagram”.";
  // Its other lines quote the code and point at the place, which only lines up in a monospace font.
  return message?.split("\n")[0] || "Something went wrong.";
}

/** Mermaid's drawing of the code as SVG, without links or pictures from elsewhere. Both libraries load with the first diagram shown. */
async function draw(id: string, code: string, mode: "light" | "dark"): Promise<string> {
  const [{ default: mermaid }, { default: purify }] = await Promise.all([import("mermaid"), import("dompurify")]);
  const { svg } = await mermaid.render(id, code, {
    config: {
      securityLevel: "strict",
      theme: mode === "dark" ? "dark" : "default",
      fontFamily: createAppTheme(mode).typography.fontFamily,
    },
  });
  return purify.sanitize(svg, { USE_PROFILES: { svg: true, svgFilters: true }, FORBID_TAGS: ["a", "image", "style"] });
}

/**
 * The diagram a Mermaid code block describes, shown under its code. While the
 * code can't be drawn it says why, and keeps the last drawing, faded, so the
 * page doesn't jump with every key.
 */
export function MermaidDiagram({ code }: { code: string }) {
  const { mode } = useThemeModeOrLight();
  const id = `diagram-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const [drawing, setDrawing] = useState<{ svg?: string; error?: string }>({});
  const drawnCode = useRef<string>(undefined);
  const empty = code.trim() === "";

  useEffect(() => {
    if (empty) return setDrawing({});
    let current = true;
    const typing = drawnCode.current !== undefined && drawnCode.current !== code;
    const timer = setTimeout(
      () => {
        drawnCode.current = code;
        draw(id, code, mode).then(
          (svg) => current && setDrawing({ svg }),
          (error: unknown) => current && setDrawing(({ svg }) => ({ ...(svg ? { svg } : {}), error: diagramError(error) })),
        );
      },
      typing ? REDRAW_DELAY : 0,
    );
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [id, code, mode, empty]);

  if (!drawing.svg && !drawing.error) return null;
  return (
    <div className="mermaid-diagram" role="figure" aria-label="Diagram" contentEditable={false}>
      {drawing.svg && <div className={drawing.error ? "mermaid-drawing mermaid-outdated" : "mermaid-drawing"} dangerouslySetInnerHTML={{ __html: drawing.svg }} />}
      {drawing.error && (
        <Typography variant="body2" color="error">
          {`This diagram can't be drawn. ${drawing.error}`}
        </Typography>
      )}
    </div>
  );
}
