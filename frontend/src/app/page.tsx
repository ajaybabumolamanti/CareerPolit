"use client";

import React, { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { motion } from "framer-motion";
import gsap from "gsap";
import {
  ArrowRight,
  Bot,
  Briefcase,
  Building2,
  Code2,
  Compass,
  FileCheck2,
  GraduationCap,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { apiFetch } from "@/lib/api";

const HeroScene3D = dynamic(() => import("@/components/HeroScene3D"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[420px] items-center justify-center rounded-3xl border border-indigo-500/20 bg-slate-950/60">
      <p className="text-sm text-sky-300">Initializing 3D Career Core...</p>
    </div>
  ),
});

const FEATURES = [
  {
    icon: Briefcase,
    title: "Verified Daily Job Aggregation",
    desc: "Live collection from public employer feeds with URL verification, duplicate removal, expiration tracking, and fraud risk flags.",
  },
  {
    icon: GraduationCap,
    title: "AI Internship Discovery",
    desc: "Filter AI/ML, Data Science, Web, Remote, and Paid internships with explainable profile-fit reasoning.",
  },
  {
    icon: FileCheck2,
    title: "Non-Destructive AI Resume Studio",
    desc: "Upload PDF/DOCX, inspect ATS & section scores, and explicitly Accept or Reject suggested upgrades before PDF export.",
  },
  {
    icon: Compass,
    title: "Configurable 5-Round Placement Prep",
    desc: "Practice Aptitude, Technical Assessment, Technical Interview, Managerial, and HR rounds independently or end-to-end.",
  },
  {
    icon: Building2,
    title: "Company Intelligence & 2022–2026 Q-Bank",
    desc: "TCS, Infosys, Wipro, Accenture, Amazon, Google, Microsoft, IBM, Deloitte & Oracle with clear source attribution.",
  },
  {
    icon: Code2,
    title: "Sandboxed Multi-Language Coding Arena",
    desc: "Practice Python, C, C++, Java, JavaScript, TypeScript, Go, Rust, PHP, and SQL in an isolated execution environment.",
  },
  {
    icon: Bot,
    title: "Voice & Text AI Mock Interviews",
    desc: "Category & company-tailored sessions evaluating technical accuracy, communication clarity, and missing concepts.",
  },
  {
    icon: ShieldCheck,
    title: "Job Fraud & Link Integrity Guard",
    desc: "Flags suspicious fee requests, shortened links, and anomalies for manual review — never fabricating vacancies.",
  },
];

export default function LandingPage() {
  const heroTextRef = useRef<HTMLDivElement>(null);
  const [counts, setCounts] = useState({ jobs: 0, companies: 14, challenges: 4 });

  useEffect(() => {
    if (heroTextRef.current) {
      gsap.fromTo(
        heroTextRef.current.children,
        { y: 24, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.75, stagger: 0.1, ease: "power3.out" }
      );
    }

    Promise.all([
      apiFetch<{ total_active_jobs?: number; total_active_internships?: number }>("/jobs/meta").catch(() => null),
      apiFetch<Array<unknown>>("/companies").catch(() => []),
      apiFetch<Array<unknown>>("/coding/challenges").catch(() => []),
    ]).then(([meta, companies, challenges]) => {
      setCounts({
        jobs: (meta?.total_active_jobs || 0) + (meta?.total_active_internships || 0),
        companies: companies.length || 14,
        challenges: challenges.length || 4,
      });
    });
  }, []);

  return (
    <div className="min-h-screen bg-cosmic-grid text-slate-100">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-slate-800/70 bg-[#050816]/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <Link href="/" className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-violet-600 font-bold text-white shadow-lg shadow-indigo-500/30">
              JS
            </div>
            <div>
              <span className="text-lg font-bold tracking-tight text-white">JobSphere AI</span>
              <p className="text-[10px] uppercase tracking-widest text-sky-400">Global Career OS</p>
            </div>
          </Link>

          <nav className="hidden items-center gap-7 text-sm text-slate-300 md:flex">
            <Link href="/jobs" className="hover:text-sky-400 transition">Jobs</Link>
            <Link href="/internships" className="hover:text-sky-400 transition">Internships</Link>
            <Link href="/companies" className="hover:text-sky-400 transition">Companies</Link>
            <Link href="/placement" className="hover:text-sky-400 transition">5-Round Prep</Link>
            <Link href="/coding" className="hover:text-sky-400 transition">Coding Arena</Link>
          </nav>

          <div className="flex items-center gap-3">
            <Link href="/auth/login" className="hidden text-sm font-medium text-slate-300 hover:text-white sm:inline-block">
              Sign In
            </Link>
            <Link href="/auth/register" className="hidden rounded-xl border border-slate-700 px-3.5 py-2 text-sm font-medium text-slate-200 hover:border-sky-400/50 sm:inline-block">
              Register
            </Link>
            <Link href="/dashboard" className="btn-electric rounded-xl px-4 py-2 text-sm font-semibold">
              Open Dashboard
            </Link>
          </div>
        </div>
      </header>

      {/* 3D Hero Section */}
      <section className="mx-auto max-w-7xl px-6 pb-16 pt-12 md:pt-16">
        <div className="grid items-center gap-10 lg:grid-cols-12">
          <div ref={heroTextRef} className="space-y-6 lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-sky-400/30 bg-sky-500/10 px-4 py-1.5 text-xs font-semibold text-sky-300">
              <Sparkles className="h-3.5 w-3.5" />
              ONE PLATFORM. EVERY OPPORTUNITY. YOUR CAREER STARTS HERE.
            </div>
            <h1 className="text-4xl font-extrabold leading-tight tracking-tight text-white md:text-6xl">
              Launch Your Global Tech Career with{" "}
              <span className="gradient-text">JobSphere AI</span>
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-slate-300 md:text-lg">
              Discover verified jobs and internships, optimize your resume with non-destructive AI
              critique, master 5-round company placement simulations, practice 10+ coding languages,
              and track every application in one unified command center.
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link
                href="/dashboard"
                className="btn-electric inline-flex items-center gap-2 rounded-xl px-6 py-3.5 text-sm font-semibold"
              >
                Open Student Dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/jobs"
                className="glass-panel inline-flex items-center gap-2 rounded-xl px-6 py-3.5 text-sm font-semibold text-slate-100 hover:border-sky-400/50"
              >
                Explore Verified Jobs
              </Link>
            </div>

            {/* Live DB Counter Strip */}
            <div className="grid grid-cols-3 gap-4 pt-4">
              <div className="glass-panel rounded-2xl p-4">
                <p className="text-2xl font-bold text-sky-400">{counts.companies}</p>
                <p className="text-xs text-slate-400">Monitored Tech Giants</p>
              </div>
              <div className="glass-panel rounded-2xl p-4">
                <p className="text-2xl font-bold text-violet-400">{counts.jobs}</p>
                <p className="text-xs text-slate-400">Live Verified Listings</p>
              </div>
              <div className="glass-panel rounded-2xl p-4">
                <p className="text-2xl font-bold text-emerald-400">5 Rounds</p>
                <p className="text-xs text-slate-400">Full Placement Sim</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="glass-panel rounded-3xl p-2">
              <HeroScene3D />
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities Grid */}
      <section className="mx-auto max-w-7xl px-6 py-16">
        <div className="mb-10 text-center">
          <h2 className="text-3xl font-bold text-white md:text-4xl">
            Full-Stack Career Intelligence Architecture
          </h2>
          <p className="mt-3 text-slate-400">
            Every module is backed by FastAPI REST endpoints, PostgreSQL/SQLAlchemy persistence, and strict data verification.
          </p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((feat, idx) => {
            const Icon = feat.icon;
            return (
              <motion.div
                key={feat.title}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: idx * 0.05 }}
                className="glass-panel glass-card-hover rounded-2xl p-6"
              >
                <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500/20 to-violet-500/20 border border-sky-400/25">
                  <Icon className="h-5 w-5 text-sky-400" />
                </div>
                <h3 className="text-base font-semibold text-white">{feat.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-400">{feat.desc}</p>
              </motion.div>
            );
          })}
        </div>
      </section>

      <footer className="border-t border-slate-800/80 py-8 text-center text-xs text-slate-500">
        JobSphere AI — One Platform. Every Opportunity. Your Career Starts Here.
      </footer>
    </div>
  );
}

