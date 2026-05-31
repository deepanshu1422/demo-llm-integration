import { resolveProvider } from "@/lib/provider";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Reports the active provider so the UI can show a live/mock badge. */
export async function GET() {
  let provider = "mock";
  let model = "mock-extractor-v1";
  try {
    const p = resolveProvider();
    provider = p.name;
    model = p.model;
  } catch {
    // misconfigured explicit provider -> treat as mock for badge purposes
  }
  return new Response(JSON.stringify({ provider, model }), {
    headers: { "content-type": "application/json" },
  });
}
