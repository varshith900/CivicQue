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

const statusStyles: Record<
  IssueStatus,
  { fill: string; border: string; radius: number; dashArray?: string }
> = {
  reported: { fill: "#d97706", border: "#ffffff", radius: 9 },
  assigned: { fill: "#0284c7", border: "#ffffff", radius: 9 },
  in_progress: { fill: "#166534", border: "#ffffff", radius: 10 },
  pending_verification: { fill: "#7c3aed", border: "#ffffff", radius: 10 },
  resolved: {
    fill: "#64748b",
    border: "#cbd5e1",
    radius: 7,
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
        fillOpacity: issue.status === "resolved" ? 0.65 : 0.92,
        dashArray: style.dashArray,
      }).addTo(map);

      marker.bindPopup(
        `<div style="min-width:210px;font-family:sans-serif;line-height:1.4;">
          <div style="font-size:13px;font-weight:700;color:#0f172a;">${issue.title}</div>
          <div style="font-size:11px;color:#475569;margin-top:3px;">
            <strong>Category:</strong> ${CATEGORY_LABELS[issue.category]}
          </div>
          <div style="font-size:11px;color:${style.fill};margin-top:2px;font-weight:600;">
            Status: ${STATUS_LABELS[issue.status]}
          </div>
          <div style="font-size:11px;color:#334155;margin-top:2px;">
            <strong>Ward:</strong> ${issue.ward}
          </div>
          <div style="font-size:11px;color:#334155;margin-top:2px;">
            <strong>Priority:</strong> ${PRIORITY_LABELS[issue.priority]} &bull; <strong>Upvotes:</strong> ${issue.upvotes}
          </div>
          <div style="font-size:11px;color:#64748b;margin-top:4px;">${issue.address}</div>
        </div>`
      );
    });
  }, [filteredIssues]);

  return (
    <div className="space-y-3">
      {showFilters && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter map by ward"
              value={wardFilter}
              onChange={(e) => setWardFilter(e.target.value)}
              className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700"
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
              className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700"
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
              className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700"
            >
              <option value="all">All Statuses</option>
              {(Object.keys(STATUS_LABELS) as IssueStatus[]).map((st) => (
                <option key={st} value={st}>
                  {STATUS_LABELS[st]}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-[#d97706]" /> Reported
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-[#0284c7]" /> Assigned
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-[#166534]" /> In Progress
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-[#7c3aed]" /> Pending Verification
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-[#64748b]" /> Resolved
            </span>
          </div>
        </div>
      )}

      <div
        ref={containerRef}
        className={`w-full rounded-xl border border-slate-200 z-0 ${heightClass}`}
        aria-label="Sanitation issues map"
      />
    </div>
  );
}
