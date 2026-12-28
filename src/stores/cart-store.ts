"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { CartItem } from "@/types";

const CART_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export const MAX_CART_LINES = 100;
export const MAX_CART_QUANTITY = 999;

/** Keeps cart quantities whole and inside the database limit (1 to 999). */
export function clampQuantity(quantity: number): number {
  if (!Number.isFinite(quantity)) return 1;
  return Math.min(MAX_CART_QUANTITY, Math.max(1, Math.trunc(quantity)));
}

interface CartState {
  items: CartItem[];
  expiresAt: number | null;
  addItem: (item: Omit<CartItem, "quantity" | "addedAt">, quantity?: number) => void;
  removeItem: (productId: string, supermarketName?: string | null) => void;
  setQuantity: (productId: string, quantity: number, supermarketName?: string | null) => void;
  clear: () => void;
  isExpired: () => boolean;
  touch: () => void;
}

function now(): number {
  return Date.now();
}

function isLineMatch(item: CartItem, productId: string, supermarketName?: string | null): boolean {
  if (item.productId !== productId) return false;
  if (supermarketName === undefined) return true;
  return (item.supermarketName ?? null) === (supermarketName ?? null);
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      expiresAt: null,
      addItem: (item, quantity = 1) =>
        set((state) => {
          const amount = clampQuantity(quantity);
          const existing = state.items.find((entry) =>
            isLineMatch(entry, item.productId, item.supermarketName),
          );

          const expiresAt = now() + CART_TTL_MS;

          if (existing) {
            return {
              items: state.items.map((entry) =>
                isLineMatch(entry, item.productId, item.supermarketName)
                  ? {
                      ...entry,
                      quantity: clampQuantity(entry.quantity + amount),
                      addedAt: new Date().toISOString(),
                    }
                  : entry,
              ),
              expiresAt,
            };
          }

          if (state.items.length >= MAX_CART_LINES) return state;

          return {
            items: [
              ...state.items,
              { ...item, quantity: amount, addedAt: new Date().toISOString() },
            ],
            expiresAt,
          };
        }),
      removeItem: (productId, supermarketName) =>
        set((state) => ({
          items: state.items.filter(
            (entry) => !isLineMatch(entry, productId, supermarketName),
          ),
          expiresAt: state.items.length > 1 ? state.expiresAt : null,
        })),
      setQuantity: (productId, quantity, supermarketName) =>
        set((state) => {
          if (!Number.isFinite(quantity) || quantity <= 0) {
            return {
              items: state.items.filter(
                (entry) => !isLineMatch(entry, productId, supermarketName),
              ),
              expiresAt: state.expiresAt,
            };
          }
          return {
            items: state.items.map((entry) =>
              isLineMatch(entry, productId, supermarketName)
                ? { ...entry, quantity: clampQuantity(quantity) }
                : entry,
            ),
            expiresAt: now() + CART_TTL_MS,
          };
        }),
      clear: () => set({ items: [], expiresAt: null }),
      isExpired: () => {
        const exp = get().expiresAt;
        return exp !== null && exp < now();
      },
      touch: () => set({ expiresAt: now() + CART_TTL_MS }),
    }),
    {
      name: "smartbasket-cart",
      version: 2,
      storage: createJSONStorage(() => localStorage),
      onRehydrateStorage: () => (state) => {
        if (!state) return;
        if (state.expiresAt && state.expiresAt < Date.now()) {
          state.items = [];
          state.expiresAt = null;
        }
      },
    },
  ),
);

export function selectCartCount(state: { items: CartItem[] }): number {
  return state.items.reduce((total, item) => total + item.quantity, 0);
}

export function selectCartLines(state: { items: CartItem[] }): number {
  return state.items.length;
}

export function groupCartByStore(items: CartItem[]): Map<string, CartItem[]> {
  const map = new Map<string, CartItem[]>();
  for (const item of items) {
    const key = item.supermarketName?.trim() || "Unknown store";
    const list = map.get(key) ?? [];
    list.push(item);
    map.set(key, list);
  }
  return map;
}

export function encodeCart(items: CartItem[]): string {
  try {
    return btoa(encodeURIComponent(JSON.stringify(items)));
  } catch {
    return "";
  }
}

function cleanText(value: unknown, maxLength: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, maxLength) : null;
}

/**
 * Decodes a shared cart link and sanitises every field. Bad rows are dropped,
 * quantities are clamped, and the list size is capped.
 */
export function decodeCart(value: string): CartItem[] {
  try {
    const parsed = JSON.parse(decodeURIComponent(atob(value)));
    if (!Array.isArray(parsed)) return [];
    const items: CartItem[] = [];
    for (const entry of parsed) {
      if (!entry || typeof entry !== "object") continue;
      const record = entry as Record<string, unknown>;
      if (typeof record.productId !== "string" || !record.productId.trim()) {
        continue;
      }
      const price =
        typeof record.price === "number" &&
        Number.isFinite(record.price) &&
        record.price >= 0 &&
        record.price <= 1_000_000
          ? record.price
          : null;
      const productQuantity =
        typeof record.productQuantity === "number" &&
        Number.isFinite(record.productQuantity) &&
        record.productQuantity > 0 &&
        record.productQuantity <= 1_000_000
          ? record.productQuantity
          : null;
      items.push({
        productId: record.productId.trim().slice(0, 120),
        nameEn: cleanText(record.nameEn, 200) ?? "",
        nameAr: cleanText(record.nameAr, 200) ?? "",
        quantity: clampQuantity(
          typeof record.quantity === "number" ? record.quantity : 1,
        ),
        addedAt: cleanText(record.addedAt, 40) ?? new Date().toISOString(),
        supermarketName: cleanText(record.supermarketName, 160),
        branchName: cleanText(record.branchName, 160),
        price,
        unit: cleanText(record.unit, 30),
        productQuantity,
      });
      if (items.length >= MAX_CART_LINES) break;
    }
    return items;
  } catch {
    return [];
  }
}
