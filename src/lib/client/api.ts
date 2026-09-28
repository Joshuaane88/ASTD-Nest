"use client";

import type {
  CommuteRequest,
  CommuteResponse,
  RecommendRequest,
} from "@/lib/types";
import type { WorkspaceState } from "@/lib/store/workspace-store";

/** Build the commute request payload from the current workspace state. */
export function buildCommuteRequest(state: WorkspaceState): CommuteRequest {
  return {
    apartments: state.apartments.map((a) => ({
      id: a.id,
      placeId: a.address.placeId,
    })),
    destinations: state.destinations.map((d) => ({
      id: d.id,
      placeId: d.address.placeId,
      tripsPerWeek: d.tripsPerWeek,
    })),
    modes: state.modes,
    costSettings: state.costSettings,
  };
}

async function readError(res: Response): Promise<string> {
  const data = (await res.json().catch(() => null)) as { error?: string } | null;
  return data?.error ?? `Request failed (${res.status})`;
}

export async function fetchCommute(
  state: WorkspaceState,
  signal?: AbortSignal,
): Promise<CommuteResponse> {
  const res = await fetch("/api/commute", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(buildCommuteRequest(state)),
    signal,
  });
  if (!res.ok) throw new Error(await readError(res));
  return (await res.json()) as CommuteResponse;
}

/**
 * Stream a recommendation. Calls `onChunk` with each text delta as it arrives.
 * Requires `state.commute` to be present (compute commutes first).
 */
export async function streamRecommendation(
  state: WorkspaceState,
  onChunk: (delta: string) => void,
  signal?: AbortSignal,
): Promise<void> {
  if (!state.commute) {
    throw new Error("Compute commutes before requesting a recommendation.");
  }
  const payload: RecommendRequest = {
    apartments: state.apartments,
    destinations: state.destinations,
    commute: state.commute,
    costSettings: state.costSettings,
    weights: state.weights,
  };

  const res = await fetch("/api/recommend", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal,
  });
  if (!res.ok || !res.body) throw new Error(await readError(res));

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    onChunk(decoder.decode(value, { stream: true }));
  }
}
