export interface StudentProfile {
  full_name: string;
  phone: string;
  degree: string;
  branch: string;
  college_name: string;
  graduation_year: number;
  technical_skills: string[];
  preferred_roles: string[];
  preferred_locations: string[];
  experience_level: string;
  target_career: string;
  bio: string;
  linkedin_url: string;
  github_url: string;
  notification_prefs: Record<string, boolean>;
}

export interface User {
  id: string;
  email: string;
  role: "student" | "admin";
  is_verified: boolean;
  is_active: boolean;
  created_at: string;
  profile?: StudentProfile | null;
}

export interface Job {
  id: string;
  external_id?: string | null;
  company_id?: string | null;
  company_name: string;
  company_logo_url?: string | null;
  title: string;
  description: string;
  required_skills: string[];
  education_qualification: string;
  experience_level: string;
  experience_years: string;
  salary_or_stipend: string;
  location: string;
  state?: string | null;
  city?: string | null;
  work_mode?: string;
  is_remote: boolean;
  job_type: string;
  job_category?: string | null;
  internship_category?: string | null;
  is_paid?: boolean | null;
  duration?: string | null;
  deadline?: string | null;
  official_url: string;
  source_platform: string;
  posted_at?: string | null;
  last_verified_at: string;
  verification_status: string;
  fraud_score: number;
  fraud_flags: string[];
  is_approved: boolean;
  is_active?: boolean;
}

export interface JobsMeta {
  total_active_jobs: number;
  total_active_internships: number;
  remote_count: number;
  hybrid_count: number;
  onsite_count: number;
  states: Array<{ name: string; count: number }>;
  cities: Array<{ name: string; count: number }>;
  categories: Array<{ name: string; count: number }>;
  internship_categories: Array<{ name: string; count: number }>;
  companies: Array<{ name: string; count: number }>;
  sources: Array<{ name: string; count: number }>;
}

export interface JobMatch {
  job_id: string;
  job_title: string;
  company_name: string;
  match_score: number;
  matching_skills: string[];
  missing_skills: string[];
  explanation: string;
  recommendations: string[];
  disclaimer: string;
}

export interface RecommendedInternship {
  internship: Job;
  match_score: number;
  why_recommended: string;
  matching_skills: string[];
  missing_skills: string[];
}

export interface Resume {
  id: string;
  version_number: number;
  title: string;
  original_filename: string;
  file_type: string;
  raw_text: string;
  parsed_data: {
    header?: Record<string, string>;
    summary?: string;
    skills?: string[];
    education?: string[];
    projects?: string[];
    experience?: string[];
    certifications?: string[];
  };
  template_name: string;
  is_active: boolean;
  parent_resume_id?: string | null;
  created_at: string;
}

export interface ResumeAnalysis {
  id: string;
  resume_id: string;
  overall_score: number;
  ats_score: number;
  skills_score: number;
  project_score: number;
  experience_score: number;
  education_analysis: {
    detected: boolean;
    entries: string[];
    recommendation: string;
  };
  extracted_skills: string[];
  missing_keywords: string[];
  issues: Array<{
    id: string;
    section: string;
    problem: string;
    suggestion: string;
    priority: string;
  }>;
  proposed_resume_data: Resume["parsed_data"];
  status: "pending_review" | "accepted" | "rejected";
  created_at: string;
}

export interface MockInterview {
  id: string;
  category: string;
  company_name?: string | null;
  mode: "text" | "voice";
  status: "in_progress" | "completed";
  questions: Array<{ index: number; prompt: string; focus: string }>;
  answers: Array<{
    question_index: number;
    answer_text: string;
    technical_score: number;
    communication_score: number;
    clarity_score: number;
    feedback: string;
    missing_concepts: string[];
    strength: string;
  }>;
  total_score?: number | null;
  communication_score?: number | null;
  technical_score?: number | null;
  clarity_score?: number | null;
  report: Record<string, unknown>;
  created_at: string;
  completed_at?: string | null;
}

export interface ApplicationItem {
  id: string;
  job_id?: string | null;
  company_name: string;
  role_title: string;
  job_url: string;
  status: string;
  applied_date?: string | null;
  interview_date?: string | null;
  reminder_at?: string | null;
  notes: string;
  updated_at: string;
}

export interface NotificationItem {
  id: string;
  category: string;
  title: string;
  message: string;
  link: string;
  is_read: boolean;
  email_sent: boolean;
  created_at: string;
}

