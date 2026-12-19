"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  LocateFixed,
  Send,
  ThumbsUp,
  Upload,
} from "lucide-react";

const LocationPickerMap = dynamic(
  () => import("@/components/map/LocationPickerMap"),
  {
    ssr: false,
    loading: () => (
      <div className="h-56 w-full animate-pulse rounded-xl border border-slate-200 bg-slate-100" />
    ),
  }
);
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { useCivic } from "@/context/CivicContext";
import { CATEGORY_LABELS, IssueCategory } from "@/types/civic";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { Input, Textarea } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { uploadIssuePhoto, validateImageFile } from "@/lib/firebase/storage";

interface NearbyIssue {
  id: string;
  title: string;
  description: string;
  category: string;
  status: string;
  upvotes_count: number;
  photo_before_url: string;
  created_at: string;
  ward_name: string;
  distance_meters: number;
}

export default function ReportIssuePage() {
  const router = useRouter();
  const { issues, wards, submitIssue, toggleUpvote, addToast } = useCivic();

  const [category, setCategory] = useState<IssueCategory>("overflowing_bin");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [ward, setWard] = useState("");
  const effectiveWard = ward || wards[0] || "";
  const [address, setAddress] = useState("");
  const [landmark, setLandmark] = useState("");
  const [showReview, setShowReview] = useState(false);

  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(
    null
  );
  const [manualLat, setManualLat] = useState("");
  const [manualLng, setManualLng] = useState("");
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [nearbyDuplicates, setNearbyDuplicates] = useState<NearbyIssue[]>([]);
  const [supportingId, setSupportingId] = useState<string | null>(null);

  const handleUseCurrentLocation = () => {
    setLocationError(null);
    if (!navigator.geolocation) {
      setLocationError(
        "Geolocation is not supported by your browser. Please enter coordinates or landmark manually."
      );
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setCoords({ lat, lng });
        setManualLat(String(lat));
        setManualLng(String(lng));
        if (!address.trim()) {
          setAddress(`GPS Pin (${lat.toFixed(4)}, ${lng.toFixed(4)})`);
        }
        setLocating(false);
        addToast({
          title: "Location captured",
          description: `Coordinates: ${lat.toFixed(4)}, ${lng.toFixed(4)}`,
          variant: "success",
        });
      },
      (err) => {
        setLocating(false);
        setLocationError(
          err.message ||
            "Location permission denied. You can enter coordinates or a landmark manually."
        );
        addToast({
          title: "Location access failed",
          description: "Please enter a landmark or coordinates manually.",
          variant: "warning",
        });
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validationError = validateImageFile(file);
    if (validationError) {
      addToast({
        title: "Invalid image",
        description: validationError,
        variant: "error",
      });
      return;
    }

    setSelectedFile(file);
    setPhotoPreview(URL.createObjectURL(file));
    setUploadProgress(0);
  };

  const getResolvedCoords = (): { lat: number; lng: number } | null => {
    if (coords) return coords;
    const parsedLat = parseFloat(manualLat);
    const parsedLng = parseFloat(manualLng);
    if (!Number.isNaN(parsedLat) && !Number.isNaN(parsedLng)) {
      return { lat: parsedLat, lng: parsedLng };
    }
    return null;
  };

  const createNewIssue = async () => {
    const resolvedCoords = getResolvedCoords();
    if (!resolvedCoords && !landmark.trim()) {
      addToast({
        title: "Location required",
        description:
          "Please capture GPS coordinates or enter a landmark as fallback.",
        variant: "error",
      });
      return;
    }

    setSubmitting(true);
    try {
      let photoUrl = photoPreview || "";
      if (selectedFile) {
        setUploading(true);
        photoUrl = await uploadIssuePhoto(selectedFile, "before", (pct) =>
          setUploadProgress(pct)
        );
        setUploading(false);
      }

      submitIssue({
        title:
          title.trim() ||
          `${CATEGORY_LABELS[category]} near ${
            landmark.trim() || address.trim() || ward
          }`,
        description: description.trim(),
        category,
        ward,
        address: address.trim() || landmark.trim() || ward,
        landmark: landmark.trim() || undefined,
        latitude: resolvedCoords?.lat ?? 0,
        longitude: resolvedCoords?.lng ?? 0,
        beforePhotoUrl: photoUrl,
      });

      router.push("/resident");
    } catch (err) {
      setUploading(false);
      addToast({
        title: "Submission failed",
        description:
          err instanceof Error ? err.message : "Could not submit report.",
        variant: "error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!description.trim()) {
      addToast({
        title: "Description required",
        description: "Please enter a short description of the issue.",
        variant: "error",
      });
      return;
    }

    if (!selectedFile) {
      addToast({
        title: "Photo required",
        description: "Please upload or capture a photo of the issue.",
        variant: "error",
      });
      return;
    }

    const resolvedCoords = getResolvedCoords();
    if (!resolvedCoords && !landmark.trim()) {
      addToast({
        title: "Location required",
        description:
          "Please use GPS location or enter a landmark as a fallback.",
        variant: "error",
      });
      return;
    }

    // Check for nearby duplicate open issues (~100m) if coordinates are available
    if (resolvedCoords && nearbyDuplicates.length === 0) {
      const toRad = (d: number) => (d * Math.PI) / 180;
      const matches: NearbyIssue[] = issues
        .filter((i) => i.status !== "resolved" && i.category === category)
        .map((i) => {
          const R = 6371000;
          const dLat = toRad(i.latitude - resolvedCoords.lat);
          const dLon = toRad(i.longitude - resolvedCoords.lng);
          const a =
            Math.sin(dLat / 2) ** 2 +
            Math.cos(toRad(resolvedCoords.lat)) *
              Math.cos(toRad(i.latitude)) *
              Math.sin(dLon / 2) ** 2;
          const dist = 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
          return { issue: i, dist };
        })
        .filter(({ dist }) => dist <= 100)
        .map(({ issue: i, dist }) => ({
          id: i.id,
          title: i.title,
          description: i.description,
          category: i.category,
          status: i.status,
          upvotes_count: i.upvotes,
          photo_before_url: i.beforePhotoUrl,
          created_at: i.createdAt,
          ward_name: i.ward,
          distance_meters: Math.round(dist),
        }));

      if (matches.length > 0) {
        setNearbyDuplicates(matches);
        return;
      }
    }

    await createNewIssue();
  };

  const handleSupportExisting = async (issueId: string) => {
    setSupportingId(issueId);
    try {
      toggleUpvote(issueId);
      addToast({
        title: "Report supported!",
        description: "Your upvote has been added to the existing report.",
        variant: "success",
      });

      router.push("/resident");
    } catch (err) {
      addToast({
        title: "Could not support report",
        description:
          err instanceof Error ? err.message : "Please try again.",
        variant: "error",
      });
    } finally {
      setSupportingId(null);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <Navbar />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-slate-900">
            Report a Sanitation Issue
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Help keep your neighbourhood clean by submitting a photo, location,
            and description.
          </p>
        </div>

        {nearbyDuplicates.length > 0 && (
          <Card className="mb-6 border-amber-300 bg-amber-50/70">
            <CardHeader>
              <div className="flex items-start gap-3">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                <div>
                  <CardTitle className="text-base text-amber-950">
                    Nearby Open Report Found
                  </CardTitle>
                  <CardDescription className="text-amber-900">
                    Someone has already reported this issue. Would you like to
                    support the existing report?
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {nearbyDuplicates.map((dup) => (
                <div
                  key={dup.id}
                  className="flex flex-col justify-between gap-3 rounded-lg border border-amber-200 bg-white p-3 sm:flex-row sm:items-center"
                >
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-slate-900">
                      {dup.title}
                    </p>
                    <p className="text-xs text-slate-600 line-clamp-2">
                      {dup.description}
                    </p>
                    <p className="text-xs text-slate-500">
                      {Math.round(dup.distance_meters)}m away •{" "}
                      {dup.upvotes_count} upvotes • Status:{" "}
                      {dup.status.replace("_", " ")}
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    disabled={supportingId === dup.id}
                    onClick={() => handleSupportExisting(dup.id)}
                    className="shrink-0"
                  >
                    <ThumbsUp className="mr-1.5 h-3.5 w-3.5" />
                    {supportingId === dup.id
                      ? "Supporting..."
                      : "Support Existing (+1)"}
                  </Button>
                </div>
              ))}
              <div className="flex justify-end pt-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={submitting}
                  onClick={createNewIssue}
                >
                  Create New Issue Anyway
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle>Issue Details</CardTitle>
            <CardDescription>
              Provide clear details so your ward coordinator can dispatch a field
              worker quickly.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Category */}
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-slate-700">
                  Issue Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as IssueCategory)}
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-[#166534] focus:outline-none focus:ring-2 focus:ring-[#166534]/20"
                >
                  {Object.entries(CATEGORY_LABELS).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Photo Upload & Mobile Camera Capture */}
              <div className="space-y-2">
                <label className="block text-sm font-medium text-slate-700">
                  Issue Photo (JPEG, PNG, or WebP, max 5 MB)
                </label>
                <div className="flex flex-wrap gap-3">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
                    <Upload className="h-4 w-4 text-[#166534]" />
                    Upload Photo
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handlePhotoChange}
                      className="hidden"
                    />
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
                    <Camera className="h-4 w-4 text-[#166534]" />
                    Take Photo
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={handlePhotoChange}
                      className="hidden"
                    />
                  </label>
                </div>

                {photoPreview && (
                  <div className="mt-2 overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
                    <img
                      src={photoPreview}
                      alt="Issue preview"
                      className="h-48 w-full object-cover"
                    />
                  </div>
                )}

                {uploading && (
                  <div className="space-y-1">
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                      <div
                        className="h-full bg-[#166534] transition-all"
                        style={{ width: `${uploadProgress}%` }}
                      />
                    </div>
                    <p className="text-xs text-slate-500">
                      Uploading photo... {uploadProgress}%
                    </p>
                  </div>
                )}
              </div>

              {/* Short Title & Description */}
              <Input
                label="Short Title (optional)"
                placeholder="e.g. Overflowing bin near Metro Gate 2"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />

              <Textarea
                label="Description"
                placeholder="Describe the sanitation issue, severity, and any immediate hazards..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                required
              />

              {/* Ward */}
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-slate-700">
                  Ward
                </label>
                <select
                  value={effectiveWard}
                  onChange={(e) => setWard(e.target.value)}
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-[#166534] focus:outline-none focus:ring-2 focus:ring-[#166534]/20"
                >
                  {wards.map((w) => (
                    <option key={w} value={w}>
                      {w}
                    </option>
                  ))}
                </select>
              </div>

              {/* Geolocation */}
              <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium text-slate-800">
                      GPS Location
                    </p>
                    <p className="text-xs text-slate-500">
                      Capture your exact coordinates or enter them manually.
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={handleUseCurrentLocation}
                    disabled={locating}
                  >
                    <LocateFixed className="mr-1.5 h-4 w-4" />
                    {locating ? "Locating..." : "Use My Location"}
                  </Button>
                </div>

                {coords && (
                  <div className="flex items-center gap-2 text-xs font-medium text-green-700">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>
                      Selected: {coords.lat}, {coords.lng}
                    </span>
                  </div>
                )}

                {locationError && (
                  <p className="text-xs text-amber-700">{locationError}</p>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <Input
                    label="Latitude"
                    type="number"
                    step="any"
                    placeholder="17.4399"
                    value={manualLat}
                    onChange={(e) => {
                      setManualLat(e.target.value);
                      setCoords(null);
                    }}
                  />
                  <Input
                    label="Longitude"
                    type="number"
                    step="any"
                    placeholder="78.4983"
                    value={manualLng}
                    onChange={(e) => {
                      setManualLng(e.target.value);
                      setCoords(null);
                    }}
                  />
                </div>

                <div className="space-y-1.5 pt-1">
                  <p className="text-xs font-medium text-slate-600">
                    Or click on the map to pin the exact spot:
                  </p>
                  <LocationPickerMap
                    lat={coords?.lat ?? (manualLat ? Number(manualLat) : null)}
                    lng={coords?.lng ?? (manualLng ? Number(manualLng) : null)}
                    onSelectLocation={(pickedLat, pickedLng) => {
                      setCoords({ lat: pickedLat, lng: pickedLng });
                      setManualLat(String(pickedLat));
                      setManualLng(String(pickedLng));
                      setLocationError(null);
                      if (!address.trim()) {
                        setAddress(
                          `Map Pin (${pickedLat.toFixed(4)}, ${pickedLng.toFixed(4)})`
                        );
                      }
                    }}
                  />
                </div>
              </div>

              {/* Address & Landmark fallback */}
              <Input
                label="Street Address (optional)"
                placeholder="MG Road, opposite Bus Stop"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />

              <Input
                label="Landmark (fallback if GPS is unavailable)"
                placeholder="Near Secunderabad Clock Tower"
                value={landmark}
                onChange={(e) => setLandmark(e.target.value)}
              />

              {!showReview ? (
                <Button
                  type="button"
                  className="w-full"
                  disabled={submitting || uploading}
                  onClick={() => {
                    if (!description.trim()) {
                      addToast({
                        title: "Description required",
                        description: "Please describe the sanitation issue.",
                        variant: "warning",
                      });
                      return;
                    }
                    setShowReview(true);
                  }}
                >
                  Review Report Before Submitting
                </Button>
              ) : (
                <div className="space-y-4 rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-emerald-950">
                      Final Review
                    </h3>
                    <button
                      type="button"
                      onClick={() => setShowReview(false)}
                      className="text-xs font-medium text-[#166534] hover:underline"
                    >
                      Edit Details
                    </button>
                  </div>
                  <dl className="grid gap-2 text-xs text-slate-700 sm:grid-cols-2">
                    <div>
                      <dt className="font-medium text-slate-500">Category</dt>
                      <dd className="font-semibold text-slate-900">
                        {CATEGORY_LABELS[category]}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-medium text-slate-500">Ward</dt>
                      <dd className="font-semibold text-slate-900">
                        {effectiveWard || "Not selected"}
                      </dd>
                    </div>
                    <div className="sm:col-span-2">
                      <dt className="font-medium text-slate-500">Title</dt>
                      <dd className="font-semibold text-slate-900">
                        {title.trim() || CATEGORY_LABELS[category]}
                      </dd>
                    </div>
                    <div className="sm:col-span-2">
                      <dt className="font-medium text-slate-500">Description</dt>
                      <dd className="text-slate-800">{description}</dd>
                    </div>
                    <div className="sm:col-span-2">
                      <dt className="font-medium text-slate-500">Location</dt>
                      <dd className="text-slate-800">
                        {address || landmark || "Coordinates / Map pin"}
                        {coords
                          ? ` (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)})`
                          : ""}
                      </dd>
                    </div>
                  </dl>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      className="flex-1"
                      onClick={() => setShowReview(false)}
                      disabled={submitting || uploading}
                    >
                      Back to Edit
                    </Button>
                    <Button
                      type="submit"
                      className="flex-1"
                      disabled={submitting || uploading}
                    >
                      <Send className="mr-2 h-4 w-4" />
                      {submitting ? "Submitting..." : "Confirm & Submit"}
                    </Button>
                  </div>
                </div>
              )}
            </form>
          </CardContent>
        </Card>
      </main>
      <Footer />
    </div>
  );
}
