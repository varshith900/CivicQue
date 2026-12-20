import Link from "next/link";
import { ArrowRight, CheckCircle2, ShieldCheck } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { CivicLogo } from "@/components/ui/CivicLogo";
import { Button } from "@/components/ui/Button";

export default function AboutPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#071426] text-[#F5F8FF]">
      <Navbar />
      <main className="civic-container flex-1 py-10 pb-safe sm:py-14">
        <Card className="overflow-hidden border-[#263C56] bg-[#10243D]">
          <div className="h-1 w-full bg-gradient-to-r from-[#1769FF] via-[#63D8E8] to-[#16A67A]" />
          <CardHeader className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <CivicLogo size="lg" subtitle="Smart-City Sanitation Accountability" />
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#13B8A6]/40 bg-[#13B8A6]/15 px-3 py-1 text-xs font-medium text-[#63D8E8]">
                <ShieldCheck className="h-3.5 w-3.5" />
                Verified Civic Platform
              </span>
            </div>
            <CardTitle className="text-2xl sm:text-3xl">About CivicQue</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5 text-sm leading-relaxed text-[#A5B4C8]">
            <p>
              CivicQue is a neighbourhood-first civic sanitation management
              platform built to close the loop between residents, ward
              coordinators, and field sanitation workers.
            </p>
            <p>
              By combining structured geotagged issue reporting, ward-level
              dispatch, real-time status tracking, and photo-verified cleanups,
              CivicQue helps communities keep streets clean and accountable.
            </p>

            <div className="grid gap-3 pt-2 sm:grid-cols-3">
              {[
                {
                  title: "Citizen Transparency",
                  desc: "Follow every complaint stage from submission to verified closure.",
                },
                {
                  title: "Coordinator Dispatch",
                  desc: "Monitor SLA deadlines and assign crews across municipal wards.",
                },
                {
                  title: "Proof of Resolution",
                  desc: "Side-by-side before and after imagery backed by audit history.",
                },
              ].map((item) => (
                <div
                  key={item.title}
                  className="rounded-xl border border-[#263C56] bg-[#0B1F36] p-4"
                >
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-[#F5F8FF]">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#13B8A6]" />
                    {item.title}
                  </p>
                  <p className="mt-1.5 text-xs text-[#A5B4C8]">{item.desc}</p>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              <Link href="/report">
                <Button size="sm">
                  Report an Issue
                  <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                </Button>
              </Link>
              <Link href="/analytics">
                <Button variant="outline" size="sm">
                  Explore Ward Analytics
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </main>
      <Footer />
    </div>
  );
}
