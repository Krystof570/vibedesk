import { memo, type ReactNode } from "react";
import Markdown from "react-markdown";
import gfm from "remark-gfm";
import { highlightTree, classHighlighter } from "@lezer/highlight";
import { javascript } from "@codemirror/lang-javascript";
import { html } from "@codemirror/lang-html";
import { css } from "@codemirror/lang-css";
import { attempt } from "../client";

function highlighted(source: string, language: string) {
  const parser =
    language === "html"
      ? html().language.parser
      : language === "css"
        ? css().language.parser
        : /^(js|javascript|ts|typescript|json)$/.test(language)
          ? javascript({ typescript: true }).language.parser
          : null;
  if (!parser || source.length > 50000) return source;
  const nodes: ReactNode[] = [];
  let pos = 0;
  highlightTree(parser.parse(source), classHighlighter, (start, end, style) => {
    nodes.push(
      source.slice(pos, start),
      <span className={style} key={start}>
        {source.slice(start, end)}
      </span>,
    );
    pos = end;
  });
  return [...nodes, source.slice(pos)];
}
export const MD = memo(function MD({ text }: { text: string }) {
  return (
    <div className="md">
      <Markdown
        remarkPlugins={[gfm]}
        components={{
          code: ({ className, children }) => (
            <code className={className}>
              {className && typeof children === "string"
                ? highlighted(children, className.replace(/^language-/, ""))
                : children}
            </code>
          ),
          pre: ({ children }) => (
            <details open className="snippet">
              <summary>Zdrojový kód</summary>
              <button
                onClick={(e) =>
                  attempt(() =>
                    navigator.clipboard.writeText(
                      e.currentTarget.nextElementSibling?.textContent || "",
                    ),
                  )
                }
              >
                Kopírovat kód
              </button>
              <pre>{children}</pre>
            </details>
          ),
          img: ({ alt }) => <span>{alt}</span>,
          a: ({ href, children }) => (
            <a target="_blank" rel="noopener noreferrer" href={href}>
              {children}
            </a>
          ),
        }}
      >
        {text}
      </Markdown>
    </div>
  );
});
