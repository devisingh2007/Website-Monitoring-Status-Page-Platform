"use client";

import { useLinkStatus } from "next/link";

/**
 * Fixed-size inline indicator for Link transitions without causing layout shift.
 */
export default function NavLinkPendingHint() {
  const { pending } = useLinkStatus();

  return (
    <span
      aria-hidden
      className={`h-2 w-2 shrink-0 rounded-full bg-blue-600 transition-opacity duration-150 ${
        pending ? "animate-pulse opacity-100 delay-150" : "opacity-0"
      }`}
    />
  );
}
