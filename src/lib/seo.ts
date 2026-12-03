import type { Metadata } from "next";

// What search engines and link previews (Facebook, Zalo, Messenger) read
// about each public page. One helper, so every page carries the same full
// set: Next merges metadata one level deep, and a page that set only
// openGraph.title used to lose the root's preview picture and site name.

export const SITE_URL = "https://funtikidbooks.com";
export const SITE_NAME = "Funti Kidbooks Studio";
export const SITE_DESCRIPTION =
  "Funti Kidbooks Studio đồng hành cùng tác giả, nhà xuất bản và thương hiệu tạo nên những cuốn sách thiếu nhi giàu hình ảnh và cảm xúc. Minh hoạ sách thiếu nhi, thiết kế nhân vật, dàn trang chuẩn KDP/Amazon.";

export type ShareImage = { url: string; width?: number; height?: number; alt?: string };
export const DEFAULT_SHARE_IMAGE: ShareImage = { url: "/brand/funti-logo.jpg", width: 1175, height: 1174, alt: SITE_NAME };

// The studio's own pages elsewhere (schema.org sameAs).
export const SOCIAL_PROFILES = [
  "https://facebook.com/Funtikidbooks",
  "https://instagram.com/funtikidbooks",
  "https://www.linkedin.com/in/studio-funtikidbooks-0219a3428/",
  "https://www.behance.net/funtikidbooks",
];

export function absoluteUrl(path: string): string {
  return path.startsWith("http") ? path : `${SITE_URL}${path === "/" ? "" : path}`;
}

// `title` is the page's own name; the root layout's template adds
// " · Funti Kidbooks Studio" to the <title>, and the preview gets the same.
export function pageMetadata({
  title,
  description,
  path,
  image,
  type = "website",
  noindex = false,
}: {
  title: string;
  description?: string | null;
  path: string;
  image?: ShareImage | string | null;
  type?: "website" | "article";
  noindex?: boolean;
}): Metadata {
  const fullTitle = `${title} · ${SITE_NAME}`;
  const picture = typeof image === "string" ? { url: image } : (image ?? DEFAULT_SHARE_IMAGE);
  const text = description ?? undefined;
  return {
    title,
    description: text,
    alternates: { canonical: absoluteUrl(path) },
    openGraph: { type, locale: "vi_VN", url: absoluteUrl(path), siteName: SITE_NAME, title: fullTitle, description: text, images: [picture] },
    twitter: { card: "summary_large_image", title: fullTitle, description: text, images: [picture.url] },
    ...(noindex ? { robots: { index: false, follow: false } } : {}),
  };
}

// A <script type="application/ld+json"> body; "<" escaped so text from the
// database can never close the tag (Next's JSON-LD guide).
export function jsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export const ORGANIZATION_ID = `${SITE_URL}/#organization`;

// The studio as the author of something on another page. Search engines
// read each page on its own, so it carries its name, not only the @id.
export const ORGANIZATION_REF = { "@type": "Organization", "@id": ORGANIZATION_ID, name: SITE_NAME, url: SITE_URL };

export function organizationJsonLd() {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": ORGANIZATION_ID,
        name: SITE_NAME,
        url: SITE_URL,
        logo: absoluteUrl(DEFAULT_SHARE_IMAGE.url),
        description: SITE_DESCRIPTION,
        sameAs: SOCIAL_PROFILES,
      },
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        url: SITE_URL,
        name: SITE_NAME,
        inLanguage: "vi",
        publisher: { "@id": ORGANIZATION_ID },
      },
    ],
  };
}

export function breadcrumbJsonLd(items: { name: string; path: string }[]) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: absoluteUrl(it.path) })),
  };
}
