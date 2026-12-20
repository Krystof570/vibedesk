import { z } from "zod";

export const safePath = (p: string) =>
  p.length > 0 &&
  p.length < 220 &&
  !/(^|\/)(\.|node_modules|dist\/|build\/|vendor\/|__proto__|constructor$|prototype$)|secret|credential|password|token|\.pem|\.key|[\\:\x00-\x1f]|^\/|\/\/|\/$/i.test(
    p,
  );
export const changePath = z.string().refine(safePath);
export const fileChange = z.discriminatedUnion("type", [
  z
    .object({
      type: z.literal("add"),
      path: changePath,
      value: z.string().max(100000),
    })
    .strict(),
  z
    .object({ type: z.literal("move"), path: changePath, to: changePath })
    .strict(),
  z.object({ type: z.literal("delete"), path: changePath }).strict(),
]);
