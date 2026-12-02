"use client";

/*
 * Copyright (c) 2025 Donato Corbacio. All rights reserved.
 * Licensed under the terms of the LICENSE file at the repository root.
 */
import { cn } from "@/lib/utils";
import { LogoMark } from "@/components/layout/Logo";
import { X } from "lucide-react";
import { SidebarNav } from "@/components/layout/SidebarNav";
import { OrgSwitcher } from "@/components/layout/OrgSwitcher";

interface MobileSidebarProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
}

export default function MobileSidebar({ isOpen, onClose }: MobileSidebarProps) {
  return (
    <aside
      id="mobile-sidebar"
      aria-label="Navigazione mobile"
      className={cn(
        "md:hidden fixed left-0 top-0 bottom-0 w-[252px] bg-[var(--sidebar)] border-r border-[var(--sidebar-border)] z-30",
        "flex flex-col overflow-hidden transition-transform duration-300",
        isOpen ? "translate-x-0" : "-translate-x-full"
      )}
    >
      {/* Header */}
      <div className="flex items-center justify-between h-[60px] px-4 border-b border-[var(--sidebar-border)] shrink-0">
        <div className="flex items-center gap-3">
          <LogoMark size={28} />
          <p className="text-[14px] font-bold text-foreground leading-tight">BCM</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="h-8 w-8 flex items-center justify-center rounded-lg hover:bg-muted transition-colors"
          aria-label="Chiudi menu"
        >
          <X className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
        </button>
      </div>

      {/* Org switcher */}
      <div className="px-3 py-2.5 border-b border-[var(--sidebar-border)] shrink-0">
        <OrgSwitcher />
      </div>

      <SidebarNav onNavigate={onClose} />
    </aside>
  );
}
