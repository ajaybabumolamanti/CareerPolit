import type { Metadata } from "next";
import "./globals.css";
import { AuthProvider } from "@/lib/auth-context";

export const metadata: Metadata = {
  title: "JobSphere AI — India-Wide Career Intelligence & Placement Platform",
  description:
    "Discover verified India-wide jobs and internships, optimize resumes with AI, practice mock interviews, and prepare for company placements.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-white text-[#1F2937] antialiased">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
