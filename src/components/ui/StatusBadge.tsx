"use client";

import React from "react";
import { Badge } from "./Badge";
import { useLanguage } from "@/context/LanguageContext";
import {
  IssuePriority,
  IssueStatus,
  PRIORITY_LABELS,
} from "@/types/civic";

const statusVariantMap: Record<
  IssueStatus,
  "default" | "primary" | "secondary" | "warning" | "danger" | "info"
> = {
  reported: "warning",
  assigned: "info",
  in_progress: "primary",
  pending_verification: "secondary",
  resolved: "default",
};

const priorityVariantMap: Record<
  IssuePriority,
  "default" | "primary" | "secondary" | "warning" | "danger" | "info"
> = {
  low: "default",
  medium: "info",
  high: "warning",
  urgent: "danger",
};

export function StatusBadge({ status }: { status: IssueStatus }) {
  const { t } = useLanguage();
  return (
    <Badge variant={statusVariantMap[status]}>{t.statuses[status]}</Badge>
  );
}

export function PriorityBadge({ priority }: { priority: IssuePriority }) {
  return (
    <Badge variant={priorityVariantMap[priority]}>
      {PRIORITY_LABELS[priority]}
    </Badge>
  );
}
