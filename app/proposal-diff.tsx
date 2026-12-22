import type { Item } from "../core";
import { Diff } from "./diff-view";

export function ProposalDiff({
  before,
  after,
}: {
  before?: Item;
  after: Item;
}) {
  if (after.kind === "Dokumenty")
    return <Diff before={before?.data.text ?? ""} after={after.data.text} />;
  if (after.kind === "Aplikace") {
    const original = before?.data.files ?? {};
    const next = after.data.files;
    const paths = [...new Set([...Object.keys(original), ...Object.keys(next)])]
      .sort()
      .filter((path) => original[path] !== next[path]);
    return (
      <div>
        {paths.map((path, index) => (
          <details key={path} open={index === 0}>
            <summary>
              {path} ·{" "}
              {Object.hasOwn(original, path)
                ? Object.hasOwn(next, path)
                  ? "upravený"
                  : "odebraný"
                : "nový"}
            </summary>
            <Diff before={original[path] ?? ""} after={next[path] ?? ""} />
          </details>
        ))}
      </div>
    );
  }
  return (
    <Diff
      before={before ? JSON.stringify(before.data, null, 2) : ""}
      after={JSON.stringify(after.data, null, 2)}
    />
  );
}
