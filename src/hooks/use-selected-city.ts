"use client";

import { useCallback, useSyncExternalStore } from "react";
import { ALL_UAE, isLocationId, type LocationId } from "@/lib/emirates";

const STORAGE_KEY = "smartbasket-city";
const CHANGE_EVENT = "smartbasket-city-change";

function readStoredCity(): LocationId {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return value && isLocationId(value) ? value : ALL_UAE;
  } catch {
    return ALL_UAE;
  }
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/**
 * Shared city choice for the header location selector and the UAE city
 * selector on the homepage. Stored in the browser only.
 */
export function useSelectedCity(): [LocationId, (city: LocationId) => void] {
  const city = useSyncExternalStore(subscribe, readStoredCity, () => ALL_UAE);

  const setCity = useCallback((next: LocationId) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // The selection still works for this page when storage is blocked.
    }
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }, []);

  return [city, setCity];
}
