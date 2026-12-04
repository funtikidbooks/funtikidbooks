"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useMemo, useRef, useState, type CSSProperties, type MouseEvent } from "react";
import { Book3DStatic } from "@/components/site/Book3DStatic";
import { Bookshelf, SHELF_TURN } from "@/components/site/Bookshelf";
import { BookViewer } from "@/components/site/BookViewer";
import { CtaBanner } from "@/components/site/CtaBanner";
import { PartnersMarquee } from "@/components/site/PartnersMarquee";
import { Reveal } from "@/components/site/Reveal";
import { ServicesGrid } from "@/components/site/ServicesGrid";
import { SketchCompare } from "@/components/site/SketchCompare";
import { Sparkle, Squiggle, StepIcon, Tape, WaveEdge } from "@/components/site/Doodles";
import { useDict } from "@/components/site/LocaleProvider";
import { useViewer } from "@/components/site/ViewerProvider";
import type { ImageTransform } from "@/components/site/EditableImage";
import { shelfImage, shortTitle, type ShelfBook } from "@/lib/bookshelf";
import { HERO_BOOKS, HOME_GALLERY, SERVICE_ART, type ComparePair, type HomeArt } from "@/lib/homeArt";
import { resizedUrl } from "@/lib/imageTransform";
import { projectPath } from "@/lib/projectActions";
import { bookWidth, rowSpan } from "@/lib/shelfRows";
import type { Project, Review } from "@/lib/types";

// The home page, drawn around the studio's own pictures: real books in 3D
// on the opening screen, the Funti bookshelf (open any book and turn its
// pages), the services shown with real art, a wall of spreads, sketch →
// colour, what clients say, the team.

const GALLERY_FIRST = 12;

// How much of a book the next one stands over, in the hero.
const HERO_OVERLAP = 0.3;

// Each picture to whichever column is shortest so far — an even wall
// whatever the mix of wide spreads and tall character art.
function spread(items: HomeArt[], n: number) {
  const cols = Array.from({ length: n }, () => ({ h: 0, items: [] as HomeArt[] }));
  for (const it of items) {
    const c = cols.reduce((a, b) => (b.h < a.h - 0.001 ? b : a));
    c.items.push(it);
    c.h += it.h / it.w + 0.06;
  }
  return cols.map((c) => c.items);
}

function SectionHead({ kicker, title, body, align = "center" }: { kicker: string; title: React.ReactNode; body?: string; align?: "center" | "left" }) {
  return (
    <div className={`flex flex-col gap-2 ${align === "center" ? "items-center text-center" : "items-start text-left"}`}>
      <div className="text-xs font-bold tracking-[0.12em]" style={{ color: "var(--color-accent-2-700)" }}>
        {kicker}
      </div>
      <h2 className="text-[28px] sm:text-[34px] leading-tight" style={{ textWrap: "balance" }}>
        {title}
      </h2>
      {body && (
        <p className="max-w-[560px]" style={{ color: "var(--color-neutral-700)" }}>
          {body}
        </p>
      )}
    </div>
  );
}

// A book on the opening screen: one of the chosen covers, as its book on
// the shelf so a click opens it. A chosen one that isn't on the shelf
// gives its place to the next book from the shelf (with none left, it
// stays, and links to its project).
type HeroItem = { key: string; title: string; src: string; w: number; h: number; href: string; book?: ShelfBook };

function heroItems(chosen: HomeArt[], shelf: ShelfBook[]): HeroItem[] {
  const onShelf = new Map(shelf.map((b) => [b.projectId, b]));
  const spare = shelf.filter((b) => !chosen.some((c) => c.projectId === b.projectId));
  return chosen.map((c): HeroItem => {
    const b = onShelf.get(c.projectId) ?? spare.shift();
    if (!b) return { key: c.projectId, title: c.title, src: resizedUrl(c.src, 720) ?? c.src, w: c.w, h: c.h, href: projectPath(c.projectId) };
    return { key: b.slug, title: shortTitle(b.title), src: shelfImage(b.cover.src, 720), w: b.cover.w, h: b.cover.h, href: projectPath(b.projectId), book: b };
  });
}

