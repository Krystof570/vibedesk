import { z } from "zod";
import { safePath } from "./project-files";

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
  page: z.string().refine((path) => safePath(path) && /\.html$/i.test(path)).optional(),
  css: z.object({
    property: z.enum(["color", "background-color", "display", "font-size", "background-image"]),
    value: z.string().min(1).max(200),
  }).optional(),
  maxOverflow: z.number().int().min(0).max(24).optional(),
}).refine(({ css, maxOverflow }) => !css || maxOverflow === undefined,
  "V jednom kroku ověř CSS hodnotu nebo přetékání.");
export const previewTests = z.array(previewCheck).max(20);
export type PreviewCheck = z.infer<typeof previewCheck>;
