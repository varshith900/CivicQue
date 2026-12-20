import Link from "next/link";
import {
  ArrowRight,
  Bell,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Layers,
  MapPin,
  ShieldCheck,
  Sparkles,
  Trash2,
  Truck,
  Users,
} from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { CivicLogo } from "@/components/ui/CivicLogo";

const problems = [
  {
    title: "Overflowing Garbage Bins",
    description:
      "Spot and escalate full public bins before waste spills onto streets, markets, and sidewalks.",
    icon: Trash2,
  },
  {
    title: "Illegal Dumping Hotspots",
    description:
      "Geotag unauthorized dumping sites with photo evidence for rapid ward-level cleanup.",
    icon: MapPin,
  },
  {
    title: "Missed Waste Collection",
    description:
      "Track missed pickups by street and dispatch backup collection crews without phone tag.",
    icon: Truck,
  },
  {
    title: "Unverified Cleanups",
    description:
      "Replace verbal status updates with before-and-after photographic proof and SLA timestamps.",
    icon: ShieldCheck,
  },
];

const steps = [
  {
    step: "01",
    title: "Report in Seconds",
    description:
      "Residents snap a photo, pin the exact street location, and submit a categorized sanitation report.",
    icon: Camera,
    accent: "bg-[#1769FF]/20 text-[#63D8E8] border-[#3D8BFF]/40",
  },
  {
    step: "02",
    title: "Triage & Dispatch",
    description:
      "Ward coordinators review incoming reports on a live map, set priority, and assign local field workers.",
    icon: ClipboardCheck,
    accent: "bg-[#13B8A6]/20 text-[#63D8E8] border-[#13B8A6]/40",
  },
  {
    step: "03",
    title: "Verify & Close",
    description:
      "Field workers complete the cleanup and upload after-work photo proof for coordinator verification.",
    icon: CheckCircle2,
    accent: "bg-[#16A67A]/20 text-[#34D399] border-[#16A67A]/40",
  },
];

const roles = [
  {
    badge: "Resident / Citizen",
    title: "Voice for Your Street",
    description:
      "Submit geotagged reports in under a minute, upvote neighbourhood priorities, and receive real-time status notifications.",
    icon: Users,
    highlights: ["Photo & GPS reporting", "Live status timeline", "Ward-level transparency"],
    cardBorder: "border-[#3D8BFF]/35 hover:border-[#3D8BFF]/70",
    badgeClass: "bg-[#1769FF]/20 text-[#63D8E8] border-[#3D8BFF]/40",
    iconColor: "text-[#3D8BFF]",
    checkColor: "text-[#63D8E8]",
    topBar: "from-[#1769FF] to-[#63D8E8]",
  },
  {
    badge: "Ward Coordinator",
    title: "Command & Accountability",
    description:
      "Manage your ward's dispatch queue, monitor SLA deadlines, assign available crews, and verify completed cleanups.",
    icon: ShieldCheck,
    highlights: ["Live dispatch queue", "SLA & repeat-hotspot insights", "Before/after verification"],
    cardBorder: "border-[#13B8A6]/35 hover:border-[#13B8A6]/70",
    badgeClass: "bg-[#13B8A6]/20 text-[#63D8E8] border-[#13B8A6]/40",
    iconColor: "text-[#13B8A6]",
    checkColor: "text-[#13B8A6]",
    topBar: "from-[#13B8A6] to-[#63D8E8]",
  },
  {
    badge: "Field Worker",
    title: "Mobile-First Execution",
    description:
      "Receive prioritized daily tasks with street directions, update progress on-site, and upload completion proof.",
    icon: Truck,
    highlights: ["Clear task checklist", "One-tap status updates", "After-cleanup photo upload"],
    cardBorder: "border-[#E6B65C]/35 hover:border-[#E6B65C]/70",
    badgeClass: "bg-[#E6B65C]/15 text-[#E6B65C] border-[#E6B65C]/40",
    iconColor: "text-[#E6B65C]",
    checkColor: "text-[#16A67A]",
    topBar: "from-[#E6B65C] to-[#16A67A]",
  },
];

