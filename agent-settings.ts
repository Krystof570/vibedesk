import { z } from "zod";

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
