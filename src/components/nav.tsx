"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const links = [
  { href: "/", label: "预算" },
  { href: "/import", label: "导入" },
  { href: "/ledger", label: "账本" },
  { href: "/accounts", label: "账户" },
  { href: "/categories", label: "分类" },
  { href: "/settings", label: "设置" },
];

export function Nav() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-50 border-b bg-background/80 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-7xl items-center gap-4 overflow-x-auto px-4 sm:gap-6 sm:px-6">
        <Link
          href="/"
          className="shrink-0 text-base font-semibold tracking-tight"
        >
          Open Ledger
        </Link>
        <nav className="flex shrink-0 items-center gap-1">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={cn(
                "shrink-0 whitespace-nowrap rounded-md px-3 py-1.5 text-sm transition-colors",
                pathname === link.href || pathname.startsWith(`${link.href}/`)
                  ? "bg-secondary font-medium text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {link.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
