"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  CATEGORY_LABELS,
  IssueCategory,
  IssueStatus,
  PRIORITY_LABELS,
  SanitationIssue,
  STATUS_LABELS,
} from "@/types/civic";

interface SanitationMapProps {
  issues: SanitationIssue[];
  heightClass?: string;
  showFilters?: boolean;
}

// Distinct status colors matching the cinematic smart-city design system:
// Submitted: Blue | Assigned: Purple | In Progress: Cyan
// Pending Verification: Amber | Completed: Emerald
const statusStyles: Record<
  IssueStatus,
  { fill: string; border: string; radius: number; dashArray?: string }
> = {
  reported: { fill: "#3D8BFF", border: "#F5F8FF", radius: 9 },
  assigned: { fill: "#A855F7", border: "#F5F8FF", radius: 9 },
  in_progress: { fill: "#63D8E8", border: "#071426", radius: 10 },
  pending_verification: { fill: "#E6B65C", border: "#071426", radius: 10 },
  resolved: {
    fill: "#16A67A",
    border: "#F5F8FF",
    radius: 8,
    dashArray: "3,3",
  },
};

export default function SanitationMap({
  issues,
  heightClass = "h-72",
  showFilters = false,
}: SanitationMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);

  const [wardFilter, setWardFilter] = useState<string>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const wardOptions = useMemo(
    () => Array.from(new Set(issues.map((i) => i.ward).filter(Boolean))),
    [issues]
  );

  const filteredIssues = useMemo(() => {
    return issues.filter((issue) => {
      if (wardFilter !== "all" && issue.ward !== wardFilter) return false;
      if (categoryFilter !== "all" && issue.category !== categoryFilter)
        return false;
      if (statusFilter !== "all" && issue.status !== statusFilter) return false;
      return true;
    });
  }, [issues, wardFilter, categoryFilter, statusFilter]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const center: [number, number] =
      issues.length > 0
        ? [issues[0].latitude, issues[0].longitude]
        : [28.6139, 77.209];

    const map = L.map(containerRef.current, {
      center,
      zoom: 13,
      scrollWheelZoom: false,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
    }).addTo(map);

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    map.eachLayer((layer) => {
      if (layer instanceof L.CircleMarker) {
        map.removeLayer(layer);
      }
    });

    filteredIssues.forEach((issue) => {
      const style = statusStyles[issue.status] || statusStyles.reported;
      const marker = L.circleMarker([issue.latitude, issue.longitude], {
        radius: style.radius,
        fillColor: style.fill,
        color: style.border,
        weight: 2,
        opacity: 1,
        fillOpacity: issue.status === "resolved" ? 0.75 : 0.94,
        dashArray: style.dashArray,
      }).addTo(map);

      marker.bindPopup(
        `<div style="min-width:210px;font-family:sans-serif;line-height:1.4;color:#F5F8FF;">
          <div style="font-size:13px;font-weight:700;color:#F5F8FF;">${issue.title}</div>
          <div style="font-size:11px;color:#A5B4C8;margin-top:3px;">
            <strong>Category:</strong> ${CATEGORY_LABELS[issue.category]}
          </div>
          <div style="font-size:11px;color:${style.fill};margin-top:2px;font-weight:600;">
            Status: ${STATUS_LABELS[issue.status]}
          </div>
          <div style="font-size:11px;color:#A5B4C8;margin-top:2px;">
            <strong>Ward:</strong> ${issue.ward}
          </div>
          <div style="font-size:11px;color:#A5B4C8;margin-top:2px;">
            <strong>Priority:</strong> ${PRIORITY_LABELS[issue.priority]} &bull; <strong>Upvotes:</strong> ${issue.upvotes}
          </div>
          <div style="font-size:11px;color:#63D8E8;margin-top:4px;">${issue.address}</div>
        </div>`
      );
    });
  }, [filteredIssues]);

  return (
    <div className="space-y-3">
      {showFilters && (
        <div className="flex flex-col gap-3 rounded-xl border border-[#263C56] bg-[#0B1F36] p-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:items-center">
            <select
              aria-label="Filter map by ward"
              value={wardFilter}
              onChange={(e) => setWardFilter(e.target.value)}
              className="h-10 w-full rounded-lg border border-[#263C56] bg-[#10243D] px-2.5 text-xs font-medium text-[#F5F8FF] sm:h-9 sm:w-auto"
            >
              <option value="all">All Wards</option>
              {wardOptions.map((w) => (
                <option key={w} value={w}>
                  {w}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter map by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="h-10 w-full rounded-lg border border-[#263C56] bg-[#10243D] px-2.5 text-xs font-medium text-[#F5F8FF] sm:h-9 sm:w-auto"
            >
              <option value="all">All Categories</option>
              {(Object.keys(CATEGORY_LABELS) as IssueCategory[]).map((cat) => (
                <option key={cat} value={cat}>
                  {CATEGORY_LABELS[cat]}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter map by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-10 w-full rounded-lg border border-[#263C56] bg-[#10243D] px-2.5 text-xs font-medium text-[#F5F8FF] sm:h-9 sm:w-auto"
            >
              <option value="all">All Statuses</option>
              {(Object.keys(STATUS_LABELS) as IssueStatus[]).map((st) => (
                <option key={st} value={st}>
                  {STATUS_LABELS[st]}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#A5B4C8]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#3D8BFF]" /> Submitted
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#A855F7]" /> Assigned
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#63D8E8]" /> In Progress
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#E6B65C]" /> Pending Verification
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#16A67A]" /> Completed
            </span>
          </div>
        </div>
      )}

      <div
        ref={containerRef}
        className={`z-0 w-full rounded-xl border border-[#263C56] ${heightClass}`}
        aria-label="Sanitation issues map"
      />
    </div>
  );
}
