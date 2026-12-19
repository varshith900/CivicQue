# CivicQue — Phase 3 Integration & Validation Report

**Date:** 2026-12-19  
**Environment:** Windows / Node.js v24.12.0 (Sandboxed workspace)

---

## 1. Firebase Emulator Configuration

Updated `firebase.json` to include the **Storage** emulator alongside **Auth** and **Firestore**:
- **Auth Emulator:** `127.0.0.1:9099`
- **Firestore Emulator:** `127.0.0.1:8080` (`firestore.rules`, `firestore.indexes.json`)
- **Storage Emulator:** `127.0.0.1:9199` (`storage.rules`)

**Commands to run locally (outside sandbox):**
```bash
# Start Auth, Firestore, and Storage emulators
firebase emulators:start --only auth,firestore,storage

# Run Firestore security rules test suite
npm run test:rules
```

---

## 2. Test Execution Summary (Automated vs. Emulator vs. Live)

### A. Automated Unit & Handler Tests (Executed — 29/29 Passed)
All 6 Node test suites ran against mocked Firestore/Storage/Auth/Gemini dependencies:
1. `tests/verify-cleanup.test.mts` — **12/12 passed** (401, 403 role/ward/assignment, 400/404 issueId, 403 image ownership, 400 SSRF/MIME, 413 >5 MB, 429 rate limit, 200 verification, 502 Gemini error).
2. `tests/identity-isolation.test.mts` — **4/4 passed** (resident & worker UID isolation, unauthenticated isolation, persisted-UID refresh).
3. `tests/upvote-atomic.test.mts` — **4/4 passed** (401 unauthenticated, toggle & legacy count preservation, concurrent multi-account voting, 429 rate limit).
4. `tests/media-storage.test.mts` — **5/5 passed** (resident upload, worker upload, 401/400/413 rejections, Gemini Storage loading, `GET /api/media/file` authorization).
5. `tests/media-lifecycle.test.mts` — **1/1 passed** (draft upload → issue attachment → idempotent retry → refresh retrieval → coordinator access → unauthorized rejection).
6. `tests/phase2-real-data.test.mts` — **3/3 passed** (no `INITIAL_ISSUES`/`MOCK_WORKERS`/`WARDS`, zeroed analytics on empty issues).
- `npx tsc --noEmit`: **passed** (0 errors).

### B. Firebase Emulator Tests (Blocked in Sandbox)
- `npm run test:rules` (`firebase emulators:exec --project civicque-rules-test --only firestore "node --test tests/firestore.rules.test.mjs"`): **Failed to start** due to sandbox `EPERM: operation not permitted, open 'C:\Users\jangi\.config\configstore\firebase-tools.json'`.
- Must be executed in an unsandboxed local terminal with Java/Firebase CLI access.

### C. Live Firebase Production / Staging Tests
- **Not executed** in this environment.

---

## 3. Notification Creation Audit

`firestore.rules` enforces `allow create: if false;` on `/notifications/{notificationId}`, meaning only server-side Admin SDK routes can create notifications:
- **Implemented:** `POST /api/issues/[issueId]/verify` (`src/app/api/issues/[issueId]/verify/route.ts`) creates notifications for `assignedToId` (worker) and `reportedByUid` (reporter on resolution).
- **Not Implemented (Gap):** Issue submission, worker assignment, status changes, and completion proof submission currently write directly from the client via `CivicContext.tsx` and do **not** create Firestore notifications.

---

## 4. Manual Steps Required Before Production

1. Run `npm run test:rules` and `firebase emulators:start --only auth,firestore,storage` in an unsandboxed terminal to verify `firestore.rules` and `storage.rules` end-to-end.
2. Populate `wards` documents in Firestore and register test/production `users/{uid}` documents with `role: "worker"` / `"coordinator"`.
3. Deploy rules: `firebase deploy --only firestore:rules,storage`.
4. (Optional) Move worker assignment and status transitions to server-side API routes if notifications are required on those events.
