import { computeTripCost } from "@/lib/cost/calculate";
import { computeRoute } from "@/lib/google/routes";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import {
  TRAVEL_MODES,
  type ApiError,
  type CommuteCell,
  type CommuteRequest,
  type CommuteResponse,
  type CostSettings,
  type TravelMode,
} from "@/lib/types";

export const runtime = "nodejs";
// Fan-out to Google can take a few seconds for larger matrices.
export const maxDuration = 60;

// --- Abuse / cost guardrails (public endpoint, no auth in v1) ---------------
const MAX_APARTMENTS = 8;
const MAX_DESTINATIONS = 12;
const MAX_PAIRS = 120; // apartments x destinations x modes
const CONCURRENCY = 6;

interface ParsedRequest {
  apartments: { id: string; placeId: string }[];
  destinations: { id: string; placeId: string; tripsPerWeek: number }[];
  modes: TravelMode[];
  costSettings: CostSettings;
}

function isNonEmptyString(v: unknown): v is string {
  return typeof v === "string" && v.trim().length > 0;
}

function parseRequest(body: unknown): ParsedRequest | { error: string } {
  if (typeof body !== "object" || body === null) {
    return { error: "Request body must be an object" };
  }
  const b = body as Partial<CommuteRequest>;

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

  const apartments = b.apartments.map((a) => ({
    id: String((a as { id?: unknown }).id ?? ""),
    placeId: String((a as { placeId?: unknown }).placeId ?? ""),
  }));
  if (apartments.some((a) => !isNonEmptyString(a.id) || !isNonEmptyString(a.placeId))) {
    return { error: "Each apartment needs an `id` and `placeId`" };
  }

  const destinations = b.destinations.map((d) => {
    const raw = d as { id?: unknown; placeId?: unknown; tripsPerWeek?: unknown };
    const tpw = Number(raw.tripsPerWeek);
    return {
      id: String(raw.id ?? ""),
      placeId: String(raw.placeId ?? ""),
      tripsPerWeek: Number.isFinite(tpw) && tpw > 0 ? Math.min(tpw, 100) : 1,
    };
  });
  if (destinations.some((d) => !isNonEmptyString(d.id) || !isNonEmptyString(d.placeId))) {
    return { error: "Each destination needs an `id` and `placeId`" };
  }

  const modes = Array.isArray(b.modes)
    ? (b.modes.filter((m): m is TravelMode =>
        TRAVEL_MODES.includes(m as TravelMode),
      ) as TravelMode[])
    : [];
  if (modes.length === 0) {
    return { error: "At least one valid travel mode is required" };
  }

  const cs = (b.costSettings ?? {}) as Partial<CostSettings>;
  const drivingCostPerKm = Number(cs.drivingCostPerKm);
  const costSettings: CostSettings = {
    currency: isNonEmptyString(cs.currency) ? cs.currency : "USD",
    drivingCostPerKm:
      Number.isFinite(drivingCostPerKm) && drivingCostPerKm >= 0
        ? drivingCostPerKm
        : 0.35,
  };

  const pairCount = apartments.length * destinations.length * modes.length;
  if (pairCount > MAX_PAIRS) {
    return {
      error: `Requested ${pairCount} route calculations exceeds the limit of ${MAX_PAIRS}. Reduce apartments, destinations, or modes.`,
    };
  }

  return { apartments, destinations, modes, costSettings };
}

/** Run async tasks with a bounded concurrency limit. */
async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let cursor = 0;
  async function run(): Promise<void> {
    while (cursor < items.length) {
      const index = cursor++;
      results[index] = await worker(items[index]);
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, run),
  );
  return results;
}

export async function POST(request: Request): Promise<Response> {
  // Commute is the most expensive endpoint (fans out to many paid calls).
  const limit = rateLimit(`commute:${clientIp(request)}`, {
    limit: 10,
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

  const parsed = parseRequest(json);
  if ("error" in parsed) {
    return Response.json({ error: parsed.error } satisfies ApiError, {
      status: 400,
    });
  }

  const { apartments, destinations, modes, costSettings } = parsed;

  // Build the full task list (apartment x destination x mode).
  const tasks = apartments.flatMap((apartment) =>
    destinations.flatMap((destination) =>
      modes.map((mode) => ({ apartment, destination, mode })),
    ),
  );

  try {
    const cells = await mapWithConcurrency(
      tasks,
      CONCURRENCY,
      async ({ apartment, destination, mode }): Promise<CommuteCell> => {
        try {
          const route = await computeRoute({
            originPlaceId: apartment.placeId,
            destinationPlaceId: destination.placeId,
            mode,
          });
          const { costPerTrip, monthlyCost } = computeTripCost({
            mode,
            distanceMeters: route.distanceMeters,
            transitFare: route.transitFare,
            tripsPerWeek: destination.tripsPerWeek,
            costSettings,
          });
          return {
            apartmentId: apartment.id,
            destinationId: destination.id,
            mode,
            status: route.status,
            durationSeconds: route.durationSeconds,
            distanceMeters: route.distanceMeters,
            transitFare: route.transitFare,
            costPerTrip,
            monthlyCost,
            encodedPolyline: route.encodedPolyline,
          };
        } catch (err) {
          console.error("computeRoute failed", { mode, err });
          return {
            apartmentId: apartment.id,
            destinationId: destination.id,
            mode,
            status: "ERROR",
            durationSeconds: null,
            distanceMeters: null,
            transitFare: null,
            costPerTrip: null,
            monthlyCost: null,
            encodedPolyline: null,
          };
        }
      },
    );

    const payload: CommuteResponse = {
      cells,
      computedAt: new Date().toISOString(),
    };
    return Response.json(payload);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Commute computation failed";
    return Response.json({ error: message } satisfies ApiError, {
      status: 502,
    });
  }
}
