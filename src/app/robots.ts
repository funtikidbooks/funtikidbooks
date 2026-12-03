import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        // Internal tools — nothing here is meant for search results, and
        // most of it requires login anyway.
        disallow: ["/workspace", "/workspace-demo", "/quan-tri", "/dang-nhap"],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
