import type { Metadata } from "next";
import { NewsArticleView } from "@/components/site/NewsArticleView";
import { DraftPost } from "@/components/site/DraftPost";
import { getNewsPostBySlug, getPublishedNewsSlugs } from "@/lib/data/site-content";
import { resizedUrl } from "@/lib/imageTransform";
import { absoluteUrl, breadcrumbJsonLd, jsonLd, ORGANIZATION_REF, pageMetadata } from "@/lib/seo";

// Static like the rest of the public site — no cookies in the render path
// (they made every view a fresh render in Singapore). Published articles are
// prerendered and refreshed when one is saved (revalidatePath in
// lib/actions/admin.ts); the language and edit rights are picked up in the
// browser, and a draft's link shows the draft to an editor (DraftPost).
export async function generateStaticParams() {
  return (await getPublishedNewsSlugs()).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const post = await getNewsPostBySlug(slug);
  if (!post) return { title: "Tin tức", robots: { index: false } };
  return pageMetadata({
    title: post.title,
    description: post.excerpt,
    path: `/tin-tuc/${post.slug}`,
    image: post.cover_image_url ? { url: resizedUrl(post.cover_image_url, 1400)!, alt: post.title } : null,
    type: "article",
  });
}

export default async function NewsArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = await getNewsPostBySlug(slug);
  if (!post) return <DraftPost kind="news" slug={slug} />;
  const path = `/tin-tuc/${post.slug}`;
  const structured = {
    "@context": "https://schema.org",
    "@graph": [
      breadcrumbJsonLd([
        { name: "Trang chủ", path: "/" },
        { name: "Tin tức", path: "/tin-tuc" },
        { name: post.title, path },
      ]),
      {
        "@type": "BlogPosting",
        headline: post.title,
        description: post.excerpt ?? undefined,
        image: post.cover_image_url ? [resizedUrl(post.cover_image_url, 1400)] : undefined,
        datePublished: post.created_at,
        dateModified: post.updated_at,
        author: ORGANIZATION_REF,
        publisher: ORGANIZATION_REF,
        mainEntityOfPage: absoluteUrl(path),
        inLanguage: "vi",
      },
    ],
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(structured) }} />
      <NewsArticleView initialPost={post} />
    </>
  );
}
