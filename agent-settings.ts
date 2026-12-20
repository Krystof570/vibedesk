import { z } from "zod";

export const intelligence = z.enum(["Instant", "Thinking", "Deep Work"]);
export type Intelligence = z.infer<typeof intelligence>;

export const intelligenceGuidance: Record<Intelligence, string> = {
  Instant: "Odpověz přímo. Pro jednoduchý úkol nepřidávej další kroky.",
  Thinking:
    "Nejprve vyhodnoť podklady a předpoklady. Zachovej povinné požadavky a výslovně uveď, co nelze ověřit.",
  "Deep Work":
    "Koordinuj jen aktuální krok. Zohledni plán, dokončenou práci a skutečné kontroly. Neopakuj hotové kroky a netvrď, že proběhl test, který neproběhl.",
};

export const executionSettings = z
  .object({
    auto: z.boolean().default(false),
    write: z.boolean().default(false),
    steps: z.number().int().min(1).max(24).default(5),
    requests: z.number().int().min(2).max(32).default(8),
    tokens: z.number().int().min(4000).max(200000).default(50000),
    repairs: z.number().int().min(0).max(2).default(1),
  })
  .prefault({});
