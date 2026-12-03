import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CaseStudyView, type MoreProject } from "@/components/site/CaseStudyView";
import { CASE_STUDIES, caseStudyBySlug } from "@/lib/caseStudies";
import { getJsonSetting, getPublishedProjects } from "@/lib/data/site-content";
import { CARD_ART_KEY, DEFAULT_CARD_ART } from "@/lib/projectCards";
import { absoluteUrl, breadcrumbJsonLd, jsonLd, ORGANIZATION_REF, pageMetadata } from "@/lib/seo";

// A project's own page (Princess and The Frog, Freddie…): static, one per
// entry in lib/caseStudies.ts; any other address under /du-an/ is a 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return CASE_STUDIES.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const study = caseStudyBySlug((await params).slug);
  if (!study) return {};
  return pageMetadata({
    title: study.seoTitle,
    description: study.seoDescription,
    path: `/du-an/${study.slug}`,
    image: { url: study.shareImage.src, width: study.shareImage.w, height: study.shareImage.h, alt: study.title },
    type: "article",
  });
}

export default async function CaseStudyPage({ params }: { params: Promise<{ slug: string }> }) {
  const study = caseStudyBySlug((await params).slug);
  if (!study) notFound();

  const [projects, cardArt] = await Promise.all([getPublishedProjects(), getJsonSetting<Record<string, string>>(CARD_ART_KEY, {})]);
  const self = projects.find((p) => p.id === study.projectId);
  const more: MoreProject[] = study.more.flatMap((id) => {
    const p = projects.find((x) => x.id === id);
    const art = p && (cardArt[id] ?? DEFAULT_CARD_ART[id] ?? p.cover_image_url);
    return p && art ? [{ id, title: p.title, title_en: p.title_en, tag: p.tag, art }] : [];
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
        image: [study.cover.src, study.shareImage.src].map(absoluteUrl),
        genre: "Sách tranh thiếu nhi",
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
