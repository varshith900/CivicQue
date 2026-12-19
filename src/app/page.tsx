import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  MapPin,
  ShieldCheck,
  Trash2,
  Truck,
  Users,
} from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";

const problems = [
  {
    title: "Overflowing Garbage Bins",
    description:
      "Spot and escalate full public bins before waste spills onto streets and sidewalks.",
    icon: Trash2,
  },
  {
    title: "Illegal Dumping",
    description:
      "Geotag unauthorized dumping sites with photo evidence for rapid ward-level cleanup.",
    icon: MapPin,
  },
  {
    title: "Missed Waste Collection",
    description:
      "Track missed pickups by street and dispatch backup collection crews immediately.",
    icon: Truck,
  },
  {
    title: "Litter Hotspots & Segregation",
    description:
      "Identify recurring litter zones and poor waste segregation to target community action.",
    icon: ShieldCheck,
  },
];

const roles = [
  {
    badge: "Resident",
    badgeVariant: "primary" as const,
    title: "Report in Seconds",
    description:
      "Snap a photo, pin the location, and track your neighbourhood issue from submission to verified cleanup.",
    icon: Users,
  },
  {
    badge: "Ward Coordinator",
    badgeVariant: "info" as const,
    title: "Dispatch & Monitor",
    description:
      "Triage incoming reports on a live ward map, assign local field workers, and monitor SLA resolution times.",
    icon: ClipboardCheck,
  },
  {
    badge: "Field Worker",
    badgeVariant: "secondary" as const,
    title: "Resolve with Proof",
    description:
      "Receive prioritized route tasks, complete cleanups, and upload after-work photo verification.",
    icon: CheckCircle2,
  },
];

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <Navbar />

      <main className="flex-1">
        {/* Hero Section */}
        <section className="border-b border-slate-200 bg-white">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
            <div className="grid items-center gap-12 lg:grid-cols-2">
              <div className="space-y-6">
                <Badge variant="primary">Neighbourhood-First Civic Tech</Badge>
                <h1 className="text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
                  Cleaner streets through{" "}
                  <span className="text-[#166534]">coordinated</span> local
                  action.
                </h1>
                <p className="max-w-xl text-lg leading-relaxed text-slate-600">
                  CivicQue connects residents, ward coordinators, and field
                  workers on one transparent platform—turning sanitation
                  reports into verified cleanups.
                </p>
                <div className="flex flex-wrap items-center gap-4 pt-2">
                  <Link href="/report">
                    <Button
                      variant="primary"
                      size="lg"
                      rightIcon={<ArrowRight className="h-4 w-4" />}
                    >
                      Report an Issue
                    </Button>
                  </Link>
                  <Link href="/dashboard">
                    <Button variant="outline" size="lg">
                      Open Dashboard
                    </Button>
                  </Link>
                </div>
              </div>

              {/* Hero Preview Card */}
              <Card className="border-slate-200 bg-slate-50/70 p-2 shadow-md">
                <div className="rounded-lg border border-slate-200 bg-white p-6 space-y-5">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                        Ward 14 • Live Dispatch
                      </p>
                      <h2 className="mt-1 text-lg font-semibold text-slate-900">
                        Sanitation Queue Overview
                      </h2>
                    </div>
                    <Badge variant="secondary">Active</Badge>
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                      <p className="text-xs text-slate-500">Open</p>
                      <p className="mt-1 text-2xl font-bold text-slate-900">
                        12
                      </p>
                    </div>
                    <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                      <p className="text-xs text-slate-500">In Progress</p>
                      <p className="mt-1 text-2xl font-bold text-[#166534]">
                        7
                      </p>
                    </div>
                    <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                      <p className="text-xs text-slate-500">Verified</p>
                      <p className="mt-1 text-2xl font-bold text-[#10B981]">
                        48
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2.5 border-t border-slate-100 pt-4">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium text-slate-700">
                        Overflowing Bin • Oak & 4th Ave
                      </span>
                      <Badge variant="warning">Assigned</Badge>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium text-slate-700">
                        Illegal Dumping • Market Lane
                      </span>
                      <Badge variant="secondary">Verified</Badge>
                    </div>
                  </div>
                </div>
              </Card>
            </div>
          </div>
        </section>

        {/* Problems Solved */}
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Built for real neighbourhood sanitation challenges
            </h2>
            <p className="mt-2 text-slate-600">
              Structured reporting and dispatch workflows for the issues that
              affect daily life most.
            </p>
          </div>

          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {problems.map((item) => {
              const Icon = item.icon;
              return (
                <Card key={item.title} className="transition-shadow hover:shadow-md">
                  <CardHeader>
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-green-50 text-[#166534]">
                      <Icon className="h-5 w-5" />
                    </div>
                    <CardTitle className="pt-3 text-base">
                      {item.title}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <CardDescription>{item.description}</CardDescription>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>

        {/* Role-Based Workflow */}
        <section className="border-t border-slate-200 bg-white">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
            <div className="text-center max-w-2xl mx-auto">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                Three roles, one accountable loop
              </h2>
              <p className="mt-2 text-slate-600">
                Dedicated dashboards and permissions for every participant in
                the civic cleanup lifecycle.
              </p>
            </div>

            <div className="mt-12 grid gap-8 md:grid-cols-3">
              {roles.map((role) => {
                const Icon = role.icon;
                return (
                  <Card key={role.title} className="flex flex-col justify-between">
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <Badge variant={role.badgeVariant}>{role.badge}</Badge>
                        <Icon className="h-5 w-5 text-slate-400" />
                      </div>
                      <CardTitle className="pt-4">{role.title}</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <CardDescription className="text-sm leading-relaxed">
                        {role.description}
                      </CardDescription>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
