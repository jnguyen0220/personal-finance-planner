"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/", label: "Properties" },
  { href: "/inbox", label: "Invoices" },
  { href: "/tax", label: "Tax" },
  { href: "/admin", label: "Admin" },
];

export function MainNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Main navigation"
      className="flex items-center justify-between gap-1 overflow-x-auto sm:justify-start"
    >
      {links.map(({ href, label }) => {
        const active =
          href === "/"
            ? pathname === "/" || pathname.startsWith("/properties/")
            : pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] ${
              active
                ? "bg-[var(--accent-soft)] text-[var(--brand-deep)]"
                : "text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--foreground)]"
            }`}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
