"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Menu, X } from "lucide-react";

const NAV_LINKS = [
  { label: "Capabilities", href: "#features" },
  { label: "Workflow", href: "#how-it-works" },
  { label: "Security", href: "#security" },
  { label: "FAQ", href: "#faq" },
];

export default function LandingHeader() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (!mobileMenuOpen) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMobileMenuOpen(false);
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [mobileMenuOpen]);

  return (
    <header className="sticky top-0 z-40 border-b border-[#dce5f0] bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex min-h-16 max-w-7xl items-center justify-between gap-4 px-4 py-2 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="flex min-w-0 items-center gap-2.5 rounded-lg px-1 py-1 text-[#091326]"
        >
          <div className="relative h-9 w-9 shrink-0">
            <Image
              src="/ArgusSiteSentinel-logo.png"
              alt="ArgusSiteSentinel logo"
              fill
              preload={true}
              sizes="36px"
              className="object-contain"
            />
          </div>
          <span className="truncate text-base font-bold tracking-tight sm:text-lg">
            ArgusSiteSentinel
          </span>
        </Link>

        <nav
          aria-label="Primary"
          className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex"
        >
          {NAV_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="inline-flex min-h-10 items-center transition hover:text-[#1649d8]"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          <Link
            href="/login"
            className="inline-flex min-h-10 items-center justify-center rounded-lg border border-[#c3d1e4] bg-white px-4 py-2 text-sm font-semibold text-[#091326] transition hover:bg-[#f1f6fc]"
          >
            Sign In
          </Link>
          <Link
            href="/register"
            className="inline-flex min-h-10 items-center justify-center rounded-lg bg-[#1649d8] px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-[#1e3a8a]"
          >
            Create Account
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          aria-expanded={mobileMenuOpen}
          aria-controls="landing-mobile-nav"
          aria-label={
            mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"
          }
          className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-[#c3d1e4] p-2 text-[#091326] transition hover:bg-[#f1f6fc] md:hidden"
        >
          {mobileMenuOpen ? (
            <X size={20} aria-hidden="true" />
          ) : (
            <Menu size={20} aria-hidden="true" />
          )}
        </button>
      </div>

      {mobileMenuOpen && (
        <div
          id="landing-mobile-nav"
          className="border-t border-[#dce5f0] bg-white px-4 py-4 md:hidden"
        >
          <nav aria-label="Mobile" className="flex flex-col space-y-1">
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className="flex min-h-11 items-center rounded-lg px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-[#f1f6fc] hover:text-[#1649d8]"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-[#e8eef6] pt-4">
            <Link
              href="/login"
              onClick={() => setMobileMenuOpen(false)}
              className="flex min-h-11 items-center justify-center rounded-lg border border-[#c3d1e4] bg-white px-3.5 py-2 text-sm font-semibold text-[#091326] transition hover:bg-[#f1f6fc]"
            >
              Sign In
            </Link>
            <Link
              href="/register"
              onClick={() => setMobileMenuOpen(false)}
              className="flex min-h-11 items-center justify-center rounded-lg bg-[#1649d8] px-3.5 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-[#1e3a8a]"
            >
              Create Account
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
