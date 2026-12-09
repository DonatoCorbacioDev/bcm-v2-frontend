"use client";

/*
 * Copyright (c) 2025 Donato Corbacio. All rights reserved.
 * Licensed under the terms of the LICENSE file at the repository root.
 */
import { useEffect } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { LogoMark } from "@/components/layout/Logo";
import { X } from "lucide-react";
import { SidebarNav } from "@/components/layout/SidebarNav";
import { OrgSwitcher } from "@/components/layout/OrgSwitcher";

interface MobileSidebarProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
}

/**
 * The menu on phones, a modal dialog (Radix): closed, it isn't in the page,
 * so Tab never lands on links off screen; open, focus stays inside it, Escape
 * and a tap on the backdrop close it, and focus goes back to the menu button.
 */
/** Tailwind's md: from here the desktop sidebar shows and this menu is hidden. */
const DESKTOP_QUERY = "(min-width: 48rem)";

export default function MobileSidebar({ isOpen, onClose }: MobileSidebarProps) {
  // A phone turned to landscape, or a window widened, past md: the menu is
  // hidden by CSS but would stay open, a modal nobody sees that keeps the
  // page inert (Codex review 6). Close it instead.
  useEffect(() => {
    if (!isOpen) return;
    const desktop = window.matchMedia(DESKTOP_QUERY);
    if (desktop.matches) {
      onClose();
      return;
    }
    const closeOnDesktop = (event: MediaQueryListEvent) => {
      if (event.matches) onClose();
    };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, [isOpen, onClose]);

  return (
    // No Radix Trigger opens it (the Header's button does), so Radix only ever
    // asks to close it: Escape, the backdrop.
    <DialogPrimitive.Root open={isOpen} onOpenChange={() => onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay
          className="md:hidden fixed inset-0 z-20 bg-black/50 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0"
        />
        <DialogPrimitive.Content
          id="mobile-sidebar"
          aria-describedby={undefined}
          // Opened by the Header's button, not a Radix Trigger: Radix would
          // return focus to a trigger it doesn't have, so it goes back here.
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            document.getElementById("mobile-menu-button")?.focus();
          }}
          className="md:hidden fixed left-0 top-0 bottom-0 w-[252px] bg-[var(--sidebar)] border-r border-[var(--sidebar-border)] z-30 flex flex-col overflow-hidden outline-none duration-300 data-[state=open]:animate-in data-[state=open]:slide-in-from-left data-[state=closed]:animate-out data-[state=closed]:slide-out-to-left"
        >
          <DialogPrimitive.Title className="sr-only">Navigazione mobile</DialogPrimitive.Title>
          {/* Header */}
          <div className="flex items-center justify-between h-[60px] px-4 border-b border-[var(--sidebar-border)] shrink-0">
            <div className="flex items-center gap-3">
              <LogoMark size={28} />
              <p className="text-[14px] font-bold text-foreground leading-tight">BCM</p>
            </div>
            <DialogPrimitive.Close
              className="h-8 w-8 flex items-center justify-center rounded-lg hover:bg-muted transition-colors"
              aria-label="Chiudi menu"
            >
              <X className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
            </DialogPrimitive.Close>
          </div>

          {/* Org switcher */}
          <div className="px-3 py-2.5 border-b border-[var(--sidebar-border)] shrink-0">
            <OrgSwitcher />
          </div>

          <SidebarNav onNavigate={onClose} />
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
