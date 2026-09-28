import { WEEKS_PER_MONTH } from "@/lib/cost/calculate";
import type {
  Apartment,
  CommuteResponse,
  Destination,
  RecommendationWeights,
} from "@/lib/types";

export interface ApartmentScore {
  apartmentId: string;
  monthlyMinutes: number | null;
  monthlyCost: number | null;
  rent: number;
  /** 0..1, higher is a better overall fit. `null` if not enough data. */
  score: number | null;
}

/** For each destination, pick the fastest OK cell for this apartment. */
function aggregate(
  apartment: Apartment,
  destinations: Destination[],
  commute: CommuteResponse,
): { monthlyMinutes: number | null; monthlyCost: number | null } {
  let minutes = 0;
  let cost = 0;
  let anyTime = false;
  let anyCost = false;

  for (const dest of destinations) {
    const cells = commute.cells.filter(
      (c) =>
        c.apartmentId === apartment.id &&
        c.destinationId === dest.id &&
        c.status === "OK" &&
        c.durationSeconds !== null,
    );
    if (cells.length === 0) continue;
    const best = cells.reduce((a, b) =>
      (a.durationSeconds ?? Infinity) < (b.durationSeconds ?? Infinity) ? a : b,
    );
    minutes +=
      ((best.durationSeconds as number) / 60) *
      2 *
      dest.tripsPerWeek *
      WEEKS_PER_MONTH;
    anyTime = true;
    if (best.monthlyCost !== null) {
      cost += best.monthlyCost;
      anyCost = true;
    }
  }

  return {
    monthlyMinutes: anyTime ? Math.round(minutes) : null,
    monthlyCost: anyCost ? Math.round(cost * 100) / 100 : null,
  };
}

/** Normalize so that the lowest raw value scores 1 and the highest scores 0. */
function normalizeLowerBetter(values: Array<number | null>): Array<number | null> {
  const present = values.filter((v): v is number => v !== null);
  if (present.length === 0) return values.map(() => null);
  const min = Math.min(...present);
  const max = Math.max(...present);
  const range = max - min;
  return values.map((v) => {
    if (v === null) return null;
    if (range === 0) return 1;
    return 1 - (v - min) / range;
  });
}

export function scoreApartments(
  apartments: Apartment[],
  destinations: Destination[],
  commute: CommuteResponse | null,
  weights: RecommendationWeights,
): ApartmentScore[] {
  const base = apartments.map((a) => {
    const agg = commute
      ? aggregate(a, destinations, commute)
      : { monthlyMinutes: null, monthlyCost: null };
    return {
      apartmentId: a.id,
      monthlyMinutes: agg.monthlyMinutes,
      monthlyCost: agg.monthlyCost,
      rent: a.rent,
    };
  });

  const nTime = normalizeLowerBetter(base.map((b) => b.monthlyMinutes));
  const nCost = normalizeLowerBetter(base.map((b) => b.monthlyCost));
  const nRent = normalizeLowerBetter(base.map((b) => b.rent));

  return base.map((b, i) => {
    const components: Array<[number | null, number]> = [
      [nTime[i], weights.commuteTime],
      [nCost[i], weights.commuteCost],
      [nRent[i], weights.rent],
    ];
    let acc = 0;
    let usedWeight = 0;
    for (const [value, weight] of components) {
      if (value !== null && weight > 0) {
        acc += value * weight;
        usedWeight += weight;
      }
    }
    // Weighted average over the components that had data.
    return { ...b, score: usedWeight > 0 ? acc / usedWeight : null };
  });
}
