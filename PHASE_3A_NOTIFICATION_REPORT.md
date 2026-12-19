# CivicQue — Phase 3A Notification System Report

**Date:** 2026-12-20

---

## 1. Implementation Summary

- **Server-Side Notification Service & Route:**
  - [notification-service.ts](file:///c:/Users/jangi/OneDrive/Desktop/CiviQue/src/lib/security/notification-service.ts) & [emit/route.ts](file:///c:/Users/jangi/OneDrive/Desktop/CiviQue/src/app/api/notifications/emit/route.ts) (`POST /api/notifications/emit`).
  - Enforces `verifySameOrigin` and `requireApiRole`, validates actor permissions against the Firestore `issues/{issueId}` document, resolves recipients server-side (never trusting client-supplied recipient IDs), and writes notifications idempotently using deterministic IDs (`{eventType}__{issueId}__{recipientUid}__{dedupeKey}`) inside a Firestore transaction.
- **All 6 Notification Events Covered:**
  1. `issue_submitted` → notifies authorized ward coordinators (`/api/notifications/emit`).
  2. `worker_assigned` → notifies assigned worker (`/api/notifications/emit`).
  3. `issue_status_or_priority_changed` → notifies issue reporter (`/api/notifications/emit`).
  4. `completion_proof_submitted` → notifies authorized ward coordinators (`/api/notifications/emit`).
  5. Coordinator verifies issue → notifies resident & assigned worker (`POST /api/issues/[issueId]/verify`).
  6. Coordinator rejects proof → notifies worker with rejection reason (`POST /api/issues/[issueId]/verify`).
- **Client Context (`CivicContext.tsx`):**
  - Real-time `onSnapshot` subscription on `notifications` (`where("userId", "==", currentUser.id)`).
  - `markNotificationRead` and `markAllNotificationsRead` (using Firestore `writeBatch` with rollback on failure).

## 2. Tests & Exact Results

- `node --import ./tests/ts-alias-loader.mjs --test tests/notifications.test.mts`: **3/3 passed** (mocked Firestore/Auth handler tests covering `issue_submitted` + retry deduplication, `worker_assigned`, `issue_status_or_priority_changed`, `completion_proof_submitted`, `403` unauthorized role, and `401` unauthenticated).
- `npx tsc --noEmit`: **passed** (0 errors).

## 3. Remaining Limitations
- Live Firebase Emulator / production Firestore notification delivery was not executed in this sandboxed environment.
