"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Ms } from "@/components/ui";

/** Three tabs, one job each. */
export const NAV_ITEMS: [string, string, string][] = [
  ["/", "auto_awesome", "Ask Shazia"],
  ["/explore", "restaurant_menu", "Recipes"],
  ["/plan", "calendar_month", "Meal Plan"],
];

export function BottomNav() {
  const path = usePathname();
  return (
    <div className="nav-wrap">
      <nav className="nav" aria-label="Main">
        {NAV_ITEMS.map(([href, icon, label]) => (
          <Link key={href} href={href} aria-current={path === href ? "page" : undefined} replace>
            <Ms n={icon} />
            {label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
