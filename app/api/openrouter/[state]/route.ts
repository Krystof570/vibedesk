import type { NextRequest } from "next/server";
import { oauthCallback } from "../../openrouter-oauth";

export async function GET(request: NextRequest, context: { params: Promise<{ state: string }> }) {
  const { state } = await context.params;
  return oauthCallback(request, state);
}
