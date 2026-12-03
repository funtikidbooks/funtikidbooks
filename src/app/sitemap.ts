import type { MetadataRoute } from "next";
import { CASE_STUDIES } from "@/lib/caseStudies";
import { getJobPostings, getPublishedNewsPosts } from "@/lib/data/site-content";
import { SITE_URL } from "@/lib/seo";

// Without this, Next.js treats a metadata route (sitemap.ts included) as
// fully static — generated once at build time and served unchanged until
// the next deploy. A news post (or job posting) added directly in the
// database, without a code deploy, would then silently never show up in
// sitemap.xml. Revalidating hourly keeps it current without regenerating
// on every single crawler hit.
export const revalidate = 3600;

const STATIC_PAGES = ["", "dich-vu", "du-an", "gioi-thieu", "lien-he", "quy-trinh", "tin-tuc", "tuyen-dung", "chinh-sach-bao-mat", "dieu-khoan"];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // No lastModified on these: it used to be "now" on every hourly refresh,
  // and Google stops trusting dates that always say the page just changed.
  const staticEntries: MetadataRoute.Sitemap = STATIC_PAGES.map((path) => ({
    url: path ? `${SITE_URL}/${path}` : SITE_URL,
    changeFrequency: path === "" ? "weekly" : "monthly",
    priority: path === "" ? 1 : 0.7,
  }));

  // The books with a page of their own (lib/caseStudies.ts).
  const caseEntries: MetadataRoute.Sitemap = CASE_STUDIES.map((c) => ({
    url: `${SITE_URL}/du-an/${c.slug}`,
    lastModified: new Date(c.updated),
    changeFrequency: "monthly",
    priority: 0.8,
  }));

  const posts = await getPublishedNewsPosts().catch(() => []);
  const newsEntries: MetadataRoute.Sitemap = posts.map((post) => ({
    url: `${SITE_URL}/tin-tuc/${post.slug}`,
    lastModified: new Date(post.updated_at ?? post.created_at),
    changeFrequency: "monthly",
    priority: 0.6,
  }));

  const jobPostings = await getJobPostings(false).catch(() => []);
  const jobEntries: MetadataRoute.Sitemap = jobPostings.map((post) => ({
    url: `${SITE_URL}/tuyen-dung/${post.slug}`,
    lastModified: new Date(post.updated_at ?? post.created_at),
    changeFrequency: "monthly",
    priority: 0.6,
  }));

  return [...staticEntries, ...caseEntries, ...newsEntries, ...jobEntries];
}
