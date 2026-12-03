// The projects that have a page of their own (/du-an/<slug>): one book told
// from its first drawing to the finished book. Every text is in Vietnamese
// and English; every picture carries its proportions (w × h) so the page
// can size it before it loads.
//
// Freddie is made from the pictures already in its project; when the team
// sends the new set (the "Bộ hình cho 6 trang dự án" brief), swap them in
// here. Pictures cut out of a board live in public/case-studies/.
import { PRINCESS_MORE, PROCESS_ART } from "./pageArt";
import { CASE_STUDY_SLUGS } from "./projectActions";

export type Pic = { src: string; w: number; h: number };
export type L10n = { vi: string; en: string };
type Section = { title: L10n; body: L10n };

export type CaseStudy = {
  slug: string;
  projectId: string;
  title: string;
  // The project's category on the Dự án page (its breadcrumb).
  category: string;
  seoTitle: string;
  seoDescription: string;
  kicker: L10n;
  lede: L10n;
  facts: { label: L10n; value: L10n }[];
  journeyTitle: L10n;
  // The finished cover, drawn as a book at the top of the page.
  cover: Pic;
  // The picture a shared link shows (landscape reads best).
  shareImage: Pic;
  // cutout: characters on a transparent background, stood side by side;
  // otherwise the pictures are character boards, shown whole.
  characters: Section & { pics: Pic[]; cutout: boolean };
  roughs: Section & { pics: Pic[] };
  // maxWidth: for pictures smaller than the column, so they aren't blown up.
  compare?: Section & { sketch: Pic; color: Pic; maxWidth?: number };
  details?: Section & { pic: Pic };
  spreads?: Section & { pics: Pic[] };
  printed: Section & { pic: Pic; maxWidth?: number };
  // Three other projects at the end of the page.
  more: string[];
  // When the page last changed (sitemap).
  updated: string;
};

const P = (file: string) => `https://ueixkrrdwptymmawwred.supabase.co/storage/v1/object/public/site-content/projects/${file}`;
const pic = ({ src, w, h }: Pic): Pic => ({ src, w, h });

const PRINCESS_ID = "693127be-e056-49a0-8773-f622cb3ed920";
const FREDDIE_ID = "cffda9ac-eb81-495a-b72b-d28e4512918d";
const AMULET_ID = "717a9293-6c15-46e5-a5fc-8756f9a284bb";
const BA_NGOAI_ID = "ca828cdb-ec6e-459f-9628-a967477d06be";
const TOFFEE_ID = "a1a19e4f-87cc-4547-9229-f424e71aff38";

