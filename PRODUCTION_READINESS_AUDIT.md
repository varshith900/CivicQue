# CivicQue — Production Readiness Audit (Phase 1)

**Date:** 2026-12-19  
**Scope:** Full-stack audit of frontend dashboards, `CivicContext`, API routes, Firebase Auth/Firestore/Storage integration, security rules, and operational workflows.  
**Mode:** Audit and documentation only (no code or data changes).

---

## 1. Executive Summary

CivicQue has strong server-side security foundations in its **API routes** (`/api/session`, `/api/verify-cleanup`, `/api/issues/[issueId]/verify`, `/api/issues/[issueId]/upvote`, `/api/media/upload`, `/api/media/file`, `/api/media/drafts/attach`) and **Firestore/Storage rules**. However, the **client state layer (`src/context/CivicContext.tsx`)** still behaves like a prototype in several critical areas:

1. **Mock seed data (`INITIAL_ISSUES`)** is loaded into React state by default and retained if Firestore is empty or fails.
2. **Field workers (`MOCK_WORKERS`)** are 100% hardcoded (`w-1`..`w-4`) instead of being queried from registered `users` with `role == "worker"`.
3. **Silent error swallowing** in `persistIssueToFirestore` and `patchIssueInFirestore` shows success toasts even when Firestore writes fail.
4. **Hardcoded `WARDS` list** in `src/types/civic.ts` instead of reading from the Firestore `wards` collection.

---

## 2. Dummy-Data Sources & Dependent Components

| Dummy Data Source | Location | Dependent Components |
|---|---|---|
| `INITIAL_ISSUES` | `src/data/mockIssues.ts` | `CivicContext.tsx` → `ResidentDashboard.tsx`, `CoordinatorDashboard.tsx`, `WorkerDashboard.tsx`, `analytics/page.tsx`, `SanitationMap.tsx` |
| `MOCK_WORKERS` | `src/data/mockIssues.ts` | `CivicContext.tsx` → `CoordinatorDashboard.tsx` (worker dispatch dropdown) |
| `WARDS` | `src/types/civic.ts` | `ReportIssueClient.tsx`, `CoordinatorDashboard.tsx` |
| Default `slaConfigs` | `src/context/CivicContext.tsx` | `CoordinatorDashboard.tsx` |

---

## 3. Feature-by-Feature Audit

### 3.1 Issue List & Real-Time Sync
- **Feature / File:** `src/context/CivicContext.tsx` (`issues` state, `onSnapshot(collection(db, "issues"))`)
- **Current Implementation:** Initializes `useState<SanitationIssue[]>(INITIAL_ISSUES)` and merges Firestore `issues` on snapshot. If `snapshot.empty` or Firestore fails, `INITIAL_ISSUES` remains in state.
- **Data Type:** **MOCK / DUMMY DATA** (hybrid fallback)
- **Why Not Production-Ready:** Unauthenticated or offline/failing clients see fake `CQ-1042`..`CQ-1037` issues with Unsplash URLs.
- **Required Correction:** Initialize `issues` to `[]` with an explicit `isIssuesLoading` and `issuesError` state; never fall back to `INITIAL_ISSUES`.
- **Priority:** **Critical**

