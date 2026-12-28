import { NextResponse } from "next/server";
import { z } from "zod";

import { optimizeCart } from "@/features/optimization/services/cart-optimization-service";
import type { CartItem } from "@/types";

const itemSchema = z.object({
  productId: z.string().min(1).max(120),
  nameEn: z.string().max(200),
  nameAr: z.string().max(200),
  quantity: z.number().int().positive().max(999),
  supermarketName: z.string().max(160).nullable().optional(),
  branchName: z.string().max(160).nullable().optional(),
  price: z.number().finite().min(0).max(1_000_000).nullable().optional(),
  unit: z.string().max(30).nullable().optional(),
  productQuantity: z.number().finite().positive().max(1_000_000).nullable().optional(),
});

const bodySchema = z.object({
  items: z.array(itemSchema).max(100),
  maxStores: z.number().int().positive().max(10).optional(),
  preferredSupermarketIds: z.array(z.string().max(120)).max(20).optional(),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  }

  const items = parsed.data.items as CartItem[];
  const result = optimizeCart({
    items,
    maxStores: parsed.data.maxStores,
    preferredSupermarketIds: parsed.data.preferredSupermarketIds,
  });

  return NextResponse.json(result, {
    headers: { "Cache-Control": "no-store" },
  });
}