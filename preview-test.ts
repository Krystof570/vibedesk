import { z } from "zod";

export const previewCheck = z.object({
  name: z.string().trim().min(1).max(80),
  selector: z.string().trim().min(1).max(160),
  expected: z.string().max(200),
  click: z.string().trim().max(160),
  fill: z.string().trim().max(160),
  value: z.string().max(200),
  visible: z.boolean(),
  restart: z.boolean(),
  width: z.number().int().min(320).max(1920).optional(),
});
export const previewTests = z.array(previewCheck).max(20);
export type PreviewCheck = z.infer<typeof previewCheck>;
