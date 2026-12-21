import { z } from "zod";

export const benchmarkResult = z.object({
  task: z.string(),
  provider: z.string(),
  model: z.string(),
  date: z.string(),
  ms: z.number().nonnegative(),
  first: z.number().nonnegative().optional(),
  input: z.number().optional(),
  output: z.number().optional(),
  cost: z.number().optional(),
  assessment: z.string(),
  taskId: z.string().optional(),
  outcome: z.enum(["passed", "failed", "manual", "unavailable"]).optional(),
});
export type BenchmarkResult = z.infer<typeof benchmarkResult>;
