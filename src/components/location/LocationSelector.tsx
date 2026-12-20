"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import { Crosshair, Home, Loader2, MapPin, Search } from "lucide-react";

const LocationPickerMap = dynamic(
  () => import("@/components/map/LocationPickerMap"),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-52 items-center justify-center rounded-xl border border-[#263C56] bg-[#0B1F36] text-xs text-[#A5B4C8]">
        Loading interactive map...
      </div>
    ),
  }
);

interface NominatimResult {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
  address?: {
    suburb?: string;
    neighbourhood?: string;
    city_district?: string;
    city?: string;
    town?: string;
    postcode?: string;
    road?: string;
    house_number?: string;
  };
}

interface LocationSelectorProps {
  ward: string;
  onWardChange: (value: string) => void;
  wardLabel?: string;
  knownWards?: string[];
  address?: string;
  onAddressChange?: (value: string) => void;
  showAddressAndMap?: boolean;
  lat?: number | null;
  lng?: number | null;
  onCoordinatesChange?: (lat: number, lng: number) => void;
}

export function LocationSelector({
  ward,
  onWardChange,
  wardLabel = "Locality / Ward",
  knownWards = [],
  address = "",
  onAddressChange,
  showAddressAndMap = false,
  lat = null,
  lng = null,
  onCoordinatesChange,
}: LocationSelectorProps) {
  const [wardSuggestions, setWardSuggestions] = useState<string[]>([]);
  const [showWardDropdown, setShowWardDropdown] = useState(false);
  const [mapSearchQuery, setMapSearchQuery] = useState("");
  const [searchingMap, setSearchingMap] = useState(false);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);

  async function handleWardInput(val: string) {
    onWardChange(val);
    const localMatches = knownWards.filter((w) =>
      w.toLowerCase().includes(val.toLowerCase())
    );
    setWardSuggestions(localMatches);
    setShowWardDropdown(true);

    if (val.trim().length >= 3) {
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=4&q=${encodeURIComponent(
            val.trim()
          )}`
        );
        if (res.ok) {
          const data = (await res.json()) as NominatimResult[];
          const remoteNames = data.map((item) => {
            const a = item.address;
            const part =
              a?.suburb ||
              a?.neighbourhood ||
              a?.city_district ||
              a?.city ||
              a?.town;
            return part
              ? `${part}${a?.postcode ? ` (${a.postcode})` : ""}`
              : item.display_name.split(",").slice(0, 2).join(", ");
          });
          setWardSuggestions(
            Array.from(new Set([...localMatches, ...remoteNames])).slice(0, 6)
          );
        }
      } catch {
        // Fallback to local matches + manual entry
      }
    }
  }

  async function reverseGeocode(latitude: number, longitude: number) {
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&addressdetails=1&lat=${latitude}&lon=${longitude}`
      );
      if (!res.ok) return;
      const data = (await res.json()) as NominatimResult;
      if (data.display_name && onAddressChange) {
        onAddressChange(data.display_name);
      }
      if (!ward.trim() && data.address) {
        const detectedWard =
          data.address.suburb ||
          data.address.neighbourhood ||
          data.address.city_district ||
          data.address.city;
        if (detectedWard) onWardChange(detectedWard);
      }
    } catch {
      // Allow manual correction
    }
  }

  async function handleMapSearch() {
    if (!mapSearchQuery.trim()) return;
    setSearchingMap(true);
    setGeoError(null);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=1&q=${encodeURIComponent(
          mapSearchQuery.trim()
        )}`
      );
      if (res.ok) {
        const data = (await res.json()) as NominatimResult[];
        if (data.length > 0) {
          const pickedLat = Number(parseFloat(data[0].lat).toFixed(6));
          const pickedLng = Number(parseFloat(data[0].lon).toFixed(6));
          onCoordinatesChange?.(pickedLat, pickedLng);
          onAddressChange?.(data[0].display_name);
        } else {
          setGeoError("Location not found. Try a nearby landmark or pin on the map.");
        }
      }
    } catch {
      setGeoError("Search unavailable. You can still pin the map or type manually.");
    } finally {
      setSearchingMap(false);
    }
  }

  async function applyCoordinates(pickedLat: number, pickedLng: number) {
    onCoordinatesChange?.(pickedLat, pickedLng);
    await reverseGeocode(pickedLat, pickedLng);
  }

  async function fallbackToNetworkLocation(reason: string) {
    try {
      const res = await fetch("https://ipwho.is/");
      if (res.ok) {
        const data = (await res.json()) as {
          success?: boolean;
          latitude?: number;
          longitude?: number;
        };
        if (
          data.success !== false &&
          typeof data.latitude === "number" &&
          typeof data.longitude === "number"
        ) {
          const pickedLat = Number(data.latitude.toFixed(6));
          const pickedLng = Number(data.longitude.toFixed(6));
          // Center map only — do NOT overwrite address/ward with inaccurate IP-level location
          onCoordinatesChange?.(pickedLat, pickedLng);
          setGeoError(
            `${reason} Allow Location in your browser (and Windows Location Services) for exact GPS, or search your street/PIN code above and tap the map.`
          );
          return;
        }
      }
    } catch {
      // ignore network fallback failure
    }
    setGeoError(`${reason} Please search above or tap the map to pin your location.`);
  }

  function handleUseCurrentLocation() {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setLocating(true);
      setGeoError(null);
      void fallbackToNetworkLocation("Browser geolocation is unavailable.").finally(
        () => setLocating(false)
      );
      return;
    }

    if (typeof window !== "undefined" && !window.isSecureContext) {
      setLocating(true);
      setGeoError(null);
      void fallbackToNetworkLocation(
        "GPS requires HTTPS or localhost."
      ).finally(() => setLocating(false));
      return;
    }

    setLocating(true);
    setGeoError(null);

    const onSuccess = async (pos: GeolocationPosition) => {
      const pickedLat = Number(pos.coords.latitude.toFixed(6));
      const pickedLng = Number(pos.coords.longitude.toFixed(6));
      await applyCoordinates(pickedLat, pickedLng);
      setLocating(false);
    };

    navigator.geolocation.getCurrentPosition(
      onSuccess,
      (err) => {
        // Retry with lower accuracy if high-accuracy GPS timed out or was unavailable
        if (err.code === err.TIMEOUT || err.code === err.POSITION_UNAVAILABLE) {
          navigator.geolocation.getCurrentPosition(
            onSuccess,
            () => {
              void fallbackToNetworkLocation(
                "Precise GPS is unavailable on this device."
              ).finally(() => setLocating(false));
            },
            { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 }
          );
          return;
        }

        const reason =
          err.code === err.PERMISSION_DENIED
            ? "Location permission was denied in your browser."
            : "Could not read device location.";
        void fallbackToNetworkLocation(reason).finally(() => setLocating(false));
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 }
    );
  }

  return (
    <div className="space-y-4">
      {/* Locality / Ward Searchable Input */}
      <div className="relative">
        <label
          htmlFor="ward-autocomplete"
          className="mb-1.5 block text-sm font-medium text-[#F5F8FF]"
        >
          {wardLabel} <span className="text-red-400">*</span>
        </label>
        <div className="relative">
          <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A5B4C8]" />
          <input
            id="ward-autocomplete"
            type="text"
            placeholder="Search locality, ward, area, or landmark..."
            value={ward}
            onChange={(e) => handleWardInput(e.target.value)}
            onFocus={() => {
              if (knownWards.length > 0 && wardSuggestions.length === 0) {
                setWardSuggestions(knownWards.slice(0, 6));
              }
              setShowWardDropdown(true);
            }}
            onBlur={() => setTimeout(() => setShowWardDropdown(false), 180)}
            required
            className="h-11 w-full rounded-xl border border-[#263C56] bg-[#0B1F36] pl-10 pr-3.5 text-sm text-[#F5F8FF] placeholder:text-[#A5B4C8]/65 transition-colors hover:border-[#3D8BFF]/60 focus:border-[#3D8BFF] focus:outline-none focus:ring-2 focus:ring-[#3D8BFF]/25"
          />
        </div>
        {showWardDropdown && wardSuggestions.length > 0 && (
          <ul className="absolute z-20 mt-1 max-h-44 w-full overflow-auto rounded-xl border border-[#263C56] bg-[#152C48] py-1 shadow-2xl">
            {wardSuggestions.map((item) => (
              <li key={item}>
                <button
                  type="button"
                  onMouseDown={() => {
                    onWardChange(item);
                    setShowWardDropdown(false);
                  }}
                  className="flex min-h-[40px] w-full items-center gap-2 px-3.5 py-2 text-left text-xs text-[#F5F8FF] hover:bg-[#10243D] cursor-pointer"
                >
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-[#63D8E8]" />
                  <span className="truncate">{item}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {showAddressAndMap && onAddressChange && (
        <div className="space-y-3 rounded-xl border border-[#263C56] bg-[#0B1F36]/80 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#F5F8FF]">
              Pin Exact Location on Map
            </span>
            <button
              type="button"
              onClick={handleUseCurrentLocation}
              disabled={locating}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#263C56] bg-[#10243D] px-2.5 py-1 text-xs font-medium text-[#63D8E8] hover:border-[#3D8BFF]/50 hover:bg-[#152C48] disabled:opacity-60 cursor-pointer"
            >
              {locating ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Crosshair className="h-3.5 w-3.5 text-[#13B8A6]" />
              )}
              Use Current Location
            </button>
          </div>

          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#A5B4C8]" />
              <input
                type="text"
                placeholder="Search street, landmark, or PIN code..."
                value={mapSearchQuery}
                onChange={(e) => setMapSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleMapSearch();
                  }
                }}
                className="h-10 w-full rounded-lg border border-[#263C56] bg-[#10243D] pl-8 pr-3 text-xs text-[#F5F8FF] placeholder:text-[#A5B4C8]/65 focus:border-[#3D8BFF] focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={handleMapSearch}
              disabled={searchingMap}
              className="min-h-[40px] shrink-0 rounded-lg bg-gradient-to-r from-[#1769FF] to-[#13B8A6] px-3.5 text-xs font-medium text-[#F5F8FF] hover:brightness-110 disabled:opacity-60 cursor-pointer"
            >
              {searchingMap ? "..." : "Find"}
            </button>
          </div>

          {geoError && (
            <p className="text-[11px] font-medium text-red-400">{geoError}</p>
          )}

          <LocationPickerMap
            lat={lat}
            lng={lng}
            heightClass="h-44"
            onSelectLocation={async (pickedLat, pickedLng) => {
              onCoordinatesChange?.(pickedLat, pickedLng);
              await reverseGeocode(pickedLat, pickedLng);
            }}
          />

          {lat !== null && lng !== null && (
            <p className="text-[11px] text-[#A5B4C8]">
              Pinned coordinates:{" "}
              <span className="font-mono text-[#63D8E8]">
                {lat}, {lng}
              </span>
            </p>
          )}

          <div>
            <label
              htmlFor="street-address"
              className="mb-1.5 block text-sm font-medium text-[#F5F8FF]"
            >
              Exact Location / Street Address{" "}
              <span className="text-red-400">*</span>
            </label>
            <div className="relative">
              <Home className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A5B4C8]" />
              <input
                id="street-address"
                type="text"
                placeholder="House number, street, area, landmark, PIN code"
                value={address}
                onChange={(e) => onAddressChange(e.target.value)}
                required
                className="h-11 w-full rounded-xl border border-[#263C56] bg-[#10243D] pl-10 pr-3.5 text-sm text-[#F5F8FF] placeholder:text-[#A5B4C8]/65 transition-colors hover:border-[#3D8BFF]/60 focus:border-[#3D8BFF] focus:outline-none focus:ring-2 focus:ring-[#3D8BFF]/25"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
