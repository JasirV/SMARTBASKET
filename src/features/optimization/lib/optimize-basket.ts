import type {
  BasketCartItem,
  BasketLine,
  BasketOption,
  BasketStoreGroup,
  OptimizationConstraints,
  OptimizationResult,
  OptimizationStrategy,
  PriceOption,
} from "../types";

const DEFAULT_MAX_STORES = 3;

function nowIso(value?: string): number {
  const parsed = value ? Date.parse(value) : Date.now();
  return Number.isFinite(parsed) ? parsed : Date.now();
}

function isOfferValid(option: PriceOption, nowMs: number): boolean {
  if (!option.available) return false;
  if (option.validFrom) {
    const from = Date.parse(option.validFrom);
    if (Number.isFinite(from) && nowMs < from) return false;
  }
  if (option.validTo) {
    const to = Date.parse(option.validTo);
    if (Number.isFinite(to) && nowMs > to) return false;
  }
  return true;
}

function validOptions(
  productId: string,
  allOptions: PriceOption[],
  nowMs: number,
): PriceOption[] {
  return allOptions
    .filter((option) => option.productId === productId)
    .filter((option) => isOfferValid(option, nowMs));
}

function chooseCheapest(options: PriceOption[]): PriceOption {
  return [...options].sort((a, b) => {
    if (a.price !== b.price) return a.price - b.price;
    if (a.isOffer !== b.isOffer) return a.isOffer ? -1 : 1;
    const aTime = a.lastUpdated ? Date.parse(a.lastUpdated) : 0;
    const bTime = b.lastUpdated ? Date.parse(b.lastUpdated) : 0;
    if (aTime !== bTime) return bTime - aTime;
    return a.supermarketName.localeCompare(b.supermarketName);
  })[0];
}

function combinations<T>(items: T[], size: number): T[][] {
  if (size <= 0) return [[]];
  if (items.length < size) return [];
  const result: T[][] = [];
  function visit(start: number, chosen: T[]) {
    if (chosen.length === size) {
      result.push([...chosen]);
      return;
    }
    for (let i = start; i < items.length; i += 1) {
      chosen.push(items[i]);
      visit(i + 1, chosen);
      chosen.pop();
    }
  }
  visit(0, []);
  return result;
}

function groupLines(lines: BasketLine[]): BasketStoreGroup[] {
  const map = new Map<string, BasketStoreGroup>();
  for (const line of lines) {
    const key = `${line.chosen.supermarketId}:${line.chosen.branchId ?? "chain"}`;
    const existing = map.get(key);
    if (existing) {
      existing.items.push(line);
      existing.subtotal += line.lineTotal;
      existing.total = existing.subtotal + existing.travelCost;
    } else {
      const travelCost = 0;
      map.set(key, {
        supermarketId: line.chosen.supermarketId,
        supermarketName: line.chosen.supermarketName,
        branchId: line.chosen.branchId,
        branchName: line.chosen.branchName,
        items: [line],
        subtotal: line.lineTotal,
        travelCost,
        total: line.lineTotal,
      });
    }
  }
  return [...map.values()].sort((a, b) =>
    a.supermarketName.localeCompare(b.supermarketName),
  );
}

