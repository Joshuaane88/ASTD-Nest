"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  type ReactNode,
} from "react";
import type {
  Apartment,
  CommuteResponse,
  CostSettings,
  Destination,
  RecommendationWeights,
  TravelMode,
} from "@/lib/types";

// ---------------------------------------------------------------------------
// State shape
// ---------------------------------------------------------------------------

/** The slice that is persisted to localStorage. */
export interface WorkspaceDocument {
  apartments: Apartment[];
  destinations: Destination[];
  costSettings: CostSettings;
  modes: TravelMode[];
  weights: RecommendationWeights;
}

export interface WorkspaceState extends WorkspaceDocument {
  // Transient state (not persisted; recomputed each session).
  commute: CommuteResponse | null;
  commuteStatus: "idle" | "loading" | "error";
  commuteError: string | null;
  selectedApartmentId: string | null;
}

export const DEFAULT_DOCUMENT: WorkspaceDocument = {
  apartments: [],
  destinations: [],
  costSettings: { currency: "USD", drivingCostPerKm: 0.35 },
  modes: ["DRIVE", "TRANSIT"],
  weights: { commuteTime: 0.5, commuteCost: 0.3, rent: 0.2 },
};

const INITIAL_STATE: WorkspaceState = {
  ...DEFAULT_DOCUMENT,
  commute: null,
  commuteStatus: "idle",
  commuteError: null,
  selectedApartmentId: null,
};

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------

export type WorkspaceAction =
  | { type: "HYDRATE"; payload: WorkspaceDocument }
  | { type: "ADD_APARTMENT"; payload: Apartment }
  | { type: "UPDATE_APARTMENT"; payload: Apartment }
  | { type: "REMOVE_APARTMENT"; payload: { id: string } }
  | { type: "ADD_DESTINATION"; payload: Destination }
  | { type: "UPDATE_DESTINATION"; payload: Destination }
  | { type: "REMOVE_DESTINATION"; payload: { id: string } }
  | { type: "SET_COST_SETTINGS"; payload: Partial<CostSettings> }
  | { type: "TOGGLE_MODE"; payload: { mode: TravelMode } }
  | { type: "SET_WEIGHTS"; payload: Partial<RecommendationWeights> }
  | { type: "COMMUTE_START" }
  | { type: "COMMUTE_SUCCESS"; payload: CommuteResponse }
  | { type: "COMMUTE_ERROR"; payload: { message: string } }
  | { type: "SELECT_APARTMENT"; payload: { id: string | null } }
  | { type: "RESET" };

// ---------------------------------------------------------------------------
// Reducer
// ---------------------------------------------------------------------------

/** Invalidate a previously computed commute matrix when inputs change. */
function staleCommute(): Pick<
  WorkspaceState,
  "commute" | "commuteStatus" | "commuteError"
> {
  return { commute: null, commuteStatus: "idle", commuteError: null };
}

