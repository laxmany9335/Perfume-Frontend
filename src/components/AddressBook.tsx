import { useEffect, useState } from "react";
import { Check, Pencil, Plus, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  createSavedAddress,
  deleteSavedAddress,
  updateSavedAddress,
  type SavedAddress,
  type SavedAddressInput,
} from "@/lib/commerce";
import { AddressMapPicker, type PickedLocation } from "@/components/AddressMapPicker";
import { EditorialButton, EditorialInput } from "@/components/EditorialPrimitives";

export const MAX_SAVED_ADDRESSES = 3;

interface AddressBookProps {
  addresses: SavedAddress[];
  defaultName?: string;
  onChanged?: () => void | Promise<void>;
  selectedAddressId?: string;
  onSelect?: (address: SavedAddress) => void;
}

interface AddressForm {
  label: string;
  fullName: string;
  phone: string;
  line1: string;
  line2: string;
  city: string;
  region: string;
  postalCode: string;
  country: string;
  latitude?: number | undefined;
  longitude?: number | undefined;
}

function emptyForm(defaultName = ""): AddressForm {
  return {
    label: "Home",
    fullName: defaultName,
    phone: "",
    line1: "",
    line2: "",
    city: "",
    region: "",
    postalCode: "",
    country: "India",
    latitude: undefined,
    longitude: undefined,
  };
}

function toForm(address: SavedAddress): AddressForm {
  return {
    label: address.label,
    fullName: address.fullName,
    phone: address.phone ?? "",
    line1: address.line1,
    line2: address.line2,
    city: address.city,
    region: address.region,
    postalCode: address.postalCode,
    country: address.country,
    latitude: address.latitude,
    longitude: address.longitude,
  };
}

