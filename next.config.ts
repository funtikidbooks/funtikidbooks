import type { NextConfig } from "next";
import { CASE_STUDY_SLUGS } from "./src/lib/projectActions";

const nextConfig: NextConfig = {
  // Baked into the client bundle so AutoReloadWatchdog can compare it against
  // /api/build-id and reload a tab that is still running an older deploy.
  env: { NEXT_PUBLIC_BUILD_ID: process.env.VERCEL_GIT_COMMIT_SHA ?? "" },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },
    ],
  },
  async redirects() {
    return [
      // The sample of the new project page (3/12/2026) became the real one.
      { source: "/xem-thu-du-an", destination: "/du-an/princess-and-the-frog", permanent: true },
      // Links shared before a book had its own page (/du-an?p=<id>) open it.
      ...Object.entries(CASE_STUDY_SLUGS).map(([id, slug]) => ({
        source: "/du-an",
        has: [{ type: "query" as const, key: "p", value: id }],
        destination: `/du-an/${slug}`,
        permanent: true,
      })),
    ];
  },
  experimental: {
    serverActions: {
      // Default is 1MB — too small for real illustration files uploaded as
      // covers/gallery images, and now for brush packs (lib/actions/brushes.ts
      // allows up to 500MB). Matches the largest app-level check in the repo.
      bodySizeLimit: "500mb",
    },
  },
};

export default nextConfig;
