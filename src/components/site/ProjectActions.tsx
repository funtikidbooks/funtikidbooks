"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useDict } from "@/components/site/LocaleProvider";
import { setProjectLike } from "@/lib/actions/projects";
import { parseLikedIds, shareMode, withLike } from "@/lib/projectActions";

// Thích and Chia sẻ for a project — in the Dự án viewer and on a project's
// own page. Visitors have no account: what they liked is remembered in this
// browser, and the count is projects.like_count, which only the
// set_project_like database function changes (one step up or down).

const LIKED_KEY = "funti-liked-projects";
const LIKED_EVENT = "funti-liked-projects-change";

function subscribe(onChange: () => void) {
  window.addEventListener(LIKED_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(LIKED_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}
function readRaw(): string {
  try {
    return localStorage.getItem(LIKED_KEY) ?? "[]";
  } catch {
    return "[]";
  }
}
function remember(projectId: string, liked: boolean) {
  try {
    localStorage.setItem(LIKED_KEY, JSON.stringify([...withLike(parseLikedIds(readRaw()), projectId, liked)]));
  } catch {
    // storage switched off (private mode): the like still counts, it just isn't remembered
  }
  window.dispatchEvent(new Event(LIKED_EVENT));
}

export type ProjectLike = { liked: boolean; count: number; bump: number; toggle: () => void };

// One like state per project on screen, shared by every heart showing it.
// `count` starts from the server's number and follows each click; another
// project starts again from its own number.
export function useProjectLike(projectId: string, serverCount: number, onCount?: (projectId: string, count: number) => void): ProjectLike {
  const raw = useSyncExternalStore(subscribe, readRaw, () => "[]");
  const liked = parseLikedIds(raw).has(projectId);
  const [local, setLocal] = useState<{ id: string; count: number } | null>(null);
  const [bump, setBump] = useState(0);
  const busy = useRef(false);
  const count = local && local.id === projectId ? local.count : serverCount;

  async function toggle() {
    if (busy.current) return;
    busy.current = true;
    const next = !liked;
    const before = count;
    remember(projectId, next);
    setLocal({ id: projectId, count: Math.max(0, before + (next ? 1 : -1)) });
    if (next) setBump((n) => n + 1);
    const fresh = await setProjectLike(projectId, next).catch(() => null);
    if (fresh === null) {
      // Didn't reach the server: put it back as it was.
      remember(projectId, !next);
      setLocal({ id: projectId, count: before });
    } else {
      setLocal({ id: projectId, count: fresh });
      onCount?.(projectId, fresh);
    }
    busy.current = false;
  }

  return { liked, count, bump, toggle: () => void toggle() };
}

type Tone = "dark" | "light";
// bar: 36px, for the viewer's top bar — on a phone only the icon (and the
// count) shows. large: 48px, always with its word.
type Size = "bar" | "large";

function look(tone: Tone, on: boolean): React.CSSProperties {
  if (tone === "dark") return { background: on ? "rgba(255,90,95,.2)" : "rgba(255,255,255,.1)", color: "#fff" };
  return on
    ? { background: "var(--color-accent-100)", color: "var(--color-accent-800)", boxShadow: "inset 0 0 0 1.5px var(--color-accent-300)" }
    : { background: "var(--color-panel)", color: "var(--color-text)", boxShadow: "inset 0 0 0 1.5px var(--color-neutral-300)" };
}

function HeartIcon({ filled, size }: { filled: boolean; size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className="flex-none">
      <path
        d="M12 20.3s-7.4-4.5-9.2-9.1C1.5 7.9 3.7 4.6 7.1 4.6c2 0 3.6 1.1 4.9 2.9 1.3-1.8 2.9-2.9 4.9-2.9 3.4 0 5.6 3.3 4.3 6.6-1.8 4.6-9.2 9.1-9.2 9.1z"
        fill={filled ? "#ff5a5f" : "none"}
        stroke={filled ? "#ff5a5f" : "currentColor"}
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ShareIcon({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="flex-none">
      <path d="M12 3.5v11.5M7.5 8 12 3.5 16.5 8" />
      <path d="M5.5 12.5v6a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-6" />
    </svg>
  );
}

const base = "inline-flex items-center justify-center gap-1.5 rounded-full font-bold whitespace-nowrap flex-none";

export function LikeButton({ like, tone, size = "bar" }: { like: ProjectLike; tone: Tone; size?: Size }) {
  const { t } = useDict();
  const large = size === "large";
  return (
    <button
      type="button"
      onClick={like.toggle}
      aria-pressed={like.liked}
      aria-label={`${like.liked ? t.projects.unlikeAria : t.projects.likeAria}${like.count ? ` (${like.count})` : ""}`}
      className={`${tone === "dark" ? "icon-btn-dark" : "fk-pill-btn"} ${base} ${large ? "h-12 px-6 text-[15px]" : "h-9 px-3 text-[13.5px]"}`}
      style={look(tone, like.liked)}
    >
      {/* Keyed on each new like so the heart pops again. */}
      <span key={like.bump} className={`inline-flex ${like.bump ? "fk-heart-pop" : ""}`}>
        <HeartIcon filled={like.liked} size={large ? 20 : 17} />
      </span>
      <span className={large ? "" : "hidden sm:inline"}>{like.liked ? t.projects.liked : t.projects.like}</span>
      {like.count > 0 && <span style={{ opacity: 0.85 }}>{like.count}</span>}
    </button>
  );
}

export function ShareButton({ path, title, tone, size = "bar" }: { path: string; title: string; tone: Tone; size?: Size }) {
  const { t } = useDict();
  const large = size === "large";
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const id = setTimeout(() => setCopied(false), 2200);
    return () => clearTimeout(id);
  }, [copied]);

  async function share() {
    const url = new URL(path, window.location.origin).toString();
    if (shareMode(typeof navigator.share === "function", window.matchMedia("(pointer: coarse)").matches) === "sheet") {
      try {
        await navigator.share({ title: `${title} · Funti Kidbooks Studio`, url });
        return;
      } catch (e) {
        if ((e as Error)?.name === "AbortError") return; // closed the sheet
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      // No clipboard permission: the old way, through a hidden text box.
      const box = document.createElement("textarea");
      box.value = url;
      box.setAttribute("readonly", "");
      box.style.position = "fixed";
      box.style.opacity = "0";
      document.body.appendChild(box);
      box.select();
      try {
        if (document.execCommand("copy")) setCopied(true);
      } finally {
        box.remove();
      }
    }
  }

  return (
    <button
      type="button"
      onClick={() => void share()}
      aria-label={t.projects.share}
      className={`${tone === "dark" ? "icon-btn-dark" : "fk-pill-btn"} ${base} ${large ? "h-12 px-6 text-[15px]" : "h-9 w-9 sm:w-auto sm:px-3 text-[13.5px]"}`}
      style={look(tone, copied)}
    >
      {copied ? (
        <span aria-hidden className="inline-flex items-center justify-center" style={{ width: large ? 19 : 17 }}>
          ✓
        </span>
      ) : (
        <ShareIcon size={large ? 19 : 17} />
      )}
      <span className={large ? "" : "hidden sm:inline"} aria-hidden>
        {copied ? t.projects.copied : t.projects.share}
      </span>
      <span role="status" className="sr-only">
        {copied ? t.projects.copied : ""}
      </span>
    </button>
  );
}
