import type {
  Apartment,
  CommuteCell,
  Destination,
  RecommendRequest,
  TravelMode,
} from "@/lib/types";
import { TRAVEL_MODE_LABELS } from "@/lib/types";
import { WEEKS_PER_MONTH } from "@/lib/cost/calculate";

function formatDuration(seconds: number | null): string {
  if (seconds === null) return "n/a";
  const mins = Math.round(seconds / 60);
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

function formatMoney(amount: number | null, currency: string): string {
  if (amount === null) return "n/a";
  return `${currency} ${amount.toFixed(2)}`;
}

interface ApartmentSummary {
  apartment: Apartment;
  /** Sum across destinations of the fastest available mode's monthly minutes. */
  monthlyCommuteMinutes: number | null;
  /** Sum across destinations of best-available monthly cost. */
  monthlyCommuteCost: number | null;
}

/**
 * Reduce the raw commute matrix into per-apartment aggregates so the model
 * reasons over clean, comparable numbers instead of a huge cell list.
 * "Best" mode per destination = the fastest one with a known duration.
 */
function summarizeApartments(req: RecommendRequest): ApartmentSummary[] {
  return req.apartments.map((apartment) => {
    let totalMinutes = 0;
    let totalCost = 0;
    let anyTime = false;
    let anyCost = false;

    for (const destination of req.destinations) {
      const cells = req.commute.cells.filter(
        (c) =>
          c.apartmentId === apartment.id &&
          c.destinationId === destination.id &&
          c.status === "OK",
      );
      const withDuration = cells.filter((c) => c.durationSeconds !== null);
      if (withDuration.length > 0) {
        const best = withDuration.reduce((a, b) =>
          (a.durationSeconds ?? Infinity) < (b.durationSeconds ?? Infinity)
            ? a
            : b,
        );
        // round trips * weeks, both legs.
        const monthlyMin =
          ((best.durationSeconds as number) / 60) *
          2 *
          destination.tripsPerWeek *
          WEEKS_PER_MONTH;
        totalMinutes += monthlyMin;
        anyTime = true;

        if (best.monthlyCost !== null) {
          totalCost += best.monthlyCost;
          anyCost = true;
        }
      }
    }

    return {
      apartment,
      monthlyCommuteMinutes: anyTime ? Math.round(totalMinutes) : null,
      monthlyCommuteCost: anyCost ? Math.round(totalCost * 100) / 100 : null,
    };
  });
}

function renderMatrix(
  apartment: Apartment,
  destinations: Destination[],
  cells: CommuteCell[],
  modes: TravelMode[],
  currency: string,
): string {
  const lines: string[] = [];
  for (const dest of destinations) {
    const parts: string[] = [];
    for (const mode of modes) {
      const cell = cells.find(
        (c) =>
          c.apartmentId === apartment.id &&
          c.destinationId === dest.id &&
          c.mode === mode,
      );
      if (!cell || cell.status !== "OK") {
        parts.push(`${TRAVEL_MODE_LABELS[mode]}: n/a`);
        continue;
      }
      parts.push(
        `${TRAVEL_MODE_LABELS[mode]}: ${formatDuration(
          cell.durationSeconds,
        )}, ${formatMoney(cell.costPerTrip, currency)}/trip`,
      );
    }
    lines.push(
      `    - ${dest.label} (${dest.category}, ${dest.tripsPerWeek}x/week): ${parts.join(" | ")}`,
    );
  }
  return lines.join("\n");
}

export function buildRecommendationPrompt(req: RecommendRequest): {
  system: string;
  prompt: string;
} {
  const currency = req.costSettings.currency;
  const modes = Array.from(
    new Set(req.commute.cells.map((c) => c.mode)),
  ) as TravelMode[];
  const summaries = summarizeApartments(req);

  const system = [
    "You are a relocation advisor for the app ASTD Nest.",
    "You help a user choose which apartment best fits their daily life,",
    "weighing commute time, commute cost, and rent - not rent alone.",
    "",
    "Guidelines:",
    "- Be concrete and reference the actual numbers provided.",
    "- Explain the key tradeoffs between the top candidates.",
    "- Respect the user's stated priorities (weights).",
    "- End with a single clear recommendation and one short caveat.",
    "- Use short markdown: a few sentences, then a compact bullet list.",
    "- Do not invent data that is not provided. If something is 'n/a', say so.",
  ].join("\n");

  const weightLines = [
    `- Commute time: ${req.weights.commuteTime}`,
    `- Commute cost: ${req.weights.commuteCost}`,
    `- Rent: ${req.weights.rent}`,
  ].join("\n");

  const apartmentBlocks = summaries
    .map((s) => {
      const header = [
        `- ${s.apartment.label} (${s.apartment.address.formattedAddress})`,
        `    Rent: ${formatMoney(s.apartment.rent, currency)}/month`,
        `    Est. monthly commute time (round trips): ${
          s.monthlyCommuteMinutes === null
            ? "n/a"
            : `${s.monthlyCommuteMinutes} min`
        }`,
        `    Est. monthly commute cost: ${formatMoney(
          s.monthlyCommuteCost,
          currency,
        )}`,
        s.apartment.notes ? `    Notes: ${s.apartment.notes}` : null,
        "    Per-destination detail:",
        renderMatrix(
          s.apartment,
          req.destinations,
          req.commute.cells,
          modes,
          currency,
        ),
      ].filter(Boolean);
      return header.join("\n");
    })
    .join("\n\n");

  const prompt = [
    `Currency: ${currency}`,
    "",
    "User priorities (weights, higher = more important):",
    weightLines,
    "",
    "Apartment candidates:",
    apartmentBlocks,
    "",
    "Please compare these apartments and recommend the best overall fit for the user's daily life.",
  ].join("\n");

  return { system, prompt };
}