function evaluateSubset(
  selectedStoreIds: string[],
  items: BasketCartItem[],
  optionsByProduct: Record<string, PriceOption[]>,
  constraints: OptimizationConstraints,
  nowMs: number,
  travelCostByStore: Record<string, number>,
): BasketOption | null {
  const selectedSet = new Set(selectedStoreIds);
  const lines: BasketLine[] = [];
  const missing: string[] = [];
  let productCost = 0;
  const visitedStores = new Set<string>();

  for (const item of items) {
    const options = validOptions(item.productId, optionsByProduct[item.productId] ?? [], nowMs)
      .filter((option) => selectedSet.has(option.supermarketId));
    if (options.length === 0) {
      missing.push(item.productId);
      continue;
    }
    const chosen = chooseCheapest(options);
    const lineTotal = chosen.price * item.quantity;
    lines.push({
      productId: item.productId,
      nameEn: item.nameEn,
      nameAr: item.nameAr,
      quantity: item.quantity,
      unit: item.unit ?? null,
      productQuantity: item.productQuantity ?? null,
      chosen,
      lineTotal,
    });
    productCost += lineTotal;
    visitedStores.add(chosen.supermarketId);
  }

  // Ignore redundant supersets; a smaller store set will represent the same basket.
  if (visitedStores.size !== selectedSet.size) return null;
  if (visitedStores.size > (constraints.maxStores ?? DEFAULT_MAX_STORES)) return null;

  const storeGroups = groupLines(lines);
  for (const group of storeGroups) {
    group.travelCost = travelCostByStore[group.supermarketId] ?? 0;
    group.total = group.subtotal + group.travelCost;
  }
  const travelCost = storeGroups.reduce((sum, group) => sum + group.travelCost, 0);
  const totalCost = productCost + travelCost;

  const timestamps = lines
    .map((line) => line.chosen.lastUpdated)
    .filter((value): value is string => Boolean(value))
    .map((value) => Date.parse(value))
    .filter(Number.isFinite);
  const priceTimestamp =
    timestamps.length > 0
      ? new Date(Math.max(...timestamps)).toISOString()
      : null;

  return {
    id: `${[...visitedStores].sort().join("+")}`,
    strategy: "cheapest_basket",
    label: "Cheapest basket",
    isComplete: missing.length === 0,
    storeCount: visitedStores.size,
    totalCost,
    travelCost,
    missingProductIds: missing,
    stores: storeGroups,
    items: lines,
    priceTimestamp,
    savingsVsSingleStore: null,
    notes: [],
  };
}

function scoreOption(option: BasketOption): number {
  // Lower is better.
  if (option.isComplete) return option.totalCost * 1000 + option.storeCount;
  return 1_000_000_000 + option.missingProductIds.length * 1000 + option.totalCost;
}

function bestOption(options: BasketOption[]): BasketOption | null {
  if (options.length === 0) return null;
  return [...options].sort((a, b) => scoreOption(a) - scoreOption(b))[0];
}

function runEnumeration(
  items: BasketCartItem[],
  optionsByProduct: Record<string, PriceOption[]>,
  constraints: OptimizationConstraints,
  allowedStoreIds?: string[],
): BasketOption[] {
  const nowMs = nowIso(constraints.now);
  const travelCostByStore = constraints.travelCostByStore ?? {};
  const maxStores = Math.max(1, constraints.maxStores ?? DEFAULT_MAX_STORES);

  const sourceOptions = allowedStoreIds
    ? allowedStoreIds.map((id) => ({ supermarketId: id }))
    : Object.values(optionsByProduct).flat();
  const storeUniverse = Array.from(
    new Set(sourceOptions.map((option) => option.supermarketId)),
  );

  const candidates: BasketOption[] = [];
  const bestByStoreCount = new Map<number, BasketOption>();

  for (let size = 1; size <= Math.min(maxStores, storeUniverse.length); size += 1) {
    for (const subset of combinations(storeUniverse, size)) {
      const option = evaluateSubset(
        subset,
        items,
        optionsByProduct,
        { ...constraints, maxStores },
        nowMs,
        travelCostByStore,
      );
      if (!option) continue;
      candidates.push(option);
      const previous = bestByStoreCount.get(option.storeCount);
      if (!previous || scoreOption(option) < scoreOption(previous)) {
        bestByStoreCount.set(option.storeCount, option);
      }
    }
  }

  // Keep one best option per store count, which keeps the result small and deterministic.
  return [...bestByStoreCount.values()];
}

function cloneWithStrategy(
  option: BasketOption | null,
  strategy: OptimizationStrategy,
  label: string,
): BasketOption | null {
  if (!option) return null;
  return {
    ...option,
    strategy,
    label,
    id: `${strategy}:${option.id}`,
  };
}

function preferredStoreIds(constraints: OptimizationConstraints): string[] {
  return constraints.preferredSupermarketIds ?? [];
}

