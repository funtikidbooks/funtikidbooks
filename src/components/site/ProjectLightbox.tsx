"use client";

import { useEffect, useMemo, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { useDict } from "@/components/site/LocaleProvider";
import { LikeButton, ShareButton, useProjectLike } from "@/components/site/ProjectActions";
import { categoryLabel } from "@/lib/dictionary";
import { pickLocalized } from "@/lib/i18n";
import { isSupabaseStorageUrl, resizedUrl } from "@/lib/imageTransform";
import { caseStudyPath, firstImageSrc, isTallPicture, lazyImages, projectPath, repeatsDescription } from "@/lib/projectActions";
import type { Project } from "@/lib/types";

// The Dự án viewer: a dark full-screen page per project. A bar on top (what
// it is, Thích, Chia sẻ, close) and one at the bottom (previous / next and
// the way to hire Funti) frame the write-up, so nothing ever sits on top of
// a picture. Pictures fit the screen between the bars; long boards scroll.

function markTall(img: HTMLImageElement) {
  if (img.naturalWidth) img.classList.toggle("fk-tall", isTallPicture(img.naturalWidth, img.naturalHeight));
}

const barButton = "icon-btn-dark inline-flex items-center justify-center gap-1.5 h-9 rounded-full text-white text-[13.5px] font-bold flex-none";
const barButtonStyle = { background: "rgba(255,255,255,.1)" };

export function ProjectLightbox({
  project,
  canEdit,
  keys = true,
  onClose,
  onPrev,
  onNext,
  onEdit,
  onLikeCount,
}: {
  project: Project;
  canEdit: boolean;
  // Off while a dialog sits on top, so Esc and the arrows are that dialog's.
  keys?: boolean;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  onEdit: () => void;
  onLikeCount?: (projectId: string, count: number) => void;
}) {
  const { locale, t } = useDict();
  const title = pickLocalized(locale, project.title, project.title_en);
  const description = pickLocalized(locale, project.description, project.description_en);
  const content = pickLocalized(locale, project.content, project.content_en);
  const cover = project.cover_image_url;
  // Most write-ups already start with the description and the cover —
  // each is shown once.
  const showCover = !!cover && firstImageSrc(content) !== cover;
  const showDescription = !!description && !repeatsDescription(content, description);
  const like = useProjectLike(project.id, project.like_count ?? 0, onLikeCount);
  const bodyRef = useRef<HTMLDivElement>(null);
  const path = projectPath(project.id);
  // Reached with ‹ › from another project: its own, fuller page is a tap away.
  const ownPage = caseStudyPath(project.id);
  const html = useMemo(() => (content ? lazyImages(content) : ""), [content]);

  // Esc closes, ← → go through the projects (not while typing somewhere).
  useEffect(() => {
    if (!keys) return;
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || el?.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el?.tagName ?? "")) return;
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowLeft") onPrev();
      else if (e.key === "ArrowRight") onNext();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [keys, onClose, onPrev, onNext]);

  // Long boards in the write-up: marked once their size is known (.fk-tall).
  useEffect(() => {
    const root = bodyRef.current;
    if (!root) return;
    const undo: (() => void)[] = [];
    for (const img of root.querySelectorAll<HTMLImageElement>(".rich-content img")) {
      if (img.complete) markTall(img);
      else {
        const onLoad = () => markTall(img);
        img.addEventListener("load", onLoad, { once: true });
        undo.push(() => img.removeEventListener("load", onLoad));
      }
    }
    return () => undo.forEach((u) => u());
  }, [project.id, content]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col" style={{ background: "#0a0908" }} role="dialog" aria-modal="true" aria-label={title}>
      {/* Top bar */}
      <div className="flex items-center justify-between gap-2 sm:gap-4 px-3 sm:px-5 py-2.5 flex-none" style={{ borderBottom: "1px solid rgba(255,255,255,.1)" }}>
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/funti-mascot-128.webp" alt="" width={34} height={34} className="flex-none hidden min-[420px]:block" />
          <div className="flex flex-col min-w-0">
            <h2 className="text-white text-[14.5px] sm:text-[15px] font-bold truncate">{title}</h2>
            <span className="text-[12.5px] truncate" style={{ color: "rgba(255,255,255,.6)" }}>
              Funti Kidbooks Studio · {categoryLabel(locale, project.tag)}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-1.5 sm:gap-2 flex-none">
          <LikeButton like={like} tone="dark" />
          <ShareButton path={path} title={title} tone="dark" />
          {canEdit && (
            <button type="button" onClick={onEdit} aria-label={t.projects.editProject} className={`${barButton} px-3`} style={barButtonStyle}>
              <span className="sm:hidden" aria-hidden>
                ✏️
              </span>
              <span className="hidden sm:inline">{t.projects.editProject}</span>
            </button>
          )}
          <button type="button" onClick={onClose} aria-label={t.projects.close} className={`${barButton} w-9`} style={barButtonStyle}>
            ✕
          </button>
        </div>
      </div>

      {/* The write-up — keyed, so the next project starts at its top. */}
      <div key={project.id} ref={bodyRef} className="fk-lightbox-body flex-1 overflow-y-auto" style={{ overscrollBehavior: "contain" }}>
        <div className="mx-auto flex flex-col gap-3 px-3 sm:px-8 py-5 sm:py-8" style={{ maxWidth: 1480 }}>
          {ownPage && (
            <Link href={ownPage} className="btn btn-primary self-center" style={{ height: 44, paddingInline: 20, fontSize: 15 }}>
              {t.projects.fullPage}
            </Link>
          )}
          {showDescription && (
            <p className="fk-lightbox-text text-[16px] sm:text-[17px] font-semibold" style={{ color: "rgba(255,255,255,.88)" }}>
              {description}
            </p>
          )}

          {showCover && (
            <Image
              src={isSupabaseStorageUrl(cover) ? (resizedUrl(cover, 1400) ?? cover) : cover}
              alt={title}
              width={1400}
              height={974}
              loading="eager"
              unoptimized={isSupabaseStorageUrl(cover)}
              className="fk-fit"
              onLoad={(e) => markTall(e.currentTarget)}
            />
          )}

          {content ? (
            <div className="rich-content" style={{ color: "rgba(255,255,255,.85)" }} dangerouslySetInnerHTML={{ __html: html }} />
          ) : (
            !cover && (
              <p className="text-sm text-center py-16" style={{ color: "rgba(255,255,255,.5)" }}>
                {t.projects.noContent}
              </p>
            )
          )}

          {/* The end: like it, pass it on, or go on to the next one. */}
          <div className="flex flex-col items-center gap-4 pt-12 pb-6 text-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/funti-mascot-128.webp" alt="" width={56} height={56} />
            <p className="text-white text-[18px] font-bold">{t.projects.endTitle}</p>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <LikeButton like={like} tone="dark" size="large" />
              <ShareButton path={path} title={title} tone="dark" size="large" />
            </div>
            {ownPage && (
              <Link href={ownPage} className="btn btn-primary mt-1" style={{ height: 44, paddingInline: 20, fontSize: 15 }}>
                {t.projects.fullPage}
              </Link>
            )}
            <button type="button" onClick={onNext} className="text-[15px] font-bold mt-1 px-3 py-2 rounded-full icon-btn-dark" style={{ color: "rgba(255,255,255,.85)" }}>
              {t.projects.endNext}
            </button>
          </div>
        </div>
      </div>

      {/* Bottom bar */}
      <div
        className="flex items-center justify-between gap-2 px-3 sm:px-5 pt-2 flex-none"
        style={{ borderTop: "1px solid rgba(255,255,255,.1)", paddingBottom: "max(8px, env(safe-area-inset-bottom))" }}
      >
        <button type="button" onClick={onPrev} aria-label={t.projects.prevProject} className={`${barButton} px-3`} style={barButtonStyle}>
          <span aria-hidden className="text-[17px] leading-none">
            ‹
          </span>
          <span className="hidden sm:inline">{t.projects.prevProject}</span>
        </button>
        <div className="flex items-center gap-3 min-w-0">
          <span className="hidden lg:inline text-[14px] font-semibold truncate" style={{ color: "rgba(255,255,255,.8)" }}>
            {t.projects.hirePromo}
          </span>
          <Link href="/cong-viec" className="btn btn-primary btn-sm">
            {t.projects.hireCta}
          </Link>
        </div>
        <button type="button" onClick={onNext} aria-label={t.projects.nextProject} className={`${barButton} px-3`} style={barButtonStyle}>
          <span className="hidden sm:inline">{t.projects.nextProject}</span>
          <span aria-hidden className="text-[17px] leading-none">
            ›
          </span>
        </button>
      </div>
    </div>
  );
}