export function workspaceReducer(
  state: WorkspaceState,
  action: WorkspaceAction,
): WorkspaceState {
  switch (action.type) {
    case "HYDRATE":
      return { ...state, ...action.payload };

    case "ADD_APARTMENT":
      return {
        ...state,
        apartments: [...state.apartments, action.payload],
        selectedApartmentId: state.selectedApartmentId ?? action.payload.id,
        ...staleCommute(),
      };

    case "UPDATE_APARTMENT":
      return {
        ...state,
        apartments: state.apartments.map((a) =>
          a.id === action.payload.id ? action.payload : a,
        ),
        ...staleCommute(),
      };

    case "REMOVE_APARTMENT": {
      const apartments = state.apartments.filter(
        (a) => a.id !== action.payload.id,
      );
      return {
        ...state,
        apartments,
        selectedApartmentId:
          state.selectedApartmentId === action.payload.id
            ? (apartments[0]?.id ?? null)
            : state.selectedApartmentId,
        ...staleCommute(),
      };
    }

    case "ADD_DESTINATION":
      return {
        ...state,
        destinations: [...state.destinations, action.payload],
        ...staleCommute(),
      };

    case "UPDATE_DESTINATION":
      return {
        ...state,
        destinations: state.destinations.map((d) =>
          d.id === action.payload.id ? action.payload : d,
        ),
        ...staleCommute(),
      };

    case "REMOVE_DESTINATION":
      return {
        ...state,
        destinations: state.destinations.filter(
          (d) => d.id !== action.payload.id,
        ),
        ...staleCommute(),
      };

    case "SET_COST_SETTINGS":
      return {
        ...state,
        costSettings: { ...state.costSettings, ...action.payload },
        ...staleCommute(),
      };

    case "TOGGLE_MODE": {
      const has = state.modes.includes(action.payload.mode);
      const modes = has
        ? state.modes.filter((m) => m !== action.payload.mode)
        : [...state.modes, action.payload.mode];
      // Never allow an empty mode selection.
      return {
        ...state,
        modes: modes.length > 0 ? modes : state.modes,
        ...staleCommute(),
      };
    }

    case "SET_WEIGHTS":
      return {
        ...state,
        weights: { ...state.weights, ...action.payload },
      };

    case "COMMUTE_START":
      return { ...state, commuteStatus: "loading", commuteError: null };

    case "COMMUTE_SUCCESS":
      return {
        ...state,
        commute: action.payload,
        commuteStatus: "idle",
        commuteError: null,
      };

    case "COMMUTE_ERROR":
      return {
        ...state,
        commuteStatus: "error",
        commuteError: action.payload.message,
      };

    case "SELECT_APARTMENT":
      return { ...state, selectedApartmentId: action.payload.id };

    case "RESET":
      return { ...INITIAL_STATE, ...DEFAULT_DOCUMENT };

    default:
      return state;
  }
}

// ---------------------------------------------------------------------------
// Context
// ---------------------------------------------------------------------------

interface WorkspaceContextValue {
  state: WorkspaceState;
  dispatch: React.Dispatch<WorkspaceAction>;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

const STORAGE_KEY = "astd-nest:workspace:v1";

function loadDocument(): WorkspaceDocument | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<WorkspaceDocument>;
    // Merge with defaults so newly-added fields don't break older stored docs.
    return {
      ...DEFAULT_DOCUMENT,
      ...parsed,
      costSettings: { ...DEFAULT_DOCUMENT.costSettings, ...parsed.costSettings },
      weights: { ...DEFAULT_DOCUMENT.weights, ...parsed.weights },
    };
  } catch (err) {
    console.warn("WorkspaceStore: failed to load document", err);
    return null;
  }
}

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(workspaceReducer, INITIAL_STATE);

  // Hydrate from localStorage after mount (SSR-safe).
  useEffect(() => {
    const doc = loadDocument();
    if (doc) dispatch({ type: "HYDRATE", payload: doc });
  }, []);

  // Persist the document slice whenever it changes.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const doc: WorkspaceDocument = {
      apartments: state.apartments,
      destinations: state.destinations,
      costSettings: state.costSettings,
      modes: state.modes,
      weights: state.weights,
    };
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(doc));
    } catch (err) {
      console.warn("WorkspaceStore: failed to persist document", err);
    }
  }, [
    state.apartments,
    state.destinations,
    state.costSettings,
    state.modes,
    state.weights,
  ]);

  const value = useMemo(() => ({ state, dispatch }), [state]);

  return (
    <WorkspaceContext.Provider value={value}>
      {children}
    </WorkspaceContext.Provider>
  );
}

// ---------------------------------------------------------------------------
// Hooks
// ---------------------------------------------------------------------------

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error("useWorkspace must be used within a <WorkspaceProvider>");
  }
  return ctx;
}

/** Generate a stable id for new entities. */
export function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}
