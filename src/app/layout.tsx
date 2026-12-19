import type { Metadata } from "next";
import "./globals.css";
import { CivicProvider } from "@/context/CivicContext";
import { LanguageProvider } from "@/context/LanguageContext";
import { ToastContainer } from "@/components/ui/Toast";

export const metadata: Metadata = {
  title: "CivicQue | Neighbourhood-First Civic Sanitation Platform",
  description:
    "Report sanitation issues, coordinate ward-level dispatches, and verify completed cleanups in real time.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-background text-foreground">
        <LanguageProvider>
          <CivicProvider>
            {children}
            <ToastContainer />
          </CivicProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
