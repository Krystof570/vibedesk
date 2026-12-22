import { useMemo } from "react";
import { diffLines } from "diff";

export function Diff({ before, after }: { before: string; after: string }) {
  const hunks = useMemo(() => {
    const parts = diffLines(before, after, { timeout: 300 });
    let oldLine = 1,
      newLine = 1;
    return parts?.map((part) => {
      const kind = part.added ? "add" : part.removed ? "del" : "ctx";
      const lines = part.value
        .replace(/\n$/, "")
        .split("\n")
        .map((text) => {
          const number = kind === "del" ? oldLine : newLine;
          if (kind !== "add") oldLine++;
          if (kind !== "del") newLine++;
          return { number, text };
        });
      return { kind, lines };
    });
  }, [before, after]);
  if (!hunks) return <p>Příliš velká změna</p>;
  const added = hunks.reduce(
    (total, hunk) => total + (hunk.kind === "add" ? hunk.lines.length : 0),
    0,
  );
  const removed = hunks.reduce(
    (total, hunk) => total + (hunk.kind === "del" ? hunk.lines.length : 0),
    0,
  );
  return (
    <>
      <div className="diffStat" aria-label="Souhrn změn">
        {added || removed ? (
          <>
            <b className="plus">+{added}</b>
            <b className="minus">−{removed}</b>
            <span>řádků</span>
          </>
        ) : (
          "Beze změn"
        )}
      </div>
      <div className="diff" aria-label="Řádkové změny" tabIndex={0}>
        {hunks.map(({ kind, lines }, i) => {
          const marker = kind === "add" ? "+" : kind === "del" ? "−" : "";
          const render = (rows: typeof lines) =>
            rows.map(({ number, text }) => (
              <span className="ln" key={number} data-n={number} data-m={marker}>
                {text + "\n"}
              </span>
            ));
          const head = i ? 3 : 0;
          const tail = i === hunks.length - 1 ? 0 : 3;
          const hidden = lines.length - head - tail;
          if (kind !== "ctx" || hidden < 5)
            return (
              <span key={i} className={kind}>
                {render(lines)}
              </span>
            );
          return (
            <div key={i}>
              {render(lines.slice(0, head))}
              <details className="fold">
                <summary>{hidden} nezměněných řádků</summary>
                {render(lines.slice(head, head + hidden))}
              </details>
              {render(lines.slice(head + hidden))}
            </div>
          );
        })}
      </div>
    </>
  );
}
