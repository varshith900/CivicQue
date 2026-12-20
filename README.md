# CivicQue

**Neighbourhood-First Smart Civic Sanitation & Ward Accountability Platform**

CivicQue connects residents, ward coordinators, field sanitation workers, and municipal administrators in a unified, role-based platform—turning street-level sanitation reports into tracked, photo-verified cleanups.

---

## Key Features

- **Role-Based Workspaces & Access Control**
  - **Resident (`/resident`)**: Submit geotagged sanitation reports with photo evidence, upvote neighbourhood priorities, track live complaint timelines, manage saved ward/street location (`/resident/profile`), and customize preferences (`/resident/settings`).
  - **Ward Coordinator (`/coordinator`)**: Triage incoming ward complaints, monitor SLA deadlines, assign field workers, inspect before/after completion proofs with advisory Gemini AI verification, and view ward intelligence (`/coordinator/profile`, `/coordinator/settings`).
  - **Field Worker (`/worker`)**: View assigned tasks, navigate to issue coordinates, complete checklists, capture after-cleanup photo proof, and track personal task history (`/worker/profile`, `/worker/settings`).
  - **Administrator (`/admin`)**: Review and approve/reject pending coordinator and field worker applications, manage municipal wards, and audit administrative actions.
- **Public Transparency & Analytics (`/analytics`)**: Live ward-wise and category-wise issue distributions, resolution trends, repeat sanitation hotspot clustering, CSV export, and an interactive Leaflet map.
- **Security-First Architecture**:
  - Server-side Firebase Admin session cookie verification (`POST /api/session`) with authoritative role enforcement.
  - Strict Firestore and Firebase Storage security rules.
  - Rate-limited, SSRF-hardened advisory AI cleanup verification (`POST /api/verify-cleanup`).
- **Modern UI & Accessibility**:
  - Midnight Navy / Royal Blue / Teal design system with **Dark Mode** (default) and **Light Mode** support.
  - Responsive across mobile (`320px`+), tablet, laptop, and large desktop (`1920px`+) viewports.

---

## Tech Stack

- **Framework**: Next.js 16 (App Router, Turbopack, React 19, TypeScript)
- **Styling**: Tailwind CSS v4, Plus Jakarta Sans & Inter, Lucide Icons
- **Backend & Data**: Firebase Authentication, Cloud Firestore, Firebase Storage, Firebase Admin SDK
- **Maps & Charts**: Leaflet (OpenStreetMap + Nominatim geocoding), Recharts
- **AI Advisory**: Google Gemini API (server-side before/after image comparison)

---

## Getting Started

### 1. Prerequisites

- Node.js `20+` and `npm`
- A Firebase project with **Authentication** (Email/Password and Google providers), **Cloud Firestore**, and **Firebase Storage** enabled
- A Firebase service account for server-side session and admin operations

### 2. Installation

```bash
git clone https://github.com/varshith900/CivicQue.git
cd CivicQue
npm install
```

### 3. Environment Configuration

Copy `.env.local.example` to `.env.local` and fill in your credentials:

```bash
cp .env.local.example .env.local
```

Required variables:
- **Client (Public)**: `NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`, `NEXT_PUBLIC_FIREBASE_PROJECT_ID`, `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`, `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`, `NEXT_PUBLIC_FIREBASE_APP_ID`
- **Server-Only (Never expose to client)**: `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`, `GEMINI_API_KEY`

### 4. Run Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Available Scripts

| Script | Description |
|---|---|
| `npm run dev` | Start the Next.js development server |
| `npm run build` | Create an optimized production build |
| `npm run start` | Start the production server |
| `npm run lint` | Run ESLint across the codebase |
| `npx tsc --noEmit` | Run TypeScript type checking |
| `npm run test:verify` | Run AI cleanup verification security tests |
| `npm run test:identity` | Run user identity isolation tests |
| `npm run test:upvote` | Run atomic community upvoting tests |
| `npm run test:media` | Run Firebase Storage & media authorization tests |
| `npm run test:lifecycle` | Run end-to-end media lifecycle tests |
| `npm run test:rules` | Run Firestore security rules tests (requires Firebase Emulator) |

---

## Project Structure

```text
src/
├── app/                  # Next.js App Router pages & API routes
│   ├── admin/            # Administrator Control Centre
│   ├── analytics/        # Public Ward Accountability & Analytics
│   ├── api/              # Server-side session, media, admin, & AI endpoints
│   ├── coordinator/      # Coordinator dashboard, profile, & settings
│   ├── login/            # Sign In
│   ├── register/         # Role-based registration
│   ├── report/           # Geotagged issue submission
│   ├── resident/         # Resident dashboard, profile, & settings
│   └── worker/           # Field Worker dashboard, profile, & settings
├── components/           # Reusable UI, map, layout, & role workspace components
├── context/              # CivicContext (Firestore/Auth) & ThemeContext
├── lib/                  # Firebase client/admin, auth, analytics, & security helpers
└── types/                # Shared TypeScript domain types
```

---

## License

Private — CivicQue Municipal Sanitation Platform.
