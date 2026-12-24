import { z } from "zod";
import { safePath } from "./project-files";

export const previewCheck = z
  .object({
    name: z.string().trim().min(1).max(80),
    selector: z.string().trim().min(1).max(160),
    expected: z.string().max(200),
    click: z.string().trim().max(160),
    fill: z.string().trim().max(160),
    value: z.string().max(200),
    visible: z.boolean(),
    restart: z.boolean(),
    width: z.number().int().min(320).max(1920).optional(),
    page: z
      .string()
      .refine((path) => safePath(path) && /\.html$/i.test(path))
      .optional(),
    css: z
      .object({
        property: z.enum([
          "color",
          "background-color",
          "display",
          "font-size",
          "background-image",
        ]),
        value: z.string().min(1).max(200),
      })
      .optional(),
    anchors: z.literal(true).optional(),
    maxOverflow: z.number().int().min(0).max(24).optional(),
  })
  .refine(
    ({ css, maxOverflow }) => !css || maxOverflow === undefined,
    "V jednom kroku ověř CSS hodnotu nebo přetékání.",
  );
export const previewTests = z.array(previewCheck).max(20);
export type PreviewCheck = z.infer<typeof previewCheck>;

export function basicWebChecks(page?: string): PreviewCheck[] {
  const common = {
    selector: "body",
    click: "",
    fill: "",
    value: "",
    restart: false,
    visible: false,
    page,
  };
  const suffix = page ? " · " + page : "";
  return [
    {
      ...common,
      name: ("Spuštění bez výjimky" + suffix).slice(0, 80),
      visible: true,
      expected: "",
    },
    {
      ...common,
      name: ("Návaznost odkazů" + suffix).slice(0, 80),
      anchors: true,
      expected: "Cíle místních kotev existují",
    },
    {
      ...common,
      name: ("Rozložení při 360 px" + suffix).slice(0, 80),
      width: 360,
      maxOverflow: 2,
      expected: "Nejvýše 2 px přetečení",
    },
  ];
}
