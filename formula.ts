export const letter = (x: number) => String.fromCharCode(65 + x);
export function point(a: string) {
  return [a.charCodeAt(0) - 65, Number(a.slice(1)) - 1];
}
export function bounds(range: string) {
  const [a, b = a] = range.split(":"),
    [x, y] = point(a),
    [u, v] = point(b);
  return [Math.min(x, u), Math.min(y, v), Math.max(x, u), Math.max(y, v)];
}
export function engine(rows: string[][]) {
  const memo = new Map<string, string | number>(),
    stack = new Set<string>();
  function cell(addr: string): string | number {
    if (memo.has(addr)) return memo.get(addr)!;
    if (stack.has(addr) || stack.size > 100) throw Error();
    const [x, y] = point(addr),
      s = rows[y]?.[x] || "";
    if (!s.startsWith("=")) return s.trim() && Number.isFinite(+s) ? +s : s;
    stack.add(addr);
    try {
      const input = s.slice(1).trim(),
        re =
          /\s*("(?:[^"]*)"|\d+(?:\.\d+)?|[a-z]+\d*|>=|<=|<>|[-+*/(),:;=<>])/iy;
      let i = 0,
        t = "";
      function next() {
        if (i === input.length) {
          t = "";
          return;
        }
        re.lastIndex = i;
        const m = re.exec(input);
        if (!m) throw Error();
        i = re.lastIndex;
        t = m[1].startsWith('"') ? m[1] : m[1].toUpperCase();
      }
      function eat(a: string) {
        if (t !== a) return false;
        next();
        return true;
      }
      const priority: Record<string, number> = {
        "=": 1,
        "<>": 1,
        ">": 1,
        "<": 1,
        ">=": 1,
        "<=": 1,
        "+": 2,
        "-": 2,
        "*": 3,
        "/": 3,
      };
      function expr(min = 1): string | number {
        const v = t;
        next();
        let n: string | number;
        if (v === "(") {
          n = expr();
          if (!eat(")")) throw Error();
        } else if (v === "-") n = -Number(expr(4));
        else if (/^\d/.test(v)) n = +v;
        else if (v.startsWith('"')) n = v.slice(1, -1);
        else if (/^[A-Z]\d+$/.test(v)) n = cell(v);
        else {
          if (!eat("(")) throw Error();
          const values: (string | number)[] = [];
          do {
            if (
              /^[A-Z]\d+$/.test(t) &&
              input.slice(i).trimStart().startsWith(":")
            ) {
              const a = t;
              next();
              next();
              if (!/^[A-Z]\d+$/.test(t)) throw Error();
              const [l, h, r, b] = bounds(a + ":" + t);
              next();
              if (b >= 500 || h < 0) throw Error();
              for (let j = h; j <= b; j++)
                for (let k = l; k <= r; k++)
                  values.push(cell(letter(k) + (j + 1)));
            } else values.push(expr());
          } while (eat(",") || eat(";"));
          if (!eat(")")) throw Error();
          const nums = values.filter((a) => typeof a === "number"),
            sum = nums.reduce((a, b) => a + b, 0);
          switch (v) {
            case "IF":
              n = values[0] ? values[1] : values[2];
              break;
            case "SUM":
              n = sum;
              break;
            case "AVERAGE":
              n = sum / nums.length;
              break;
            case "MIN":
              n = Math.min(...nums);
              break;
            case "MAX":
              n = Math.max(...nums);
              break;
            case "COUNT":
              n = nums.length;
              break;
            default:
              throw Error();
          }
        }
        while (priority[t] >= min) {
          const op = t;
          next();
          const m = expr(priority[op] + 1);
          n =
            op === "+"
              ? +n + +m
              : op === "-"
                ? +n - +m
                : op === "*"
                  ? +n * +m
                  : op === "/"
                    ? +n / +m
                    : Number(
                        op === "="
                          ? n === m
                          : op === "<>"
                            ? n !== m
                            : op === ">"
                              ? n > m
                              : op === "<"
                                ? n < m
                                : op === ">="
                                  ? n >= m
                                  : n <= m,
                      );
        }
        return n;
      }
      next();
      const result = expr();
      if (
        t ||
        result === undefined ||
        (typeof result === "number" && !Number.isFinite(result))
      )
        throw Error();
      memo.set(addr, result);
      return result;
    } finally {
      stack.delete(addr);
    }
  }
  return (a: string) => {
    try {
      return cell(a);
    } catch {
      return "#CHYBA";
    }
  };
}
