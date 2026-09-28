import { geocode } from "@/lib/google/geocode";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import type { ApiError, GeocodeRequest, GeocodeResponse } from "@/lib/types";

export const runtime = "nodejs";

function parseBody(body: unknown): GeocodeRequest | null {
  if (typeof body !== "object" || body === null) return null;
  const b = body as Record<string, unknown>;
  if (typeof b.placeId === "string" && b.placeId.trim().length > 0) {
    return { placeId: b.placeId.trim() };
  }
  if (typeof b.query === "string" && b.query.trim().length > 0) {
    return { query: b.query.trim().slice(0, 300) };
  }
  return null;
}

export async function POST(request: Request): Promise<Response> {
  const limit = rateLimit(`geocode:${clientIp(request)}`, {
    limit: 60,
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
    return Response.json(
      { error: "Invalid JSON body" } satisfies ApiError,
      { status: 400 },
    );
  }

  const input = parseBody(json);
  if (!input) {
    return Response.json(
      { error: "Provide a non-empty `placeId` or `query`" } satisfies ApiError,
      { status: 400 },
    );
  }

  try {
    const result: GeocodeResponse = await geocode(input);
    return Response.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Geocoding failed";
    return Response.json(
      { error: message } satisfies ApiError,
      { status: 502 },
    );
  }
}
