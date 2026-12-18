"use client";

/*
 * Copyright (c) 2025 Donato Corbacio. All rights reserved.
 * Licensed under the terms of the LICENSE file at the repository root.
 */
import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuthStore } from "@/store/authStore";
import { Search, Moon, Sun, PanelLeft, ChevronDown, LogOut, UserRound } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/hooks/useAuth";
import NotificationBell from "@/components/layout/NotificationBell";
import { useDarkMode } from "@/hooks/useDarkMode";
import { cn } from "@/lib/utils";
import { roleLabel } from "@/lib/roleLabels";
import Link from "next/link";

// Single-line wayfinding label only — each page's own <h1> (rendered below,
// scrolls out of view under this sticky header) is the source of truth for
// the page's title and description, so this must not duplicate that text.
const PAGE_TITLES: Record<string, string> = {
  "/dashboard":          "Home",
  "/contracts":          "Contratti",
  "/calendar":           "Calendario",
  "/counterparties":     "Controparti",
  "/settings":           "Impostazioni",
  "/contract-templates": "Modelli di contratto",
  "/financial-values":   "Valori finanziari",
  "/costs":              "Costi e budget",
  "/financial-types":    "Categorie di costo e ricavo",
  "/budgets":            "Budget",
  "/business-areas":     "Reparti",
  "/managers":           "Responsabili",
  "/users":              "Utenti",
  "/organization":       "Organizzazione",
  "/audit-logs":         "Registro attività",
  "/profile":            "Profilo",
};

function getPageTitle(pathname: string) {
  if (PAGE_TITLES[pathname]) return PAGE_TITLES[pathname];
  // Contract detail page
  if (pathname.startsWith("/contracts/")) return "Dettaglio contratto";
  if (pathname.startsWith("/counterparties/")) return "Dettaglio controparte";
  return "Business Contracts Manager";
}

