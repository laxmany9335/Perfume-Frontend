import { Router } from "express";
import {
  MAX_SAVED_ADDRESSES,
  findMatchingSavedAddress,
  saveAddressForUser,
} from "../lib/addresses.js";
import { ApiError, asyncHandler, notFound } from "../lib/http.js";
import { store } from "../lib/store.js";
import { savedAddressSchema, savedAddressUpdateSchema } from "../lib/validation.js";
import { requireAuth, type AuthedRequest } from "../middleware/auth.js";
import type { User } from "../types.js";

export const addressesRouter = Router();

function currentUser(req: AuthedRequest): User {
  const authUser = req.authUser;
  const user = authUser ? store.findUserById(authUser.id) : undefined;
  if (!user) throw new ApiError(401, "Account not found", "unauthorized");
  return user;
}

function addressPayload(user: User) {
  return { addresses: user.addresses ?? [], max: MAX_SAVED_ADDRESSES };
}

addressesRouter.get(
  "/addresses",
  requireAuth,
  asyncHandler((req, res) => {
    res.json(addressPayload(currentUser(req as AuthedRequest)));
  }),
);

addressesRouter.post(
  "/addresses",
  requireAuth,
  asyncHandler((req, res) => {
    const user = currentUser(req as AuthedRequest);
    const input = savedAddressSchema.parse(req.body);
    const addresses = user.addresses ?? [];
    const duplicate = findMatchingSavedAddress(addresses, input);
    if (!duplicate && addresses.length >= MAX_SAVED_ADDRESSES) {
      throw new ApiError(
        409,
        `You can save up to ${MAX_SAVED_ADDRESSES} addresses. Remove one before adding another.`,
        "address_limit_reached",
      );
    }
    const result = saveAddressForUser(user, input, {
      label: input.label,
      makeDefault: input.isDefault,
    });
    if (!result) {
      throw new ApiError(409, "Could not save this address", "address_limit_reached");
    }
    res.status(result.created ? 201 : 200).json({
      address: result.address,
      ...addressPayload(user),
    });
  }),
);

addressesRouter.patch(
  "/addresses/:id",
  requireAuth,
  asyncHandler((req, res) => {
    const user = currentUser(req as AuthedRequest);
    const id = req.params.id ?? "";
    const addresses = user.addresses ?? [];
    const address = addresses.find((entry) => entry.id === id);
    if (!address) throw notFound("Address not found");

    const input = savedAddressUpdateSchema.parse(req.body);
    Object.assign(address, input, { updatedAt: new Date().toISOString() });

    if (input.isDefault === true) {
      for (const entry of addresses) entry.isDefault = entry.id === address.id;
    }
    if (!addresses.some((entry) => entry.isDefault) && addresses.length > 0) {
      addresses[0]!.isDefault = true;
    }

    user.addresses = addresses;
    store.updateUser(user);
    res.json({ address, ...addressPayload(user) });
  }),
);

addressesRouter.delete(
  "/addresses/:id",
  requireAuth,
  asyncHandler((req, res) => {
    const user = currentUser(req as AuthedRequest);
    const id = req.params.id ?? "";
    const addresses = user.addresses ?? [];
    const index = addresses.findIndex((entry) => entry.id === id);
    if (index === -1) throw notFound("Address not found");

    const [removed] = addresses.splice(index, 1);
    if (removed?.isDefault && addresses.length > 0) {
      addresses[0]!.isDefault = true;
    }

    user.addresses = addresses;
    store.updateUser(user);
    res.json(addressPayload(user));
  }),
);
