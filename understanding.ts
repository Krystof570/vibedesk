// Local, token-free reading of a follow-up request. Nothing here calls a model.
const verbs =
  "uprav|změň|zmeň|oprav|vylepši|udělej|přepracuj|doplň|přidej|promítni|aktualizuj|přelož|zkrať|vrať|zruš|odstraň|smaž|nastav|sjednoť|zvětši|zmenši|přesuň|přejmenuj|nahraď|zprovozni|dodělej|dokonči|zarovnej|zvýrazni|skryj|zobraz|vytvoř";
const command = new RegExp("^(?:" + verbs + ")(?![\\p{L}])", "iu");
const lead =
  /^(?:(?:prosím|pak|potom|dále|také|taky|ještě|a|ale|navíc)[,\s]+)+/iu;

export function startsWithCommand(text: string) {
  return command.test(text.trim().replace(lead, ""));
}

export function wantsChange(text: string) {
  return (
    startsWithCommand(text) ||
    /^(?:prosím\s+)?(?:chci|potřebuji|potřeboval[ay]? bych)[,\s]+(?:aby|upravit|změnit|opravit|přidat)/iu.test(
      text.trim(),
    )
  );
}

// Split a compound instruction into independently checkable tasks. A part that
// does not start with a command belongs to the previous one.
export function subtasks(text: string) {
  const pieces = text
    .split(
      new RegExp(
        "\\n+|;|(?<=[.!?])\\s+(?=\\p{Lu})|(?:,\\s*|\\s+)(?:a|a také|a taky|a ještě|a potom|a pak)\\s+(?=(?:" +
          verbs +
          ")(?![\\p{L}]))",
        "iu",
      ),
    )
    .map((part) => part.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, "").trim())
    .filter(Boolean);
  const tasks: string[] = [];
  for (const piece of pieces)
    if (tasks.length && !startsWithCommand(piece))
      tasks[tasks.length - 1] += " " + piece;
    else tasks.push(piece);
  return tasks.slice(0, 8);
}

export type Topic = "language" | "form" | "visual" | "navigation";
export function topics(text: string): Topic[] {
  const rules: [Topic, RegExp][] = [
    ["language", /jazyk|anglick|německ|překl|přelož|přepínač|english|lokaliz/i],
    ["form", /formulář|odesl|potvrzen|validac|submit|rezervac/i],
    [
      "visual",
      /hezč|styl|barv|vzhled|design|typograf|písm|rozložen|elegantn|vizuáln|mobil|responziv|zarovn|mezer/i,
    ],
    ["navigation", /navigac|menu|odkaz/i],
  ];
  return rules.filter(([, pattern]) => pattern.test(text)).map(([name]) => name);
}
