import type { Metadata } from "next";
import { getJsonSetting, getPublishedProjects } from "@/lib/data/site-content";
import { PROCESS_ART } from "@/lib/pageArt";
import { CARD_ART_KEY, DEFAULT_CARD_ART } from "@/lib/projectCards";
import { CaseStudyContent, type MoreProject } from "./CaseStudyContent";

// A sample of the new, fuller project page, made with the one book whose
// every stage is in its project (Princess and The Frog). Not in the menu
// and kept off search engines: it is there to be tried on a phone, an iPad
// and a computer before the other books get pages like it.
export const metadata: Metadata = {
  title: "Princess and The Frog · Xem thử trang dự án",
  robots: { index: false, follow: false },
};

// Three picture books from the featured list, shown with their card art.
const MORE_IDS = [
  "717a9293-6c15-46e5-a5fc-8756f9a284bb", // The Mystical Amulet
  "cffda9ac-eb81-495a-b72b-d28e4512918d", // Freddie the Fox Cubs
  "ca828cdb-ec6e-459f-9628-a967477d06be", // Bà Ngoại Trên Mây
];

export default async function CaseStudyPreviewPage() {
  const [projects, cardArt] = await Promise.all([getPublishedProjects(), getJsonSetting<Record<string, string>>(CARD_ART_KEY, {})]);
  const self = projects.find((p) => p.id === PROCESS_ART.project.projectId);
  const more: MoreProject[] = MORE_IDS.flatMap((id) => {
    const p = projects.find((x) => x.id === id);
    const art = p && (cardArt[id] ?? DEFAULT_CARD_ART[id] ?? p.cover_image_url);
    return p && art ? [{ id, title: p.title, title_en: p.title_en, tag: p.tag, art }] : [];
  });
  return <CaseStudyContent likeCount={self?.like_count ?? 0} more={more} />;
}
