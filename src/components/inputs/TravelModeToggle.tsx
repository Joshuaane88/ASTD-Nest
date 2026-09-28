"use client";

import { useWorkspace } from "@/lib/store/workspace-store";
import { TRAVEL_MODES, TRAVEL_MODE_LABELS } from "@/lib/types";
import { cx } from "@/components/ui/primitives";

export function TravelModeToggle() {
  const { state, dispatch } = useWorkspace();
  return (
    <div className="flex flex-wrap gap-2">
      {TRAVEL_MODES.map((mode) => {
        const active = state.modes.includes(mode);
        return (
          <button
            key={mode}
            type="button"
            onClick={() => dispatch({ type: "TOGGLE_MODE", payload: { mode } })}
            className={cx(
              "rounded-full px-3.5 py-1.5 text-xs font-medium transition-all active:scale-[.98]",
              active
                ? "bg-terracotta text-white shadow-sm"
                : "bg-white text-stone-600 ring-1 ring-stone-200 hover:bg-stone-50 hover:ring-stone-300",
            )}
          >
            {TRAVEL_MODE_LABELS[mode]}
          </button>
        );
      })}
    </div>
  );
}
