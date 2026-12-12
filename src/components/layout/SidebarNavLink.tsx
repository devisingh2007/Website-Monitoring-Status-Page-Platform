"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import NavLinkPendingHint from "./NavLinkPendingHint";

export interface SidebarNavLinkProps {
  href: string;
  name: string;
  exact?: boolean;
  collapsed?: boolean;
  icon: React.ReactNode;
  badge?: React.ReactNode;
}

function SidebarNavLinkMarkup({
  href,
  name,
  collapsed = false,
  isActive,
  icon,
  badge,
}: Omit<SidebarNavLinkProps, "exact"> & { isActive: boolean }) {
  return (
    <Link
      href={href}
      title={collapsed ? name : undefined}
      aria-current={isActive ? "page" : undefined}
      className={`flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium transition-all ${
        collapsed ? "lg:justify-center" : ""
      } ${
        isActive
          ? "bg-blue-50 text-blue-700"
          : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
      }`}
    >
      {icon}

      <span className={collapsed ? "lg:hidden" : ""}>{name}</span>

      <span
        className={
          collapsed ? "lg:hidden" : "ml-auto flex items-center gap-1.5"
        }
      >
        {badge}
        <NavLinkPendingHint />
      </span>
    </Link>
  );
}

function ActiveSidebarNavLink(props: SidebarNavLinkProps) {
  const pathname = usePathname();
  const isActive = props.exact
    ? pathname === props.href
    : pathname === props.href || pathname.startsWith(`${props.href}/`);

  return <SidebarNavLinkMarkup {...props} isActive={isActive} />;
}

/**
 * Renders a sidebar link in the static shell while isolating usePathname() inside Suspense.
 */
export default function SidebarNavLink(props: SidebarNavLinkProps) {
  return (
    <Suspense fallback={<SidebarNavLinkMarkup {...props} isActive={false} />}>
      <ActiveSidebarNavLink {...props} />
    </Suspense>
  );
}