const features = [
  {
    title: "Real-Time Complaint Tracking",
    description:
      "Every report moves through transparent stages—Submitted, Assigned, In Progress, Pending Verification, and Completed.",
    icon: Clock,
  },
  {
    title: "Ward-Level Accountability",
    description:
      "Role-based access and ward scoping ensure coordinators and crews focus on their assigned neighbourhoods.",
    icon: Layers,
  },
  {
    title: "Instant Notifications",
    description:
      "Residents and staff receive timely updates when tasks are assigned, started, or verified.",
    icon: Bell,
  },
  {
    title: "Photographic Verification",
    description:
      "Side-by-side before and after imagery builds public trust and prevents premature ticket closures.",
    icon: Sparkles,
  },
];

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#071426] text-[#F5F8FF]">
      <Navbar />

      <main className="flex-1">
        {/* 1. Hero Section */}
        <section className="relative overflow-hidden border-b border-[#263C56] bg-[#071426]">
          <div
            aria-hidden="true"
            className="civic-grid-bg pointer-events-none absolute inset-0 opacity-60"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-28 right-0 h-[440px] w-[440px] rounded-full bg-[#1769FF]/20 blur-[120px]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-32 left-0 h-[380px] w-[380px] rounded-full bg-[#13B8A6]/15 blur-[120px]"
          />

          <div className="civic-container relative py-12 sm:py-20 lg:py-24">
            <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
              <div className="animate-fade-in-up min-w-0 space-y-5 sm:space-y-6 lg:col-span-7">
                <div className="inline-flex max-w-full items-center gap-2 rounded-full border border-[#3D8BFF]/35 bg-[#10243D]/90 px-3.5 py-1.5 text-xs font-semibold text-[#63D8E8] shadow-xs">
                  <span className="h-2 w-2 shrink-0 rounded-full bg-[#13B8A6]" />
                  <span className="truncate">
                    Smart-City Civic Sanitation &amp; Accountability
                  </span>
                </div>

                <h1 className="text-[clamp(2rem,5.2vw,3.75rem)] font-bold leading-[1.08] tracking-tight text-[#F5F8FF]">
                  Cleaner Streets.{" "}
                  <span className="bg-gradient-to-r from-[#63D8E8] via-[#3D8BFF] to-[#13B8A6] bg-clip-text text-transparent">
                    Stronger Communities.
                  </span>
                </h1>

                <p className="max-w-2xl text-[clamp(0.95rem,1.8vw,1.125rem)] leading-relaxed text-[#A5B4C8]">
                  One unified platform connecting citizens, municipal teams, and
                  field workers to make neighbourhood sanitation transparent,
                  accountable, and effortless.
                </p>

                <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4">
                  <Link href="/report" className="w-full sm:w-auto">
                    <Button
                      variant="primary"
                      size="lg"
                      className="min-h-[48px] w-full rounded-xl px-6 sm:w-auto"
                    >
                      Report an Issue
                      <ArrowRight className="ml-2 h-4 w-4 shrink-0" />
                    </Button>
                  </Link>
                  <Link href="#how-it-works" className="w-full sm:w-auto">
                    <Button
                      variant="outline"
                      size="lg"
                      className="min-h-[48px] w-full rounded-xl border-[#263C56] bg-[#10243D]/80 px-6 text-[#F5F8FF] hover:border-[#63D8E8]/50 hover:bg-[#152C48] sm:w-auto"
                    >
                      Explore CivicQue
                    </Button>
                  </Link>
                </div>
              </div>

              {/* Editorial Smart-City Composition */}
              <div className="animate-fade-in-up-delay animate-float-slow min-w-0 lg:col-span-5">
                <div className="civic-glass civic-card-hover relative overflow-hidden rounded-2xl border border-[#263C56] p-4 text-[#F5F8FF] shadow-[var(--shadow-elevated)] sm:p-6">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#1769FF] via-[#63D8E8] to-[#16A67A]"
                  />

                  <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-[#263C56] pb-4">
                    <div className="flex items-center gap-3">
                      <CivicLogo size="sm" showText={false} />
                      <div>
                        <p className="text-xs font-semibold text-[#63D8E8]">
                          Live Operations Flow
                        </p>
                        <p className="text-sm font-semibold text-[#F5F8FF]">
                          Ward Sanitation Lifecycle
                        </p>
                      </div>
                    </div>
                    <Badge variant="emerald">Verified</Badge>
                  </div>

                  <div className="space-y-3">
                    <div className="rounded-xl border border-[#3D8BFF]/30 bg-[#0B1F36]/85 p-3.5 transition-colors hover:border-[#3D8BFF]/60">
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-semibold text-[#63D8E8]">
                          1. Citizen Report
                        </p>
                        <span className="rounded-full bg-[#1769FF]/20 px-2 py-0.5 text-[10px] font-semibold text-[#93C5FD]">
                          Submitted
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-[#A5B4C8]">
                        Photo + GPS coordinates logged to the local ward queue.
                      </p>
                    </div>

                    <div className="rounded-xl border border-[#13B8A6]/30 bg-[#0B1F36]/85 p-3.5 transition-colors hover:border-[#13B8A6]/60">
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-semibold text-[#13B8A6]">
                          2. Coordinator Dispatch
                        </p>
                        <span className="rounded-full bg-[#13B8A6]/20 px-2 py-0.5 text-[10px] font-semibold text-[#63D8E8]">
                          In Progress
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-[#A5B4C8]">
                        Assigned to an available field worker with SLA tracking.
                      </p>
                    </div>

                    <div className="rounded-xl border border-[#16A67A]/30 bg-[#0B1F36]/85 p-3.5 transition-colors hover:border-[#16A67A]/60">
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-semibold text-[#34D399]">
                          3. Verified Cleanup
                        </p>
                        <span className="rounded-full bg-[#16A67A]/20 px-2 py-0.5 text-[10px] font-semibold text-[#34D399]">
                          Completed
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-[#A5B4C8]">
                        After-work photo proof reviewed before ticket closure.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 2. Problem CivicQue Addresses */}
        <section className="civic-container py-14 sm:py-18">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#63D8E8]">
              The Challenge
            </p>
            <h2 className="text-[clamp(1.5rem,3.2vw,2rem)] font-bold tracking-tight text-[#F5F8FF]">
              Built for everyday neighbourhood sanitation challenges
            </h2>
            <p className="text-base text-[#A5B4C8]">
              Traditional complaint helplines leave residents in the dark.
              CivicQue brings structure, visibility, and proof to every stage.
            </p>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {problems.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="civic-card-hover group rounded-2xl border border-[#263C56] bg-[#10243D] p-6 shadow-[var(--shadow-card)] hover:border-[#3D8BFF]/55 hover:bg-[#152C48]"
                >
                  <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl border border-[#263C56] bg-[#0B1F36] text-[#63D8E8] transition-all duration-200 group-hover:scale-110 group-hover:border-[#3D8BFF]/50 group-hover:text-[#3D8BFF]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-base font-semibold text-[#F5F8FF]">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#A5B4C8]">
                    {item.description}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* 3. How CivicQue Works */}
        <section
          id="how-it-works"
          className="border-y border-[#263C56] bg-[#0B1F36] py-14 sm:py-18"
        >
          <div className="civic-container">
            <div className="mx-auto max-w-2xl space-y-2 text-center">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#13B8A6]">
                How It Works
              </p>
              <h2 className="text-[clamp(1.5rem,3.2vw,2rem)] font-bold tracking-tight text-[#F5F8FF]">
                From report to verified cleanup in three steps
              </h2>
            </div>

            <div className="mt-12 grid gap-6 md:grid-cols-3">
              {steps.map((s) => {
                const Icon = s.icon;
                return (
                  <div
                    key={s.step}
                    className="civic-card-hover group relative rounded-2xl border border-[#263C56] bg-[#10243D] p-6 shadow-[var(--shadow-card)] hover:border-[#3D8BFF]/50"
                  >
                    <div className="mb-4 flex items-center justify-between">
                      <div
                        className={`flex h-11 w-11 items-center justify-center rounded-xl border transition-transform duration-200 group-hover:scale-110 ${s.accent}`}
                      >
                        <Icon className="h-5 w-5" />
                      </div>
                      <span className="font-mono text-2xl font-bold text-[#3D8BFF]/30">
                        {s.step}
                      </span>
                    </div>
                    <h3 className="text-lg font-semibold text-[#F5F8FF]">
                      {s.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#A5B4C8]">
                      {s.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* 4. Three User Roles */}
        <section className="civic-container py-14 sm:py-18">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#63D8E8]">
              Built for Every Role
            </p>
            <h2 className="text-[clamp(1.5rem,3.2vw,2rem)] font-bold tracking-tight text-[#F5F8FF]">
              Dedicated workspaces for citizens and municipal teams
            </h2>
          </div>

          <div className="mt-10 grid gap-6 lg:grid-cols-3">
            {roles.map((r) => {
              const Icon = r.icon;
              return (
                <div
                  key={r.badge}
                  className={`civic-card-hover group relative flex flex-col justify-between overflow-hidden rounded-2xl border bg-[#10243D] p-6 shadow-[var(--shadow-card)] ${r.cardBorder}`}
                >
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${r.topBar}`}
                  />
                  <div>
                    <div className="mb-4 flex items-center justify-between gap-2">
                      <Badge className={r.badgeClass}>{r.badge}</Badge>
                      <Icon className={`h-5 w-5 ${r.iconColor}`} />
                    </div>
                    <h3 className="text-xl font-bold text-[#F5F8FF]">
                      {r.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#A5B4C8]">
                      {r.description}
                    </p>
                  </div>
                  <ul className="mt-6 space-y-2 border-t border-[#263C56] pt-4 text-xs font-medium text-[#F5F8FF]">
                    {r.highlights.map((h) => (
                      <li key={h} className="flex items-center gap-2">
                        <CheckCircle2
                          className={`h-3.5 w-3.5 shrink-0 ${r.checkColor}`}
                        />
                        {h}
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </section>

        {/* 5, 6, 7, 8. Features, Tracking, Accountability & Impact */}
        <section
          id="features"
          className="border-y border-[#263C56] bg-[#0B1F36] py-14 sm:py-18"
        >
          <div className="civic-container">
            <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
              <div className="min-w-0 space-y-4 lg:col-span-5" id="impact">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#13B8A6]">
                  Platform Capabilities &amp; Impact
                </p>
                <h2 className="text-[clamp(1.5rem,3.2vw,2rem)] font-bold tracking-tight text-[#F5F8FF]">
                  Real-time tracking &amp; ward-level accountability
                </h2>
                <p className="text-base leading-relaxed text-[#A5B4C8]">
                  By connecting residents directly with ward coordinators and
                  field crews, CivicQue reduces response friction, eliminates
                  duplicate dispatches, and keeps neighbourhoods cleaner.
                </p>
                <div className="pt-2">
                  <Link href="/analytics">
                    <Button variant="outline" className="min-h-[44px]">
                      View Live Ward Analytics
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </Button>
                  </Link>
                </div>
              </div>

              <div className="grid min-w-0 gap-5 sm:grid-cols-2 lg:col-span-7">
                {features.map((f) => {
                  const Icon = f.icon;
                  return (
                    <div
                      key={f.title}
                      className="civic-card-hover group rounded-2xl border border-[#263C56] bg-[#10243D] p-5 hover:border-[#3D8BFF]/50 hover:bg-[#152C48]"
                    >
                      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl border border-[#263C56] bg-[#0B1F36] text-[#63D8E8] transition-transform duration-200 group-hover:scale-110">
                        <Icon className="h-5 w-5" />
                      </div>
                      <h3 className="text-base font-semibold text-[#F5F8FF]">
                        {f.title}
                      </h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-[#A5B4C8]">
                        {f.description}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* 9. Call to Action */}
        <section className="civic-container py-12 sm:py-16">
          <div className="civic-preserve-dark relative overflow-hidden rounded-2xl border border-[#3D8BFF]/35 bg-gradient-to-br from-[#0B1F36] via-[#10243D] to-[#0B2E3B] px-5 py-10 text-center text-[#F5F8FF] shadow-[var(--shadow-elevated)] sm:rounded-3xl sm:px-12 sm:py-14">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-[#1769FF]/25 blur-3xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-16 -left-16 h-64 w-64 rounded-full bg-[#13B8A6]/20 blur-3xl"
            />
            <div className="relative z-10">
              <h2 className="text-[clamp(1.5rem,3.6vw,2.25rem)] font-bold leading-tight tracking-tight">
                Ready to make your neighbourhood cleaner?
              </h2>
              <p className="mx-auto mt-3 max-w-xl text-sm text-[#A5B4C8] sm:text-base">
                Join residents, ward coordinators, and field workers using
                CivicQue to keep local streets clean and accountable.
              </p>
              <div className="mt-8 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center sm:gap-4">
                <Link href="/register" className="w-full sm:w-auto">
                  <Button
                    variant="primary"
                    size="lg"
                    className="min-h-[48px] w-full rounded-xl px-6 sm:w-auto"
                  >
                    Create an Account
                    <ArrowRight className="ml-2 h-4 w-4 shrink-0" />
                  </Button>
                </Link>
                <Link href="/login" className="w-full sm:w-auto">
                  <Button
                    variant="outline"
                    size="lg"
                    className="min-h-[48px] w-full rounded-xl border-[#263C56] bg-[#0B1F36]/80 px-6 text-[#F5F8FF] hover:border-[#63D8E8]/50 sm:w-auto"
                  >
                    Sign In
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* 10. Footer */}
      <Footer />
    </div>
  );
}
