import { NextRequest } from "next/server";
import { z } from "zod";
import { SCHEMAS, type SchemaKey } from "@/schemas";
import { extract } from "@/lib/extract";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const requestSchema = z.object({
  schema: z.string(),
  text: z.string().min(1, "text is required"),
  /**
   * When true, the response is a Server-Sent Events stream that emits
   * lifecycle/progress events ending with the final validated result. This is
   * the "streaming where useful" piece: extraction returns one object, but the
   * pipeline has meaningful stages (calling, validating, retrying) worth
   * surfacing for UX and observability.
   */
  stream: z.boolean().optional(),
});

function isSchemaKey(k: string): k is SchemaKey {
  return k in SCHEMAS;
}

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid JSON body." }, 400);
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return json(
      { error: parsed.error.issues.map((i) => i.message).join("; ") },
      400,
    );
  }

  const { schema, text, stream } = parsed.data;
  if (!isSchemaKey(schema)) {
    return json(
      {
        error: `Unknown schema "${schema}". Valid: ${Object.keys(SCHEMAS).join(", ")}.`,
      },
      400,
    );
  }

  if (stream) {
    return streamResponse(schema, text);
  }

  const result = await extract(schema, text);
  return json(result, result.ok ? 200 : 422);
}

/** Tiny helper to list schemas for the UI / API discoverability. */
export async function GET() {
  return json({
    schemas: Object.values(SCHEMAS).map((s) => ({
      key: s.key,
      label: s.label,
      description: s.description,
    })),
  });
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function streamResponse(schema: SchemaKey, text: string): Response {
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: string, data: unknown) => {
        controller.enqueue(
          encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`),
        );
      };

      send("status", { stage: "calling", message: "Calling model…" });

      try {
        const result = await extract(schema, text);

        for (const a of result.attempts) {
          send("attempt", a);
        }

        if (result.ok) {
          send("status", { stage: "validated", message: "Schema validated." });
          send("result", result);
        } else {
          send("status", { stage: "failed", message: result.error });
          send("result", result);
        }
      } catch (err) {
        send("status", {
          stage: "error",
          message: err instanceof Error ? err.message : String(err),
        });
      } finally {
        send("done", {});
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "content-type": "text/event-stream",
      "cache-control": "no-cache, no-transform",
      connection: "keep-alive",
    },
  });
}
