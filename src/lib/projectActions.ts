// Small rules behind the project viewer's Thích / Chia sẻ buttons and how
// it lays out a write-up — kept here, free of React, so tests can run them.

// Projects that have a page of their own (content in lib/caseStudies.ts).
// Only the addresses live here, so any link to a project can point at its
// page without loading what is on it.
export const CASE_STUDY_SLUGS: Readonly<Record<string, string>> = {
  "7bb6c363-4fe9-40dd-9c21-a635798c2aac": "mung-ngay-quoc-khanh-2-9",
  "a1a19e4f-87cc-4547-9229-f424e71aff38": "toffee-finds-his-home",
  "a1bc8aea-37e0-42e5-bc06-925d0ea3a7a9": "the-adventures-of-momo-and-dodo",
  "2c081143-e956-49bb-a3f6-9fad7a0a8567": "ping-the-panda",
  "693127be-e056-49a0-8773-f622cb3ed920": "princess-and-the-frog",
  "717a9293-6c15-46e5-a5fc-8756f9a284bb": "the-mystical-amulet",
  "3795f5c1-10d2-4f13-bddd-1ad7c1ee47ca": "hank-the-highland-three-ballerinas",
  "ca828cdb-ec6e-459f-9628-a967477d06be": "ba-ngoai-tren-may",
  "4f1ef684-9b81-4fa1-b012-2cc50ed07729": "harrys-snake-adventure",
  "8e154d19-86a5-47f1-86dc-051178862111": "noras-big-adventure-begins",
  "42f188c2-0ef8-4e3e-878a-8e0c70a4502a": "crabby-crandall",
  "20123543-eddd-4700-925b-e42116ebb415": "great-kid-story",
  "f2d1bfee-cd1b-4902-b2cc-cbb82d7439dd": "cat-holiday-illustration-collection",
  "00957478-d344-43e7-9015-286da7caa391": "the-little-owl-that-said-who-who",
  "835c5a23-ca2e-4fde-8167-f26c07512614": "fabiola-the-blue-flamingo",
  "65c104eb-f6b9-43e3-9523-0219315b34a3": "leo-the-lazy-lion",
  "2faac608-3342-4da8-abe9-2c36e808326d": "chi-dai-mot-gang-tay",
  "bd291936-f549-4286-b89d-ae0b9f9baed1": "minh-la-dieu-tuyet-voi",
  "8a63f10f-68c6-4a32-8ea0-0d6e36dd2b60": "thank-god-im-a-little-girl",
  "33e985e5-3060-4a47-86bd-de3ba3b2b8cc": "thank-god-im-a-little-boy",
  "16fc1128-f14e-4e06-a6c7-bbca7fe8bdaf": "santa-raps",
  "b913b609-dab3-4c39-b1a9-dac41495451a": "an-abcs-adventure-in-animalia-city",
  "08be9179-9f5c-4e59-a64d-2f34455b0976": "lost-cat",
  "13197865-06de-4ae5-83ad-a1f6ff250ffb": "adventure-of-max-and-daisy",
  "e19c54f4-b41f-4bc6-8104-1a0fba4db341": "look-to-the-sky",
  "fc794fbf-6077-45b8-aa2b-ef0a336d4b4b": "the-frog-who-lost-her-ribbit",
  "ce405a23-6cd8-4b01-842f-b431c566935b": "childrens-birthday-party-invitation",
  "4af33563-831a-46da-8d03-367e9cc05744": "the-girl-who-learned-to-fly",
  "5625001c-5746-4198-b1e8-a6c19578a489": "back-to-phonics",
  "fe82cf65-c3e9-4bcb-9cfa-2f02f6b8e16e": "boos-big-adventure",
  "e2f278ca-322c-4e13-bb66-70bb095f2472": "whats-a-kangaburra",
  "d3dc1e3d-51bd-41e5-b4c8-808cffc78aac": "meagle-sayz",
  "cffda9ac-eb81-495a-b72b-d28e4512918d": "freddie-the-fox-cub",
  "071e7d99-32a8-4e88-9226-f415d9ee00e9": "everyday-adventures-two-picture-books",
  "d7c859e2-cfaf-42f6-9279-3734c9985d39": "tiny-mysteries-the-luminous-lane",
  "76bef8b0-f458-45c8-b1f4-391a81e8dcf1": "the-wonderful-wizard-of-oz",
  "d4a87ec4-f549-4ee9-ab62-bf3065be0975": "gwens-book",
  "b48ec18d-30ea-427d-8663-ed16b07e76fe": "the-courageous-coconut",
  "3ed7346b-1ca5-4cb0-ba3c-cd89113320dc": "thumbelina",
  "574b0404-908c-48dd-9fa0-400437a2995f": "adiras-tackle-box",
  "5c4535cf-a6af-4bc5-b9c8-126d83d420e3": "christmas-concept-art",
  "19327c46-37c6-49be-9458-404c551098b5": "the-cat-distribution-system",
  "fd102a59-48c0-438d-a1c7-02d9aeee36fc": "di-hoc",
  "1389cda8-b275-4d31-9f3c-6e0628405bde": "merry-christmas",
  "4af54c53-8fb8-47cc-8f8b-e42d5cdd6bf7": "vegetable-war",
  "f5903e87-a5ef-4acf-aad7-33eef0d5ff70": "marcies-marvelous-microgreens",
  "28cdf27c-40c4-4b90-8200-8cd4d4f61abf": "snowy-and-the-gift",
  "0e3480eb-3d5d-4992-be4b-9a0b7cb9198c": "little-miss-princess",
  "855571e5-866f-4dda-b93a-eb0c63578de1": "drachen-lieben-schokolade",
  "4d8a80cc-978c-47e6-9cd3-f4ab073262ec": "bo-cau-va-chim-se",
  "82e895ca-7635-4806-887c-64c25d9c08fb": "chim-canh-cut-va-lac-da",
  "74d5daeb-68e6-4bf9-827b-319181031189": "binh-nuoc-chanh-mien-phi",
  "3a56e550-c3ab-4b97-a5a6-29d3c5ab6496": "snow-white-and-the-seven-dwarfs",
  "54962ef0-d5d1-4021-854d-6d449f17a4fc": "halloween-character-concept",
  "21b9a0d7-06fe-4c58-8696-a0dd24ed04c9": "inspired-by-hayao-miyazaki",
};

