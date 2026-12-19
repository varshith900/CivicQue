# CivicQue — Phase 2 Implementation Report

**Date:** 2026-12-19  
**Goal:** Eliminate runtime dummy data (`INITIAL_ISSUES`, `MOCK_WORKERS`, hardcoded `WARDS`) and establish Firestore as the single source of truth with explicit loading, empty, and error states.

---

## 1. Files Changed
- `src/context/CivicContext.tsx` — Removed `INITIAL_ISSUES` and `MOCK_WORKERS`; initialized `issues`, `workers`, and `wards` to `[]`; added `isIssuesLoading`, `issuesError`, `isWorkersLoading`, `isWardsLoading`; subscribed to Firestore `issues`, `wards`, `users` (`where("role", "==", "worker")`), and `notifications` (`where("userId", "==", currentUser.id)`); made `persistIssueToFirestore` and `patchIssueInFirestore` awaitable with error toasts instead of silent `.catch(() => {})`.
- `src/types/civic.ts` — Removed hardcoded `WARDS` array.
- `src/lib/analytics.ts` — Removed `WARDS` import; derives ward list from actual Firestore `issues`.
- `src/components/map/SanitationMap.tsx` — Removed `WARDS` import; derives ward filter options from `issues`.
- `src/components/dashboard/CoordinatorDashboard.tsx` — Replaced `WARDS` with `wards` from `useCivic()`.
- `src/app/report/ReportIssueClient.tsx` — Replaced `WARDS` with `wards` from `useCivic()`.
- `src/app/login/page.tsx` — Replaced `WARDS` with `wards` from `useCivic()`.
- `tests/phase2-real-data.test.mts` — Added Phase 2 regression tests.

## 2. Dummy Data Sources Removed
- `INITIAL_ISSUES` removed from `CivicContext.tsx` runtime state.
- `MOCK_WORKERS` removed from `CivicContext.tsx` runtime state.
- `WARDS` removed from `src/types/civic.ts`.

## 3. Firestore Collections & Queries Used
- `issues` (`collection(db, "issues")`) — real-time `onSnapshot` listener.
- `wards` (`collection(db, "wards")`) — real-time `onSnapshot` listener.
- `users` (`query(collection(db, "users"), where("role", "==", "worker"))`) — real-time `onSnapshot` listener for coordinator/worker roles.
- `notifications` (`query(collection(db, "notifications"), where("userId", "==", currentUser.id))`) — real-time `onSnapshot` listener.

## 4. Tests Executed & Results
- `npx tsc --noEmit`: **passed** (0 errors).
- All 6 automated test suites (`verify-cleanup`, `identity-isolation`, `upvote-atomic`, `media-storage`, `media-lifecycle`, `phase2-real-data`): **29/29 tests passed**.

## 5. Remaining Limitations & Configuration Requirements
- Firestore must have `wards` documents populated for ward dropdowns to list wards.
- Registered field workers must have `users/{uid}` documents with `role: "worker"`.
- Live Firebase project / Emulator end-to-end testing was not executed in this environment.
