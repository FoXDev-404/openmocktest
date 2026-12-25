'use client';

import { useEffect, useRef, useState } from 'react';

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Pausable countdown timer hook (WCAG 2.2 SC 2.2.2 / Techniques G4, G186).
 * Initializes paused on the client when `prefers-reduced-motion: reduce` is active
 * and clears its interval whenever paused.
 */
export function usePausableTimer(initialSeconds: number, resetSeconds = 60 * 60) {
  const [secondsLeft, setSecondsLeft] = useState(initialSeconds);
  const [paused, setPaused] = useState(false);
  const userToggledRef = useRef(false);

  useEffect(() => {
    if (!userToggledRef.current && prefersReducedMotion()) {
      setPaused(true);
    }
  }, []);

  useEffect(() => {
    if (paused) return;
    if (!userToggledRef.current && prefersReducedMotion()) return;
    const timer = setInterval(() => {
      setSecondsLeft((value) => (value > 0 ? value - 1 : resetSeconds));
    }, 1000);
    return () => clearInterval(timer);
  }, [paused, resetSeconds]);

  function togglePaused() {
    userToggledRef.current = true;
    setPaused((prev) => !prev);
  }

  return {
    secondsLeft,
    paused,
    setPaused: (next: boolean) => {
      userToggledRef.current = true;
      setPaused(next);
    },
    togglePaused,
  };
}
