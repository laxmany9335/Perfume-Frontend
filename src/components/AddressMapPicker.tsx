/// <reference types="google.maps" />
import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, LocateFixed, MapPin, Search } from "lucide-react";

export interface PickedLocation {
  latitude: number;
  longitude: number;
  line1?: string;
  line2?: string;
  city?: string;
  region?: string;
  postalCode?: string;
  country?: string;
}

interface AddressMapPickerProps {
  latitude?: number | undefined;
  longitude?: number | undefined;
  onChange: (location: PickedLocation) => void;
}

interface AddressComponent {
  long_name: string;
  short_name: string;
  types: string[];
}

const INDIA_CENTER = { lat: 22.9734, lng: 78.6569 };
const MAPS_CALLBACK = "__gopGoogleMapsReady";

interface GoogleMapsNamespace {
  maps: typeof google.maps;
}

declare global {
  interface Window {
    google?: GoogleMapsNamespace;
    [MAPS_CALLBACK]?: () => void;
    gm_authFailure?: () => void;
  }
}

let loaderPromise: Promise<GoogleMapsNamespace> | null = null;

function googleMapsApiKey(): string {
  const raw = import.meta.env["VITE_GOOGLE_MAPS_API_KEY"] as string | undefined;
  return raw?.trim() ?? "";
}

function loadGoogleMaps(apiKey: string): Promise<GoogleMapsNamespace> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Google Maps is unavailable during server rendering."));
  }
  if (window.google?.maps) return Promise.resolve(window.google);
  if (loaderPromise) return loaderPromise;

  loaderPromise = new Promise<GoogleMapsNamespace>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[data-gop-google-maps="true"]',
    );
    if (existing) {
      existing.addEventListener("load", () => {
        if (window.google?.maps) resolve(window.google);
        else reject(new Error("Google Maps did not initialise."));
      });
      existing.addEventListener("error", () => reject(new Error("Could not load Google Maps.")));
      return;
    }

    const callbackName = MAPS_CALLBACK;
    window[callbackName] = () => {
      if (window.google?.maps) resolve(window.google);
      else reject(new Error("Google Maps did not initialise."));
    };

    const script = document.createElement("script");
    const params = new URLSearchParams({
      key: apiKey,
      libraries: "places",
      loading: "async",
      callback: callbackName,
    });
    script.src = `https://maps.googleapis.com/maps/api/js?${params.toString()}`;
    script.async = true;
    script.defer = true;
    script.dataset["gopGoogleMaps"] = "true";
    script.onerror = () => reject(new Error("Could not load Google Maps."));
    document.head.appendChild(script);
  });

  return loaderPromise;
}

function component(address: AddressComponent[] | undefined, type: string): string {
  const match = address?.find((entry) => entry.types.includes(type));
  return match?.long_name?.trim() ?? "";
}

type AddressParts = Pick<
  PickedLocation,
  "line1" | "line2" | "city" | "region" | "postalCode" | "country"
>;

function formatComponents(address: AddressComponent[] | undefined): AddressParts | null {
  if (!address || address.length === 0) return null;
  const streetNumber = component(address, "street_number");
  const route = component(address, "route");
  const line1 = [streetNumber, route].filter(Boolean).join(" ");
  const line2 = [component(address, "subpremise"), component(address, "neighborhood")]
    .filter(Boolean)
    .join(", ");
  const city =
    component(address, "locality") ||
    component(address, "postal_town") ||
    component(address, "administrative_area_level_2") ||
    component(address, "sublocality_level_1");
  const region = component(address, "administrative_area_level_1");
  const postalCode = component(address, "postal_code");
  const country = component(address, "country");

  const result: AddressParts = {};
  if (line1) result.line1 = line1;
  if (line2) result.line2 = line2;
  if (city) result.city = city;
  if (region) result.region = region;
  if (postalCode) result.postalCode = postalCode;
  if (country) result.country = country;
  return result;
}

