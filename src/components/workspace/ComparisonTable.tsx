"use client";

import { useMemo } from "react";
import { useWorkspace } from "@/lib/store/workspace-store";
import { scoreApartments } from "@/lib/score";
import { TRAVEL_MODE_LABELS, type CommuteCell } from "@/lib/types";
import { Badge, Card, EmptyState, cx } from "@/components/ui/primitives";
import { ScaleIcon } from "@/components/ui/icons";

function fmtDuration(seconds: number | null): string {
  if (seconds === null) return "—";
  const mins = Math.round(seconds / 60);
  if (mins < 60) return `${mins}m`;
  return `${Math.floor(mins / 60)}h ${mins % 60}m`;
}

function fmtMoney(amount: number | null, currency: string): string {
  if (amount === null) return "—";
  return `${currency} ${amount.toLocaleString(undefined, {
    maximumFractionDigits: 0,
  })}`;
}

export function ComparisonTable() {
  const { state, dispatch } = useWorkspace();
  const { apartments, destinations, commute, weights, costSettings } = state;

  const scores = useMemo(
    () => scoreApartments(apartments, destinations, commute, weights),
    [apartments, destinations, commute, weights],
  );

  const ranked = useMemo(
    () => [...scores].sort((a, b) => (b.score ?? -1) - (a.score ?? -1)),
    [scores],
  );

  const bestId = ranked.find((r) => r.score !== null)?.apartmentId;

  if (apartments.length === 0 || destinations.length === 0) {
    return (
      <Card
        title="Comparison"
        subtitle="How your options stack up"
        icon={<ScaleIcon className="h-5 w-5" />}
      >
        <EmptyState
          icon={<ScaleIcon className="h-6 w-6" />}
          title="Nothing to compare yet"
        >
          Add at least one apartment and one destination, then calculate
          commutes.
        </EmptyState>
      </Card>
    );
  }

  if (!commute) {
    return (
      <Card
        title="Comparison"
        subtitle="How your options stack up"
        icon={<ScaleIcon className="h-5 w-5" />}
      >
        <EmptyState
          icon={<ScaleIcon className="h-6 w-6" />}
          title="Ready when you are"
        >
          Hit &ldquo;Calculate commutes&rdquo; above to see times, costs, and
          your best-fit match.
        </EmptyState>
      </Card>
    );
  }

  const cellFor = (
    apartmentId: string,
    destinationId: string,
  ): CommuteCell[] =>
    commute.cells.filter(
      (c) => c.apartmentId === apartmentId && c.destinationId === destinationId,
    );

  return (
    <Card
      title="Comparison"
      subtitle="How your options stack up"
      icon={<ScaleIcon className="h-5 w-5" />}
    >
      <div className="flex flex-col gap-5">
        {/* Ranked summary */}
        <div className="flex flex-col gap-2">
          {ranked.map((r, idx) => {
            const apt = apartments.find((a) => a.id === r.apartmentId);
            if (!apt) return null;
            const isBest = r.apartmentId === bestId;
            const selected = state.selectedApartmentId === r.apartmentId;
            return (
              <button
                key={r.apartmentId}
                type="button"
                onClick={() =>
                  dispatch({
                    type: "SELECT_APARTMENT",
                    payload: { id: r.apartmentId },
                  })
                }
                className={cx(
                  "flex items-center justify-between gap-3 rounded-2xl p-3 text-left ring-1 transition",
                  selected
                    ? "bg-terracotta-soft/50 ring-terracotta/40"
                    : "bg-white ring-stone-200 hover:ring-stone-300",
                )}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-stone-400">
                      #{idx + 1}
                    </span>
                    <span className="truncate font-medium text-stone-800">
                      {apt.label}
                    </span>
                    {isBest && <Badge tone="success">Best fit</Badge>}
                  </div>
                  <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-stone-500">
                    <span>
                      {r.monthlyMinutes === null
                        ? "—"
                        : `${Math.round(r.monthlyMinutes / 60)}h/mo`}{" "}
                      commute
                    </span>
                    <span>
                      {fmtMoney(r.monthlyCost, costSettings.currency)}/mo travel
                    </span>
                    <span>
                      {fmtMoney(r.rent, costSettings.currency)}/mo rent
                    </span>
                  </div>
                </div>
                <div className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl bg-stone-50 ring-1 ring-stone-200">
                  <span className="text-sm font-semibold tabular-nums text-stone-800">
                    {r.score === null ? "—" : Math.round(r.score * 100)}
                  </span>
                  <span className="text-[9px] uppercase tracking-wide text-stone-400">
                    score
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Detail grid */}
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-stone-200 text-left text-xs text-stone-500">
                <th className="py-2 pr-3 font-medium">Destination</th>
                {apartments.map((a) => (
                  <th key={a.id} className="py-2 pr-3 font-medium text-stone-700">
                    {a.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {destinations.map((d) => (
                <tr
                  key={d.id}
                  className="border-b border-stone-100 align-top last:border-0"
                >
                  <td className="py-2.5 pr-3">
                    <div className="font-medium text-stone-800">{d.label}</div>
                    <div className="text-xs text-stone-400">
                      {d.tripsPerWeek}x/week
                    </div>
                  </td>
                  {apartments.map((a) => {
                    const cells = cellFor(a.id, d.id);
                    return (
                      <td key={a.id} className="py-2.5 pr-3">
                        <div className="flex flex-col gap-0.5">
                          {cells.map((c) => (
                            <div
                              key={c.mode}
                              className="flex justify-between gap-2 text-xs"
                            >
                              <span className="text-stone-400">
                                {TRAVEL_MODE_LABELS[c.mode]}
                              </span>
                              <span className="tabular-nums text-stone-700">
                                {fmtDuration(c.durationSeconds)}
                                {c.costPerTrip !== null && c.costPerTrip > 0
                                  ? ` · ${costSettings.currency} ${c.costPerTrip.toFixed(2)}`
                                  : ""}
                              </span>
                            </div>
                          ))}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </Card>
  );
}
