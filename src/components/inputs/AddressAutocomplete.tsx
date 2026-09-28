"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { isMapsConfigured, loadPlacesLibrary } from "@/lib/google/maps-loader";
import type { GeocodeResponse, PlaceRef } from "@/lib/types";
import { Input } from "@/components/ui/primitives";

interface Suggestion {
  placeId: string;
  primary: string;
  secondary: string;
}

/**
 * Address input with live Google Places suggestions (new Places API).
 *
 * On selection it resolves the place to full coordinates via `/api/geocode`
 * (server-side, using the server key) and emits a `PlaceRef`. Falls back to a
 * plain geocode-on-enter when the browser maps key is not configured.
 */
export function AddressAutocomplete({
  onSelect,
  placeholder = "Search an address...",
  id,
}: {
  onSelect: (place: PlaceRef) => void;
  placeholder?: string;
  id?: string;
}) {
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sessionTokenRef = useRef<google.maps.places.AutocompleteSessionToken | null>(
    null,
  );
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mapsEnabled = isMapsConfigured();

  const fetchSuggestions = useCallback(async (input: string) => {
    if (!input.trim()) {
      setSuggestions([]);
      return;
    }
    try {
      const places = await loadPlacesLibrary();
      if (!sessionTokenRef.current) {
        sessionTokenRef.current = new places.AutocompleteSessionToken();
      }
      const { suggestions: results } =
        await places.AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input,
          sessionToken: sessionTokenRef.current,
        });
      const mapped: Suggestion[] = results
        .map((s) => s.placePrediction)
        .filter((p): p is google.maps.places.PlacePrediction => p !== null)
        .map((p) => ({
          placeId: p.placeId,
          primary: p.mainText?.text ?? p.text.text,
          secondary: p.secondaryText?.text ?? "",
        }));
      setSuggestions(mapped);
      setOpen(mapped.length > 0);
    } catch (err) {
      console.warn("Autocomplete failed", err);
      setSuggestions([]);
    }
  }, []);

  useEffect(() => {
    if (!mapsEnabled) return;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      void fetchSuggestions(query);
    }, 250);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query, fetchSuggestions, mapsEnabled]);

  const resolvePlace = useCallback(
    async (body: { placeId: string } | { query: string }) => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch("/api/geocode", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        if (!res.ok) {
          const data = (await res.json().catch(() => null)) as {
            error?: string;
          } | null;
          throw new Error(data?.error ?? `Request failed (${res.status})`);
        }
        const place = (await res.json()) as GeocodeResponse;
        onSelect(place);
        setQuery("");
        setSuggestions([]);
        setOpen(false);
        // End the billing session after a selection.
        sessionTokenRef.current = null;
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not resolve address");
      } finally {
        setLoading(false);
      }
    },
    [onSelect],
  );

  return (
    <div className="relative">
      <Input
        id={id}
        value={query}
        placeholder={placeholder}
        disabled={loading}
        onChange={(e) => setQuery(e.target.value)}
        onFocus={() => suggestions.length > 0 && setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            if (suggestions[0]) {
              void resolvePlace({ placeId: suggestions[0].placeId });
            } else if (query.trim()) {
              void resolvePlace({ query: query.trim() });
            }
          }
        }}
      />

      {open && suggestions.length > 0 && (
        <ul className="absolute z-20 mt-1.5 w-full overflow-hidden rounded-2xl bg-white shadow-lg ring-1 ring-stone-200">
          {suggestions.map((s) => (
            <li key={s.placeId}>
              <button
                type="button"
                className="flex w-full flex-col items-start gap-0.5 px-3.5 py-2.5 text-left text-sm hover:bg-cream-soft/70"
                // onMouseDown fires before input blur, so the click registers.
                onMouseDown={(e) => {
                  e.preventDefault();
                  void resolvePlace({ placeId: s.placeId });
                }}
              >
                <span className="font-medium text-stone-800">{s.primary}</span>
                {s.secondary && (
                  <span className="text-xs text-stone-500">{s.secondary}</span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}

      {loading && (
        <p className="mt-1.5 text-xs text-stone-500">Resolving address...</p>
      )}
      {error && <p className="mt-1.5 text-xs text-red-500">{error}</p>}
      {!mapsEnabled && !error && (
        <p className="mt-1.5 text-xs text-stone-400">
          Type a full address and press Enter (live suggestions need the maps
          key).
        </p>
      )}
    </div>
  );
}
