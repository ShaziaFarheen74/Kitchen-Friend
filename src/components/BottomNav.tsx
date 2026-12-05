"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Ms } from "@/components/ui";

const ITEMS: [string, string, string][] = [
  ["/", "home", "Kitchen"],
  ["/explore", "explore", "Explore"],
  ["/cookbook", "menu_book", "Cookbook"],
  ["/profile", "person", "Profile"],
];

export function BottomNav() {
  const path = usePathname();
  return (
    <div className="nav-wrap">
      <nav className="nav" aria-label="Main">
        {ITEMS.map(([href, icon, label]) => (
          <Link key={href} href={href} aria-current={path === href ? "page" : undefined} replace>
            <Ms n={icon} />
            {label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
