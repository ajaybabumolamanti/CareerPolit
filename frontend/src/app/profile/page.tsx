"use client";

import React, { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

export default function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const [form, setForm] = useState({
    full_name: "",
    phone: "",
    degree: "",
    branch: "",
    college_name: "",
    graduation_year: 2026,
    technical_skills: "",
    preferred_roles: "",
    preferred_locations: "",
    experience_level: "Fresher",
    target_career: "Software Engineer",
    bio: "",
  });
  const [msg, setMsg] = useState("");

  useEffect(() => {
    if (user?.profile) {
      const p = user.profile;
      setForm({
        full_name: p.full_name,
        phone: p.phone,
        degree: p.degree,
        branch: p.branch,
        college_name: p.college_name,
        graduation_year: p.graduation_year,
        technical_skills: (p.technical_skills || []).join(", "),
        preferred_roles: (p.preferred_roles || []).join(", "),
        preferred_locations: (p.preferred_locations || []).join(", "),
        experience_level: p.experience_level,
        target_career: p.target_career,
        bio: p.bio,
      });
    }
  }, [user]);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    await apiFetch("/auth/profile", {
      method: "PUT",
      body: JSON.stringify({
        ...form,
        graduation_year: Number(form.graduation_year),
        technical_skills: form.technical_skills.split(",").map((s) => s.trim()).filter(Boolean),
        preferred_roles: form.preferred_roles.split(",").map((s) => s.trim()).filter(Boolean),
        preferred_locations: form.preferred_locations.split(",").map((s) => s.trim()).filter(Boolean),
      }),
    });
    await refreshUser();
    setMsg("Profile updated successfully.");
  }

  return (
    <AppShell title="Student Profile Management" subtitle="Keep your skills, target career, and academic details updated">
      <form onSubmit={saveProfile} className="glass-panel max-w-3xl space-y-4 rounded-2xl p-6">
        {msg && <div className="rounded-xl bg-emerald-500/15 px-4 py-2 text-xs text-emerald-300">{msg}</div>}
        <div className="grid gap-4 md:grid-cols-2">
          <input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} placeholder="Full Name" className="input-dark text-sm" />
          <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="Phone" className="input-dark text-sm" />
          <input value={form.degree} onChange={(e) => setForm({ ...form, degree: e.target.value })} placeholder="Degree" className="input-dark text-sm" />
          <input value={form.branch} onChange={(e) => setForm({ ...form, branch: e.target.value })} placeholder="Branch" className="input-dark text-sm" />
          <input value={form.college_name} onChange={(e) => setForm({ ...form, college_name: e.target.value })} placeholder="College" className="input-dark text-sm" />
          <input type="number" value={form.graduation_year} onChange={(e) => setForm({ ...form, graduation_year: Number(e.target.value) })} className="input-dark text-sm" />
          <input value={form.target_career} onChange={(e) => setForm({ ...form, target_career: e.target.value })} placeholder="Target Career" className="input-dark text-sm" />
          <input value={form.experience_level} onChange={(e) => setForm({ ...form, experience_level: e.target.value })} placeholder="Experience Level" className="input-dark text-sm" />
        </div>
        <input value={form.technical_skills} onChange={(e) => setForm({ ...form, technical_skills: e.target.value })} placeholder="Skills (comma-separated)" className="input-dark w-full text-sm" />
        <input value={form.preferred_roles} onChange={(e) => setForm({ ...form, preferred_roles: e.target.value })} placeholder="Preferred Roles" className="input-dark w-full text-sm" />
        <input value={form.preferred_locations} onChange={(e) => setForm({ ...form, preferred_locations: e.target.value })} placeholder="Preferred Locations" className="input-dark w-full text-sm" />
        <textarea rows={3} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} placeholder="Bio" className="input-dark w-full text-sm" />
        <button className="btn-electric rounded-xl px-6 py-2.5 text-sm font-semibold">Save Profile</button>
      </form>
    </AppShell>
  );
}