export function caseStudyPath(projectId: string): string | null {
  const slug = CASE_STUDY_SLUGS[projectId];
  return slug ? `/du-an/${slug}` : null;
}

// The address a project opens at: its own page if it has one, otherwise
// the Dự án page, straight onto it.
export function projectPath(projectId: string): string {
  return caseStudyPath(projectId) ?? `/du-an?p=${encodeURIComponent(projectId)}`;
}

// Pictures in a write-up load as they come into view: some write-ups hold
// dozens of full-size boards (Bà Ngoại Trên Mây's add up to about 60 MB).
export function lazyImages(html: string): string {
  return html.replace(/<img\b(?![^>]*\bloading=)/gi, '<img loading="lazy" decoding="async"');
}

// The first picture in a write-up, if any. 51 of the 55 projects start
// their write-up with the cover again, so the viewer shows it only once.
export function firstImageSrc(html: string | null | undefined): string | null {
  const m = /<img\b[^>]*\bsrc="([^"]+)"/i.exec(html ?? "");
  return m ? m[1].replace(/&amp;/g, "&") : null;
}

// The words of a bit of HTML, for comparing two texts.
export function textOf(html: string | null | undefined): string {
  return (html ?? "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

// 52 of the 55 write-ups are the description again, word for word, then
// the pictures — the viewer then shows the description only once.
export function repeatsDescription(content: string | null | undefined, description: string | null | undefined): boolean {
  const d = textOf(description);
  return !!d && textOf(content).includes(d);
}

// A long presentation board (some are 1400 × 8600) is read by scrolling;
// everything else is shrunk to fit the screen.
export function isTallPicture(width: number, height: number): boolean {
  return width > 0 && height / width > 1.6;
}

// Likes a visitor gave, remembered in this browser as a JSON list of ids.
export function parseLikedIds(raw: string | null | undefined): Set<string> {
  try {
    const v: unknown = JSON.parse(raw ?? "[]");
    return new Set(Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
  } catch {
    return new Set();
  }
}

export function withLike(ids: Set<string>, projectId: string, liked: boolean): Set<string> {
  const next = new Set(ids);
  if (liked) next.add(projectId);
  else next.delete(projectId);
  return next;
}

// Phones and tablets get their own share sheet (Zalo, Messenger, Mail…);
// a computer copies the link, which is what people do there anyway.
export function shareMode(canShare: boolean, coarsePointer: boolean): "sheet" | "copy" {
  return canShare && coarsePointer ? "sheet" : "copy";
}
