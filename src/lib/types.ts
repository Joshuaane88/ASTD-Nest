/**
 * Shared domain + API types for ASTD Nest.
 *
 * These types are imported by BOTH client components and server route handlers
 * so the request/response contracts cannot drift between the two sides.
 */

// ---------------------------------------------------------------------------
// Primitives
// ---------------------------------------------------------------------------

export interface LatLng {
  lat: number;
  lng: number;
}

/** Google Routes API travel modes we support. */
export type TravelMode = "DRIVE" | "TRANSIT" | "WALK" | "BICYCLE";

export const TRAVEL_MODES: TravelMode[] = ["DRIVE", "TRANSIT", "WALK", "BICYCLE"];

export const TRAVEL_MODE_LABELS: Record<TravelMode, string> = {
  DRIVE: "Driving",
  TRANSIT: "Transit",
  WALK: "Walking",
  BICYCLE: "Cycling",
};

/** A resolved place: what we get after geocoding an autocomplete selection. */
export interface PlaceRef {
  placeId: string;
  formattedAddress: string;
  location: LatLng;
}

/** Raw selection emitted by the Places Autocomplete widget (pre-geocode). */
export interface PlaceSuggestion {
  placeId: string;
  description: string;
}

export type DestinationCategory =
  | "work"
  | "gym"
  | "grocery"
  | "school"
  | "family"
  | "other";

export const DESTINATION_CATEGORIES: DestinationCategory[] = [
  "work",
  "gym",
  "grocery",
  "school",
  "family",
  "other",
];

// ---------------------------------------------------------------------------
// Domain entities (persisted in the client store / localStorage)
// ---------------------------------------------------------------------------

export interface Apartment {
  id: string;
  label: string;
  address: PlaceRef;
  /** Monthly rent in the user's chosen currency. */
  rent: number;
  notes?: string;
}

export interface Destination {
  id: string;
  label: string;
  address: PlaceRef;
  category: DestinationCategory;
  /** How many round trips per week the user makes to this destination. */
  tripsPerWeek: number;
}

export interface CostSettings {
  /** ISO 4217 currency code, e.g. "USD". */
  currency: string;
  /** All-in vehicle cost per kilometre (fuel + wear) for driving. */
  drivingCostPerKm: number;
}

/** Relative importance the user assigns to each factor (0..1, need not sum to 1). */
export interface RecommendationWeights {
  commuteTime: number;
  commuteCost: number;
  rent: number;
}

// ---------------------------------------------------------------------------
// Commute results
// ---------------------------------------------------------------------------

export type CommuteStatus = "OK" | "NOT_FOUND" | "ZERO_RESULTS" | "ERROR";

export interface Money {
  currency: string;
  amount: number;
}

/** One apartment x destination x mode result. */
export interface CommuteCell {
  apartmentId: string;
  destinationId: string;
  mode: TravelMode;
  status: CommuteStatus;
  durationSeconds: number | null;
  distanceMeters: number | null;
  /** Transit fare when the provider returns one. */
  transitFare: Money | null;
  /** Cost of a single one-way trip, computed server-side. */
  costPerTrip: number | null;
  /** Estimated monthly cost = costPerTrip * tripsPerWeek * WEEKS_PER_MONTH. */
  monthlyCost: number | null;
  /** Encoded polyline for drawing the route on the map. */
  encodedPolyline: string | null;
}

// ---------------------------------------------------------------------------
// API DTOs
// ---------------------------------------------------------------------------

export type GeocodeRequest = { placeId: string } | { query: string };

export type GeocodeResponse = PlaceRef;

export interface CommuteRequest {
  apartments: Array<Pick<Apartment, "id"> & { placeId: string }>;
  destinations: Array<
    Pick<Destination, "id" | "tripsPerWeek"> & { placeId: string }
  >;
  modes: TravelMode[];
  costSettings: CostSettings;
}

export interface CommuteResponse {
  cells: CommuteCell[];
  computedAt: string;
}

export interface RecommendRequest {
  apartments: Apartment[];
  destinations: Destination[];
  commute: CommuteResponse;
  costSettings: CostSettings;
  weights: RecommendationWeights;
}

/** Standard error body returned by all route handlers on failure. */
export interface ApiError {
  error: string;
  details?: unknown;
}
