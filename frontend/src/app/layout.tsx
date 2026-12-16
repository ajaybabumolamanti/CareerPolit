import type { Metadata } from "next";
import "./globals.css";
import { AuthProvider } from "@/lib/auth-context";

export const metadata: Metadata = {
  title: "JobSphere AI — Global Career Intelligence & Placement Platform",
  description:
    "One Platform. Every Opportunity. Your Career Starts Here. AI Resume Studio, Live Verified Jobs, 5-Round Placement Prep, Mock Interviews & Coding Arena.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#050816] text-slate-100 antialiased">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}

