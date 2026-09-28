"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { HouseIcon } from "@/components/ui/icons";
import { cx } from "@/components/ui/primitives";

/**
 * One-time animated splash overlay.
 *
 * Behavior:
 *  - Plays once per browser session (sessionStorage), so it appears on a fresh
 *    tab/visit but not on refreshes or reloads within the same session.
 *  - Stays up until the app is ready to interact (mount + first paint) AND a
 *    small minimum display time has elapsed, so it never flashes awkwardly on
 *    fast loads.
 *  - Purely presentational: it overlays the (already mounted) app and dissolves
 *    to reveal it. No app logic is touched.
 */

const SESSION_KEY = "astd-nest:splash-shown";
const MIN_DISPLAY_MS = 1000;
const DISSOLVE_MS = 550;

type Status = "play" | "dissolve" | "done";

export function SplashScreen() {
  // Start in "play" on both SSR and the first client render so the overlay
  // covers the app from the very first paint (no flash of app underneath).
  const [status, setStatus] = useState<Status>("play");
  const playingRef = useRef(false);
  const readyRef = useRef(false);
  const minElapsedRef = useRef(false);

  // Decide, before paint, whether to run at all this session.
  useLayoutEffect(() => {
    if (typeof window === "undefined") return;
    if (window.sessionStorage.getItem(SESSION_KEY)) {
      // Already shown this session — hide before the browser paints.
      setStatus("done");
      return;
    }
    window.sessionStorage.setItem(SESSION_KEY, "1");
    playingRef.current = true;
  }, []);

  // Gate the dissolve on (app ready) AND (minimum display elapsed).
  useEffect(() => {
    if (!playingRef.current) return;

    const maybeDissolve = () => {
      if (readyRef.current && minElapsedRef.current) {
        setStatus("dissolve");
      }
    };

    // "Ready" ~= app has hydrated and produced its first paint. By the time a
    // double rAF fires, the store's hydration effect has run and committed.
    const raf = requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        readyRef.current = true;
        maybeDissolve();
      }),
    );

    const timer = window.setTimeout(() => {
      minElapsedRef.current = true;
      maybeDissolve();
    }, MIN_DISPLAY_MS);

    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, []);

  // Remove from the tree once the dissolve transition completes.
  useEffect(() => {
    if (status !== "dissolve") return;
    const timer = window.setTimeout(() => setStatus("done"), DISSOLVE_MS);
    return () => window.clearTimeout(timer);
  }, [status]);

  if (status === "done") return null;

  return (
    <div
      className={cx("splash", status === "dissolve" && "splash--dissolve")}
      aria-hidden="true"
    >
      <div className="splash__stage">
        <div className="splash__text">
          <span className="splash__title">ASTD Nest</span>
          <span className="splash__tag">
            Find a home that fits your daily life
          </span>
        </div>
        <span className="splash__icon">
          <HouseIcon width={44} height={44} strokeWidth={1.6} />
        </span>
      </div>
    </div>
  );
}
