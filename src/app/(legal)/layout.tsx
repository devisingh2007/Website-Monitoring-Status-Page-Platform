import Image from "next/image";
import Link from "next/link";

export default function LegalLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="min-h-dvh bg-slate-50">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[120] focus:rounded-xl focus:bg-blue-600 focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg"
      >
        Skip to main content
      </a>

      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4 sm:px-6">
          <Link
            href="/"
            className="flex items-center gap-2.5 rounded-xl px-1.5 py-1 text-slate-900"
          >
            <div className="relative h-8 w-8 shrink-0">
              <Image
                src="/ArgusSiteSentinel-logo.png"
                alt="ArgusSiteSentinel logo"
                fill
                sizes="32px"
                className="object-contain"
              />
            </div>
            <span className="text-base font-bold tracking-tight">
              ArgusSiteSentinel
            </span>
          </Link>

          <nav
            aria-label="Legal navigation"
            className="flex items-center gap-4 text-sm font-medium text-slate-600"
          >
            <Link href="/" className="hover:text-slate-900 hover:underline">
              Home
            </Link>
            <Link
              href="/privacy"
              className="hover:text-slate-900 hover:underline"
            >
              Privacy Policy
            </Link>
            <Link
              href="/terms"
              className="hover:text-slate-900 hover:underline"
            >
              Terms of Service
            </Link>
            <Link
              href="/login"
              className="rounded-xl bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Sign In
            </Link>
          </nav>
        </div>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto max-w-4xl px-4 py-10 outline-none sm:px-6"
      >
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10">
          {children}
        </div>
      </main>
    </div>
  );
}
