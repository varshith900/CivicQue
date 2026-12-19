import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";

export default function AboutPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <Navbar />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-12 sm:px-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-2xl">About CivicQue</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm leading-relaxed text-slate-600">
            <p>
              CivicQue is a neighbourhood-first civic sanitation management
              platform built to close the loop between residents, ward
              coordinators, and field sanitation workers.
            </p>
            <p>
              By combining structured issue reporting, ward-level dispatch,
              real-time status tracking, and photo-verified cleanups, CivicQue
              helps communities keep streets clean and accountable.
            </p>
          </CardContent>
        </Card>
      </main>
      <Footer />
    </div>
  );
}