### 3.2 Worker Directory & Assignment
- **Feature / File:** `src/context/CivicContext.tsx` (`workers` state), `src/components/dashboard/CoordinatorDashboard.tsx`
- **Current Implementation:** `const [workers] = useState<FieldWorker[]>(MOCK_WORKERS);`
- **Data Type:** **MOCK / DUMMY DATA**
- **Why Not Production-Ready:** Coordinators assign fake worker IDs (`w-1`..`w-4`) instead of real Firebase Auth UIDs from `users` where `role == "worker"`. Real workers logged into `WorkerDashboard` (which filters by `assignedToId === currentUser.id`) will never see tasks assigned to `w-1`.
- **Required Correction:** Query Firestore `users` where `role == "worker"` (scoped to coordinator's authorized wards per `firestore.rules`) and use real `uid` values for `assignedToId`.
- **Priority:** **Critical**

### 3.3 Issue Creation & Mutations (Client-Side Firestore Writes)
- **Feature / File:** `src/context/CivicContext.tsx` (`persistIssueToFirestore`, `patchIssueInFirestore`, `submitIssue`, `assignWorker`, `updateIssueStatus`, `updateIssuePriority`)
- **Current Implementation:** Fires `setDoc` / `updateDoc` with `.catch(() => {})` and immediately displays success toasts (`"Issue Reported"`, `"Worker Assigned"`).
- **Data Type:** **PARTIALLY IMPLEMENTED**
- **Why Not Production-Ready:** If Firestore rules reject a write or the network fails, the UI shows success and updates local React state, but the change is lost on refresh.
- **Required Correction:** Await Firestore writes, handle errors explicitly, roll back optimistic state on failure, and surface error toasts.
- **Priority:** **Critical**

### 3.4 Authentication & Session Management
- **Feature / File:** `src/app/api/session/route.ts`, `src/lib/auth/server.ts`, `src/app/login/page.tsx`
- **Current Implementation:** Firebase Auth client sign-in exchanges ID token for an `httpOnly` server session cookie (`civicque_session`). `requireApiRole` verifies the cookie via `adminAuth.verifySessionCookie(sessionCookie, true)` and reads authoritative role from Firestore `users/{uid}`.
- **Data Type:** **REAL AND WORKING** (with `localStorage` fallback in `CivicContext.tsx` if Firestore `users/{uid}` read fails)
- **Why Not Production-Ready:** `CivicContext.tsx` should surface an error rather than silently falling back to `localStorage` for role/ward if Firestore fails.
- **Required Correction:** Remove `localStorage` role fallback in `CivicContext.tsx` and handle profile fetch errors explicitly.
- **Priority:** **High**

### 3.5 Resident Identity & Dashboard
- **Feature / File:** `src/components/dashboard/ResidentDashboard.tsx`, `src/lib/auth/identity.ts`
- **Current Implementation:** Filters `myReports` strictly by `reportedById === currentUser.id || reportedByUid === currentUser.id`, displays `currentUser.fullName`, and shows a sign-in prompt when unauthenticated.
- **Data Type:** **REAL AND WORKING** (dependent on removing `INITIAL_ISSUES` from `CivicContext`)
- **Priority:** **Medium**

### 3.6 Worker Identity & Dashboard
- **Feature / File:** `src/components/dashboard/WorkerDashboard.tsx`, `src/lib/auth/identity.ts`
- **Current Implementation:** Filters `workerTasks` strictly by `assignedToId === currentUser.id`, uses `currentUser.fullName` and `currentUser.wardName`, and shows a sign-in prompt when unauthenticated.
- **Data Type:** **REAL AND WORKING** (dependent on fixing `MOCK_WORKERS` in `CoordinatorDashboard` / `CivicContext`)
- **Priority:** **Medium**

### 3.7 Atomic Community Upvoting
- **Feature / File:** `src/app/api/issues/[issueId]/upvote/route.ts`, `src/lib/security/upvote-service.ts`, `src/context/CivicContext.tsx`
- **Current Implementation:** Transactional Firestore toggle on `issues/{issueId}/upvotes/{uid}` and `issues/{issueId}` (`upvotes`, `verifiedUpvotes`, `legacyUpvotes`), rate-limited (`upvoteRateLimits/{uid}`), with optimistic UI rollback.
- **Data Type:** **REAL AND WORKING** (tested with mocked unit tests; live Firestore transaction unverified in this environment)
- **Priority:** **Low**

### 3.8 Firebase Storage & Media Lifecycle
- **Feature / File:** `src/app/api/media/upload/route.ts`, `src/app/api/media/file/route.ts`, `src/app/api/media/drafts/attach/route.ts`, `storage.rules`
- **Current Implementation:** Server-validated magic-byte/size uploads, authorized retrieval, 24h draft lifecycle with attachment, and no silent Base64 fallback.
- **Data Type:** **REAL AND WORKING** (tested with mocked unit tests; live Firebase Storage bucket unverified in this environment)
- **Priority:** **Low**

### 3.9 Gemini AI Verification & Coordinator Closure
- **Feature / File:** `src/app/api/verify-cleanup/route.ts`, `src/app/api/issues/[issueId]/verify/route.ts`
- **Current Implementation:** Server-verified session, role/ward/assignment checks, SSRF-safe image loading, persistent Firestore rate limiting (`aiVerificationRateLimits/{uid}`), and coordinator-only transactional resolution.
- **Data Type:** **REAL AND WORKING** (tested with mocked unit tests; live Gemini API & Firestore unverified in this environment)
- **Priority:** **Low**

### 3.10 Analytics & Maps
- **Feature / File:** `src/app/analytics/page.tsx`, `src/lib/analytics.ts`, `src/components/map/SanitationMap.tsx`
- **Current Implementation:** Computes all metrics and Recharts datasets from `issues` in `CivicContext`.
- **Data Type:** **PARTIALLY IMPLEMENTED** (real computation, but polluted by `INITIAL_ISSUES` when Firestore is empty/unavailable)
- **Required Correction:** Once `INITIAL_ISSUES` is removed from `CivicContext`, analytics and maps will reflect 100% real Firestore data.
- **Priority:** **High**

### 3.11 Notifications & Wards Reference Data
- **Feature / File:** `src/context/CivicContext.tsx` (`notifications`), `src/types/civic.ts` (`WARDS`)
- **Current Implementation:** `notifications` is initialized to `[]` and never subscribed to from Firestore `notifications` collection. `WARDS` is a hardcoded array.
- **Data Type:** **NOT IMPLEMENTED** (notifications listener) / **MOCK / DUMMY DATA** (`WARDS`)
- **Required Correction:** Subscribe to `notifications` where `userId == currentUser.id` and load `wards` from Firestore `wards` collection.
- **Priority:** **Medium**

---

## 4. Recommended Remediation Order (Phase 2)

1. Remove `INITIAL_ISSUES` and `MOCK_WORKERS` from `CivicContext.tsx`; load real `issues` and real `users` (`role == "worker"`) from Firestore with explicit loading and error states.
2. Make `persistIssueToFirestore` and `patchIssueInFirestore` awaitable with error handling and rollback (no silent `.catch(() => {})`).
3. Subscribe to Firestore `notifications` for `currentUser.id` and load `wards` from Firestore.
4. Run live Firebase Emulator / staging verification for all end-to-end workflows.
