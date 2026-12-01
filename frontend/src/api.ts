import { useEffect, useState } from "react";

export interface Options {
  property_type: string[];
  sector: string[];
  bedrooms: number[];
  bathrooms: number[];
  balconies: string[];
  property_age: string[];
  furnishing: string[];
  luxury_category: string[];
  floor_category: string[];
  built_up_area: { min: number; max: number };
}

export interface Prediction {
  price_cr: number;
  low_cr: number;
  high_cr: number;
  range_level: number;
  test_coverage: number;
}

export interface Sector {
  sector: string;
  price: number;
  price_per_sqft: number;
  built_up_area: number;
  latitude: number;
  longitude: number;
  listings: number;
}

export interface WordCloudData {
  sector: string | null;
  words: { name: string; value: number }[];
}

export interface AreaPricePoint {
  built_up_area: number;
  price: number;
  bedRoom: number;
  sector: string;
}

export interface BhkCount {
  bedrooms: number;
  count: number;
}

export interface BhkPrice {
  bedrooms: number;
  count: number;
  low: number;
  q1: number;
  median: number;
  q3: number;
  high: number;
  outliers: number[];
}

export type PriceDistribution = Record<
  "house" | "flat",
  { bins: { start: number; end: number; density: number }[]; curve: [number, number][] }
>;

export interface Apartment {
  name: string;
  distance_km: number;
}

export async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);

  if (!response.ok) {
    const body = await response.json().catch(() => null);
    const detail = body?.detail;
    const message = Array.isArray(detail) ? detail.map((item) => item.msg).join(", ") : detail;
    throw new Error(message || `Request failed (${response.status})`);
  }

  return response.json();
}

/** Loads a URL, keeping the previous data on screen while the next one arrives. */
export function useApi<T>(url: string) {
  const [state, setState] = useState<{ data?: T; error?: string; loadedUrl?: string }>({});

  useEffect(() => {
    const controller = new AbortController();

    request<T>(url, { signal: controller.signal })
      .then((data) => setState({ data, loadedUrl: url }))
      .catch((error: Error) => {
        if (!controller.signal.aborted) setState({ error: error.message, loadedUrl: url });
      });

    return () => controller.abort();
  }, [url]);

  return { data: state.data, error: state.error, loading: state.loadedUrl !== url };
}
