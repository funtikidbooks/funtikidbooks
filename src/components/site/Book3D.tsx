"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";

// The finished cover as a real book in 3D: front cover, spine, the block of
// pages and a shadow behind. When it comes into view it turns toward the text
// beside it, showing the edge of its pages; it follows the mouse a little, and
// on a touch screen a tap turns it to face you (tap again to turn it back).
// Every size is a share of the book's width (cqw of the outer box), so it
// keeps its shape on any screen.

type Pose = { ry: number; rx: number };
const FLAT: Pose = { ry: 0, rx: 0 };
const REST: Pose = { ry: -30, rx: -8 }; // turned to show the pages, seen a little from above
const FACING: Pose = { ry: -7, rx: -3 }; // nearly front-on

const shadow = "0 34px 60px -26px rgba(60,36,14,.55), 0 10px 24px rgba(60,36,14,.16)";
const radius = "2px 6px 6px 2px";
const inset = 3; // px the covers stand out past the pages

export function Book3D({ src, w, h, alt, width }: { src: string; w: number; h: number; alt: string; width: string }) {
  const stage = useRef<HTMLDivElement>(null);
  const pointer = useRef("mouse");
  const still = useRef(false);
  const [pose, setPose] = useState<Pose>(FLAT);
  const [following, setFollowing] = useState(false);
  const [facing, setFacing] = useState(false);

  // A picture book is thin: the spine is about 4.4% of the shorter side.
  const thick = `${(5.6 * Math.min(1, h / w)).toFixed(2)}cqw`;
  const pages = `calc(${thick} - 1px)`;
  const halfH = `${((50 * h) / w).toFixed(3)}cqw`;

  // Flat until it is on screen, then it turns (straight away if motion is off).
  useEffect(() => {
    still.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const el = stage.current;
    if (still.current || !el || !("IntersectionObserver" in window)) {
      setPose(REST);
      return;
    }
    const seen = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        setPose(REST);
        seen.disconnect();
      },
      { threshold: 0.35 },
    );
    seen.observe(el);
    return () => seen.disconnect();
  }, []);

  function follow(e: PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== "mouse" || still.current) return;
    const box = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - box.left) / box.width - 0.5;
    const y = (e.clientY - box.top) / box.height - 0.5;
    setFollowing(true);
    setPose({ ry: FACING.ry + x * 24, rx: FACING.rx - y * 12 });
  }

  function leave(e: PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== "mouse") return;
    setFollowing(false);
    setPose(facing ? FACING : REST);
  }

  function tap() {
    if (pointer.current === "mouse") return;
    const next = !facing;
    setFacing(next);
    setFollowing(false);
    setPose(next ? FACING : REST);
  }

  const sheen = 50 + pose.ry * 1.6; // the light slides across the cover as it turns

  return (
    <div className="relative" style={{ width, containerType: "inline-size" }}>
      <div
        ref={stage}
        className="relative select-none"
        style={{ perspective: 1300, WebkitTapHighlightColor: "transparent" }}
        onPointerDown={(e) => (pointer.current = e.pointerType)}
        onPointerMove={follow}
        onPointerLeave={leave}
        onClick={tap}
      >
        <div
          className="relative motion-reduce:transition-none"
          style={{
            aspectRatio: `${w} / ${h}`,
            transformStyle: "preserve-3d",
            transform: `rotateX(${pose.rx}deg) rotateY(${pose.ry}deg)`,
            transition: `transform ${following ? 450 : 1200}ms cubic-bezier(.2,.75,.2,1)`,
          }}
        >
          {/* back cover, printed like the front at its edges; it also throws the shadow */}
          <span
            className="absolute inset-0"
            style={{
              transform: `translateZ(calc(${thick} / -2))`,
              borderRadius: radius,
              background: `linear-gradient(rgba(0,0,0,.3), rgba(0,0,0,.3)), url(${src}) center / cover`,
              boxShadow: shadow,
            }}
            aria-hidden
          />

          {/* spine: the cover's own left edge wraps round it */}
          <span
            className="absolute top-0 h-full overflow-hidden"
            style={{ width: thick, left: `calc(50% - ${thick} / 2)`, transform: "rotateY(-90deg) translateZ(50cqw)", backfaceVisibility: "hidden", borderRadius: 2 }}
            aria-hidden
          >
            <span className="absolute inset-0" style={{ backgroundImage: `url(${src})`, backgroundSize: "auto 100%", backgroundPosition: "left center", transform: "scaleX(-1)" }} />
            <span className="absolute inset-0" style={{ background: "linear-gradient(90deg, rgba(0,0,0,.5), rgba(0,0,0,.3) 35%, rgba(0,0,0,.2) 70%, rgba(0,0,0,.38))" }} />
          </span>

          {/* the block of pages: fore-edge, top and bottom */}
          <span
            className="absolute"
            style={{
              width: pages,
              top: inset,
              bottom: inset,
              left: `calc(50% - ${pages} / 2)`,
              transform: `rotateY(90deg) translateZ(calc(50cqw - ${inset}px))`,
              backfaceVisibility: "hidden",
              background: "linear-gradient(90deg, rgba(0,0,0,.12), transparent 40%), repeating-linear-gradient(90deg, #fdf9f1 0 1.5px, #e7dccb 1.5px 2.5px)",
            }}
            aria-hidden
          />
          {[1, -1].map((side) => (
            <span
              key={side}
              className="absolute"
              style={{
                left: 0,
                width: `calc(100% - ${inset}px)`,
                height: pages,
                top: `calc(50% - ${pages} / 2)`,
                transform: `rotateX(${90 * side}deg) translateZ(calc(${halfH} - ${inset}px))`,
                backfaceVisibility: "hidden",
                background: "linear-gradient(0deg, rgba(0,0,0,.1), transparent 45%), repeating-linear-gradient(0deg, #fdf9f1 0 1.5px, #e7dccb 1.5px 2.5px)",
              }}
              aria-hidden
            />
          ))}

          {/* front cover */}
          <span
            className="absolute inset-0 overflow-hidden"
            style={{ transform: `translateZ(calc(${thick} / 2))`, borderRadius: radius, backfaceVisibility: "hidden", background: "var(--color-panel)" }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt={alt} className="absolute inset-0 w-full h-full object-cover" fetchPriority="high" draggable={false} />
            {/* the hinge where a hardcover bends */}
            <span
              className="absolute inset-y-0 left-0"
              style={{ width: "6%", background: "linear-gradient(90deg, rgba(0,0,0,.28), rgba(255,255,255,.22) 38%, rgba(0,0,0,.14) 62%, transparent)" }}
              aria-hidden
            />
            <span
              className="absolute inset-0 pointer-events-none"
              style={{
                background: "linear-gradient(105deg, transparent 30%, rgba(255,255,255,.2) 45%, transparent 60%)",
                backgroundSize: "260% 100%",
                backgroundPosition: `${sheen}% 0`,
                transition: `background-position ${following ? 450 : 1200}ms cubic-bezier(.2,.75,.2,1)`,
              }}
              aria-hidden
            />
          </span>
        </div>
      </div>
    </div>
  );
}
