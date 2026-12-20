"use client";

import React from "react";
import { Badge } from "./Badge";
import {
  IssuePriority,
  IssueStatus,
  PRIORITY_LABELS,
  STATUS_LABELS,
} from "@/types/civic";

// Requested status mapping:
// Submitted (reported): Blue | Assigned: Purple | In Progress: Cyan
// Pending Verification: Amber | Completed (resolved): Emerald
const statusVariantMap: Record<
  IssueStatus,
  "info" | "purple" | "cyan" | "warning" | "emerald"
> = {
  reported: "info",
  assigned: "purple",
  in_progress: "cyan",
  pending_verification: "warning",
  resolved: "emerald",
};

const statusDisplayLabel: Record<IssueStatus, string> = {
  reported: "Submitted",
  assigned: STATUS_LABELS.assigned,
  in_progress: STATUS_LABELS.in_progress,
  pending_verification: STATUS_LABELS.pending_verification,
  resolved: "Completed",
};

const priorityVariantMap: Record<
  IssuePriority,
  "default" | "info" | "warning" | "danger"
> = {
  low: "default",
  medium: "info",
  high: "warning",
  urgent: "danger",
};

export function StatusBadge({ status }: { status: IssueStatus }) {
  return (
    <Badge variant={statusVariantMap[status]}>
      {statusDisplayLabel[status]}
    </Badge>
  );
}

export function PriorityBadge({ priority }: { priority: IssuePriority }) {
  return (
    <Badge variant={priorityVariantMap[priority]}>
      {PRIORITY_LABELS[priority]}
    </Badge>
  );
}
