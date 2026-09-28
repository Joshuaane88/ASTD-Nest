"use client";

import { useWorkspace } from "@/lib/store/workspace-store";
import { fetchCommute } from "@/lib/client/api";
import { TravelModeToggle } from "@/components/inputs/TravelModeToggle";
import { Button, Card, Field, Input } from "@/components/ui/primitives";
import { SlidersIcon } from "@/components/ui/icons";

export function ControlsPanel() {
  const { state, dispatch } = useWorkspace();
  const { costSettings, weights, apartments, destinations, commuteStatus } =
    state;

  const canCompute =
    apartments.length > 0 &&
    destinations.length > 0 &&
    state.modes.length > 0 &&
    commuteStatus !== "loading";

  async function compute() {
    dispatch({ type: "COMMUTE_START" });
    try {
      const result = await fetchCommute(state);
      dispatch({ type: "COMMUTE_SUCCESS", payload: result });
    } catch (err) {
      dispatch({
        type: "COMMUTE_ERROR",
        payload: {
          message: err instanceof Error ? err.message : "Failed to compute",
        },
      });
    }
  }

  return (
    <Card
      title="Priorities & options"
      subtitle="Weigh what matters, then compare"
      icon={<SlidersIcon className="h-5 w-5" />}
    >
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {/* Left column: modes + cost settings */}
        <div className="flex flex-col gap-4">
          <Field label="Travel modes">
            <TravelModeToggle />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Currency">
              <Input
                value={costSettings.currency}
                onChange={(e) =>
                  dispatch({
                    type: "SET_COST_SETTINGS",
                    payload: {
                      currency: e.target.value.toUpperCase().slice(0, 3),
                    },
                  })
                }
              />
            </Field>
            <Field label="Driving cost / km" hint="fuel + wear">
              <Input
                type="number"
                min={0}
                step={0.05}
                value={costSettings.drivingCostPerKm}
                onChange={(e) =>
                  dispatch({
                    type: "SET_COST_SETTINGS",
                    payload: { drivingCostPerKm: Number(e.target.value) || 0 },
                  })
                }
              />
            </Field>
          </div>
        </div>

        {/* Right column: priorities */}
        <div>
          <p className="mb-3 text-sm font-medium text-stone-600">Priorities</p>
          <div className="flex flex-col gap-3">
            {(
              [
                ["commuteTime", "Commute time"],
                ["commuteCost", "Commute cost"],
                ["rent", "Rent"],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="flex items-center gap-3 text-sm">
                <span className="w-28 text-stone-600">{label}</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.1}
                  value={weights[key]}
                  onChange={(e) =>
                    dispatch({
                      type: "SET_WEIGHTS",
                      payload: { [key]: Number(e.target.value) },
                    })
                  }
                  className="flex-1 accent-terracotta"
                />
                <span className="w-8 text-right tabular-nums text-stone-500">
                  {weights[key].toFixed(1)}
                </span>
              </label>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-6 flex flex-col gap-2 border-t border-stone-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-stone-500">
          {canCompute
            ? "Ready to compare your options."
            : "Add at least one apartment and one destination to compare."}
        </p>
        <Button
          variant="primary"
          disabled={!canCompute}
          onClick={() => void compute()}
        >
          {commuteStatus === "loading"
            ? "Calculating commutes..."
            : "Calculate commutes"}
        </Button>
      </div>
      {state.commuteError && (
        <p className="mt-2 text-xs text-red-500">{state.commuteError}</p>
      )}
    </Card>
  );
}
