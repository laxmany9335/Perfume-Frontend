import { ApiError } from "./http.js";
import type { BottleSize, StoredOrderItem, Territory } from "../types.js";

export const DISCOVERY_SET_SKU = "discovery-set";
export const DISCOVERY_SET_PRICE_CENTS = 14500;
export const FREE_SHIPPING_THRESHOLD_CENTS = 18000;
export const STANDARD_SHIPPING_CENTS = 1500;

export interface OrderItemInput {
  slug: string;
  size: BottleSize;
  quantity: number;
}

export interface PricedCart {
  items: StoredOrderItem[];
  subtotalCents: number;
  shippingCents: number;
  totalCents: number;
}

export function formatPrice(cents: number): string {
  const rupees = cents / 100;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: Number.isInteger(rupees) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(rupees);
}

function unitPriceForSize(territory: Territory, size: BottleSize): number {
  if (size === "100ml") return territory.price_100ml_cents;
  if (size === "5ml") return territory.price_sample_cents;
  return territory.price_50ml_cents;
}

export function priceCart(inputItems: OrderItemInput[], territories: Territory[]): PricedCart {
  const territoryMap = new Map(territories.map((territory) => [territory.slug, territory]));
  const verifiedItems: StoredOrderItem[] = [];
  let subtotalCents = 0;

  for (const item of inputItems) {
    if (item.slug === DISCOVERY_SET_SKU && item.size === "5x5ml") {
      subtotalCents += DISCOVERY_SET_PRICE_CENTS * item.quantity;
      verifiedItems.push({
        slug: DISCOVERY_SET_SKU,
        name: "Complete Atlas Discovery Set",
        size: "5 × 5ml",
        quantity: item.quantity,
        unitPriceCents: DISCOVERY_SET_PRICE_CENTS,
      });
      continue;
    }

    const territory = territoryMap.get(item.slug);
    if (!territory) {
      throw new ApiError(400, `Unknown territory: ${item.slug}`, "unknown_territory");
    }

    if (item.size === "5x5ml") {
      throw new ApiError(400, `Size 5x5ml is only available for the discovery set`, "invalid_size");
    }

    const unitPriceCents = unitPriceForSize(territory, item.size);
    subtotalCents += unitPriceCents * item.quantity;
    verifiedItems.push({
      slug: territory.slug,
      name: territory.name,
      size: item.size,
      quantity: item.quantity,
      unitPriceCents,
    });
  }

  const shippingCents =
    subtotalCents >= FREE_SHIPPING_THRESHOLD_CENTS ? 0 : STANDARD_SHIPPING_CENTS;

  return {
    items: verifiedItems,
    subtotalCents,
    shippingCents,
    totalCents: subtotalCents + shippingCents,
  };
}
