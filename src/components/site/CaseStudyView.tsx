"use client";

import { useEffect, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import { useDict } from "@/components/site/LocaleProvider";
import { Reveal } from "@/components/site/Reveal";
import { SketchCompare } from "@/components/site/SketchCompare";
import { LikeButton, ShareButton, useProjectLike } from "@/components/site/ProjectActions";
import { Tape, WaveEdge } from "@/components/site/Doodles";
import { trackProjectView } from "@/lib/actions/projects";
import type { CaseStudy, L10n, Pic } from "@/lib/caseStudies";
import { isBook, MIN_JOURNEY, pageSections, stepTag, thumbRatio, type Anchor, type SectionKey } from "@/lib/caseStudyRules";
import { categoryLabel } from "@/lib/dictionary";
import { pickLocalized } from "@/lib/i18n";
import { resizedUrl } from "@/lib/imageTransform";
import { isTallPicture, projectPath } from "@/lib/projectActions";

// A project's own page: one book told from first drawing to finished copy
// — the cover, the making steps, the characters, the layout roughs, sketch
// against colour, close-ups, pages from inside, the book — then the way to
// start one. Every part but the cover is there only if the project has the
// pictures for it. Every picture is sized to fit the screen it is seen on.

export type MoreProject = { id: string; title: string; title_en: string | null; tag: string; art: string };

// As wide as the column allows, but never so wide that the picture is
// taller than the screen (less `reserve` px for the header and some air),
// nor wider than `max`. A long board is read by scrolling instead.
function fitScreen(art: { w: number; h: number }, reserve: number, max?: number): string {
  if (isTallPicture(art.w, art.h)) return `min(100%, ${max ?? 860}px)`;
  const parts = ["100%", `calc((100svh - ${reserve}px) * ${art.w} / ${art.h})`];
  if (max) parts.push(`${max}px`);
  return `min(${parts.join(", ")})`;
}

// A picture at about `width` px: uploads through Supabase's resizer; the
// pieces cut out of boards (public/case-studies/) as saved, or their small
// copy for thumbnails.
function picUrl(src: string, width: number): string {
  if (src.startsWith("/case-studies/")) return width <= 480 ? src.replace(/\.jpg$/, ".sm.jpg") : src;
  return resizedUrl(src, width) ?? src;
}

// Shorter names on the small cards: "Title | Coverbook Illustration" → "Title".
const shortTitle = (t: string) => t.split(" | ")[0];

function StepTag({ n, label }: { n: string; label: string }) {
  return (
    <div className="flex items-center gap-2 text-[13px] font-bold tracking-[0.04em]" style={{ color: "var(--color-accent-2-700)" }}>
      <span
        className="inline-flex items-center justify-center rounded-full text-[12px] flex-none"
        style={{ minWidth: 26, height: 26, padding: "0 8px", background: "var(--color-accent-500)", color: "#fff" }}
      >
        {n}
      </span>
      {label}
    </div>
  );
}

const heroShadow = "0 34px 60px -26px rgba(60,36,14,.55), 0 10px 24px rgba(60,36,14,.16)";

// The finished cover as a book: spine shading, a sliver of pages, a shadow.
function BookCover({ art, alt }: { art: Pic; alt: string }) {
  return (
    <div className="relative" style={{ width: fitScreen(art, 150, 460) }}>
      <span
        className="absolute"
        style={{
          top: "1.4%",
          bottom: "1.4%",
          right: "-2%",
          width: "4%",
          borderRadius: "0 8px 8px 0",
          background: "repeating-linear-gradient(90deg, #fbf7ef 0 2px, #e6ddcb 2px 3px)",
          boxShadow: "0 2px 6px rgba(60,36,14,.18)",
        }}
        aria-hidden
      />
      <span
        className="relative block overflow-hidden"
        style={{ aspectRatio: `${art.w} / ${art.h}`, borderRadius: "4px 10px 10px 4px", background: "var(--color-panel)", boxShadow: heroShadow }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={picUrl(art.src, 1000)} alt={alt} className="absolute inset-0 w-full h-full object-cover" fetchPriority="high" />
        <span
          className="absolute inset-y-0 left-0"
          style={{ width: "5.5%", background: "linear-gradient(90deg, rgba(0,0,0,.3), rgba(255,255,255,.2) 45%, rgba(0,0,0,.1) 70%, transparent)" }}
          aria-hidden
        />
      </span>
    </div>
  );
}

// Any other finished picture at the top: framed, with the same shadow.
function FramedArt({ art, alt }: { art: Pic; alt: string }) {
  const wide = art.w >= art.h;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={picUrl(art.src, wide ? 1400 : 1000)}
      alt={alt}
      fetchPriority="high"
      className="relative block h-auto rounded-[18px]"
      style={{ width: fitScreen(art, 150, wide ? 760 : 520), aspectRatio: `${art.w} / ${art.h}`, background: "var(--color-panel)", boxShadow: heroShadow }}
    />
  );
}

// A part of the page, on the plain paper or on the darker band between
// two wavy edges.
function Part({ id, band, className = "", children }: { id: Anchor; band: boolean; className?: string; children: ReactNode }) {
  const section = (
    <section id={id} className="scroll-mt-24 py-12 sm:py-16" style={band ? { background: "var(--color-surface)" } : undefined}>
      <div className={`site-container ${className}`}>{children}</div>
    </section>
  );
  if (!band) return section;
  return (
    <>
      <WaveEdge fill="var(--color-surface)" />
      {section}
      <div style={{ background: "var(--color-surface)" }}>
        <WaveEdge fill="var(--color-bg)" flip />
      </div>
    </>
  );
}

const sectionTitle = "text-[26px] sm:text-[32px] leading-tight";
const bodyText = "text-[16px] sm:text-[16.5px] leading-relaxed";
const bodyColor = { color: "var(--color-neutral-700)" };
const ratio = (p: Pic) => `${p.w} / ${p.h}`;

// The strip's picture height that fits the whole row in its box (100cqw):
// every thumbnail is that height times its shape, plus 20px between them.
function stripHeight(journey: { pic: Pic }[]): string {
  const shapes = journey.reduce((sum, s) => sum + thumbRatio(s.pic.w, s.pic.h), 0);
  return `max(120px, min(176px, calc((100cqw - ${20 * (journey.length - 1)}px) / ${shapes.toFixed(3)})))`;
}

// How the roughs share a row: one alone, two or three side by side, four
// as two pairs, more in threes.
function roughLayout(n: number): { cols: string; width: number } {
  if (n >= 5 || n === 3) return { cols: "md:grid-cols-3", width: 720 };
  if (n === 2 || n === 4) return { cols: "md:grid-cols-2", width: 1000 };
  return { cols: "max-w-[980px] mx-auto w-full", width: 1400 };
}

export function CaseStudyView({ study, likeCount, more }: { study: CaseStudy; likeCount: number; more: MoreProject[] }) {
  const { locale, t } = useDict();
  const c = t.caseStudy;
  const L = (x: L10n) => (locale === "en" ? x.en : x.vi);
  const title = study.title;
  const like = useProjectLike(study.projectId, likeCount);
  const path = projectPath(study.projectId);
  const bigButton = { height: 48, paddingInline: 24, fontSize: 15 };
  const { characters, roughs, compare, details, spreads, printed } = study;
  const journey = study.journey && study.journey.length >= MIN_JOURNEY ? study.journey : null;
  const parts = pageSections(study);
  const band = (key: SectionKey) => parts.find((p) => p.key === key)?.band ?? false;
  const book = isBook(study.category);
  const wideArt = study.coverStyle === "art" && study.cover.w / study.cover.h >= 1.3;

  // The small numbered tag over a part of the page, from the steps that open it.
  const tag = (anchor: Anchor) => {
    const s = stepTag(study.journey, anchor);
    return s && <StepTag n={s.n} label={s.steps.map((k) => c.steps[k]).join(" → ")} />;
  };

  // Counted like opening the project on the Dự án page — but not from a
  // computer running the site locally, which would write to the live count.
  useEffect(() => {
    if (process.env.NODE_ENV === "production") void trackProjectView(study.projectId);
  }, [study.projectId]);

  const rough = roughs && roughLayout(roughs.pics.length);
  // The last part sits on the band: the closing card needs its own air above.
  const lastOnBand = parts.length > 0 && parts[parts.length - 1].band;

  return (
    <>
      {/* ----------------------------------------------------------- COVER */}
      <section className="fk-paper">
        <div
          className={`site-container pt-6 sm:pt-10 pb-12 sm:pb-16 grid grid-cols-1 ${
            wideArt ? "lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]" : "lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]"
          } gap-10 lg:gap-16 items-center`}
        >
          <div className="flex flex-col gap-5 min-w-0">
            <nav aria-label={c.crumb} className="flex flex-wrap items-center gap-1.5 text-[14px] font-semibold" style={{ color: "var(--color-neutral-600)" }}>
              <Link href="/du-an" className="hover:underline">
                {c.crumb}
              </Link>
              <span aria-hidden>›</span>
              <Link href={`/du-an?c=${encodeURIComponent(study.category)}`} className="hover:underline">
                {categoryLabel(locale, study.category)}
              </Link>
            </nav>
            <div className="text-xs font-bold tracking-[0.12em]" style={{ color: "var(--color-accent-2-700)" }}>
              {L(study.kicker)}
            </div>
            <h1 className="text-[38px] sm:text-[52px] xl:text-[60px] leading-[1.05]" style={{ textWrap: "balance" }}>
              {title}
            </h1>
            <p className="text-[16.5px] sm:text-[18px] leading-relaxed max-w-[580px]" style={bodyColor}>
              {L(study.lede)}
            </p>
            <dl className={`grid ${study.facts.length >= 3 ? "grid-cols-2 sm:grid-cols-3" : "grid-cols-2"} gap-3 max-w-[640px]`}>
              {study.facts.map((f, i) => (
                <div
                  key={f.label.vi}
                  className={`rounded-[14px] px-4 py-3 ${study.facts.length >= 3 && i === study.facts.length - 1 ? "col-span-2 sm:col-span-1" : ""}`}
                  style={{ background: "var(--color-panel)", boxShadow: "inset 0 0 0 1px var(--color-neutral-200)" }}
                >
                  <dt className="text-[11.5px] font-bold tracking-[0.06em] uppercase" style={{ color: "var(--color-neutral-500)" }}>
                    {L(f.label)}
                  </dt>
                  <dd className="text-[15px] font-bold leading-snug mt-1">{L(f.value)}</dd>
                </div>
              ))}
            </dl>
            {/* On a phone the heart and share sit together under the button. */}
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <Link href="/cong-viec" className="btn btn-primary" style={bigButton}>
                {c.endCta}
              </Link>
              <div className="flex items-center gap-2.5">
                <LikeButton like={like} tone="light" size="large" />
                <ShareButton path={path} title={title} tone="light" size="large" />
              </div>
            </div>
          </div>
          <div className="relative flex justify-center min-w-0 py-2">
            <span
              className="absolute rounded-full pointer-events-none"
              style={{ width: "86%", aspectRatio: "1", top: "50%", left: "50%", transform: "translate(-50%, -50%)", background: "radial-gradient(closest-side, var(--color-accent-100), transparent)" }}
              aria-hidden
            />
            {study.coverStyle === "book" ? <BookCover art={study.cover} alt={title} /> : <FramedArt art={study.cover} alt={title} />}
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------- STEPS */}
      {journey && (
        <section className="site-container py-12 sm:py-16 flex flex-col gap-8">
          <Reveal className="flex flex-col items-center text-center gap-2">
            <div className="text-xs font-bold tracking-[0.12em]" style={{ color: "var(--color-accent-2-700)" }}>
              {journey.some((s) => s.step === "print") ? c.journeyKicker : c.journeyKickerArt}
            </div>
            {study.journeyTitle && (
              <h2 className="text-[28px] sm:text-[34px] leading-tight" style={{ textWrap: "balance" }}>
                {L(study.journeyTitle)}
              </h2>
            )}
            <p className="text-[14.5px]" style={{ color: "var(--color-neutral-600)" }}>
              {c.journeyHint}
            </p>
          </Reveal>
          {/* One row. From an iPad up the pictures shrink until the whole
              row fits (but not below 120px tall); on a phone, and past that,
              it scrolls sideways. */}
          <div className="-mx-5 px-5 overflow-x-auto" style={{ scrollbarWidth: "none", containerType: "inline-size" }}>
            <ol className="flex gap-4 sm:gap-5 w-max mx-auto pb-3" style={{ "--strip-h": stripHeight(journey) } as CSSProperties}>
              {journey.map((s, i) => (
                <li key={`${s.step}-${i}`} className="flex-none" style={{ width: "min-content" }}>
                  <a href={`#${s.anchor}`} className="group flex flex-col items-center gap-3">
                    <span
                      className="relative block overflow-hidden rounded-[12px] h-[150px] md:h-[var(--strip-h)]"
                      style={{ aspectRatio: String(thumbRatio(s.pic.w, s.pic.h)), background: s.contain ? "var(--color-accent-2-100)" : "var(--color-panel)", boxShadow: "var(--shadow-md)" }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={picUrl(s.pic.src, 480)}
                        alt=""
                        loading="lazy"
                        className={`absolute inset-0 w-full h-full transition-transform duration-300 group-hover:scale-[1.05] ${s.contain ? "object-contain p-2" : "object-cover object-top"}`}
                      />
                    </span>
                    <span className="flex items-center justify-center gap-2 text-[14.5px] font-bold leading-snug text-center">
                      <span
                        className="inline-flex items-center justify-center rounded-full text-[12px] flex-none"
                        style={{ width: 24, height: 24, background: i % 2 ? "var(--color-accent-2-500)" : "var(--color-accent-500)", color: "#fff" }}
                      >
                        {i + 1}
                      </span>
                      {c.steps[s.step]}
                    </span>
                  </a>
                </li>
              ))}
            </ol>
          </div>
        </section>
      )}

      {/* ------------------------------------------------------ CHARACTERS */}
      {characters && (
        <Part id="nhan-vat" band={band("characters")} className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-16 items-center">
          <Reveal className="flex flex-col gap-3 min-w-0 lg:order-2">
            {tag("nhan-vat")}
            <h2 className={sectionTitle}>{L(characters.title)}</h2>
            <p className={`${bodyText} max-w-[560px]`} style={bodyColor}>
              {L(characters.body)}
            </p>
          </Reveal>
          <Reveal delay={80} className="min-w-0 lg:order-1">
            {characters.cutout ? (
              <div className="relative flex items-end justify-center gap-[5%] rounded-[22px] px-[7%] pt-10 pb-7" style={{ background: "var(--color-panel)", boxShadow: "var(--shadow-sm)" }}>
                {characters.pics.map((ch) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={ch.src}
                    src={picUrl(ch.src, 560)}
                    alt={`${title} — ${L(characters.title)}`}
                    loading="lazy"
                    className="relative h-auto"
                    style={{ width: `${88 / characters.pics.length}%`, maxHeight: "58svh", objectFit: "contain", filter: "drop-shadow(0 10px 12px rgba(40,28,16,.18))" }}
                  />
                ))}
                <span
                  className="absolute left-[8%] right-[8%] bottom-6 h-[2px]"
                  style={{ background: "repeating-linear-gradient(90deg, var(--color-neutral-300) 0 8px, transparent 8px 14px)" }}
                  aria-hidden
                />
              </div>
            ) : (
              <div className="flex flex-col gap-4 rounded-[22px] p-2.5 sm:p-3" style={{ background: "var(--color-panel)", boxShadow: "var(--shadow-sm)" }}>
                {characters.pics.map((ch) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={ch.src}
                    src={picUrl(ch.src, 1400)}
                    alt={`${title} — ${L(characters.title)}`}
                    loading="lazy"
                    className="block mx-auto h-auto rounded-[16px]"
                    style={{ width: fitScreen(ch, 200), aspectRatio: ratio(ch) }}
                  />
                ))}
              </div>
            )}
          </Reveal>
        </Part>
      )}

      {/* --------------------------------------------------------- ROUGHS */}
      {roughs && rough && (
        <Part id="bo-cuc" band={band("roughs")} className="flex flex-col gap-10">
          <Reveal className="flex flex-col items-center text-center gap-3">
            {tag("bo-cuc")}
            <h2 className={sectionTitle}>{L(roughs.title)}</h2>
            <p className={`${bodyText} max-w-[640px]`} style={bodyColor}>
              {L(roughs.body)}
            </p>
          </Reveal>
          {/* A short board beside a tall one sits level with its middle. */}
          <div className={`grid grid-cols-1 ${rough.cols} items-center gap-8 md:gap-6 lg:gap-8`}>
            {roughs.pics.map((r, i) => (
              <Reveal key={r.src} delay={(i % 3) * 80} className="min-w-0">
                <figure
                  className="relative rounded-[6px] p-3 sm:p-4 mx-auto"
                  style={{ background: "#fff", boxShadow: "var(--shadow-md)", transform: `rotate(${[-1.2, 0.9, -0.6][i % 3]}deg)`, width: fitScreen(r, 200) }}
                >
                  <Tape className="-top-3 left-1/2" style={{ transform: `translateX(-50%) rotate(${[3, -4, 2][i % 3]}deg)` }} />
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={picUrl(r.src, rough.width)} alt={`${title} — ${L(roughs.title)}`} loading="lazy" className="block w-full h-auto" style={{ aspectRatio: ratio(r) }} />
                </figure>
              </Reveal>
            ))}
          </div>
        </Part>
      )}

      {/* ------------------------------------------------ SKETCH ⟷ COLOUR */}
      {compare && (
        <Part id="phac-thao" band={band("compare")} className="grid grid-cols-1 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] gap-8 lg:gap-16 items-center">
          <Reveal className="flex flex-col gap-3 min-w-0">
            {tag("phac-thao")}
            <h2 className={sectionTitle}>{L(compare.title)}</h2>
            <p className={`${bodyText} max-w-[520px]`} style={bodyColor}>
              {L(compare.body)}
            </p>
          </Reveal>
          <Reveal delay={80} className="min-w-0">
            <div className="mx-auto" style={{ width: fitScreen(compare.color, 190, compare.maxWidth) }}>
              <SketchCompare
                initial={{ sketch: compare.sketch.src, color: compare.color.src }}
                canEdit={false}
                labels={{ sketch: c.sketchLabel, color: c.colorLabel, hint: c.compareHint, sketchUpload: "", colorUpload: "", editorHint: "" }}
              />
            </div>
          </Reveal>
        </Part>
      )}

      {/* -------------------------------------------------------- DETAILS */}
      {details && (
        <Part id="chi-tiet" band={band("details")} className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-16 items-center">
          <Reveal className="flex flex-col gap-3 min-w-0 lg:order-2">
            {tag("chi-tiet")}
            <h2 className={sectionTitle}>{L(details.title)}</h2>
            <p className={`${bodyText} max-w-[520px]`} style={bodyColor}>
              {L(details.body)}
            </p>
          </Reveal>
          <Reveal delay={80} className="min-w-0 lg:order-1">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={picUrl(details.pic.src, 1000)}
              alt={`${title} — ${L(details.title)}`}
              loading="lazy"
              className="block mx-auto rounded-[18px]"
              style={{ width: fitScreen(details.pic, 170), aspectRatio: ratio(details.pic), boxShadow: "var(--shadow-md)" }}
            />
          </Reveal>
        </Part>
      )}

      {/* --------------------------------------------------- INSIDE PAGES */}
      {spreads && (
        <Part id="trang-sach" band={band("spreads")} className="flex flex-col gap-8">
          <Reveal className="flex flex-col items-center text-center gap-3">
            {tag("trang-sach")}
            <h2 className={sectionTitle}>{L(spreads.title)}</h2>
            <p className={`${bodyText} max-w-[620px]`} style={bodyColor}>
              {L(spreads.body)}
            </p>
          </Reveal>
          {/* The first one large, then two to a row; one left over is large too. */}
          <div className="grid grid-cols-1 md:grid-cols-2 items-center gap-5 lg:gap-6">
            {spreads.pics.map((s, i) => {
              const big = i === 0 || (spreads.pics.length % 2 === 0 && i === spreads.pics.length - 1);
              return (
                <Reveal key={s.src} delay={(i % 2) * 80} className={`min-w-0 ${big ? "md:col-span-2" : ""}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={picUrl(s.src, big ? 1400 : 1000)}
                    alt={`${title} — ${L(spreads.title)} ${i + 1}`}
                    loading="lazy"
                    className="block mx-auto h-auto rounded-[16px]"
                    style={{ width: fitScreen(s, 150), aspectRatio: ratio(s), boxShadow: "var(--shadow-md)" }}
                  />
                </Reveal>
              );
            })}
          </div>
        </Part>
      )}

      {/* -------------------------------------------------------- PRINTED */}
      {printed && (
        <Part id="thanh-sach" band={band("printed")} className="flex flex-col gap-8">
          <Reveal className="flex flex-col items-center text-center gap-3">
            {tag("thanh-sach")}
            <h2 className={sectionTitle}>{L(printed.title)}</h2>
            <p className={`${bodyText} max-w-[620px]`} style={bodyColor}>
              {L(printed.body)}
            </p>
          </Reveal>
          {printed.pics.map((p, i) => (
            <Reveal key={p.src}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={picUrl(p.src, 1400)}
                alt={`${title} — ${L(printed.title)}`}
                loading="lazy"
                className="block mx-auto rounded-[22px] object-cover"
                style={{ width: fitScreen(p, 170, i === 0 ? printed.maxWidth : 980), aspectRatio: ratio(p), boxShadow: "var(--shadow-lg)" }}
              />
            </Reveal>
          ))}
        </Part>
      )}

      {/* ------------------------------------------------------- START ONE */}
      <section className={`site-container pb-14 ${lastOnBand ? "pt-12 sm:pt-16" : ""}`}>
        <Reveal>
          <div
            className="relative overflow-hidden rounded-[28px] px-6 sm:px-12 py-10 sm:py-14 flex flex-col items-center text-center gap-4"
            style={{ background: "linear-gradient(135deg, var(--color-accent-100), var(--color-accent-2-100))" }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/funti-mascot-128.webp" alt="" width={72} height={72} />
            <h2 className="text-[26px] sm:text-[34px] leading-tight" style={{ textWrap: "balance" }}>
              {book ? c.endTitle : c.endTitleArt}
            </h2>
            <p className={`${bodyText} max-w-[520px]`} style={bodyColor}>
              {c.endBody}
            </p>
            <div className="flex flex-wrap justify-center gap-2.5 mt-1">
              <Link href="/cong-viec" className="btn btn-primary" style={bigButton}>
                {c.endCta}
              </Link>
              <Link href="/quy-trinh" className="btn btn-ghost" style={{ ...bigButton, paddingInline: 22 }}>
                {c.processLink}
              </Link>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5 mt-3 pt-5 w-full max-w-[460px]" style={{ borderTop: "1px solid color-mix(in srgb, var(--color-text) 10%, transparent)" }}>
              <span className="text-[15px] font-bold">{c.likeAsk}</span>
              <LikeButton like={like} tone="light" />
              <ShareButton path={path} title={title} tone="light" />
            </div>
          </div>
        </Reveal>
      </section>

      {/* ---------------------------------------------------- MORE BOOKS */}
      {more.length > 0 && (
        <section className="site-container pb-16 flex flex-col gap-6">
          <div className="flex items-end justify-between gap-4">
            <h2 className="text-[24px] sm:text-[28px] leading-tight">{c.moreTitle}</h2>
            <Link href="/du-an" className="fk-navlink text-sm font-bold flex-none">
              {c.allProjects}
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 sm:gap-5">
            {more.map((p) => (
              <Link key={p.id} href={projectPath(p.id)} className="group flex flex-col gap-2.5 min-w-0">
                <span className="relative block overflow-hidden rounded-[14px]" style={{ aspectRatio: "4 / 3", background: "var(--color-surface)", boxShadow: "var(--shadow-sm)" }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={picUrl(p.art, 720)} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]" />
                </span>
                <span className="font-bold text-[15.5px] leading-snug line-clamp-2">{shortTitle(pickLocalized(locale, p.title, p.title_en))}</span>
                <span className="text-[13px] -mt-1.5" style={{ color: "var(--color-neutral-500)" }}>
                  {categoryLabel(locale, p.tag)}
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
