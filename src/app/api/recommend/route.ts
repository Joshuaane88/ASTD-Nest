import { streamText } from "ai";
import { getRecommendationModel } from "@/lib/ai/model";
import { buildRecommendationPrompt } from "@/lib/ai/prompt";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import type { ApiError, RecommendRequest } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_APARTMENTS = 8;
const MAX_DESTINATIONS = 12;

function validate(body: unknown): RecommendRequest | { error: string } {
  if (typeof body !== "object" || body === null) {
    return { error: "Request body must be an object" };
  }
  const b = body as Partial<RecommendRequest>;

  if (!Array.isArray(b.apartments) || b.apartments.length === 0) {
    return { error: "At least one apartment is required" };
  }
  if (!Array.isArray(b.destinations) || b.destinations.length === 0) {
    return { error: "At least one destination is required" };
  }
  if (b.apartments.length > MAX_APARTMENTS) {
    return { error: `Too many apartments (max ${MAX_APARTMENTS})` };
  }
  if (b.destinations.length > MAX_DESTINATIONS) {
    return { error: `Too many destinations (max ${MAX_DESTINATIONS})` };
  }
  if (!b.commute || !Array.isArray(b.commute.cells)) {
    return { error: "Commute results are required. Compute commutes first." };
  }
  if (!b.costSettings || typeof b.costSettings.currency !== "string") {
    return { error: "costSettings.currency is required" };
  }
  if (!b.weights) {
    return { error: "weights are required" };
  }

  return b as RecommendRequest;
}

export async function POST(request: Request): Promise<Response> {
  const limit = rateLimit(`recommend:${clientIp(request)}`, {
    limit: 15,
    windowMs: 60_000,
  });
  if (!limit.ok) {
    return Response.json(
      { error: "Too many requests. Please slow down." } satisfies ApiError,
      { status: 429, headers: { "Retry-After": String(limit.retryAfter) } },
    );
  }

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body" } satisfies ApiError, {
      status: 400,
    });
  }

  const parsed = validate(json);
  if ("error" in parsed) {
    return Response.json({ error: parsed.error } satisfies ApiError, {
      status: 400,
    });
  }

  try {
    const { system, prompt } = buildRecommendationPrompt(parsed);
    const result = streamText({
      model: getRecommendationModel(),
      system,
      prompt,
      temperature: 0.4,
    });
    // Plain text token stream; the client reads it incrementally.
    return result.toTextStreamResponse();
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Recommendation failed";
    return Response.json({ error: message } satisfies ApiError, {
      status: 502,
    });
  }
}
