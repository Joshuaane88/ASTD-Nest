import "server-only";

import { serverEnv } from "@/lib/env";
import type { CommuteStatus, Money, TravelMode } from "@/lib/types";

const COMPUTE_ROUTES_URL =
  "https://routes.googleapis.com/directions/v2:computeRoutes";

/**
 * We request only the fields we use. Keeping the field mask tight is required
 * by the Routes API and also lowers the billed SKU tier.
 */
const FIELD_MASK = [
  "routes.duration",
  "routes.distanceMeters",
  "routes.polyline.encodedPolyline",
  "routes.travelAdvisory.transitFare",
].join(",");

export interface RouteResult {
  status: CommuteStatus;
  durationSeconds: number | null;
  distanceMeters: number | null;
  transitFare: Money | null;
  encodedPolyline: string | null;
}

interface GoogleMoney {
  currencyCode: string;
  units?: string; // int64 as string
  nanos?: number;
}

interface GoogleRoute {
  duration?: string; // e.g. "1234s"
  distanceMeters?: number;
  polyline?: { encodedPolyline?: string };
  travelAdvisory?: { transitFare?: GoogleMoney };
}

interface GoogleRoutesResponse {
  routes?: GoogleRoute[];
  error?: { message?: string; status?: string };
}

function parseDurationSeconds(duration: string | undefined): number | null {
  if (!duration) return null;
  const match = /^(\d+(?:\.\d+)?)s$/.exec(duration);
  return match ? Math.round(Number(match[1])) : null;
}

function parseMoney(money: GoogleMoney | undefined): Money | null {
  if (!money) return null;
  const units = money.units ? Number(money.units) : 0;
  const nanos = money.nanos ? money.nanos / 1e9 : 0;
  return { currency: money.currencyCode, amount: units + nanos };
}

/** Only DRIVE (and TWO_WHEELER) accept a routing preference. */
function routingPreferenceFor(mode: TravelMode): string | undefined {
  return mode === "DRIVE" ? "TRAFFIC_AWARE" : undefined;
}

/**
 * Compute a single route between two places for one travel mode.
 *
 * Uses `computeRoutes` (not the matrix endpoint) because we need the polyline
 * for the map AND because the matrix endpoint does not support TRANSIT.
 */
export async function computeRoute(params: {
  originPlaceId: string;
  destinationPlaceId: string;
  mode: TravelMode;
  signal?: AbortSignal;
}): Promise<RouteResult> {
  const { originPlaceId, destinationPlaceId, mode, signal } = params;

  const body: Record<string, unknown> = {
    origin: { placeId: originPlaceId },
    destination: { placeId: destinationPlaceId },
    travelMode: mode,
    units: "METRIC",
  };
  const pref = routingPreferenceFor(mode);
  if (pref) body.routingPreference = pref;

  const res = await fetch(COMPUTE_ROUTES_URL, {
    method: "POST",
    signal,
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": serverEnv.googleMapsServerKey,
      "X-Goog-FieldMask": FIELD_MASK,
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    // Try to surface the Google error, but never leak the API key.
    let detail = `HTTP ${res.status}`;
    try {
      const errJson = (await res.json()) as GoogleRoutesResponse;
      if (errJson.error?.message) detail = errJson.error.message;
    } catch {
      // ignore parse errors
    }
    throw new Error(`Routes API error: ${detail}`);
  }

  const data = (await res.json()) as GoogleRoutesResponse;
  const route = data.routes?.[0];

  if (!route) {
    return {
      status: "ZERO_RESULTS",
      durationSeconds: null,
      distanceMeters: null,
      transitFare: null,
      encodedPolyline: null,
    };
  }

  return {
    status: "OK",
    durationSeconds: parseDurationSeconds(route.duration),
    distanceMeters: route.distanceMeters ?? null,
    transitFare: parseMoney(route.travelAdvisory?.transitFare),
    encodedPolyline: route.polyline?.encodedPolyline ?? null,
  };
}
