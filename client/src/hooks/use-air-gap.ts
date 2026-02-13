import { useState, useEffect, useCallback } from "react";

const STORAGE_KEY = "localforge-air-gap-mode";

export function useAirGapMode(): {
  isAirGapped: boolean;
  setAirGapped: (value: boolean) => void;
} {
  const [isAirGapped, setIsAirGapped] = useState(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored === "true";
  });

  useEffect(() => {
    const handler = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        setIsAirGapped(e.newValue === "true");
      }
    };
    window.addEventListener("storage", handler);
    return () => window.removeEventListener("storage", handler);
  }, []);

  const setAirGapped = useCallback((value: boolean) => {
    localStorage.setItem(STORAGE_KEY, String(value));
    setIsAirGapped(value);
    window.dispatchEvent(new StorageEvent("storage", { key: STORAGE_KEY, newValue: String(value) }));
  }, []);

  return { isAirGapped, setAirGapped };
}

export function isAirGapEnabled(): boolean {
  return localStorage.getItem(STORAGE_KEY) === "true";
}
