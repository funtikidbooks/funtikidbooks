"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useDict } from "@/components/site/LocaleProvider";
import { Reveal } from "@/components/site/Reveal";
import { SketchCompare } from "@/components/site/SketchCompare";
import { LikeButton, ShareButton, useProjectLike } from "@/components/site/ProjectActions";
import { Tape, WaveEdge } from "@/components/site/Doodles";
import { trackProjectView } from "@/lib/actions/projects";
import type { CaseStudy, L10n, Pic } from "@/lib/caseStudies";
import { categoryLabel } from "@/lib/dictionary";
import { pickLocalized } from "@/lib/i18n";
import { resizedUrl } from "@/lib/imageTransform";
import { projectPath } from "@/lib/projectActions";

// A project's own page: one book told from first drawing to finished copy
// — the cover, the six steps, the characters, the layout roughs, sketch
// against colour, close-ups, pages from inside, the book — then the way to
// start one. Every picture is sized to fit the screen it is seen on.

export type MoreProject = { id: string; title: string; title_en: string | null; tag: string; art: string };

// As wide as the column allows, but never so wide that the picture is
// taller than the screen (less `reserve` px for the header and some air),
// nor wider than `max`.
function fitScreen(art: { w: number; h: number }, reserve: number, max?: number): string {
  const parts = ["100%", `calc((100svh - ${reserve}px) * ${art.w} / ${art.h})`];
  if (max) parts.push(`${max}px`);
  return `min(${parts.join(", ")})`;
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
        style={{
          aspectRatio: `${art.w} / ${art.h}`,
          borderRadius: "4px 10px 10px 4px",
          background: "var(--color-panel)",
          boxShadow: "0 34px 60px -26px rgba(60,36,14,.55), 0 10px 24px rgba(60,36,14,.16)",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={resizedUrl(art.src, 1000)} alt={alt} className="absolute inset-0 w-full h-full object-cover" fetchPriority="high" />
        <span
          className="absolute inset-y-0 left-0"
          style={{ width: "5.5%", background: "linear-gradient(90deg, rgba(0,0,0,.3), rgba(255,255,255,.2) 45%, rgba(0,0,0,.1) 70%, transparent)" }}
          aria-hidden
        />
      </span>
    </div>
  );
}

const sectionTitle = "text-[26px] sm:text-[32px] leading-tight";
const bodyText = "text-[16px] sm:text-[16.5px] leading-relaxed";
const bodyColor = { color: "var(--color-neutral-700)" };
const ratio = (p: Pic) => `${p.w} / ${p.h}`;

export function CaseStudyView({ study, likeCount, more }: { study: CaseStudy; likeCount: number; more: MoreProject[] }) {
  const { locale, t } = useDict();
  const c = t.caseStudy;
  const L = (x: L10n) => (locale === "en" ? x.en : x.vi);
  const title = study.title;
  const like = useProjectLike(study.projectId, likeCount);
  const path = projectPath(study.projectId);
  const bigButton = { height: 48, paddingInline: 24, fontSize: 15 };
  const { characters, roughs, compare, details, spreads, printed } = study;

  // Counted like opening the project on the Dự án page — but not from a
  // computer running the site locally, which would write to the live count.
  useEffect(() => {
    if (process.env.NODE_ENV === "production") void trackProjectView(study.projectId);
  }, [study.projectId]);

  // The six steps (four without a sketch/colour pair), each with its
  // picture and the part of the page it opens; `step` is its name in t.caseStudy.journey.
  const steps = [
    { art: characters.pics[0], step: 0, anchor: "nhan-vat", contain: characters.cutout },
    { art: roughs.pics[0], step: 1, anchor: "bo-cuc" },
    ...(compare
      ? [
          { art: compare.sketch, step: 2, anchor: "phac-thao" },
          { art: compare.color, step: 3, anchor: "phac-thao" },
        ]
      : []),
    { art: study.cover, step: 4, anchor: "thanh-sach" },
    { art: printed.pic, step: 5, anchor: "thanh-sach" },
  ];
  const n = (step: number) => String(steps.findIndex((s) => s.step === step) + 1);
  const roughCols = roughs.pics.length >= 3 ? "md:grid-cols-3" : roughs.pics.length === 2 ? "md:grid-cols-2" : "max-w-[980px] mx-auto w-full";
  const roughWidth = roughs.pics.length >= 3 ? 720 : roughs.pics.length === 2 ? 1000 : 1400;

  return (
    <>
      {/* ----------------------------------------------------------- COVER */}
      <section className="fk-paper">
        <div className="site-container pt-6 sm:pt-10 pb-12 sm:pb-16 grid grid-cols-1 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] gap-10 lg:gap-16 items-center">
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
            <dl className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-w-[640px]">
              {study.facts.map((f, i) => (
                <div
                  key={f.label.vi}
                  className={`rounded-[14px] px-4 py-3 ${i === study.facts.length - 1 ? "col-span-2 sm:col-span-1" : ""}`}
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
            <BookCover art={study.cover} alt={title} />
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------- SIX STEPS */}
      <section className="site-container py-12 sm:py-16 flex flex-col gap-8">
        <Reveal className="flex flex-col items-center text-center gap-2">
          <div className="text-xs font-bold tracking-[0.12em]" style={{ color: "var(--color-accent-2-700)" }}>
            {c.journeyKicker}
          </div>
          <h2 className="text-[28px] sm:text-[34px] leading-tight" style={{ textWrap: "balance" }}>
            {L(study.journeyTitle)}
          </h2>
          <p className="text-[14.5px]" style={{ color: "var(--color-neutral-600)" }}>
            {c.journeyHint}
          </p>
        </Reveal>
        {/* One row: on a phone or an iPad it scrolls sideways. */}
        <div className="-mx-5 px-5 overflow-x-auto" style={{ scrollbarWidth: "none" }}>
          <ol className="flex gap-4 sm:gap-5 w-max mx-auto pb-3">
            {steps.map((s, i) => (
              <li key={s.step} className="flex-none">
                <a href={`#${s.anchor}`} className="group flex flex-col items-center gap-3">
                  <span
                    className="relative block overflow-hidden rounded-[12px] h-[150px] lg:h-[176px]"
                    style={{ aspectRatio: ratio(s.art), background: s.contain ? "var(--color-accent-2-100)" : "var(--color-panel)", boxShadow: "var(--shadow-md)" }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={resizedUrl(s.art.src, 480)}
                      alt=""
                      loading="lazy"
                      className={`absolute inset-0 w-full h-full transition-transform duration-300 group-hover:scale-[1.05] ${s.contain ? "object-contain p-2" : "object-cover"}`}
                    />
                  </span>
                  <span className="flex items-center gap-2 text-[14.5px] font-bold whitespace-nowrap">
                    <span
                      className="inline-flex items-center justify-center rounded-full text-[12px]"
                      style={{ width: 24, height: 24, background: i % 2 ? "var(--color-accent-2-500)" : "var(--color-accent-500)", color: "#fff" }}
                    >
                      {i + 1}
                    </span>
                    {c.journey[s.step]}
                  </span>
                </a>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ------------------------------------------------------ CHARACTERS */}
      <WaveEdge fill="var(--color-surface)" />
      <section id="nhan-vat" className="scroll-mt-24 py-12 sm:py-16" style={{ background: "var(--color-surface)" }}>
        <div className="site-container grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-16 items-center">
          <Reveal className="flex flex-col gap-3 min-w-0 lg:order-2">
            <StepTag n={n(0)} label={c.journey[0]} />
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
                    src={resizedUrl(ch.src, 560)}
                    alt={`${title} — ${c.journey[0]}`}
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
                    src={resizedUrl(ch.src, 1400)}
                    alt={`${title} — ${c.journey[0]}`}
                    loading="lazy"
                    className="block mx-auto h-auto rounded-[16px]"
                    style={{ width: fitScreen(ch, 200), aspectRatio: ratio(ch) }}
                  />
                ))}
              </div>
            )}
          </Reveal>
        </div>
      </section>
      <div style={{ background: "var(--color-surface)" }}>
        <WaveEdge fill="var(--color-bg)" flip />
      </div>

      {/* --------------------------------------------------------- ROUGHS */}
      <section id="bo-cuc" className="scroll-mt-24 site-container py-12 sm:py-16 flex flex-col gap-10">
        <Reveal className="flex flex-col items-center text-center gap-3">
          <StepTag n={n(1)} label={c.journey[1]} />
          <h2 className={sectionTitle}>{L(roughs.title)}</h2>
          <p className={`${bodyText} max-w-[640px]`} style={bodyColor}>
            {L(roughs.body)}
          </p>
        </Reveal>
        <div className={`grid grid-cols-1 ${roughCols} gap-8 md:gap-6 lg:gap-8`}>
          {roughs.pics.map((r, i) => (
            <Reveal key={r.src} delay={i * 80} className="min-w-0">
              <figure
                className="relative rounded-[6px] p-3 sm:p-4 mx-auto"
                style={{ background: "#fff", boxShadow: "var(--shadow-md)", transform: `rotate(${[-1.2, 0.9, -0.6][i % 3]}deg)`, width: fitScreen(r, 200) }}
              >
                <Tape className="-top-3 left-1/2" style={{ transform: `translateX(-50%) rotate(${[3, -4, 2][i % 3]}deg)` }} />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={resizedUrl(r.src, roughWidth)} alt={`${title} — ${c.journey[1]}`} loading="lazy" className="block w-full h-auto" style={{ aspectRatio: ratio(r) }} />
              </figure>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ------------------------------------------------ SKETCH ⟷ COLOUR */}
      {compare && (
        <>
          <WaveEdge fill="var(--color-surface)" />
          <section id="phac-thao" className="scroll-mt-24 py-12 sm:py-16" style={{ background: "var(--color-surface)" }}>
            <div className="site-container grid grid-cols-1 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] gap-8 lg:gap-16 items-center">
              <Reveal className="flex flex-col gap-3 min-w-0">
                <StepTag n={`${n(2)}–${n(3)}`} label={`${c.journey[2]} → ${c.journey[3]}`} />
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
            </div>
          </section>
          <div style={{ background: "var(--color-surface)" }}>
            <WaveEdge fill="var(--color-bg)" flip />
          </div>
        </>
      )}

      {/* -------------------------------------------------------- DETAILS */}
      {details && (
        <section className="site-container py-12 sm:py-16 grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-16 items-center">
          <Reveal className="flex flex-col gap-3 min-w-0 lg:order-2">
            <h2 className={sectionTitle}>{L(details.title)}</h2>
            <p className={`${bodyText} max-w-[520px]`} style={bodyColor}>
              {L(details.body)}
            </p>
          </Reveal>
          <Reveal delay={80} className="min-w-0 lg:order-1">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={resizedUrl(details.pic.src, 900)}
              alt={`${title} — ${L(details.title)}`}
              loading="lazy"
              className="block mx-auto rounded-[18px]"
              style={{ width: fitScreen(details.pic, 170), aspectRatio: ratio(details.pic), boxShadow: "var(--shadow-md)" }}
            />
          </Reveal>
        </section>
      )}

      {/* --------------------------------------------------- INSIDE PAGES */}
      {spreads && (
        <section id="trang-sach" className="scroll-mt-24 site-container py-12 sm:py-16 flex flex-col gap-8">
          <Reveal className="flex flex-col items-center text-center gap-3">
            <h2 className={sectionTitle}>{L(spreads.title)}</h2>
            <p className={`${bodyText} max-w-[620px]`} style={bodyColor}>
              {L(spreads.body)}
            </p>
          </Reveal>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 lg:gap-6">
            {spreads.pics.map((s, i) => (
              <Reveal key={s.src} delay={(i % 2) * 80} className={`min-w-0 ${i === 0 ? "md:col-span-2" : ""}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={resizedUrl(s.src, i === 0 ? 1400 : 1000)}
                  alt={`${title} — ${L(spreads.title)} ${i + 1}`}
                  loading="lazy"
                  className="block mx-auto h-auto rounded-[16px]"
                  style={{ width: i === 0 ? fitScreen(s, 150) : "100%", aspectRatio: ratio(s), boxShadow: "var(--shadow-md)" }}
                />
              </Reveal>
            ))}
          </div>
        </section>
      )}

      {/* -------------------------------------------------------- PRINTED */}
      <section id="thanh-sach" className={`scroll-mt-24 site-container pb-12 sm:pb-16 flex flex-col gap-8 ${details || spreads ? "" : "pt-12 sm:pt-16"}`}>
        <Reveal className="flex flex-col items-center text-center gap-3">
          <StepTag n={`${n(4)}–${n(5)}`} label={`${c.journey[4]} → ${c.journey[5]}`} />
          <h2 className={sectionTitle}>{L(printed.title)}</h2>
          <p className={`${bodyText} max-w-[620px]`} style={bodyColor}>
            {L(printed.body)}
          </p>
        </Reveal>
        <Reveal>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={resizedUrl(printed.pic.src, 1400)}
            alt={`${title} — ${c.journey[5]}`}
            loading="lazy"
            className="block mx-auto rounded-[22px] object-cover"
            style={{ width: fitScreen(printed.pic, 170, printed.maxWidth), aspectRatio: ratio(printed.pic), boxShadow: "var(--shadow-lg)" }}
          />
        </Reveal>
      </section>

      {/* ------------------------------------------------------- START ONE */}
      <section className="site-container pb-14">
        <Reveal>
          <div
            className="relative overflow-hidden rounded-[28px] px-6 sm:px-12 py-10 sm:py-14 flex flex-col items-center text-center gap-4"
            style={{ background: "linear-gradient(135deg, var(--color-accent-100), var(--color-accent-2-100))" }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/funti-mascot-128.webp" alt="" width={72} height={72} />
            <h2 className="text-[26px] sm:text-[34px] leading-tight" style={{ textWrap: "balance" }}>
              {c.endTitle}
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
                  <img src={resizedUrl(p.art, 720)} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]" />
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
