import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CaseStudyView, type MoreProject } from "@/components/site/CaseStudyView";
import { CASE_STUDIES, caseStudyBySlug, type Pic } from "@/lib/caseStudies";
import { genreOf, pickMore } from "@/lib/caseStudyRules";
import { getJsonSetting, getProjectCards, type ProjectCard } from "@/lib/data/site-content";
import { isSupabaseStorageUrl, resizedUrl } from "@/lib/imageTransform";
import { CARD_ART_KEY, DEFAULT_CARD_ART } from "@/lib/projectCards";
import { absoluteUrl, breadcrumbJsonLd, jsonLd, ORGANIZATION_REF, pageMetadata } from "@/lib/seo";

// A project's own page: static, one per entry in lib/caseStudies.ts (every
// published project); any other address under /du-an/ is a 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return CASE_STUDIES.map((c) => ({ slug: c.slug }));
}

// The picture a shared link shows, no bigger than it needs to be: some
// uploads are 4724 px wide and 3 MB.
function sharePicture(p: Pic) {
  if (isSupabaseStorageUrl(p.src) && p.w > 1400) return { url: resizedUrl(p.src, 1400)!, width: 1400, height: Math.round((p.h * 1400) / p.w) };
  return { url: p.src, width: p.w, height: p.h };
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const study = caseStudyBySlug((await params).slug);
  if (!study) return {};
  return pageMetadata({
    title: study.seoTitle,
    description: study.seoDescription,
    path: `/du-an/${study.slug}`,
    image: { ...sharePicture(study.shareImage), alt: study.title },
    type: "article",
  });
}

export default async function CaseStudyPage({ params }: { params: Promise<{ slug: string }> }) {
  const study = caseStudyBySlug((await params).slug);
  if (!study) notFound();

  const [projects, cardArt] = await Promise.all([getProjectCards(), getJsonSetting<Record<string, string>>(CARD_ART_KEY, {})]);
  const self = projects.find((p) => p.id === study.projectId);
  const artOf = (p: ProjectCard) => cardArt[p.id] ?? DEFAULT_CARD_ART[p.id] ?? p.cover_image_url;
  const picks = study.more
    ? study.more.flatMap((id) => projects.filter((p) => p.id === id))
    : pickMore(study.projectId, study.category, projects, (p) => !!artOf(p));
  const more: MoreProject[] = picks.flatMap((p) => {
    const art = artOf(p);
    return art ? [{ id: p.id, title: p.title, title_en: p.title_en, tag: p.tag, art }] : [];
  });

  const url = absoluteUrl(`/du-an/${study.slug}`);
  const structured = {
    "@context": "https://schema.org",
    "@graph": [
      breadcrumbJsonLd([
        { name: "Trang chủ", path: "/" },
        { name: "Dự án", path: "/du-an" },
        { name: study.title, path: `/du-an/${study.slug}` },
      ]),
      {
        "@type": "CreativeWork",
        name: study.title,
        description: study.seoDescription,
        url,
        image: [...new Set([study.cover.src, study.shareImage.src])].map(absoluteUrl),
        genre: genreOf(study.category),
        inLanguage: "vi",
        creator: ORGANIZATION_REF,
        dateModified: study.updated,
      },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(structured) }} />
      <CaseStudyView study={study} likeCount={self?.like_count ?? 0} more={more} />
    </>
  );
}
