"use client";

import { importLibrary, setOptions } from "@googlemaps/js-api-loader";

/**
 * Browser-side Google Maps loader.
 *
 * Uses the v2 functional API (`setOptions` + `importLibrary`). The PUBLIC
 * (referrer-restricted) key is not secret; it ships in the client bundle and
 * must be locked down by HTTP referrer + API in Google Cloud. Libraries are
 * imported on demand and cached by the API internally.
 */

const PUBLIC_MAPS_KEY_ENV = "NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY";

let configured = false;

export function getMapsBrowserKey(): string {
  // Direct access so Next inlines the NEXT_PUBLIC_ value at build time.
  return process.env.NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY ?? "";
}

export function isMapsConfigured(): boolean {
  return getMapsBrowserKey().length > 0;
}

function ensureConfigured(): void {
  const apiKey = getMapsBrowserKey();
  if (!apiKey) {
    throw new Error(
      `Missing ${PUBLIC_MAPS_KEY_ENV}. Add it to .env.local to enable maps and address autocomplete.`,
    );
  }
  if (!configured) {
    setOptions({ key: apiKey, v: "weekly" });
    configured = true;
  }
}

export async function loadPlacesLibrary(): Promise<google.maps.PlacesLibrary> {
  ensureConfigured();
  return importLibrary("places");
}

export async function loadMapsLibrary(): Promise<google.maps.MapsLibrary> {
  ensureConfigured();
  return importLibrary("maps");
}

export async function loadMarkerLibrary(): Promise<google.maps.MarkerLibrary> {
  ensureConfigured();
  return importLibrary("marker");
}

export async function loadCoreLibrary(): Promise<google.maps.CoreLibrary> {
  ensureConfigured();
  return importLibrary("core");
}

export async function loadGeometryLibrary(): Promise<google.maps.GeometryLibrary> {
  ensureConfigured();
  return importLibrary("geometry");
}
