"use client";

import { useEffect, useState } from "react";
import { buildInitialsAvatarDataUri } from "@/lib/avatar";

interface CreatorAvatarProps {
  src?: string;
  alt: string;
  displayName: string;
  width: number;
  height: number;
  className?: string;
}

/**
 * Renders a creator profile photo with automatic fallback to an initials SVG
 * if the external image URL is empty or fails to load in the browser.
 */
export function CreatorAvatar({
  src,
  alt,
  displayName,
  width,
  height,
  className,
}: CreatorAvatarProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const cleanSrc = src?.trim() || "";
  const effectiveSrc =
    !failed && cleanSrc ? cleanSrc : buildInitialsAvatarDataUri(displayName);

  return (
    <img
      src={effectiveSrc}
      alt={alt}
      width={width}
      height={height}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
