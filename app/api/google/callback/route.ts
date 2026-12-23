import type { NextRequest } from "next/server";
import { finishGoogle } from "../../google-auth";

export async function GET(request: NextRequest) {
  return finishGoogle(request);
}
