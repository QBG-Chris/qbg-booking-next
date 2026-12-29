"use client";

import { useState, type PointerEvent } from "react";
import { ChevronsLeftRight } from "lucide-react";
import { cn } from "@/lib/utils";

const labelClass =
  "pointer-events-none absolute top-3 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-semibold text-white transition-opacity";

/**
 * A before and after in one frame, with a line between them to drag. A finger can still scroll the
 * page up and down from here. The slider underneath is for keyboards and screen readers.
 */
export function BeforeAfter({
  before,
  after,
  title,
  className,
}: {
  before: string;
  after: string;
  title: string;
  className?: string;
}) {
  const [split, setSplit] = useState(50);

  function drag(event: PointerEvent<HTMLDivElement>) {
    // A mouse that's only passing over doesn't move the line.
    if (event.type === "pointermove" && !event.currentTarget.hasPointerCapture(event.pointerId))
      return;
    const { left, width } = event.currentTarget.getBoundingClientRect();
    setSplit(Math.round(Math.min(1, Math.max(0, (event.clientX - left) / width)) * 100));
  }

  return (
    <div
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        drag(event);
      }}
      onPointerMove={drag}
      className={cn("relative cursor-ew-resize touch-pan-y overflow-hidden select-none", className)}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- The app has already resized these. */}
      <img
        src={before}
        alt={`Before: ${title}`}
        loading="lazy"
        draggable={false}
        className="absolute inset-0 size-full object-cover"
      />
      {/* eslint-disable-next-line @next/next/no-img-element -- As above. */}
      <img
        src={after}
        alt={`After: ${title}`}
        loading="lazy"
        draggable={false}
        className="absolute inset-0 size-full object-cover"
        style={{ clipPath: `inset(0 0 0 ${split}%)` }}
      />
      <span aria-hidden="true" className={cn(labelClass, "left-3", split < 25 && "opacity-0")}>
        Before
      </span>
      <span aria-hidden="true" className={cn(labelClass, "right-3", split > 75 && "opacity-0")}>
        After
      </span>
      <input
        type="range"
        min={0}
        max={100}
        step={5}
        value={split}
        onChange={(event) => setSplit(event.target.valueAsNumber)}
        aria-label={`Compare before and after: ${title}`}
        aria-valuetext={`${split}% before, ${100 - split}% after`}
        className="peer pointer-events-none absolute inset-0 size-full opacity-0"
      />
      <span
        aria-hidden="true"
        style={{ left: `${split}%` }}
        className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-white shadow-[0_0_6px_rgb(0_0_0/0.5)] peer-focus-visible:*:ring-3 peer-focus-visible:*:ring-ring"
      >
        <span className="absolute top-1/2 left-1/2 flex size-10 -translate-1/2 items-center justify-center rounded-full bg-white text-black shadow-md">
          <ChevronsLeftRight className="size-5" />
        </span>
      </span>
    </div>
  );
}
