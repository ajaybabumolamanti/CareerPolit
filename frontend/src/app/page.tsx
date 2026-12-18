"use client";

import React, { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { motion } from "framer-motion";
import gsap from "gsap";
import {
  ArrowRight,
  Bell,
  Bot,
  Briefcase,
  Building2,
  Code2,
  Compass,
  FileCheck2,
  GraduationCap,
  Menu,
  ShieldCheck,
  Sparkles,
  UserCircle2,
  X,
} from "lucide-react";
import { apiFetch } from "@/lib/api";

const HeroScene3D = dynamic(() => import("@/components/HeroScene3D"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[380px] items-center justify-center rounded-2xl border border-[#E2E8F0] bg-[#F0FDF4] md:h-[460px]">
      <p className="text-sm font-medium text-[#15803D]">Initializing 3D Career Core...</p>
    </div>
  ),
});

const FEATURES = [
  {
    icon: Briefcase,
    title: "India-Wide Verified Jobs",
    desc: "Live aggregation every 6 hours from official company career boards and authorized feeds across Indian states & cities.",
  },
  {
    icon: GraduationCap,
    title: "AI Internship Discovery",
    desc: "Filter AI/ML, Generative AI, LLM, RAG, Data Science, Python, Full Stack, Paid/Unpaid, and Remote internships.",
  },
  {
    icon: FileCheck2,
    title: "AI Resume Analyzer & Studio",
    desc: "Upload PDF/DOCX, inspect ATS & section scores, and explicitly Accept or Reject suggested upgrades before PDF export.",
  },
  {
    icon: Compass,
    title: "5-Round Placement Preparation",
    desc: "Practice Aptitude, Technical Assessment, Technical Interview, Managerial, and HR rounds independently or end-to-end.",
  },
  {
    icon: Building2,
    title: "Company Intelligence & Q-Bank",
    desc: "TCS, Infosys, Wipro, Accenture, Amazon, Google, Microsoft, IBM, Deloitte & Oracle with attributed question banks.",
  },
  {
    icon: Code2,
    title: "Multi-Language Coding Arena",
    desc: "Practice Python, C, C++, Java, JavaScript, TypeScript, Go, Rust, PHP, and SQL in an isolated execution environment.",
  },
  {
    icon: Bot,
    title: "Voice & Text Mock Interviews",
    desc: "Category & company-tailored sessions evaluating technical accuracy, communication clarity, and missing concepts.",
  },
  {
    icon: ShieldCheck,
    title: "Fraud & Link Integrity Guard",
    desc: "Verifies application URLs, detects duplicate or expired openings, and flags suspicious fee requests automatically.",
  },
];

const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/jobs", label: "Find Jobs" },
  { href: "/internships", label: "Internships" },
  { href: "/resume", label: "AI Resume Analyzer" },
  { href: "/interviews", label: "Mock Interviews" },
  { href: "/placement", label: "Placement Preparation" },
  { href: "/profile", label: "Profile" },
];

