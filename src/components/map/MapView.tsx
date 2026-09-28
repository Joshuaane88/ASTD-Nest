"use client";

import { useEffect, useRef, useState } from "react";
import { useWorkspace } from "@/lib/store/workspace-store";
import {
  isMapsConfigured,
  loadCoreLibrary,
  loadGeometryLibrary,
  loadMapsLibrary,
  loadMarkerLibrary,
} from "@/lib/google/maps-loader";
import type { TravelMode } from "@/lib/types";
import { EmptyState } from "@/components/ui/primitives";
import { MapIcon } from "@/components/ui/icons";

const MODE_COLORS: Record<TravelMode, string> = {
  DRIVE: "#2563eb",
  TRANSIT: "#0d9488",
  WALK: "#d97706",
  BICYCLE: "#7c3aed",
};

// Warm identity: terracotta for the selected apartment, teal for destinations.
const APARTMENT_SELECTED = "#c15f3c";
const APARTMENT_DEFAULT = "#a8988a";
const DESTINATION_COLOR = "#0d9488";

export function MapView() {
  const { state } = useWorkspace();
  const { apartments, destinations, commute, selectedApartmentId } = state;

  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const overlaysRef = useRef<Array<google.maps.Marker | google.maps.Polyline>>(
    [],
  );
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  const configured = isMapsConfigured();

  // Initialize the map once.
  useEffect(() => {
    if (!configured || !containerRef.current || mapRef.current) return;
    let cancelled = false;
    (async () => {
      try {
        const { Map } = await loadMapsLibrary();
        if (cancelled || !containerRef.current) return;
        mapRef.current = new Map(containerRef.current, {
          center: { lat: 40.7128, lng: -74.006 },
          zoom: 11,
          disableDefaultUI: true,
          zoomControl: true,
          clickableIcons: false,
        });
        setReady(true);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load map");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [configured]);

  // Redraw markers + routes whenever inputs change.
  useEffect(() => {
    if (!ready || !mapRef.current) return;
    let cancelled = false;

    (async () => {
      const [core, geometry, markerLib, maps] = await Promise.all([
        loadCoreLibrary(),
        loadGeometryLibrary(),
        loadMarkerLibrary(),
        loadMapsLibrary(),
      ]);
      const { LatLngBounds } = core;
      const { Marker } = markerLib;
      if (cancelled || !mapRef.current) return;

      // Clear previous overlays.
      for (const o of overlaysRef.current) o.setMap(null);
      overlaysRef.current = [];

      const bounds = new LatLngBounds();
      const map = mapRef.current;

      // Apartment markers.
      for (const a of apartments) {
        const isSelected = a.id === selectedApartmentId;
        const marker = new Marker({
          map,
          position: a.address.location,
          title: a.label,
          label: {
            text: a.label.slice(0, 2).toUpperCase(),
            color: "#ffffff",
            fontSize: "11px",
          },
          icon: {
            path: google.maps.SymbolPath.CIRCLE,
            scale: isSelected ? 11 : 8,
            fillColor: isSelected ? APARTMENT_SELECTED : APARTMENT_DEFAULT,
            fillOpacity: 1,
            strokeColor: "#ffffff",
            strokeWeight: 2,
          },
          zIndex: isSelected ? 1000 : 1,
        });
        overlaysRef.current.push(marker);
        bounds.extend(a.address.location);
      }

      // Destination markers.
      for (const d of destinations) {
        const marker = new Marker({
          map,
          position: d.address.location,
          title: d.label,
          icon: {
            path: google.maps.SymbolPath.CIRCLE,
            scale: 6,
            fillColor: DESTINATION_COLOR,
            fillOpacity: 1,
            strokeColor: "#ffffff",
            strokeWeight: 2,
          },
        });
        overlaysRef.current.push(marker);
        bounds.extend(d.address.location);
      }

      // Routes for the selected apartment (fastest OK mode per destination).
      if (commute && selectedApartmentId) {
        for (const d of destinations) {
          const cells = commute.cells.filter(
            (c) =>
              c.apartmentId === selectedApartmentId &&
              c.destinationId === d.id &&
              c.status === "OK" &&
              c.encodedPolyline &&
              c.durationSeconds !== null,
          );
          if (cells.length === 0) continue;
          const best = cells.reduce((a, b) =>
            (a.durationSeconds ?? Infinity) < (b.durationSeconds ?? Infinity)
              ? a
              : b,
          );
          const path = geometry.encoding.decodePath(
            best.encodedPolyline as string,
          );
          const polyline = new maps.Polyline({
            map,
            path,
            strokeColor: MODE_COLORS[best.mode],
            strokeOpacity: 0.85,
            strokeWeight: 4,
          });
          overlaysRef.current.push(polyline);
          for (const p of path) bounds.extend(p);
        }
      }

      if (!bounds.isEmpty()) {
        map.fitBounds(bounds, 64);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [ready, apartments, destinations, commute, selectedApartmentId]);

  if (!configured) {
    return (
      <EmptyState icon={<MapIcon className="h-6 w-6" />} title="Map is off">
        Add your maps browser key to <code>.env.local</code> to see routes on an
        interactive map.
      </EmptyState>
    );
  }

  return (
    <div className="relative">
      <div
        ref={containerRef}
        className="h-72 w-full overflow-hidden rounded-2xl bg-stone-100 lg:h-96"
      />
      {error && (
        <p className="absolute inset-x-0 bottom-2 mx-auto w-fit rounded-full bg-red-500 px-3 py-1 text-xs text-white shadow">
          {error}
        </p>
      )}
    </div>
  );
}