const PRINCESS: CaseStudy = {
  slug: CASE_STUDY_SLUGS[PRINCESS_ID],
  projectId: PRINCESS_ID,
  title: "Princess and The Frog",
  category: "Sách tranh",
  seoTitle: "Princess and The Frog – minh hoạ bìa sách tranh",
  seoDescription:
    "Funti Kidbooks Studio minh hoạ bìa sách tranh Princess and The Frog: vẽ nhân vật, phác 6 bố cục, lên màu và vẽ chữ bìa, rồi in thành sách.",
  kicker: { vi: "MINH HOẠ BÌA SÁCH TRANH", en: "PICTURE BOOK COVER ILLUSTRATION" },
  lede: {
    vi: "Bìa sách cho câu chuyện cổ tích Công chúa và Hoàng tử Ếch. Funti vẽ trọn từ nhân vật, bố cục, phác thảo, màu đến chữ trên bìa, rồi in thành sách.",
    en: "A cover for the fairy tale of the Princess and the Frog Prince. Funti drew all of it, from the characters, layout, sketch and colour to the cover lettering, and then it went to print.",
  },
  facts: [
    { label: { vi: "Hạng mục", en: "Project" }, value: { vi: "Bìa sách tranh", en: "Picture book cover" } },
    { label: { vi: "Phác thử", en: "Layouts tried" }, value: { vi: "6 bố cục", en: "6 options" } },
    { label: { vi: "Funti vẽ", en: "Funti drew" }, value: { vi: "Nhân vật · Bố cục · Màu · Chữ bìa", en: "Characters · Layout · Colour · Lettering" } },
  ],
  journeyTitle: { vi: "Một bìa sách, sáu bước", en: "One cover, six steps" },
  cover: pic(PROCESS_ART.lettered),
  // Its real size (PROCESS_ART keeps only the proportions): a link preview
  // reads these numbers, and draws a small card for a picture under 600 px.
  shareImage: { src: PROCESS_ART.printed.src, w: 1400, h: 933 },
  characters: {
    title: { vi: "Vẽ nhân vật trước", en: "Characters first" },
    body: {
      vi: "Cô công chúa tóc hồng và chú ếch đội vương miện được vẽ riêng trước khi vào bìa: dáng đứng, nét mặt, trang phục. Chốt nhân vật trước thì cả bìa giữ đúng một tính cách.",
      en: "The pink-haired princess and the crowned frog were drawn on their own before the cover: pose, face, outfit. Settling the characters first keeps the whole cover true to them.",
    },
    pics: PROCESS_ART.characters.map(pic),
    cutout: true,
  },
  roughs: {
    title: { vi: "Sáu cách đặt bố cục", en: "Six ways to lay it out" },
    body: {
      vi: "Phác nhanh bằng nét chì màu: công chúa, chú ếch trên gốc cây, bông hoa và khu rừng, mỗi bản đặt một kiểu. Chọn được bố cục rồi mới vẽ kỹ.",
      en: "Quick coloured-pencil roughs: the princess, the frog on his stump, the flower and the forest, placed a different way each time. The detailed drawing starts only once a layout is chosen.",
    },
    pics: [PROCESS_ART.thumbnails, ...PRINCESS_MORE.roughs].map(pic),
  },
  compare: {
    title: { vi: "Từ nét chì đến màu", en: "From pencil to colour" },
    body: {
      vi: "Bản phác thảo và bản màu trên cùng một khung tranh. Kéo thanh trượt để so từng nét.",
      en: "The sketch and the colour version on the very same canvas. Drag the slider to compare them line by line.",
    },
    sketch: pic(PROCESS_ART.sketch),
    color: pic(PROCESS_ART.color),
  },
  details: {
    title: { vi: "Những chi tiết nhỏ", en: "The little things" },
    body: {
      vi: "Chú ếch đội vương miện, bông hoa có con mắt, những đôi mắt trong thân cây tối. Những thứ nhỏ để các bé dừng lại tìm.",
      en: "A frog in a crown, a flower with an eye, eyes peeking out of a dark tree trunk: small things for children to stop and find.",
    },
    pic: pic(PRINCESS_MORE.details),
  },
  printed: {
    title: { vi: "Thành sách", en: "In print" },
    body: {
      vi: "Bìa hoàn chỉnh với chữ tựa, tên tác giả và dòng “Illustrated by Funti Kidbooks”, rồi in thành cuốn sách.",
      en: "The finished cover with its title, the author's name and “Illustrated by Funti Kidbooks”, printed as a real book.",
    },
    pic: pic(PROCESS_ART.printed),
  },
  more: [AMULET_ID, FREDDIE_ID, BA_NGOAI_ID],
  updated: "2026-12-03",
};

