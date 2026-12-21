import { sensitive, type Item, type Project } from "../core";
import { terms } from "../project-index";

type Message = Project["chats"][number]["messages"][number];

export function chatHistory(
  messages: Message[],
  items: Item[],
  limit: number,
  budget: number,
) {
  const history: { role: Message["role"]; content: string }[] = [];
  const marker = "[konec zprávy]\n";
  let remaining = budget;
  for (
    let index = messages.length - 1;
    index >= 0 && history.length < Math.floor(limit) && remaining > 0;
    index--
  ) {
    const message = messages[index];
    if (
      message.recovery ||
      (message.role === "assistant" && message.job && !message.target && !message.op) ||
      message.info === "GitHub" ||
      sensitive(message.text)
    )
      continue;
    const content =
      message.target || message.op
        ? "Projektová změna · " +
          (items.find((item) => item.id === message.target)?.name ||
            message.op?.name ||
            "návrh")
        : message.text;
    if (content.length <= remaining)
      history.push({ role: message.role, content });
    else if (remaining >= 500)
      history.push({
        role: message.role,
        content: marker + content.slice(-(remaining - marker.length)),
      });
    remaining -= content.length;
  }
  return history.reverse();
}

export function olderEvidence(
  messages: Message[],
  limit: number,
  query: string,
  detailed: boolean,
  budget: number,
) {
  const relevant = new Set(terms(query));
  const evidence: {
    index: number;
    text: string;
    required: boolean;
    score: number;
  }[] = [];
  for (let index = 0; index < messages.length - Math.ceil(limit); index++) {
    const message = messages[index];
    if (
      message.role !== "user" ||
      message.info === "GitHub" ||
      sensitive(message.text)
    )
      continue;
    for (const raw of message.text.split("\n")) {
      const text = raw.trim();
      if (!text || text.length > 950) continue;
      const required =
        /(?:^|\s)(?:povinn[\p{L}]*|vždy|nesmí|bezpodmínečně|trvale)(?:\s|:|$)/iu.test(
          text,
        );
      const match = terms(text).filter((term) => relevant.has(term)).length;
      if (required || (detailed && match >= 2))
        evidence.push({
          index,
          text,
          required,
          score: match + (required ? 10 : 0),
        });
    }
  }
  const picked: typeof evidence = [];
  const used = new Set<string>();
  for (const item of evidence.sort(
    (a, b) => b.score - a.score || b.index - a.index,
  )) {
    if (
      picked.length >= 5 ||
      used.has(item.text) ||
      item.text.length + 45 > budget
    )
      continue;
    picked.push(item);
    used.add(item.text);
    budget -= item.text.length + 45;
  }
  return picked.sort((a, b) => a.index - b.index);
}
