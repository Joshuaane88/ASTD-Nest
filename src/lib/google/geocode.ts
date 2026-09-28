import "server-only";

import { serverEnv } from "@/lib/env";
import type { GeocodeRequest, PlaceRef } from "@/lib/types";

const GEOCODE_URL = "https://maps.googleapis.com/maps/api/geocode/json";

interface GoogleGeocodeResult {
  place_id: string;
  formatted_address: string;
  geometry: { location: { lat: number; lng: number } };
}

interface GoogleGeocodeResponse {
  status: string;
  results: GoogleGeocodeResult[];
  error_message?: string;
}

/**
 * Resolve a place (by placeId or free-text query) to coordinates using the
 * Google Geocoding API. Runs server-side only so the server key stays secret.
 */
export async function geocode(input: GeocodeRequest): Promise<PlaceRef> {
  const url = new URL(GEOCODE_URL);
  url.searchParams.set("key", serverEnv.googleMapsServerKey);

  if ("placeId" in input) {
    url.searchParams.set("place_id", input.placeId);
  } else {
    url.searchParams.set("address", input.query);
  }

  const res = await fetch(url, { method: "GET" });
  if (!res.ok) {
    throw new Error(`Geocoding request failed with HTTP ${res.status}`);
  }

  const data = (await res.json()) as GoogleGeocodeResponse;

  if (data.status !== "OK" || data.results.length === 0) {
    throw new Error(
      `Geocoding failed: ${data.status}${
        data.error_message ? ` (${data.error_message})` : ""
      }`,
    );
  }

  const top = data.results[0];
  return {
    placeId: top.place_id,
    formattedAddress: top.formatted_address,
    location: {
      lat: top.geometry.location.lat,
      lng: top.geometry.location.lng,
    },
  };
}
