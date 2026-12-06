import { randomUUID } from "node:crypto";
import { store } from "./store.js";
import type { SavedAddress, ShippingAddress, User } from "../types.js";
import type { SavedAddressInput } from "./validation.js";

export const MAX_SAVED_ADDRESSES = 3;

function normalizeText(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

function coordinateDistanceMeters(
  a: Pick<ShippingAddress, "latitude" | "longitude">,
  b: Pick<ShippingAddress, "latitude" | "longitude">,
): number | null {
  if (
    typeof a.latitude !== "number" ||
    typeof a.longitude !== "number" ||
    typeof b.latitude !== "number" ||
    typeof b.longitude !== "number"
  ) {
    return null;
  }
  const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
  const earthRadius = 6_371_000;
  const dLat = toRadians(b.latitude - a.latitude);
  const dLon = toRadians(b.longitude - a.longitude);
  const lat1 = toRadians(a.latitude);
  const lat2 = toRadians(b.latitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * earthRadius * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function findMatchingSavedAddress(
  addresses: SavedAddress[],
  input: ShippingAddress,
): SavedAddress | undefined {
  return addresses.find((address) => {
    const sameStreet =
      normalizeText(address.line1) === normalizeText(input.line1) &&
      normalizeText(address.postalCode) === normalizeText(input.postalCode);
    if (sameStreet) return true;
    const distance = coordinateDistanceMeters(address, input);
    return distance !== null && distance < 40;
  });
}

export interface SaveAddressResult {
  address: SavedAddress;
  created: boolean;
}

export function saveAddressForUser(
  user: User,
  input: SavedAddressInput,
  options: { label?: string; makeDefault?: boolean } = {},
): SaveAddressResult | null {
  const addresses = user.addresses ?? [];
  const match = findMatchingSavedAddress(addresses, input);
  const now = new Date().toISOString();

  if (match) {
    match.label = options.label ?? input.label ?? match.label;
    match.fullName = input.fullName;
    match.phone = input.phone || match.phone;
    match.line1 = input.line1;
    match.line2 = input.line2;
    match.city = input.city;
    match.region = input.region;
    match.postalCode = input.postalCode;
    match.country = input.country;
    if (input.latitude !== undefined) match.latitude = input.latitude;
    if (input.longitude !== undefined) match.longitude = input.longitude;
    match.updatedAt = now;

    const makeDefault =
      options.makeDefault || input.isDefault || !addresses.some((a) => a.isDefault);
    if (makeDefault) {
      for (const address of addresses) address.isDefault = address.id === match.id;
    }

    user.addresses = addresses;
    store.updateUser(user);
    return { address: match, created: false };
  }

  if (addresses.length >= MAX_SAVED_ADDRESSES) return null;

  const address: SavedAddress = {
    id: randomUUID(),
    label: options.label ?? input.label ?? "Home",
    fullName: input.fullName,
    line1: input.line1,
    line2: input.line2,
    city: input.city,
    region: input.region,
    postalCode: input.postalCode,
    country: input.country,
    createdAt: now,
    updatedAt: now,
  };
  if (input.phone) address.phone = input.phone;
  if (input.latitude !== undefined) address.latitude = input.latitude;
  if (input.longitude !== undefined) address.longitude = input.longitude;

  const makeDefault =
    options.makeDefault || input.isDefault || !addresses.some((entry) => entry.isDefault);
  if (makeDefault) {
    for (const entry of addresses) entry.isDefault = false;
  }
  address.isDefault = makeDefault || addresses.length === 0;

  user.addresses = [...addresses, address];
  store.updateUser(user);
  return { address, created: true };
}
