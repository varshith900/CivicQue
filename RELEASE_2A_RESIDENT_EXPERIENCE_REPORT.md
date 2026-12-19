# CiviQue — Release 2A: Resident Experience Report

## 1. Implemented Features

### Resident Dashboard (`src/components/dashboard/ResidentDashboard.tsx`)
- **Personalised Welcome Banner**: Displays the authenticated resident's first name, assigned ward badge (`currentUser.wardName`), Phase 3A `NotificationCentre`, and primary **Report Issue** action (`/report`).
- **Real Complaint Statistics**: Computes Total Submitted, Open (`reported` / `assigned`), In Progress (`in_progress` / `pending_verification`), and Resolved (`resolved`) counts directly from `filterResidentIssues(issues, currentUser.id)`.
- **Quick Actions**: Direct navigation to `/report`, `/analytics`, `#my-reports`, and `#neighbourhood-feed`.
- **Your Recent Reports**: Lists the resident's own submitted issues with status badges, category labels, and click-to-track support opening `IssueDetailModal`.
- **Interactive Neighbourhood Map**: Renders `SanitationMap` with the filtered neighbourhood issues.
- **Neighbourhood Activity Feed**:
  - Filters: **All Issues**, **My Ward / Nearby**, **Open**, **In Progress**, and **Resolved**, plus live text search across title, description, address, ward, and category.
  - Pagination: Displays 6 issues per page with a **Load more** control.
  - Privacy-respecting cards: Displays issue photo (`IssueImage`), category, title, description, ward, reported date, status, upvote count/action, and **Details** action without exposing private resident names or contact details.
  - Skeleton loading, error, and empty states.

### Complete Issue Tracking (`src/components/resident/IssueDetailModal.tsx`)
- Accessible modal (`role="dialog"`, `aria-modal="true"`, Escape key and backdrop close).
- Displays issue reference ID, status, category, priority, description, ward, address, landmark, submission timestamp, and assignment details (`assignedToName` / `assignedTo`, `assignedAt`).
- Displays **Before Cleanup** and **Completion Proof** images (`IssueImage`), worker completion note, coordinator/AI verification result (`aiVerification`), and rejection reason (`rejectionReason`) when applicable.
- Renders the chronological **Activity Timeline** strictly from `issue.activityHistory` without inventing entries.

### Phase 3A Notification Centre (`src/components/resident/NotificationCentre.tsx`)
- Connected to `CivicContext` (`notifications`, `markNotificationRead`, `markAllNotificationsRead`).
- Displays unread count badge, notification list with unread indicators, **Mark all read**, and click-to-open-issue navigation into `IssueDetailModal`.
- Handles loading, error, and empty states without duplicating notification creation in the frontend.

### Enhanced Issue Reporting (`src/app/report/ReportIssueClient.tsx` & `src/components/map/LocationPickerMap.tsx`)
- Added interactive Leaflet `LocationPickerMap` for clicking on the map to set/adjust coordinates, alongside GPS capture (`navigator.geolocation`) and manual coordinate/landmark entry.
- Uses real Firestore `wards` from `CivicContext`.
- Preserves duplicate issue detection (`nearbyDuplicates`) and Firebase Storage draft upload/attachment lifecycle (`uploadIssuePhoto`).
- Added a **Final Review** step before submission so residents can verify category, ward, title, description, and location before confirming.

## 2. Real Data Sources
- **Authentication & Profile**: Firebase Auth + Firestore user profile (`CivicContext.currentUser`).
- **Issues & Upvotes**: Firestore `issues` collection and `/api/issues/[issueId]/upvote`.
- **Wards**: Firestore `wards` collection via `CivicContext.wards`.
- **Notifications**: Firestore `notifications` collection (`where("userId", "==", currentUser.id)`) via `CivicContext.notifications`.
- **Media**: Firebase Storage draft upload & attachment lifecycle via `/api/media/upload` and `/api/media/drafts/attach`.

## 3. Verification & Tests
- **TypeScript**: `npx tsc --noEmit` — passed with 0 errors.
- **ESLint**: `npx eslint` on all new and modified resident files.
- **Existing Test Suites**: `test:verify` (12/12), `test:identity` (4/4), `test:upvote` (4/4), `test:media` (5/5), `test:lifecycle` (1/1) — all passed.

## 4. Remaining Limitations
- Neighbourhood feed pagination is currently client-side over the subscribed `issues` list in `CivicContext`; server-side cursor pagination can be added if issue volume grows large.
- Firebase Emulator end-to-end browser testing was not executed in this environment.