export function AddressBook({
  addresses,
  defaultName = "",
  onChanged,
  selectedAddressId,
  onSelect,
}: AddressBookProps) {
  const [items, setItems] = useState<SavedAddress[]>(addresses);
  const [editing, setEditing] = useState<SavedAddress | "new" | null>(null);
  const [form, setForm] = useState<AddressForm>(() => emptyForm(defaultName));
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    setItems(addresses);
  }, [addresses]);

  function setField<K extends keyof AddressForm>(key: K, value: AddressForm[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setError("");
  }

  function openNew() {
    setEditing("new");
    setForm(emptyForm(defaultName));
    setError("");
  }

  function openEdit(address: SavedAddress) {
    setEditing(address);
    setForm(toForm(address));
    setError("");
  }

  function closeForm() {
    setEditing(null);
    setError("");
  }

  function applyPickedLocation(location: PickedLocation) {
    setForm((prev) => ({
      ...prev,
      latitude: location.latitude,
      longitude: location.longitude,
      ...(location.line1 ? { line1: location.line1 } : {}),
      ...(location.line2 ? { line2: location.line2 } : {}),
      ...(location.city ? { city: location.city } : {}),
      ...(location.region ? { region: location.region } : {}),
      ...(location.postalCode ? { postalCode: location.postalCode } : {}),
      ...(location.country ? { country: location.country } : {}),
    }));
    setError("");
  }

  function buildInput(): SavedAddressInput | null {
    if (form.fullName.trim().length < 2) {
      setError("Enter the recipient's full name.");
      return null;
    }
    if (form.line1.trim().length < 3) {
      setError("Enter a street address.");
      return null;
    }
    if (form.city.trim().length < 2) {
      setError("Enter a city.");
      return null;
    }
    if (form.region.trim().length < 2) {
      setError("Enter a state or region.");
      return null;
    }
    if (form.postalCode.trim().length < 3) {
      setError("Enter a PIN or postal code.");
      return null;
    }
    if (form.country.trim().length < 2) {
      setError("Enter a country.");
      return null;
    }
    return {
      label: form.label.trim() || "Home",
      fullName: form.fullName.trim(),
      phone: form.phone.trim(),
      line1: form.line1.trim(),
      line2: form.line2.trim(),
      city: form.city.trim(),
      region: form.region.trim(),
      postalCode: form.postalCode.trim(),
      country: form.country.trim(),
      ...(typeof form.latitude === "number" ? { latitude: form.latitude } : {}),
      ...(typeof form.longitude === "number" ? { longitude: form.longitude } : {}),
    };
  }

  async function handleSave() {
    const input = buildInput();
    if (!input) return;
    setSaving(true);
    setError("");
    try {
      const result =
        editing === "new" || editing === null
          ? await createSavedAddress({ ...input, isDefault: items.length === 0 })
          : await updateSavedAddress(editing.id, input);
      setItems(result.addresses);
      setEditing(null);
      toast.success(editing === "new" || editing === null ? "Address saved." : "Address updated.");
      onSelect?.(result.address);
      await onChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save this address.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(address: SavedAddress) {
    if (!window.confirm(`Remove the ${address.label} address?`)) return;
    setBusyId(address.id);
    setError("");
    try {
      const result = await deleteSavedAddress(address.id);
      setItems(result.addresses);
      if (editing !== "new" && editing?.id === address.id) setEditing(null);
      toast.success("Address removed.");
      await onChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove this address.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleMakeDefault(address: SavedAddress) {
    setBusyId(address.id);
    setError("");
    try {
      const result = await updateSavedAddress(address.id, { isDefault: true });
      setItems(result.addresses);
      toast.success("Default delivery address updated.");
      await onChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update the default address.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-stone pb-5">
        <div>
          <p className="mono-label text-brass">Your saved addresses</p>
          <p className="mt-1 text-[13px] text-ink/55">
            {items.length} of {MAX_SAVED_ADDRESSES} delivery locations saved
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          disabled={items.length >= MAX_SAVED_ADDRESSES || editing !== null}
          className="inline-flex h-10 items-center gap-2 rounded-md bg-ink px-4 font-mono text-[11px] uppercase tracking-[0.08em] text-canvas transition-colors hover:bg-olive disabled:opacity-40"
        >
          <Plus className="size-3.5" aria-hidden="true" />
          Add address
        </button>
      </div>

      {error && !editing && (
        <p role="alert" className="mono-label mt-3 text-ink">
          {error}
        </p>
      )}

      {items.length === 0 && editing === null ? (
        <div className="mt-5 border border-dashed border-stone bg-canvas p-6">
          <p className="font-display text-[24px] text-ink">Add your first delivery address.</p>
          <p className="mt-2 text-[14px] leading-relaxed text-ink/65">
            Use Google Maps to search, pin, and save the exact delivery point.
          </p>
        </div>
      ) : (
        <ul className="mt-5 grid gap-4">
          {items.map((address) => (
            <li
              key={address.id}
              className={`relative border p-5 transition-colors duration-200 sm:p-6 ${
                selectedAddressId === address.id
                  ? "border-olive bg-canvas shadow-[inset_4px_0_0_var(--olive)]"
                  : "border-stone bg-canvas-alt hover:border-ink"
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="mono-label text-brass">{address.label}</p>
                    {selectedAddressId === address.id && (
                      <span className="border border-olive bg-olive px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em] text-canvas">
                        Delivering here
                      </span>
                    )}
                    {address.isDefault && (
                      <span className="border border-brass px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em] text-brass">
                        Default
                      </span>
                    )}
                  </div>
                  <p className="mt-1 font-display text-[20px] text-ink">{address.fullName}</p>
                  <p className="mt-1 text-[14px] leading-relaxed text-ink/70">
                    {address.line1}
                    {address.line2 ? `, ${address.line2}` : ""}
                    <br />
                    {address.city}, {address.region} {address.postalCode}
                    <br />
                    {address.country}
                  </p>
                  {address.phone && <p className="mono-label mt-1 text-ink/55">{address.phone}</p>}
                  {typeof address.latitude === "number" &&
                    typeof address.longitude === "number" && (
                      <p className="mono-label mt-1 text-ink/40">
                        Pinned {address.latitude.toFixed(4)}, {address.longitude.toFixed(4)}
                      </p>
                    )}
                </div>
                <div className="flex flex-wrap gap-2 sm:justify-end">
                  {onSelect && (
                    <button
                      type="button"
                      onClick={() => onSelect(address)}
                      aria-pressed={selectedAddressId === address.id}
                      className={`inline-flex h-10 items-center gap-1.5 border px-4 font-mono text-[10px] uppercase tracking-[0.08em] transition-colors ${
                        selectedAddressId === address.id
                          ? "border-olive bg-olive text-canvas"
                          : "border-ink bg-ink text-canvas hover:bg-olive"
                      }`}
                    >
                      <Check className="size-3" aria-hidden="true" />
                      {selectedAddressId === address.id ? "Selected" : "Deliver here"}
                    </button>
                  )}
                  {!address.isDefault && (
                    <button
                      type="button"
                      onClick={() => void handleMakeDefault(address)}
                      disabled={busyId === address.id}
                      className="inline-flex h-9 items-center gap-1.5 border border-stone px-3 font-mono text-[10px] uppercase tracking-[0.08em] text-ink/70 transition-colors hover:border-ink hover:text-ink disabled:opacity-40"
                    >
                      <Star className="size-3" aria-hidden="true" />
                      Make default
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openEdit(address)}
                    disabled={editing !== null}
                    className="inline-flex h-9 items-center gap-1.5 border border-stone px-3 font-mono text-[10px] uppercase tracking-[0.08em] text-ink/70 transition-colors hover:border-ink hover:text-ink disabled:opacity-40"
                  >
                    <Pencil className="size-3" aria-hidden="true" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(address)}
                    disabled={busyId === address.id}
                    className="inline-flex h-9 items-center gap-1.5 border border-stone px-3 font-mono text-[10px] uppercase tracking-[0.08em] text-ink/70 transition-colors hover:border-ink hover:text-ink disabled:opacity-40"
                  >
                    <Trash2 className="size-3" aria-hidden="true" />
                    Remove
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {editing !== null && (
        <div className="mt-5 border border-stone bg-canvas p-5">
          <div className="flex items-center justify-between gap-3">
            <p className="mono-label text-brass">
              {editing === "new" ? "New address" : "Edit address"}
            </p>
            <button
              type="button"
              onClick={closeForm}
              className="font-mono text-[10px] uppercase tracking-[0.08em] text-ink/55 underline underline-offset-4 hover:text-ink"
            >
              Cancel
            </button>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <EditorialInput
              id="address-label"
              label="Label (Home, Work)"
              value={form.label}
              onChange={(event) => setField("label", event.target.value)}
            />
            <EditorialInput
              id="address-name"
              label="Recipient Name"
              value={form.fullName}
              onChange={(event) => setField("fullName", event.target.value)}
              autoComplete="name"
            />
            <EditorialInput
              id="address-phone"
              label="Phone (Optional)"
              value={form.phone}
              onChange={(event) => setField("phone", event.target.value)}
              autoComplete="tel"
            />
            <EditorialInput
              id="address-line1"
              label="Address Line 1"
              value={form.line1}
              onChange={(event) => setField("line1", event.target.value)}
              autoComplete="address-line1"
            />
            <EditorialInput
              id="address-line2"
              label="Address Line 2 (Optional)"
              value={form.line2}
              onChange={(event) => setField("line2", event.target.value)}
              autoComplete="address-line2"
            />
            <EditorialInput
              id="address-city"
              label="City"
              value={form.city}
              onChange={(event) => setField("city", event.target.value)}
              autoComplete="address-level2"
            />
            <EditorialInput
              id="address-region"
              label="State / Region"
              value={form.region}
              onChange={(event) => setField("region", event.target.value)}
              autoComplete="address-level1"
            />
            <EditorialInput
              id="address-postal"
              label="PIN / Postal Code"
              value={form.postalCode}
              onChange={(event) => setField("postalCode", event.target.value)}
              autoComplete="postal-code"
            />
            <EditorialInput
              id="address-country"
              label="Country"
              value={form.country}
              onChange={(event) => setField("country", event.target.value)}
              autoComplete="country-name"
            />
          </div>

          <div className="mt-5">
            <p className="mono-label mb-2 text-ink/60">Pin delivery location</p>
            <AddressMapPicker
              latitude={form.latitude}
              longitude={form.longitude}
              onChange={applyPickedLocation}
            />
          </div>

          {error && (
            <p role="alert" className="mono-label mt-4 text-ink">
              {error}
            </p>
          )}

          <div className="mt-5 flex flex-wrap gap-2">
            <EditorialButton onClick={() => void handleSave()} disabled={saving}>
              {saving ? "Saving..." : "Save address"}
            </EditorialButton>
            <EditorialButton variant="secondary" onClick={closeForm} disabled={saving}>
              Cancel
            </EditorialButton>
          </div>
        </div>
      )}
    </div>
  );
}
