"use client";

/*
 * Copyright (c) 2025 Donato Corbacio. All rights reserved.
 * Licensed under the terms of the LICENSE file at the repository root.
 */
import { usePathname } from "next/navigation";
import { HelpMenu } from "@/components/layout/HelpMenu";
import { NavLink } from "@/components/layout/NavLink";
import { navGroups, isNavItemActive } from "@/components/layout/sidebarNavConfig";
import { isNow } from "@/components/dashboard/HomeNow";
import { useHomeAttention } from "@/hooks/useHomeAttention";
import { useAuthStore } from "@/store/authStore";

interface SidebarNavProps {
  /** The desktop sidebar narrowed to its icons. */
  readonly collapsed?: boolean;
  /** Called on every link: the mobile sidebar closes itself. */
  readonly onNavigate?: () => void;
}

/**
 * The pages, the same in the desktop and the mobile sidebar: the everyday
 * ones (Home with how many things wait on it), then settings and help at the
 * foot. Logout is in the user menu, top right.
 */
export function SidebarNav({ collapsed = false, onNavigate }: SidebarNavProps) {
  const pathname = usePathname();
  const isAdmin = useAuthStore((state) => state.user?.role === "ADMIN");
  // How many things wait on the Home: the same list, from the same cache, and the
  // same things the Home's sentence names: what to do now, and the invoices to match.
  const { data: attention } = useHomeAttention();
  const todo = attention?.items?.filter((i) => isNow(i) || i.type === "INVOICE_TO_MATCH").length;

  return (
    <>
      <nav aria-label="Navigazione principale" className="flex-1 overflow-y-auto py-3">
        {navGroups.filter((group) => !group.bottom).map((group) => {
          // Every role sees the everyday pages: no group is ever left empty.
          const visibleItems = group.items.filter((item) => !item.adminOnly || isAdmin);
          return (
            <div key={group.title} className="space-y-1 px-2">
              {visibleItems.map((item) => (
                <NavLink
                  key={item.href}
                  item={item}
                  isActive={isNavItemActive(item, pathname)}
                  collapsed={collapsed}
                  onClick={onNavigate}
                  count={item.href === "/dashboard" ? todo : undefined}
                />
              ))}
            </div>
          );
        })}
      </nav>

      <nav aria-label="Impostazioni e aiuto" className="border-t border-[var(--sidebar-border)] shrink-0 space-y-1 px-2 py-3">
        {navGroups.filter((group) => group.bottom).flatMap((group) => group.items)
          .filter((item) => !item.adminOnly || isAdmin)
          .map((item) => (
            <NavLink
              key={item.href}
              item={item}
              isActive={isNavItemActive(item, pathname)}
              collapsed={collapsed}
              onClick={onNavigate}
            />
          ))}
        <HelpMenu collapsed={collapsed} onNavigate={onNavigate} />
      </nav>
    </>
  );
}
