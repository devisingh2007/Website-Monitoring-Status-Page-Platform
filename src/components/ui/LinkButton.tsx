import Link, { type LinkProps } from "next/link";

interface LinkButtonProps extends LinkProps {
  children: React.ReactNode;
  variant?: "primary" | "secondary" | "emerald";
  className?: string;
  ariaLabel?: string;
}

const VARIANT_CLASSES: Record<NonNullable<LinkButtonProps["variant"]>, string> = {
  primary:
    "bg-blue-600 text-white shadow-sm hover:bg-blue-700",
  emerald:
    "bg-emerald-600 text-white shadow-sm hover:bg-emerald-700",
  secondary:
    "border border-slate-200 bg-white text-slate-700 shadow-sm hover:bg-slate-50",
};

/**
 * Shared styled navigation link CTA avoiding inline !text-white overrides.
 */
export default function LinkButton({
  children,
  variant = "primary",
  className = "",
  ariaLabel,
  ...linkProps
}: LinkButtonProps) {
  return (
    <Link
      {...linkProps}
      aria-label={ariaLabel}
      className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition ${VARIANT_CLASSES[variant]} ${className}`.trim()}
    >
      {children}
    </Link>
  );
}
