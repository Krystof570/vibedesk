import type { Item, Project } from "../core";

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
    if (message.recovery || message.info === "GitHub") continue;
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