export default function LandingPage() {
  const heroTextRef = useRef<HTMLDivElement>(null);
  const [counts, setCounts] = useState({ jobs: 0, internships: 0, companies: 14 });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (heroTextRef.current) {
      gsap.fromTo(
        heroTextRef.current.children,
        { y: 20, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.7, stagger: 0.08, ease: "power3.out" }
      );
    }

    Promise.all([
      apiFetch<{ total_active_jobs?: number; total_active_internships?: number }>("/jobs/meta").catch(() => null),
      apiFetch<Array<unknown>>("/companies").catch(() => []),
    ]).then(([meta, companies]) => {
      setCounts({
        jobs: meta?.total_active_jobs || 0,
        internships: meta?.total_active_internships || 0,
        companies: companies.length || 14,
      });
    });
  }, []);

  return (
    <div className="min-h-screen bg-cosmic-grid text-[#1F2937]">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-[#E2E8F0] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5 shrink-0">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#15803D] to-[#14532D] font-bold text-white shadow-sm">
              JS
            </div>
            <div>
              <span className="text-lg font-bold tracking-tight text-[#1F2937]">JobSphere AI</span>
              <p className="text-[10px] font-semibold uppercase tracking-widest text-[#15803D]">India Career OS</p>
            </div>
          </Link>

          <nav className="hidden items-center gap-1 lg:flex">
            {NAV_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#1F2937] transition hover:bg-[#F0FDF4] hover:text-[#15803D]"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              href="/notifications"
              className="hidden rounded-xl border border-[#E2E8F0] bg-white p-2 text-[#15803D] hover:bg-[#F0FDF4] sm:inline-flex"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
            </Link>
            <Link
              href="/profile"
              className="hidden rounded-xl border border-[#E2E8F0] bg-white p-2 text-[#15803D] hover:bg-[#F0FDF4] sm:inline-flex lg:hidden"
              aria-label="Profile"
            >
              <UserCircle2 className="h-4 w-4" />
            </Link>
            <Link href="/auth/login" className="btn-secondary hidden rounded-xl px-3.5 py-2 text-xs font-semibold sm:inline-block">
              Sign In
            </Link>
            <Link href="/dashboard" className="btn-electric rounded-xl px-4 py-2 text-xs font-semibold sm:text-sm">
              Open Dashboard
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="rounded-xl border border-[#E2E8F0] bg-white p-2 text-[#1F2937] lg:hidden"
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileMenuOpen && (
          <div className="border-t border-[#E2E8F0] bg-white px-4 py-3 lg:hidden">
            <div className="grid gap-1.5">
              {NAV_LINKS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg px-3 py-2 text-sm font-medium text-[#1F2937] hover:bg-[#F0FDF4] hover:text-[#15803D]"
                >
                  {item.label}
                </Link>
              ))}
              <Link
                href="/notifications"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-medium text-[#1F2937] hover:bg-[#F0FDF4] hover:text-[#15803D]"
              >
                Notifications
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section className="mx-auto max-w-7xl px-4 pb-16 pt-10 sm:px-6 md:pt-14">
        <div className="grid items-center gap-10 lg:grid-cols-12">
          <div ref={heroTextRef} className="space-y-6 lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#15803D]/25 bg-[#DCFCE7] px-4 py-1.5 text-xs font-semibold text-[#14532D]">
              <Sparkles className="h-3.5 w-3.5 text-[#15803D]" />
              ONE PLATFORM. EVERY OPPORTUNITY. YOUR CAREER STARTS HERE.
            </div>
            <h1 className="text-4xl font-extrabold leading-tight tracking-tight text-[#1F2937] md:text-5xl lg:text-6xl">
              Launch Your Tech Career Across India with{" "}
              <span className="gradient-text">JobSphere AI</span>
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-[#64748B] md:text-lg">
              Discover real verified jobs and internships across India, optimize your resume with AI ATS
              analysis, practice 5-round company placement simulations, and track every application in one clean workspace.
            </p>
            <div className="flex flex-wrap items-center gap-3.5 pt-2">
              <Link
                href="/jobs"
                className="btn-electric inline-flex items-center gap-2 rounded-xl px-6 py-3.5 text-sm font-semibold"
              >
                Find Verified Jobs
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/internships"
                className="btn-secondary inline-flex items-center gap-2 rounded-xl px-6 py-3.5 text-sm font-semibold"
              >
                Explore Internships
              </Link>
            </div>

            {/* Live DB Counter Strip */}
            <div className="grid grid-cols-3 gap-3 pt-3 sm:gap-4">
              <div className="glass-panel rounded-2xl p-4">
                <p className="text-2xl font-bold text-[#15803D]">{counts.jobs.toLocaleString()}</p>
                <p className="text-xs text-[#64748B]">Active Jobs</p>
              </div>
              <div className="glass-panel rounded-2xl p-4">
                <p className="text-2xl font-bold text-[#14532D]">{counts.internships.toLocaleString()}</p>
                <p className="text-xs text-[#64748B]">Active Internships</p>
              </div>
              <div className="glass-panel rounded-2xl p-4">
                <p className="text-2xl font-bold text-[#15803D]">{counts.companies}+</p>
                <p className="text-xs text-[#64748B]">Placement Tracks</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="glass-panel rounded-3xl p-3">
              <HeroScene3D />
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities Grid */}
      <section className="border-t border-[#E2E8F0] bg-[#F0FDF4]/60 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="mb-10 text-center">
            <span className="inline-block rounded-full bg-[#DCFCE7] px-3 py-1 text-xs font-semibold text-[#14532D]">
              AI-POWERED CAREER PLATFORM
            </span>
            <h2 className="mt-3 text-3xl font-bold text-[#1F2937] md:text-4xl">
              Everything You Need to Get Hired
            </h2>
            <p className="mt-2.5 text-sm text-[#64748B] md:text-base">
              Backed by live employer feeds, 6-hour automated updates, and transparent skill-gap intelligence.
            </p>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((feat, idx) => {
              const Icon = feat.icon;
              return (
                <motion.div
                  key={feat.title}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: idx * 0.04 }}
                  className="glass-panel glass-card-hover rounded-2xl p-6"
                >
                  <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-[#DCFCE7] text-[#15803D]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-base font-semibold text-[#1F2937]">{feat.title}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#64748B]">{feat.desc}</p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      <footer className="border-t border-[#E2E8F0] bg-white py-8 text-center text-xs text-[#64748B]">
        JobSphere AI — India-Wide Career Intelligence & Placement Preparation Platform
      </footer>
    </div>
  );
}