export function optimizeBasket(
  items: BasketCartItem[],
  optionsByProduct: Record<string, PriceOption[]>,
  constraints: OptimizationConstraints = { maxStores: DEFAULT_MAX_STORES },
): OptimizationResult {
  const maxStores = Math.max(1, constraints.maxStores ?? DEFAULT_MAX_STORES);
  const normalizedConstraints = { ...constraints, maxStores };

  if (items.length === 0) {
    return {
      recommendedId: null,
      options: [],
      baselineSingleStoreTotal: null,
      limitations: [
        "The basket is empty, so no optimization was run.",
      ],
    };
  }

  const allOptions = runEnumeration(items, optionsByProduct, normalizedConstraints);

  if (allOptions.length === 0) {
    allOptions.push({
      id: "no-available-prices",
      strategy: "cheapest_basket",
      label: "No available prices",
      isComplete: false,
      storeCount: 0,
      totalCost: 0,
      travelCost: 0,
      missingProductIds: items.map((item) => item.productId),
      stores: [],
      items: [],
      priceTimestamp: null,
      savingsVsSingleStore: null,
      notes: ["No valid prices were available for the requested products."],
    });
  }
  const singleStoreOptions = runEnumeration(items, optionsByProduct, {
    ...normalizedConstraints,
    maxStores: 1,
  });
  const singleStore = bestOption(singleStoreOptions);
  const cheapest = bestOption(allOptions);

  const preferredIds = preferredStoreIds(normalizedConstraints);
  const preferredOptions =
    preferredIds.length > 0
      ? runEnumeration(items, optionsByProduct, normalizedConstraints, preferredIds)
      : [];
  const preferred = bestOption(preferredOptions);

  // Fewest stores: smallest store count with a complete basket, then lowest cost.
  const completeOptions = allOptions.filter((option) => option.isComplete);
  const fewestStoresCount =
    completeOptions.length > 0
      ? Math.min(...completeOptions.map((option) => option.storeCount))
      : allOptions.length > 0
        ? Math.min(...allOptions.map((option) => option.storeCount))
        : null;
  const fewestCandidates =
    fewestStoresCount === null
      ? []
      : allOptions.filter((option) => option.storeCount === fewestStoresCount);
  const fewest = bestOption(fewestCandidates);

  const baselineSingleStoreTotal = singleStore?.totalCost ?? null;

  const options: BasketOption[] = [];
  const cheapestOption = cloneWithStrategy(cheapest, "cheapest_basket", "Cheapest basket");
  const singleOption = cloneWithStrategy(singleStore, "single_store", "Single supermarket");
  const fewestOption = cloneWithStrategy(fewest, "fewest_stores", "Fewest supermarkets");
  const preferredOption = cloneWithStrategy(preferred, "preferred_stores", "Preferred supermarkets");

  if (cheapestOption) options.push(cheapestOption);
  if (singleOption && singleOption.id !== cheapestOption?.id) options.push(singleOption);
  if (fewestOption && !options.some((option) => option.id === fewestOption.id)) options.push(fewestOption);
  if (preferredOption && !options.some((option) => option.id === preferredOption.id)) options.push(preferredOption);

  // Savings compared with the best single-store basket.
  for (const option of options) {
    if (baselineSingleStoreTotal !== null) {
      option.savingsVsSingleStore = Math.max(0, baselineSingleStoreTotal - option.totalCost);
    }
  }

  const ranked = [...options].sort((a, b) => {
    if (a.isComplete !== b.isComplete) return a.isComplete ? -1 : 1;
    if (a.totalCost !== b.totalCost) return a.totalCost - b.totalCost;
    return a.storeCount - b.storeCount;
  });

  const recommended = ranked[0] ?? null;

  return {
    recommendedId: recommended?.id ?? null,
    options: ranked,
    baselineSingleStoreTotal,
    limitations: [
      "The MVP uses deterministic store-subset enumeration. It is exact for the selected store set and store limit, but it does not model travel routes, stock changes, or quantity discounts.",
      "Offers without validity dates are treated as valid. Expired offers are removed when validTo is present.",
      "Preferred-store results are only returned when preferred supermarket IDs are supplied.",
    ],
  };
}