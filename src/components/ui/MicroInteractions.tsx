"use client";

import React, { useEffect, useRef, useState } from "react";

/**
 * Subtle 3D perspective tilt tracking cursor movement with a soft golden-hour glare.
 * Gracefully inert on touch-only pointers so mobile scrolling stays effortless.
 */
export function TiltCard({
  children,
  className = "",
  maxTilt = 5,
}: {
  children: React.ReactNode;
  className?: string;
  maxTilt?: number;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [style, setStyle] = useState<React.CSSProperties>({
    transform: "perspective(900px) rotateX(0deg) rotateY(0deg) scale3d(1,1,1)",
  });
  const [glare, setGlare] = useState<{ x: number; y: number; active: boolean }>({
    x: 50,
    y: 50,
    active: false,
  });

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== "mouse" || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const rotateY = (px - 0.5) * (maxTilt * 2);
    const rotateX = (0.5 - py) * (maxTilt * 2);

    setStyle({
      transform: `perspective(900px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) scale3d(1.01,1.01,1.01)`,
      transition: "transform 110ms cubic-bezier(0.22, 1, 0.36, 1)",
    });
    setGlare({ x: px * 100, y: py * 100, active: true });
  }

  function handlePointerLeave() {
    setStyle({
      transform: "perspective(900px) rotateX(0deg) rotateY(0deg) scale3d(1,1,1)",
      transition: "transform 420ms cubic-bezier(0.22, 1, 0.36, 1)",
    });
    setGlare((g) => ({ ...g, active: false }));
  }

  return (
    <div
      ref={ref}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      style={style}
      className={`relative will-change-transform ${className}`}
    >
      {children}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[inherit] transition-opacity duration-300"
        style={{
          opacity: glare.active ? 1 : 0,
          background: `radial-gradient(280px circle at ${glare.x}% ${glare.y}%, rgba(255, 247, 237, 0.32), transparent 65%)`,
        }}
      />
    </div>
  );
}

/**
 * Horizontal carousel with tactile mouse drag-to-scroll and a floating "Drag" pill cursor on desktop hover.
 */
export function DragCarousel({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const dragState = useRef({ down: false, startX: 0, scrollLeft: 0 });
  const [dragging, setDragging] = useState(false);
  const [cursor, setCursor] = useState<{ x: number; y: number; visible: boolean }>({
    x: 0,
    y: 0,
    visible: false,
  });

  function onMouseDown(e: React.MouseEvent<HTMLDivElement>) {
    const el = scrollerRef.current;
    if (!el) return;
    dragState.current = {
      down: true,
      startX: e.pageX - el.offsetLeft,
      scrollLeft: el.scrollLeft,
    };
    setDragging(true);
  }

  function onMouseMove(e: React.MouseEvent<HTMLDivElement>) {
    const el = scrollerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    setCursor({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      visible: true,
    });
    if (!dragState.current.down) return;
    e.preventDefault();
    const x = e.pageX - el.offsetLeft;
    const walk = (x - dragState.current.startX) * 1.3;
    el.scrollLeft = dragState.current.scrollLeft - walk;
  }

  function stopDrag() {
    dragState.current.down = false;
    setDragging(false);
  }

  return (
    <div className="relative">
      <div
        ref={scrollerRef}
        onMouseDown={onMouseDown}
        onMouseMove={onMouseMove}
        onMouseUp={stopDrag}
        onMouseLeave={() => {
          stopDrag();
          setCursor((c) => ({ ...c, visible: false }));
        }}
        className={`no-scrollbar flex overflow-x-auto select-none ${
          dragging ? "cursor-grabbing" : "cursor-grab"
        } ${className}`}
      >
        {children}
      </div>

      {/* Subtle floating Drag pill cue on desktop pointer hover */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-0 z-20 hidden sm:flex items-center justify-center rounded-full bg-[#1f2937]/90 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-white shadow-md backdrop-blur-xs transition-opacity duration-200"
        style={{
          opacity: cursor.visible ? 1 : 0,
          transform: `translate3d(${cursor.x + 14}px, ${cursor.y - 14}px, 0) scale(${
            dragging ? 0.92 : 1
          })`,
          transition:
            "opacity 180ms ease, transform 85ms cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      >
        {dragging ? "Sliding" : "Drag"}
      </div>
    </div>
  );
}

/**
 * Animated Plus-to-Minus morphing toggle icon.
 */
export function PlusMinusIcon({
  open,
  className = "h-4 w-4",
}: {
  open: boolean;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect
        x="2"
        y="7.25"
        width="12"
        height="1.5"
        rx="0.75"
        fill="currentColor"
        className="char-pm-h"
      />
      <rect
        x="7.25"
        y="2"
        width="1.5"
        height="12"
        rx="0.75"
        fill="currentColor"
        className="char-pm-v"
        style={{
          transform: open ? "rotate(90deg) scaleY(0)" : "rotate(0deg) scaleY(1)",
          opacity: open ? 0 : 1,
        }}
      />
    </svg>
  );
}

/**
 * Animated shortening-burger button for mobile navigation drawers.
 */
export function ShorteningBurgerButton({
  open,
  onClick,
  label = "Toggle menu",
}: {
  open: boolean;
  onClick: () => void;
  label?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={open}
      aria-label={label}
      className="char-burger inline-flex h-9 w-9 flex-col items-end justify-center gap-1.5 rounded-xl border border-[#fed7aa] bg-white px-2 text-[#1f2937] hover:border-[#b93815] hover:text-[#b93815]"
    >
      <span
        className="char-burger-line w-[18px]"
        style={{
          transform: open ? "translateY(5px) rotate(45deg)" : "none",
        }}
      />
      <span
        className="char-burger-line char-burger-mid w-[18px]"
        style={{
          opacity: open ? 0 : 1,
          transform: open ? "scaleX(0)" : "none",
        }}
      />
      <span
        className="char-burger-line char-burger-bot w-[18px]"
        style={{
          transform: open ? "translateY(-5px) rotate(-45deg)" : "none",
        }}
      />
    </button>
  );
}

/**
 * Thin progress strip pinned under sticky headers showing smooth scroll progress.
 */
export function ScrollProgressStrip() {
  const [pct, setPct] = useState(0);

  useEffect(() => {
    function update() {
      const doc = document.documentElement;
      const scrollable = doc.scrollHeight - window.innerHeight;
      if (scrollable <= 0) {
        setPct(0);
        return;
      }
      setPct(Math.min(100, Math.max(0, (window.scrollY / scrollable) * 100)));
    }
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update, { passive: true });
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="h-[2.5px] w-full overflow-hidden bg-[#fed7aa]/35"
    >
      <div
        className="h-full bg-gradient-to-r from-[#b93815] to-[#0f766e] transition-[width] duration-150 ease-out"
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}
