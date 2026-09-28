import type { CostSettings, Money, TravelMode } from "@/lib/types";

/** Average number of weeks in a month (52 / 12). */
export const WEEKS_PER_MONTH = 4.33;

/** A recurring trip is counted as a round trip (two one-way legs). */
export const LEGS_PER_ROUND_TRIP = 2;

export interface TripCost {
  /** Cost of a single one-way leg. `null` when it cannot be determined. */
  costPerTrip: number | null;
  /** Estimated monthly cost across all recurring round trips. */
  monthlyCost: number | null;
}

/**
 * Compute the cost of one one-way leg and the projected monthly cost for a
 * given mode.
 *
 * - DRIVE: distance x per-km vehicle cost.
 * - TRANSIT: provider fare when available, otherwise unknown (null).
 * - WALK / BICYCLE: free.
 */
export function computeTripCost(params: {
  mode: TravelMode;
  distanceMeters: number | null;
  transitFare: Money | null;
  tripsPerWeek: number;
  costSettings: CostSettings;
}): TripCost {
  const { mode, distanceMeters, transitFare, tripsPerWeek, costSettings } =
    params;

  let costPerTrip: number | null;
  switch (mode) {
    case "DRIVE":
      costPerTrip =
        distanceMeters === null
          ? null
          : (distanceMeters / 1000) * costSettings.drivingCostPerKm;
      break;
    case "TRANSIT":
      costPerTrip = transitFare ? transitFare.amount : null;
      break;
    case "WALK":
    case "BICYCLE":
      costPerTrip = 0;
      break;
    default:
      costPerTrip = null;
  }

  const monthlyCost =
    costPerTrip === null
      ? null
      : costPerTrip * LEGS_PER_ROUND_TRIP * tripsPerWeek * WEEKS_PER_MONTH;

  return { costPerTrip, monthlyCost };
}
