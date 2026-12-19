import type { SanitationIssue } from "@/types/civic";

/**
 * Filters issues to those owned by the authenticated resident UID.
 * Returns an empty array when unauthenticated.
 */
export function filterResidentIssues(
  issues: SanitationIssue[],
  authenticatedUid: string | null | undefined
): SanitationIssue[] {
  if (!authenticatedUid) return [];
  return issues.filter(
    (issue) =>
      issue.reportedById === authenticatedUid ||
      issue.reportedByUid === authenticatedUid
  );
}

/**
 * Filters issues to those assigned to the authenticated worker UID.
 * Returns an empty array when unauthenticated.
 */
export function filterWorkerTasks(
  issues: SanitationIssue[],
  authenticatedUid: string | null | undefined
): SanitationIssue[] {
  if (!authenticatedUid) return [];
  return issues.filter((issue) => issue.assignedToId === authenticatedUid);
}