const FREDDIE: CaseStudy = {
  slug: CASE_STUDY_SLUGS[FREDDIE_ID],
  projectId: FREDDIE_ID,
  title: "Freddie the Fox Cub's Big Adventure",
  category: "Sách tranh",
  seoTitle: "Freddie the Fox Cub's Big Adventure – minh hoạ sách tranh",
  seoDescription:
    "Funti Kidbooks Studio minh hoạ sách tranh Freddie the Fox Cub's Big Adventure: nhân vật, storyboard 10 trang đôi, tranh màu và bìa sách.",
  kicker: { vi: "MINH HOẠ SÁCH TRANH", en: "PICTURE BOOK ILLUSTRATION" },
  lede: {
    vi: "Cáo con Freddie rong chơi khắp khu rừng mùa thu và học về tình bạn, niềm vui chơi đùa và giá trị của việc nghỉ ngơi. Funti minh hoạ cả cuốn: nhân vật, storyboard, tranh màu và bìa.",
    en: "Freddie the fox cub romps through an autumn forest and learns about friendship, play and the importance of rest. Funti illustrated the whole book: the characters, the storyboard, the colour spreads and the cover.",
  },
  facts: [
    { label: { vi: "Hạng mục", en: "Project" }, value: { vi: "Minh hoạ sách tranh", en: "Picture book illustration" } },
    { label: { vi: "Storyboard", en: "Storyboard" }, value: { vi: "10 trang đôi", en: "10 spreads" } },
    { label: { vi: "Funti vẽ", en: "Funti drew" }, value: { vi: "Nhân vật · Storyboard · Tranh màu · Bìa", en: "Characters · Storyboard · Colour · Cover" } },
  ],
  journeyTitle: { vi: "Một cuốn sách tranh, sáu bước", en: "One picture book, six steps" },
  cover: { src: P("28c60503-eb88-4c1e-97e8-16afa51d5752.jpg"), w: 1400, h: 1750 },
  shareImage: { src: P("fcdc3aee-4c7b-43a0-983b-a0841708f44f.jpg"), w: 1400, h: 875 },
  characters: {
    title: { vi: "Freddie và các bạn trong rừng", en: "Freddie and his forest friends" },
    body: {
      vi: "Trước khi vào trang, Freddie được vẽ trong nhiều dáng: cuộn tròn ngủ, tung tăng nhảy, nằm lăn giữa bãi hoa. Thỏ, ếch và nhím cũng được vẽ cùng nét màu nước mềm ấy.",
      en: "Before any page, Freddie was drawn in many poses: curled up asleep, leaping, rolling in a patch of flowers. The rabbits, the frog and the hedgehog share the same soft watercolour look.",
    },
    pics: [{ src: P("91bb0360-56e1-430f-ade4-b1ec8d1108ca.jpg"), w: 1400, h: 875 }],
    cutout: false,
  },
  roughs: {
    title: { vi: "Chọn bìa, dựng storyboard", en: "Picking the cover, planning the pages" },
    body: {
      vi: "Bìa có hai bản phác, A và B; bìa hoàn chỉnh đi theo bản B, Freddie ngồi giữa rừng thu cùng hai chú thỏ. Cả cuốn được dựng trước thành storyboard 10 trang đôi, chốt chữ và hình cho từng trang.",
      en: "The cover had two roughs, A and B; the finished cover follows B, with Freddie sitting in the autumn woods between two rabbits. The whole book was planned first as a 10-spread storyboard, setting the words and pictures of every page.",
    },
    pics: [
      { src: P("fcdc3aee-4c7b-43a0-983b-a0841708f44f.jpg"), w: 1400, h: 875 },
      { src: P("ec100dd1-be19-4c28-b1a9-e9ec70408dbf.jpg"), w: 1400, h: 947 },
    ],
  },
  compare: {
    title: { vi: "Từ nét vẽ đến màu", en: "From line to colour" },
    body: {
      vi: "Cùng một dáng Freddie: bản nét và bản màu hoàn chỉnh trên cùng một khung. Kéo thanh trượt để so.",
      en: "The same Freddie as line art and in finished colour, on one canvas. Drag the slider to compare.",
    },
    sketch: { src: "/case-studies/freddie/freddie-phac.jpg", w: 380, h: 430 },
    color: { src: "/case-studies/freddie/freddie-mau.jpg", w: 380, h: 430 },
    maxWidth: 440,
  },
  spreads: {
    title: { vi: "Trang trong sách", en: "Inside the book" },
    body: {
      vi: "Năm trang đôi trong cuốn sách: trên đường đi chơi, Freddie gặp ong, nhím và thỏ.",
      en: "Five spreads from the book: on his day out, Freddie meets a bee, a hedgehog and a bunny.",
    },
    pics: [
      { src: P("cfdf0482-90b0-4f39-8ead-6d1f234bf67f.jpg"), w: 1400, h: 875 },
      { src: P("a92388c3-a036-4b58-a619-9eacd5180401.jpg"), w: 1400, h: 875 },
      { src: P("34520331-c08e-48ec-9995-bf39a9e195b7.jpg"), w: 1400, h: 875 },
      { src: P("36904e62-1091-46ea-87bc-760fc56c858f.jpg"), w: 1400, h: 875 },
      { src: P("07ae321a-a238-4895-9b50-ce15ff5a477a.jpg"), w: 1400, h: 875 },
    ],
  },
  printed: {
    title: { vi: "Thành sách", en: "As a book" },
    body: {
      vi: "Bìa hoàn chỉnh với chữ tựa vẽ tay, dựng thử thành cuốn sách.",
      en: "The finished cover with its hand-lettered title, mocked up as a book.",
    },
    pic: { src: "/case-studies/freddie/freddie-sach.jpg", w: 591, h: 635 },
    maxWidth: 600,
  },
  more: [PRINCESS_ID, AMULET_ID, TOFFEE_ID],
  updated: "2026-12-03",
};

export const CASE_STUDIES: CaseStudy[] = [PRINCESS, FREDDIE];

export function caseStudyBySlug(slug: string): CaseStudy | null {
  return CASE_STUDIES.find((c) => c.slug === slug) ?? null;
}