/** Never blank: the name shown falls back to "Utente". */
function getUserInitials(username: string): string {
  const parts = username.split(/[\s._-]/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return username.slice(0, 2).toUpperCase();
}

interface HeaderProps {
  readonly onMenuClick: () => void;
  readonly isMenuOpen?: boolean;
  readonly collapsed: boolean;
  readonly onCollapseToggle: () => void;
}

export default function Header({
  onMenuClick,
  isMenuOpen = false,
  collapsed,
  onCollapseToggle,
}: HeaderProps) {
  const pathname = usePathname();
  const router = useRouter();
  const user = useAuthStore(/* istanbul ignore next */ (state) => state.user);
  const { isDark, toggle: toggleDark } = useDarkMode();
  const title = getPageTitle(pathname);
  // The person, not the login: "Giorgio" rather than giorgio.bianchi@azienda.it
  // (invited users log in with their email). The login stays in the menu.
  const displayName = user?.firstName?.trim() || (user?.username ?? "").split("@")[0] || "Utente";
  const initials = getUserInitials(displayName);
  const [searchValue, setSearchValue] = useState("");
  const { logout } = useAuth();
  const handleLogout = async () => {
    await logout();
    router.push("/login");
  };

  const handleSearchSubmit = (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = searchValue.trim();
    router.push(trimmed ? `/contracts?q=${encodeURIComponent(trimmed)}` : "/contracts");
  };

  return (
    <header
      className={cn(
        "h-[60px] bg-card/80 backdrop-blur-sm border-b border-border",
        "sticky top-0 z-10 flex items-center gap-3 px-4",
      )}
    >
      {/* Collapse toggle — desktop */}
      <button
        type="button"
        onClick={onCollapseToggle}
        className="hidden md:flex h-9 w-9 items-center justify-center rounded-lg hover:bg-muted transition-colors shrink-0"
        aria-label={collapsed ? "Espandi menu" : "Comprimi menu"}
        title={collapsed ? "Espandi menu" : "Comprimi menu"}
      >
        <PanelLeft className="h-[18px] w-[18px] text-muted-foreground" aria-hidden="true" />
      </button>

      {/* Hamburger — mobile only */}
      <button
        type="button"
        id="mobile-menu-button"
        onClick={onMenuClick}
        className="md:hidden h-9 w-9 flex items-center justify-center rounded-lg hover:bg-muted transition-colors shrink-0"
        aria-label="Apri menu"
        aria-expanded={isMenuOpen}
        aria-controls={isMenuOpen ? "mobile-sidebar" : undefined}
      >
        <PanelLeft className="h-[18px] w-[18px] text-muted-foreground" aria-hidden="true" />
      </button>

      {/* Page title — intentionally a <p>, not <h1>; the real h1 lives in each page's main content */}
      <div className="hidden sm:flex items-center min-w-0">
        <p className="text-[14.5px] font-semibold text-foreground leading-tight truncate">
          {title}
        </p>
      </div>

      {/* Spacer */}
      <div className="flex-1" />

      {/* Search — jumps to the Contratti page pre-filtered by this term
          (same contractNumber/customerName match as its own search box).
          Not on that page itself, where its own box does the same: two
          search fields on one screen asked which one to use. */}
      {pathname !== "/contracts" && (
      <form
        method="post"
        onSubmit={handleSearchSubmit}
        className="hidden lg:flex items-center gap-2 h-9 w-[240px] px-3 rounded-lg border border-border bg-background text-[13px] focus-within:ring-2 focus-within:ring-ring"
      >
        <Search className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
        <input
          type="text"
          value={searchValue}
          onChange={(e) => setSearchValue(e.target.value)}
          placeholder="Cerca contratti, controparti…"
          aria-label="Cerca contratti, controparti"
          className="w-full bg-transparent outline-none placeholder:text-muted-foreground"
        />
      </form>
      )}

      {/* Right cluster */}
      <div className="flex items-center gap-1">
        <NotificationBell />

        <button
          type="button"
          onClick={toggleDark}
          className="h-9 w-9 flex items-center justify-center rounded-lg hover:bg-muted transition-colors"
          aria-label={isDark ? "Modalità chiara" : "Modalità scura"}
        >
          {isDark ? (
            <Sun className="h-[18px] w-[18px] text-muted-foreground" aria-hidden="true" />
          ) : (
            <Moon className="h-[18px] w-[18px] text-muted-foreground" aria-hidden="true" />
          )}
        </button>

        <div className="h-5 w-px bg-border mx-1" aria-hidden="true" />

        {/* User menu: the profile and logging out, where every app keeps them. */}
        <DropdownMenu>
        <DropdownMenuTrigger
          className="flex items-center gap-2 h-9 px-2 rounded-lg hover:bg-muted transition-colors group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {/* Hidden text, not an aria-label: that would replace the name people see (WCAG 2.5.3). */}
          <span className="sr-only">{"Menu utente: "}</span>
          <span className="h-7 w-7 rounded-md bg-[var(--primary)] text-primary-foreground text-[11px] font-bold flex items-center justify-center shrink-0">
            {initials}
          </span>
          <div className="hidden sm:flex flex-col items-start min-w-0">
            <span className="text-[12px] font-semibold text-foreground leading-tight truncate max-w-[110px]">
              {displayName}
            </span>
            <span className="text-[11px] text-muted-foreground leading-tight capitalize">
              {roleLabel(user?.role ?? "MANAGER")}
            </span>
          </div>
          <ChevronDown className="hidden sm:block h-3.5 w-3.5 text-muted-foreground shrink-0" aria-hidden="true" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuLabel className="font-normal">
            <span className="block text-sm font-medium text-foreground">{displayName}</span>
            {user?.username && user.username !== displayName && (
              <span className="block truncate text-xs text-muted-foreground">{user.username}</span>
            )}
            {user?.organizationName && <span className="block text-xs text-muted-foreground">{user.organizationName}</span>}
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild>
            <Link href="/profile">
              <UserRound className="mr-2 h-4 w-4" aria-hidden="true" />
              Il mio profilo
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => void handleLogout()}>
            <LogOut className="mr-2 h-4 w-4" aria-hidden="true" />
            Esci
          </DropdownMenuItem>
        </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
