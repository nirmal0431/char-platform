import React from "react";

interface CharLogoProps {
  size?: "sm" | "md" | "lg";
  className?: string;
}

const SIZE_MAP = {
  sm: "h-9 w-9 rounded-xl",
  md: "h-11 w-11 rounded-2xl",
  lg: "h-14 w-14 rounded-2xl",
};

export function CharLogo({ size = "md", className = "" }: CharLogoProps) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/images/char-logo.webp"
      alt="CHAR Chennai Logo"
      className={`shrink-0 object-cover shadow-xs ring-1 ring-[#fed7aa] ${SIZE_MAP[size]} ${className}`}
    />
  );
}
