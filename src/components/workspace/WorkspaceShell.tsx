"use client";

import { useWorkspace } from "@/lib/store/workspace-store";
import { Button, Card, SectionHeading } from "@/components/ui/primitives";
import { HouseIcon, MapIcon } from "@/components/ui/icons";
import { ApartmentPanel } from "@/components/workspace/ApartmentPanel";
import { DestinationPanel } from "@/components/workspace/DestinationPanel";
import { ControlsPanel } from "@/components/workspace/ControlsPanel";
import { ComparisonTable } from "@/components/workspace/ComparisonTable";
import { RecommendationPanel } from "@/components/workspace/RecommendationPanel";
import { MapView } from "@/components/map/MapView";

/**
 * Top-level workspace layout.
 *
 * Visual flow is organized as guided steps: Step 1 (add options) is always
 * visible; Steps 2-3 (compare + decide, incl. the map) reveal once at least one
 * apartment exists, so results become prominent only when there's data.
 */
export function WorkspaceShell() {
  const { state, dispatch } = useWorkspace();
  const { apartments, destinations } = state;

  const hasApartments = apartments.length > 0;

  return (
    <div className="flex min-h-full flex-col bg-cream">
      <header className="sticky top-0 z-20 border-b border-stone-200/70 bg-cream/85 backdrop-blur">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-terracotta text-white shadow-sm">
              <HouseIcon className="h-5 w-5" />
            </span>
            <div>
              <h1 className="text-lg font-semibold tracking-tight text-stone-800">
                ASTD Nest
              </h1>
              <p className="text-xs text-stone-500">
                Find a home that fits your daily life, not just your budget.
              </p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              if (
                apartments.length === 0 && destinations.length === 0
                  ? true
                  : window.confirm("Clear all apartments and destinations?")
              ) {
                dispatch({ type: "RESET" });
              }
            }}
          >
            Reset
          </Button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        <div className="flex flex-col gap-10">
          {/* Step 1 - inputs */}
          <section className="flex flex-col gap-4">
            <SectionHeading
              step={1}
              title="Add your options"
              subtitle="List the apartments you're weighing and the places you go often."
            />
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              <ApartmentPanel />
              <DestinationPanel />
            </div>
          </section>

          {/* Steps 2-3 reveal once there is something to compare */}
          {hasApartments && (
            <>
              <section className="flex flex-col gap-4">
                <SectionHeading
                  step={2}
                  title="Set your priorities"
                  subtitle="Tell us what matters most, then calculate commutes."
                />
                <ControlsPanel />
              </section>

              <section className="flex flex-col gap-4">
                <SectionHeading
                  step={3}
                  title="Compare & decide"
                  subtitle="Commute times, costs, routes, and an AI recommendation."
                />
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
                  <div className="flex flex-col gap-6 lg:col-span-3">
                    <ComparisonTable />
                    <RecommendationPanel />
                  </div>
                  <div className="lg:col-span-2">
                    <div className="lg:sticky lg:top-24">
                      <Card
                        title="Map"
                        subtitle="Routes from your selected apartment"
                        icon={<MapIcon className="h-5 w-5" />}
                      >
                        <MapView />
                      </Card>
                    </div>
                  </div>
                </div>
              </section>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