// Real books standing in a row on a round of the studio's sky blue, turned
// the same way as on the bookshelf, each tucked behind the next; Funti
// peeks over the last one. They spring up like a pop-up book when the page
// opens; a click takes one out and opens it.
function HeroBooks({
  items,
  note,
  openLabel,
  out,
  back,
  onOpen,
}: {
  items: HeroItem[];
  note: string;
  openLabel: string;
  out: string | null;
  back: string | null;
  onOpen: (book: ShelfBook, el: HTMLElement) => void;
}) {
  const widths = items.map((b) => bookWidth(b.w / b.h));
  const total = rowSpan(widths, HERO_OVERLAP);
  const pct = (v: number) => `${((v / total) * 100).toFixed(2)}%`;

  function click(e: MouseEvent<HTMLAnchorElement>, b?: ShelfBook) {
    if (!b || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    onOpen(b, e.currentTarget);
  }

  return (
    <figure className="relative mx-auto flex w-full max-w-[440px] flex-col items-center gap-3 sm:max-w-[540px] lg:max-w-none">
      <div className="relative w-full" style={{ padding: "12% 9% 5%" }}>
        {/* The wall behind: one soft round of the studio's sky blue. */}
        <div
          className="absolute left-1/2 -translate-x-1/2 rounded-full"
          style={{ width: "70%", aspectRatio: "1", bottom: "1%", background: "var(--color-accent-2-100)" }}
          aria-hidden
        />
        <Sparkle size={22} className="absolute" style={{ left: "4%", top: "16%" }} />
        <Sparkle size={14} color="var(--color-accent-2-500)" className="absolute" style={{ right: "5%", top: "7%" }} />
        <Sparkle size={12} className="absolute" style={{ left: "14%", top: "40%" }} />

        <div className="relative flex items-end" style={{ ["--ry" as string]: `${SHELF_TURN}deg` } as CSSProperties}>
          {items.map((b, i) => (
            <a
              key={b.key}
              href={b.href}
              className="fk-hero-book"
              data-out={(b.book && out === b.book.slug) || undefined}
              data-back={(b.book && back === b.book.slug) || undefined}
              style={
                {
                  width: pct(widths[i]),
                  marginLeft: i ? pct(-HERO_OVERLAP * widths[i - 1]) : undefined,
                  ["--delay" as string]: `${0.15 + i * 0.14}s`,
                } as CSSProperties
              }
              onClick={(e) => click(e, b.book)}
              aria-label={b.book ? `${openLabel}: ${b.title}` : b.title}
            >
              {i === items.length - 1 && (
                // Funti, peeking over the last book from behind it
                <span className="pointer-events-none absolute block" style={{ right: "8%", bottom: "88%", width: "40%", zIndex: -1 }} aria-hidden>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/brand/funti-mascot-256.webp" alt="" className="fk-bob block w-full" draggable={false} />
                </span>
              )}
              <span className="fk-book-shadow" aria-hidden />
              <span className="fk-popup block">
                <span className="fk-lift">
                  <Book3DStatic src={b.src} w={b.w} h={b.h} alt={b.title} eager />
                </span>
              </span>
            </a>
          ))}
        </div>
      </div>
      <figcaption className="text-center text-[12.5px] sm:text-[13px]" style={{ color: "var(--color-neutral-600)" }}>
        {note}
      </figcaption>
    </figure>
  );
}

// A project as the home page needs it.

export type HomeProject = Pick<Project, "id" | "title" | "title_en">;

export function HomeContent({
  projects,
  reviews,
  serviceImages,
  serviceTransforms,
  compare,
  shelf,
}: {
  projects: HomeProject[];
  reviews: Review[];
  serviceImages: Record<number, string>;
  serviceTransforms: Record<number, ImageTransform>;
  compare: ComparePair;
  shelf: ShelfBook[];
}) {
  const { t, locale } = useDict();
  const { canEdit } = useViewer();
  const h = t.homeV2;
  const [showAll, setShowAll] = useState(false);

  // The book taken off the shelf (or the hero) and open in front of the
  // page, and the one just put back (it pops into place).
  const [opened, setOpened] = useState<{ book: ShelfBook; from: DOMRect | null; el: HTMLElement } | null>(null);
  const [back, setBack] = useState<string | null>(null);
  const backTimer = useRef(0);
  const openBook = useCallback((book: ShelfBook, el: HTMLElement) => {
    const cover = el.querySelector<HTMLElement>("[data-cover]") ?? el;
    setOpened({ book, from: cover.getBoundingClientRect(), el });
  }, []);
  const closeBook = useCallback(() => {
    const cur = opened;
    setOpened(null);
    if (!cur) return;
    setBack(cur.book.slug);
    cur.el.focus({ preventScroll: true });
    window.clearTimeout(backTimer.current);
    backTimer.current = window.setTimeout(() => setBack(null), 700);
  }, [opened]);

  const byId = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);
  const titleOf = (p: HomeProject) => (locale === "en" && p.title_en ? p.title_en : p.title);
  const heroBooks = useMemo(() => heroItems(HERO_BOOKS.filter((b) => byId.has(b.projectId)), shelf), [byId, shelf]);
  const gallery = HOME_GALLERY.filter((g) => byId.has(g.projectId));
  const shown = showAll ? gallery : gallery.slice(0, GALLERY_FIRST);
  // Uploaded pictures win; a card nobody has given one gets a real project's.
  const services = { ...SERVICE_ART, ...serviceImages };

  const rated = reviews.filter((r) => r.rating > 0);
  const avg = rated.length ? (rated.reduce((s, r) => s + r.rating, 0) / rated.length).toFixed(1) : null;
  const quotes = reviews.slice(0, 3);
  const noteBg = ["var(--color-accent-100)", "var(--color-accent-2-100)", "var(--color-neutral-100)"];
  const noteTilt = [-1.4, 1, -0.6];

  return (
    <>
      {/* ------------------------------------------------------------ HERO */}
      <section className="fk-paper overflow-hidden">
        <div className="site-container grid grid-cols-1 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] items-center gap-8 lg:gap-14 pt-6 pb-14 sm:pt-10 lg:py-20">

          {/* Centred under the books on a phone/iPad; a left-aligned column beside them on a computer. */}
          <div className="fk-hero-copy flex flex-col items-center text-center lg:items-start lg:text-left min-w-0">
            <span
              className="inline-flex items-center gap-1.5 rounded-full pl-2.5 pr-3.5 py-1.5 text-[12.5px] font-bold"
              style={{ background: "var(--color-accent-2-100)", color: "var(--color-accent-2-800)" }}
            >
              <StepIcon step={1} size={16} />
              {h.chip}
            </span>
            {/* Two lines on a wide column; four even ones on a phone — it only ever breaks between phrases. */}
            <h1 className="fk-hero-title mt-5">
              <span className="fk-hero-line">
                <span className="fk-phrase">{h.heroTitleA}</span>{" "}
                <span className="fk-phrase">
                  <span className="relative" style={{ color: "var(--color-accent-600)" }}>
                    {h.heroTitleHighlight}
                    <Squiggle />
                  </span>
                  ,
                </span>
              </span>{" "}
              <span className="fk-hero-line">
                <span className="fk-phrase">{h.heroTitleB1}</span> <span className="fk-phrase">{h.heroTitleB2}</span>
              </span>
            </h1>
            <p className="mt-5 text-[16px] sm:text-[17px] leading-relaxed max-w-[34em]" style={{ color: "var(--color-neutral-700)", textWrap: "pretty" }}>
              {t.home.heroBody}
            </p>
            <div className="mt-8 flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
              <Link href="/cong-viec" className="btn btn-primary btn-lg w-full sm:w-auto">
                {h.heroCta} →
              </Link>
              <a href="#tu-sach" className="btn btn-secondary btn-lg w-full sm:w-auto">
                <StepIcon step={3} size={20} />
                {h.heroFlip}
              </a>
            </div>
            <dl className="fk-hero-stats mt-9 pt-6 w-full max-w-[520px] grid grid-cols-3" style={{ borderTop: "1px solid var(--color-neutral-200)" }}>
              {[
                ...(avg ? [{ value: avg, stars: true, label: h.reviewsCount.replace("{n}", String(rated.length)) }] : []),
                ...t.home.stats.slice(0, 2).map((s) => ({ value: s.value, stars: false, label: s.label })),
              ].map((s) => (
                <div key={s.label} className="flex flex-col-reverse justify-end gap-1.5 px-2 sm:px-4 lg:first:pl-0">
                  <dt className="text-[12.5px] sm:text-[13px] leading-snug" style={{ color: "var(--color-neutral-600)" }}>
                    {s.label}
                  </dt>
                  <dd className="flex items-center justify-center lg:justify-start gap-1.5 leading-none">
                    <span className="text-[24px] sm:text-[28px]" style={{ fontFamily: "var(--font-heading)", fontWeight: 700 }}>
                      {s.value}
                    </span>
                    {s.stars && (
                      <span className="text-[13px] tracking-[1px]" style={{ color: "var(--color-accent-500)" }} aria-hidden>
                        <span className="sm:hidden">★</span>
                        <span className="hidden sm:inline">★★★★★</span>
                      </span>
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
          {/* On a phone the books come first, so the opening screen shows art. */}
          <div className="order-first lg:order-none min-w-0">
            <HeroBooks items={heroBooks} note={h.shelfNote} openLabel={h.shelf.openBook} out={opened?.book.slug ?? null} back={back} onOpen={openBook} />
          </div>
        </div>
      </section>

      {/* ----------------------------------------------- THE BOOKSHELF */}
      <div id="tu-sach" style={{ scrollMarginTop: 72 }}>
        <WaveEdge fill="var(--color-surface)" />
        <section className="py-12 sm:py-16" style={{ background: "var(--color-surface)" }}>
          <div className="fk-shelf-wrap flex flex-col items-center gap-4 sm:gap-6">
            <SectionHead kicker={h.shelf.kicker} title={h.shelf.title} body={h.shelf.body.replace("{n}", String(shelf.length))} />
            <Bookshelf books={shelf} openLabel={h.shelf.openBook} out={opened?.book.slug ?? null} back={back} onOpen={openBook} />
          </div>
        </section>
        <div style={{ background: "var(--color-surface)" }}>
          <WaveEdge fill="var(--color-bg)" flip />
        </div>
      </div>
      {opened && <BookViewer book={opened.book} from={opened.from} locale={locale === "en" ? "en" : "vi"} text={h.viewer} onClose={closeBook} />}

      {/* ------------------------------------------------------ SERVICES */}
      <section className="site-container py-14 sm:py-20 flex flex-col gap-10">
        <Reveal>
          <SectionHead kicker={h.servicesKicker} title={h.servicesTitle} body={h.servicesBody} />
        </Reveal>
        <Reveal delay={100}>
          <ServicesGrid services={t.home.services} initialImages={services} initialTransforms={serviceTransforms} canEdit={canEdit} />
        </Reveal>
        <div className="flex justify-center">
          <Link href="/dich-vu" className="fk-navlink text-sm font-bold">
            {t.home.servicesMore}
          </Link>
        </div>
      </section>

      {/* ------------------------------------------------------- GALLERY */}
      <section className="pb-14 sm:pb-20">
        <div className="site-container flex flex-col gap-8">
          <Reveal>
            <SectionHead kicker={h.galleryKicker} title={h.galleryTitle} />
          </Reveal>
          {/* The wall, laid out ahead of loading from each picture's known
              proportions: every picture goes to the shortest column so far.
              Three layouts, one shown per screen size (the hidden ones' lazy
              images never load). */}
          {([2, 3, 4] as const).map((n) => (
            <div
              key={n}
              className={
                n === 2 ? "grid grid-cols-2 gap-3 md:hidden" : n === 3 ? "hidden md:grid xl:hidden grid-cols-3 gap-4" : "hidden xl:grid grid-cols-4 gap-4"
              }
            >
              {spread(shown, n).map((col, ci) => (
                <div key={ci} className="flex flex-col gap-3 md:gap-4 min-w-0">
                  {col.map((g) => {
                    const p = byId.get(g.projectId) as HomeProject;
                    return (
                      <Link
                        key={g.src}
                        href={projectPath(g.projectId)}
                        className="group relative block overflow-hidden rounded-[14px]"
                        style={{ background: "var(--color-neutral-100)", boxShadow: "var(--shadow-sm)" }}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={resizedUrl(g.src, 640)}
                          alt={titleOf(p)}
                          loading="lazy"
                          draggable={false}
                          className="block w-full h-auto transition-transform duration-500 group-hover:scale-[1.04]"
                          style={{ aspectRatio: `${g.w} / ${g.h}` }}
                        />
                        <span
                          className="hidden sm:block absolute inset-x-0 bottom-0 px-3 pt-6 pb-2.5 text-[12.5px] font-semibold text-white"
                          style={{ background: "linear-gradient(180deg, rgba(0,0,0,0), rgba(0,0,0,.6))" }}
                        >
                          {titleOf(p)}
                        </span>
                      </Link>
                    );
                  })}
                </div>
              ))}
            </div>
          ))}
          <div className="flex flex-wrap items-center justify-center gap-3">
            {!showAll && gallery.length > GALLERY_FIRST && (
              <button type="button" className="btn btn-secondary" onClick={() => setShowAll(true)}>
                {h.galleryShowMore.replace("{n}", String(gallery.length - GALLERY_FIRST))}
              </button>
            )}
            <Link href="/du-an" className="btn btn-primary">
              {h.galleryMore.replace("{n}", String(projects.length))}
            </Link>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------- PROCESS */}
      <WaveEdge fill="var(--color-surface)" />
      <section className="py-12 sm:py-16" style={{ background: "var(--color-surface)" }}>
        <div className="site-container grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-14 items-center">
          <div className="flex flex-col gap-7">
            <SectionHead kicker={h.processKicker} title={h.processTitle} align="left" />
            <ol className="relative flex flex-col gap-6">
              {/* the pencil line joining the steps */}
              <span
                className="absolute top-6 bottom-6"
                style={{ left: 27, borderLeft: "2px dashed var(--color-accent-300)" }}
                aria-hidden
              />
              {h.steps.map((s, i) => (
                <li key={s.title} className="relative flex items-start gap-4">
                  <span
                    className="relative flex-none flex items-center justify-center rounded-full"
                    style={{ width: 56, height: 56, background: "var(--color-panel)", color: "var(--color-accent-600)", boxShadow: "var(--shadow-sm)" }}
                  >
                    <StepIcon step={i as 0 | 1 | 2 | 3} />
                    <span
                      className="absolute -top-1 -right-1 flex items-center justify-center rounded-full text-[11px] font-bold"
                      style={{ width: 20, height: 20, background: "var(--color-accent-500)", color: "#fff" }}
                    >
                      {i + 1}
                    </span>
                  </span>
                  <div className="flex flex-col gap-0.5 pt-1.5 min-w-0">
                    <span className="text-[17px] font-bold">{s.title}</span>
                    <span className="text-[14.5px]" style={{ color: "var(--color-neutral-700)" }}>
                      {s.desc}
                    </span>
                  </div>
                </li>
              ))}
            </ol>
            <Link href="/quy-trinh" className="fk-navlink text-sm font-bold self-start">
              {h.processMore}
            </Link>
          </div>
          <Reveal>
            <SketchCompare
              initial={compare}
              canEdit={canEdit}
              labels={{
                sketch: h.sketchLabel,
                color: h.colorLabel,
                hint: h.compareHint,
                sketchUpload: h.sketchUpload,
                colorUpload: h.colorUpload,
                editorHint: h.compareEditorHint,
              }}
            />
          </Reveal>
        </div>
      </section>
      <div style={{ background: "var(--color-surface)" }}>
        <WaveEdge fill="var(--color-bg)" flip />
      </div>

      {/* ------------------------------------------------------- REVIEWS */}
      {quotes.length > 0 && (
        <section className="site-container py-14 sm:py-20 flex flex-col gap-10">
          <Reveal>
            <SectionHead kicker={h.reviewsKicker} title={h.reviewsTitle} />
          </Reveal>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-5 items-start">
            {quotes.map((r, i) => (
              <Reveal key={r.id} delay={i * 90}>
                <figure
                  className="relative flex flex-col gap-3 rounded-[6px] px-5 pt-7 pb-5"
                  style={{ background: noteBg[i % 3], transform: `rotate(${noteTilt[i % 3]}deg)`, boxShadow: "var(--shadow-sm)" }}
                >
                  <Tape style={{ top: -10, left: "50%", marginLeft: -37, transform: `rotate(${i % 2 ? 4 : -3}deg)` }} />
                  <span style={{ color: "var(--color-accent-500)", letterSpacing: 1.5 }} aria-label={`${r.rating}/5`}>
                    {"★".repeat(Math.max(0, Math.min(5, r.rating)))}
                  </span>
                  <blockquote className="text-[15px] leading-relaxed line-clamp-6" style={{ color: "var(--color-text)" }}>
                    {r.content.replace(/^["“]|["”]$/g, "")}
                  </blockquote>
                  <figcaption className="text-[12.5px] leading-snug line-clamp-2" style={{ color: "var(--color-neutral-600)" }}>
                    <b>{t.reviews.projectLabel}:</b> {r.customer_name}
                  </figcaption>
                </figure>
              </Reveal>
            ))}
          </div>
        </section>
      )}

      {/* --------------------------------------------------------- ABOUT */}
      <section className="site-container pb-14 sm:pb-20 grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-14 items-center">
        <Reveal>
          <figure
            className="relative mx-auto max-w-[560px] p-3 pb-12 rounded-[6px]"
            style={{ background: "var(--color-panel)", boxShadow: "var(--shadow-lg)", transform: "rotate(-1.5deg)" }}
          >
            <Tape style={{ top: -11, left: 24, transform: "rotate(-8deg)" }} />
            <Tape style={{ top: -11, right: 24, transform: "rotate(7deg)" }} />
            <div className="relative w-full overflow-hidden rounded-[3px]" style={{ aspectRatio: "4 / 3" }}>
              <Image src="/brand/funti-team.jpg" alt="Funti Kidbooks Studio" fill sizes="(min-width: 1024px) 560px, 92vw" className="object-cover" />
            </div>
            <figcaption
              className="absolute left-0 right-0 bottom-3 text-center text-[22px]"
              style={{ fontFamily: "var(--font-funti-wordmark), var(--font-heading)", color: "var(--color-accent-600)" }}
            >
              Funti team ♥
            </figcaption>
          </figure>
        </Reveal>
        <Reveal delay={120}>
          <div className="flex flex-col gap-4">
            <SectionHead kicker={t.home.aboutKicker} title={t.home.aboutTitle} body={t.home.aboutBody} align="left" />
            <div className="grid grid-cols-3 gap-4 mt-1">
              {t.home.stats.map((s) => (
                <div key={s.label} className="flex flex-col gap-0.5">
                  <span className="font-heading font-bold leading-none" style={{ fontSize: "clamp(30px, 4vw, 44px)", color: "var(--color-accent-600)" }}>
                    {s.value}
                  </span>
                  <span className="text-[13px]" style={{ color: "var(--color-neutral-600)" }}>
                    {s.label}
                  </span>
                </div>
              ))}
            </div>
            <Link href="/gioi-thieu" className="btn btn-secondary w-fit mt-2">
              {t.home.aboutMore}
            </Link>
          </div>
        </Reveal>
      </section>

      {/* ------------------------------------------------------ PARTNERS */}
      <section className="pb-14">
        <div className="site-container flex flex-col items-center text-center gap-2 mb-6">
          <div className="text-xs font-bold tracking-[0.12em]" style={{ color: "var(--color-accent-2-700)" }}>
            {t.home.partnersKicker}
          </div>
          <h2 className="text-[24px] sm:text-[28px]">{h.partnersTitle}</h2>
        </div>
        <PartnersMarquee />
      </section>

      <Reveal>
        <CtaBanner title={t.ctaBanner.title} body={t.ctaBanner.body} ctaLabel={t.ctaBanner.cta} />
      </Reveal>
    </>
  );
}
