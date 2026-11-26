import { useEffect, useState } from "react";

import { useThemeModeOrLight } from "../theme-mode";

const LANGUAGES: Record<string, string> = {
  ts: "typescript", tsx: "tsx", js: "javascript", json: "json", sh: "shellscript", python: "python",
  go: "go", rust: "rust", html: "html", css: "css", yaml: "yaml", md: "markdown",
};

/** Client-only Shiki prototype: SSR and unsupported languages deliberately stay plain. */
export function CodeHighlight({ code, language }: { code: string; language: string }) {
  const { mode } = useThemeModeOrLight();
  const [html, setHtml] = useState<string | null>(null);
  const lang = LANGUAGES[language];
  useEffect(() => {
    if (!lang) return setHtml(null);
    let alive = true;
    void import("shiki/bundle/web").then(({ codeToHtml }) =>
      codeToHtml(code, { lang, theme: mode === "dark" ? "github-dark" : "github-light" }).then((next) => alive && setHtml(next)),
    );
    return () => { alive = false; };
  }, [code, lang, mode]);
  return html ? <div className="shiki-code" dangerouslySetInnerHTML={{ __html: html }} /> : <pre className="shiki-code">{code}</pre>;
}