export function AddressMapPicker({ latitude, longitude, onChange }: AddressMapPickerProps) {
  const apiKey = googleMapsApiKey();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const markerRef = useRef<google.maps.Marker | null>(null);
  const geocoderRef = useRef<google.maps.Geocoder | null>(null);
  const onChangeRef = useRef(onChange);
  const initialPointRef = useRef<[number, number] | null>(
    typeof latitude === "number" && typeof longitude === "number" ? [latitude, longitude] : null,
  );

  const [query, setQuery] = useState("");
  const [locating, setLocating] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [selectedLabel, setSelectedLabel] = useState("");

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const applyCoordinates = useCallback(async (lat: number, lng: number, fillFields = true) => {
    const map = mapRef.current;
    const marker = markerRef.current;
    marker?.setPosition({ lat, lng });
    map?.setCenter({ lat, lng });
    if (map && (map.getZoom() ?? 0) < 15) map.setZoom(16);

    if (!fillFields) return;
    const geocoder = geocoderRef.current;
    if (!geocoder) {
      setSelectedLabel(`Pinned at ${lat.toFixed(5)}, ${lng.toFixed(5)}`);
      onChangeRef.current({ latitude: lat, longitude: lng });
      return;
    }

    const place = await new Promise<google.maps.GeocoderResult | null>((resolve) => {
      geocoder.geocode({ location: { lat, lng } }, (results, status) => {
        if (status === google.maps.GeocoderStatus.OK && results?.[0]) resolve(results[0]);
        else resolve(null);
      });
    });

    if (!place) {
      setSelectedLabel(`Pinned at ${lat.toFixed(5)}, ${lng.toFixed(5)}`);
      onChangeRef.current({ latitude: lat, longitude: lng });
      return;
    }

    const parsed = formatComponents(place.address_components as AddressComponent[] | undefined);
    const next: PickedLocation = {
      ...(parsed ?? {}),
      latitude: lat,
      longitude: lng,
    };
    setSelectedLabel(place.formatted_address || `Pinned at ${lat.toFixed(5)}, ${lng.toFixed(5)}`);
    onChangeRef.current(next);
  }, []);

  useEffect(() => {
    if (!apiKey) return;
    let cancelled = false;

    window.gm_authFailure = () => {
      setError("Google Maps could not authenticate. Check the API key restrictions.");
    };

    void (async () => {
      try {
        const maps = await loadGoogleMaps(apiKey);
        if (cancelled || !containerRef.current || mapRef.current) return;

        const start = initialPointRef.current
          ? { lat: initialPointRef.current[0], lng: initialPointRef.current[1] }
          : INDIA_CENTER;

        const map = new maps.maps.Map(containerRef.current, {
          center: start,
          zoom: initialPointRef.current ? 16 : 4,
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: false,
          clickableIcons: false,
        });

        const marker = new maps.maps.Marker({
          map,
          position: start,
          draggable: true,
          icon: {
            path: maps.maps.SymbolPath.CIRCLE,
            scale: 10,
            fillColor: "#2E221D",
            fillOpacity: 1,
            strokeColor: "#FAF7F0",
            strokeWeight: 3,
          },
        });

        geocoderRef.current = new maps.maps.Geocoder();

        marker.addListener("dragend", () => {
          const point = marker.getPosition();
          if (point) void applyCoordinates(point.lat(), point.lng());
        });
        map.addListener("click", (event: google.maps.MapMouseEvent) => {
          const point = event.latLng;
          if (point) void applyCoordinates(point.lat(), point.lng());
        });

        const input = searchInputRef.current;
        if (input) {
          try {
            const places = await maps.maps.importLibrary("places");
            const autocomplete = new places.Autocomplete(input, {
              fields: ["address_components", "geometry", "formatted_address", "name"],
            });
            autocomplete.addListener("place_changed", () => {
              const place = autocomplete.getPlace();
              const location = place.geometry?.location;
              if (!location) {
                setError("Choose a location from the Google suggestions.");
                return;
              }
              const parsed = formatComponents(
                place.address_components as AddressComponent[] | undefined,
              );
              const lat = location.lat();
              const lng = location.lng();
              marker.setPosition({ lat, lng });
              map.setCenter({ lat, lng });
              map.setZoom(16);
              setSelectedLabel(
                place.formatted_address ||
                  place.name ||
                  `Pinned at ${lat.toFixed(5)}, ${lng.toFixed(5)}`,
              );
              setQuery(place.formatted_address || place.name || input.value);
              setError("");
              onChangeRef.current({
                ...(parsed ?? {}),
                latitude: lat,
                longitude: lng,
              });
            });
          } catch {
            setError("Google Places search is not enabled for this API key.");
          }
        }

        mapRef.current = map;
        markerRef.current = marker;
        setReady(true);
        window.setTimeout(() => maps.maps.event.trigger(map, "resize"), 120);

        if (initialPointRef.current) {
          void applyCoordinates(initialPointRef.current[0], initialPointRef.current[1]);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load Google Maps.");
        }
      }
    })();

    return () => {
      cancelled = true;
      mapRef.current = null;
      markerRef.current = null;
      geocoderRef.current = null;
    };
  }, [apiKey, applyCoordinates]);

  useEffect(() => {
    if (typeof latitude !== "number" || typeof longitude !== "number") return;
    const marker = markerRef.current;
    const map = mapRef.current;
    if (!marker || !map) return;
    const current = marker.getPosition();
    if (
      current &&
      Math.abs(current.lat() - latitude) < 1e-7 &&
      Math.abs(current.lng() - longitude) < 1e-7
    ) {
      return;
    }
    marker.setPosition({ lat: latitude, lng: longitude });
    map.setCenter({ lat: latitude, lng: longitude });
    if ((map.getZoom() ?? 0) < 15) map.setZoom(16);
  }, [latitude, longitude]);

  function useCurrentLocation() {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setError("Location access is not available in this browser.");
      return;
    }
    setLocating(true);
    setError("");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false);
        void applyCoordinates(position.coords.latitude, position.coords.longitude);
      },
      (geoError) => {
        setLocating(false);
        setError(
          geoError.code === geoError.PERMISSION_DENIED
            ? "Location permission was denied. Search for your address instead."
            : "Could not read your location. Search for your address instead.",
        );
      },
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 60_000 },
    );
  }

  if (!apiKey) {
    return (
      <div className="border border-dashed border-stone bg-canvas px-4 py-5">
        <p className="mono-label flex items-center gap-2 text-ink/70">
          <MapPin className="size-4 text-brass" aria-hidden="true" />
          Google Maps is not configured
        </p>
        <p className="mt-2 text-[13px] leading-relaxed text-ink/60">
          Add <span className="font-mono text-[12px] text-ink">VITE_GOOGLE_MAPS_API_KEY</span> to
          enable address search and the map pin. You can still enter the address fields above.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink/45"
            aria-hidden="true"
          />
          <input
            ref={searchInputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search area, street, landmark, or PIN code"
            className="h-12 w-full rounded-lg border border-ink/15 bg-canvas pl-10 pr-4 font-sans text-[15px] text-ink placeholder:text-ink/40 transition-colors duration-200 hover:border-ink/25 focus:border-brass focus:outline-none focus:ring-2 focus:ring-brass/15"
            aria-label="Search for a delivery location with Google Maps"
            autoComplete="off"
          />
        </div>
        <button
          type="button"
          onClick={useCurrentLocation}
          disabled={locating}
          className="inline-flex h-12 items-center justify-center gap-2 rounded-md border border-ink px-5 font-mono text-[11px] uppercase tracking-[0.08em] text-ink transition-colors hover:bg-ink hover:text-canvas disabled:opacity-50"
        >
          {locating ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <LocateFixed className="size-4" />
          )}
          Use my location
        </button>
      </div>

      <div className="relative z-0 overflow-hidden border border-stone">
        <div ref={containerRef} className="h-[300px] w-full bg-stone" />
        {!ready && !error && (
          <div className="absolute inset-0 flex items-center justify-center bg-stone/80">
            <Loader2 className="size-5 animate-spin text-ink/60" aria-hidden="true" />
          </div>
        )}
      </div>

      <p className="font-mono text-[11px] leading-relaxed text-ink/55">
        Search with Google Maps, tap the map, or drag the pin to set the exact delivery point.
      </p>
      {selectedLabel && <p className="text-[13px] leading-snug text-ink/70">{selectedLabel}</p>}
      {typeof latitude === "number" && typeof longitude === "number" && (
        <p className="font-mono text-[11px] text-ink/45">
          {latitude.toFixed(5)}, {longitude.toFixed(5)}
        </p>
      )}
      {error && (
        <p role="alert" className="font-mono text-[11px] text-sale">
          {error}
        </p>
      )}
    </div>
  );
}
