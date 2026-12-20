import type { Metadata, Viewport } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { CivicProvider } from "@/context/CivicContext";
import { LanguageProvider } from "@/context/LanguageContext";
import { ThemeProvider } from "@/context/ThemeContext";
import { ToastContainer } from "@/components/ui/Toast";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-jakarta",
});

export const metadata: Metadata = {
  title: "CivicQue | Neighbourhood-First Civic Sanitation Platform",
  description:
    "Report sanitation issues, coordinate ward-level dispatches, and verify completed cleanups in real time.",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/images/civicque-icon-192.png", type: "image/png", sizes: "192x192" },
      { url: "/images/civicque-icon-512.png", type: "image/png", sizes: "512x512" },
    ],
    shortcut: ["/favicon.ico"],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#071426",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`h-full antialiased ${inter.variable} ${plusJakarta.variable}`}
    >
      <body
        className={`min-h-full flex flex-col bg-[#071426] text-[#F5F8FF] ${inter.className}`}
      >
        <ThemeProvider>
          <LanguageProvider>
            <CivicProvider>
              {children}
              <ToastContainer />
            </CivicProvider>
          </LanguageProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
