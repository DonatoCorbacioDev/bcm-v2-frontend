"use client";

/*
 * Copyright (c) 2025 Donato Corbacio. All rights reserved.
 * Licensed under the terms of the LICENSE file at the repository root.
 */
import { cn } from "@/lib/utils";
import { LogoMark } from "@/components/layout/Logo";
import { SidebarNav } from "@/components/layout/SidebarNav";
import { OrgSwitcher } from "@/components/layout/OrgSwitcher";

interface SidebarProps {
  readonly collapsed: boolean;
}

export default function Sidebar({ collapsed }: SidebarProps) {
  return (
    <aside
      aria-label="Navigazione principale"
      className={cn(
        "hidden md:flex flex-col bg-[var(--sidebar)] border-r border-[var(--sidebar-border)] h-screen sticky top-0 shrink-0 z-20 overflow-hidden",
        "transition-[width] duration-[160ms] ease-[ease]",
        collapsed ? "w-[70px]" : "w-[252px]"
      )}
    >
      {/* Brand header */}
      <div
        className={cn(
          "flex items-center h-[60px] border-b border-[var(--sidebar-border)] shrink-0",
          collapsed ? "justify-center px-0" : "px-4 gap-3"
        )}
      >
        <LogoMark size={32} className="shrink-0" />
        {!collapsed && (
          <div className="min-w-0">
            <p
              title="Business Contracts Manager"
              className="text-[14px] font-bold text-foreground truncate leading-tight"
            >
              BCM
            </p>
            <p className="text-[11px] text-[var(--muted-foreground)] truncate leading-tight">
              Gestione contratti
            </p>
          </div>
        )}
      </div>

      {/* Org switcher */}
      {!collapsed && (
        <div className="px-3 py-2.5 border-b border-[var(--sidebar-border)] shrink-0">
          <OrgSwitcher />
        </div>
      )}

      <SidebarNav collapsed={collapsed} />
    </aside>
  );
}
