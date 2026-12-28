"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCartStore } from "@/stores/cart-store";

interface AddToCartButtonProps {
  productId: string;
  nameEn: string;
  nameAr: string;
  addLabel: string;
  addedLabel: string;
  addAriaLabel: string;
  className?: string;
  supermarketName?: string | null;
  branchName?: string | null;
  price?: number | null;
  unit?: string | null;
  productQuantity?: number | null;
}

/** Adds one sample product to the temporary browser cart. */
export function AddToCartButton({
  productId,
  nameEn,
  nameAr,
  addLabel,
  addedLabel,
  addAriaLabel,
  className,
  supermarketName,
  branchName,
  price,
  unit,
  productQuantity,
}: AddToCartButtonProps) {
  const addItem = useCartStore((state) => state.addItem);
  const [added, setAdded] = useState(false);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    };
  }, []);

  function handleClick() {
    addItem({
      productId,
      nameEn,
      nameAr,
      supermarketName: supermarketName ?? null,
      branchName: branchName ?? null,
      price: price ?? null,
      unit: unit ?? null,
      productQuantity: productQuantity ?? null,
    });
    setAdded(true);
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setAdded(false), 1200);
  }

  return (
    <Button
      type="button"
      variant={added ? "secondary" : "outline"}
      size="sm"
      className={className}
      aria-label={added ? addedLabel : addAriaLabel}
      onClick={handleClick}
    >
      {added ? (
        <Check aria-hidden="true" className="size-4" />
      ) : (
        <Plus aria-hidden="true" className="size-4" />
      )}
      <span>{added ? addedLabel : addLabel}</span>
    </Button>
  );
}
