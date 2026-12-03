import "server-only";
import { createClient, getViewer } from "@/lib/supabase/server";
import { createPublicClient } from "@/lib/supabase/public";
import type { AccessRole, JobPosting, NewsPost, Project, Review } from "@/lib/types";

// Every function below that can run with `includeUnpublished = false` uses
// the cookie-free public client, not the cookie-aware one from
// lib/supabase/server.ts — that's what lets the marketing pages calling
// them be statically served instead of re-run on every request. Only pass
// `includeUnpublished = true` from a place that already knows the caller is
// a signed-in director/admin (currently: the client-triggered actions in
// lib/actions/editorContent.ts), since that path needs the real session for
// RLS to release draft rows and necessarily makes its caller dynamic.
export async function getProjects(includeUnpublished = false): Promise<Project[]> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return [];
  try {
    const supabase = includeUnpublished ? await createClient() : createPublicClient();
    let query = supabase.from("projects").select("*").order("position", { ascending: true });
    if (!includeUnpublished) query = query.eq("published", true);
    const { data } = await query;
    return (data ?? []) as Project[];
  } catch {
    return [];
  }
}

export async function getPublishedProjects(): Promise<Project[]> {
  return getProjects(false);
}

// What a project's own page needs of every project — its like count and
// the cards at its end — without every write-up's HTML.
export type ProjectCard = Pick<Project, "id" | "title" | "title_en" | "tag" | "cover_image_url" | "like_count" | "view_count">;
export async function getProjectCards(): Promise<ProjectCard[]> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return [];
  try {
    const supabase = createPublicClient();
    const { data } = await supabase
      .from("projects")
      .select("id, title, title_en, tag, cover_image_url, like_count, view_count")
      .eq("published", true)
      .order("position", { ascending: true });
    return (data ?? []) as ProjectCard[];
  } catch {
    return [];
  }
}

// `includeUnpublished` should only be true for a signed-in director/admin —
// RLS still enforces this server-side, this just controls the query filter.
export async function getNewsPosts(includeUnpublished = false): Promise<NewsPost[]> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return [];
  try {
    const supabase = includeUnpublished ? await createClient() : createPublicClient();
    let query = supabase.from("news_posts").select("*").order("created_at", { ascending: false });
    if (!includeUnpublished) query = query.eq("published", true);
    const { data } = await query;
    return (data ?? []) as NewsPost[];
  } catch {
    return [];
  }
}

export async function getPublishedNewsPosts(): Promise<NewsPost[]> {
  return getNewsPosts(false);
}

// RLS already restricts unpublished rows to director/admin sessions, so no
// extra filter is needed here — a non-editor gets null for a draft slug.
// Published only, through the cookie-free client: the article pages stay
// static (prerendered, served straight from the CDN). A director/admin
// opening a draft's link gets it from the browser instead — see
// fetchDraftNewsPost in lib/actions/editorContent.ts.
export async function getNewsPostBySlug(slug: string, asEditor = false): Promise<NewsPost | null> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return null;
  try {
    const supabase = asEditor ? await createClient() : createPublicClient();
    let query = supabase.from("news_posts").select("*").eq("slug", slug);
    if (!asEditor) query = query.eq("published", true);
    const { data } = await query.maybeSingle();
    return (data as NewsPost) ?? null;
  } catch {
    return null;
  }
}

// Every published article, for prerendering at build.
export async function getPublishedNewsSlugs(): Promise<string[]> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return [];
  try {
    const { data } = await createPublicClient().from("news_posts").select("slug").eq("published", true);
    return (data ?? []).map((r) => r.slug as string);
  } catch {
    return [];
  }
}

export async function getJobPostings(includeUnpublished = false): Promise<JobPosting[]> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return [];
  try {
    const supabase = includeUnpublished ? await createClient() : createPublicClient();
    let query = supabase.from("job_postings").select("*").order("created_at", { ascending: false });
    if (!includeUnpublished) query = query.eq("published", true);
    const { data } = await query;
    return (data ?? []) as JobPosting[];
  } catch {
    return [];
  }
}

// Same as getNewsPostBySlug: published only unless asked for by an editor
// (RLS restricts unpublished rows to director/admin sessions anyway).
export async function getJobPostingBySlug(slug: string, asEditor = false): Promise<JobPosting | null> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return null;
  try {
    const supabase = asEditor ? await createClient() : createPublicClient();
    let query = supabase.from("job_postings").select("*").eq("slug", slug);
    if (!asEditor) query = query.eq("published", true);
    const { data } = await query.maybeSingle();
    return (data as JobPosting) ?? null;
  } catch {
    return null;
  }
}

export async function getPublishedJobSlugs(): Promise<string[]> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return [];
  try {
    const { data } = await createPublicClient().from("job_postings").select("slug").eq("published", true);
    return (data ?? []).map((r) => r.slug as string);
  } catch {
    return [];
  }
}

export async function getReviews(includeUnpublished = false): Promise<Review[]> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return [];
  try {
    const supabase = includeUnpublished ? await createClient() : createPublicClient();
    let query = supabase.from("reviews").select("*").order("position", { ascending: true });
    if (!includeUnpublished) query = query.eq("published", true);
    const { data } = await query;
    return (data ?? []) as Review[];
  } catch {
    return [];
  }
}

export async function getSiteSettings(keys: string[]): Promise<Record<string, string>> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return {};
  try {
    const supabase = createPublicClient();
    const { data } = await supabase.from("site_settings").select("key, value").in("key", keys);
    const map: Record<string, string> = {};
    for (const row of data ?? []) map[row.key] = row.value;
    return map;
  } catch {
    return {};
  }
}

export async function getHeroSlides(key: string, fallback: string[]): Promise<string[]> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return fallback;
  try {
    const supabase = createPublicClient();
    const { data } = await supabase.from("site_settings").select("value").eq("key", key).maybeSingle();
    if (!data?.value) return fallback;
    const parsed = JSON.parse(data.value);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : fallback;
  } catch {
    return fallback;
  }
}

// Generic structured content stored as JSON under one site_settings key —
// used for admin-editable lists (About page timeline, team roster) that
// don't warrant their own database table.
export async function getJsonSetting<T>(key: string, fallback: T): Promise<T> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return fallback;
  try {
    const supabase = createPublicClient();
    const { data } = await supabase.from("site_settings").select("value").eq("key", key).maybeSingle();
    if (!data?.value) return fallback;
    return JSON.parse(data.value) as T;
  } catch {
    return fallback;
  }
}

// Used by public marketing pages to decide whether to show inline
// "edit this page" affordances (add/replace content) for the current user.
export async function getContentEditorRole(): Promise<AccessRole | null> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return null;
  try {
    const viewer = await getViewer();
    if (!viewer) return null;
    return viewer.accessRole === "director" || viewer.accessRole === "admin" ? viewer.accessRole : null;
  } catch {
    return null;
  }
}
