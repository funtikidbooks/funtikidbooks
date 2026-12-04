// A cover drawn as a real book in 3D — front, spine, the block of pages and
// the back cover throwing a shadow — that stands still at the pose its
// parent gives it with CSS (--ry turns it, --rx tips it; see .fk-b3d), so a
// whole shelf of them runs no script. Every size is a share of the book's
// own width (cqw of the box), so it keeps its shape at any size. The parent
// sets the box's width.

const radius = "1.5% 4% 4% 1.5% / 1% 2.6% 2.6% 1%";

export function Book3DStatic({
  src,
  w,
  h,
  alt,
  eager = false,
  className = "",
}: {
  src: string;
  w: number;
  h: number;
  alt: string;
  eager?: boolean;
  className?: string;
}) {
  // A picture book is thin: the spine is about 5.6% of the shorter side.
  const thick = `${(5.6 * Math.min(1, h / w)).toFixed(2)}cqw`;
  const inset = "1.1cqw"; // how far the boards stand out past the pages
  const pages = `calc(${thick} - 0.9cqw)`;
  const halfH = `${((50 * h) / w).toFixed(3)}cqw`;

  return (
    <span className={`fk-b3d-box relative block w-full ${className}`} style={{ containerType: "inline-size" }}>
      <span className="relative block" style={{ perspective: "340cqw" }}>
        <span className="fk-b3d relative block" style={{ aspectRatio: `${w} / ${h}`, transformStyle: "preserve-3d" }}>
          {/* back cover, printed like the front at its edges; it also throws the shadow */}
          <span
            className="fk-b3d-back absolute inset-0 block"
            style={{
              transform: `translateZ(calc(${thick} / -2))`,
              borderRadius: radius,
              background: `linear-gradient(rgba(0,0,0,.32), rgba(0,0,0,.32)), url(${src}) center / cover`,
              boxShadow: "0 9cqw 16cqw -7cqw rgba(50,30,12,.55), 0 2.5cqw 6cqw rgba(50,30,12,.18)",
            }}
            aria-hidden
          />
          {/* spine: the cover's own left edge wraps round it */}
          <span
            className="absolute top-0 block h-full overflow-hidden"
            style={{ width: thick, left: `calc(50% - ${thick} / 2)`, transform: "rotateY(-90deg) translateZ(50cqw)", backfaceVisibility: "hidden" }}
            aria-hidden
          >
            <span className="absolute inset-0 block" style={{ backgroundImage: `url(${src})`, backgroundSize: "auto 100%", backgroundPosition: "left center", transform: "scaleX(-1)" }} />
            <span className="absolute inset-0 block" style={{ background: "linear-gradient(90deg, rgba(0,0,0,.5), rgba(0,0,0,.28) 35%, rgba(0,0,0,.18) 70%, rgba(0,0,0,.38))" }} />
          </span>
          {/* the block of pages: fore-edge and top */}
          <span
            className="absolute block"
            style={{
              width: pages,
              top: inset,
              bottom: inset,
              left: `calc(50% - ${pages} / 2)`,
              transform: `rotateY(90deg) translateZ(calc(50cqw - ${inset}))`,
              backfaceVisibility: "hidden",
              background: "linear-gradient(90deg, rgba(0,0,0,.14), transparent 45%), repeating-linear-gradient(90deg, #fdf9f1 0 0.55cqw, #e4d8c6 0.55cqw 0.9cqw)",
            }}
            aria-hidden
          />
          <span
            className="absolute block"
            style={{
              left: 0,
              width: `calc(100% - ${inset})`,
              height: pages,
              top: `calc(50% - ${pages} / 2)`,
              transform: `rotateX(90deg) translateZ(calc(${halfH} - ${inset}))`,
              backfaceVisibility: "hidden",
              background: "linear-gradient(0deg, rgba(0,0,0,.1), transparent 50%), repeating-linear-gradient(0deg, #fdf9f1 0 0.55cqw, #e4d8c6 0.55cqw 0.9cqw)",
            }}
            aria-hidden
          />
          {/* front cover */}
          <span
            data-cover
            className="absolute inset-0 block overflow-hidden"
            style={{ transform: `translateZ(calc(${thick} / 2))`, borderRadius: radius, backfaceVisibility: "hidden", background: "#efe6d8" }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={src}
              alt={alt}
              className="absolute inset-0 h-full w-full object-cover"
              loading={eager ? "eager" : "lazy"}
              fetchPriority={eager ? "high" : undefined}
              draggable={false}
            />
            {/* the hinge where a hardcover bends */}
            <span
              className="absolute inset-y-0 left-0 block"
              style={{ width: "6%", background: "linear-gradient(90deg, rgba(0,0,0,.3), rgba(255,255,255,.24) 38%, rgba(0,0,0,.14) 62%, transparent)" }}
              aria-hidden
            />
            <span className="fk-b3d-sheen absolute inset-0 block" aria-hidden />
          </span>
        </span>
      </span>
    </span>
  );
}
