import type { IssueStatus, UserRole } from "@/types/civic";

const ALLOWED_TRANSITIONS: Record<IssueStatus, IssueStatus[]> = {
  reported: ["assigned"],
  assigned: ["assigned", "in_progress"],
  in_progress: ["pending_verification"],
  pending_verification: ["resolved", "in_progress"],
  resolved: [],
};

export function isValidStatusTransition(
  fromStatus: IssueStatus,
  toStatus: IssueStatus
): boolean {
  return ALLOWED_TRANSITIONS[fromStatus]?.includes(toStatus) ?? false;
}

export function isCoordinatorAuthorizedForWard(
  userData: {
    role?: UserRole;
    ward?: string | null;
    authorizedWards?: string[];
  },
  issueWard: string
): boolean {
  if (userData.role !== "coordinator" || !issueWard) {
    return false;
  }
  if (userData.ward === issueWard) {
    return true;
  }
  if (
    Array.isArray(userData.authorizedWards) &&
    userData.authorizedWards.includes(issueWard)
  ) {
    return true;
  }
  return false;
}

export function validateCompletionEvidence(issue: {
  afterPhotoUrl?: unknown;
  completionNote?: unknown;
  assignedToId?: unknown;
  assignedTo?: unknown;
}): { valid: true } | { valid: false; reason: string } {
  if (
    typeof issue.afterPhotoUrl !== "string" ||
    issue.afterPhotoUrl.trim().length === 0
  ) {
    return { valid: false, reason: "After-cleanup photo is required." };
  }
  if (
    typeof issue.completionNote !== "string" ||
    issue.completionNote.trim().length === 0
  ) {
    return { valid: false, reason: "Completion note is required." };
  }
  if (
    typeof issue.assignedToId !== "string" ||
    issue.assignedToId.trim().length === 0 ||
    typeof issue.assignedTo !== "string" ||
    issue.assignedTo.trim().length === 0
  ) {
    return { valid: false, reason: "A valid assigned worker is required." };
  }
  return { valid: true };
}
