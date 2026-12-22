# BCM — Business Contracts Manager · Web app

> The web app of BCM: what to do about your contracts, today. Italian UI, for small and medium companies.
> The REST API, the architecture and the product story are in [bcm-v2-backend](https://github.com/DonatoCorbacioDev/bcm-v2-backend).

[![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19-61dafb?logo=react)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript)](https://www.typescriptlang.org/)
[![Tests](https://img.shields.io/badge/Tests-2%2C000%2B-success)](#-quality)
[![License](https://img.shields.io/badge/License-Custom-blue)](./LICENSE)

**Live demo:** [bcm.donatocorbacio.dev](https://bcm.donatocorbacio.dev) — click **Prova la demo**, no sign-up (or log in with `demo` / `BcmDemo#2026`). From the demo banner you can also look at it as the administrator, read-only.
**Author:** Donato Corbacio · dc@donatocorbacio.dev · [LinkedIn](https://www.linkedin.com/in/donato-corbacio/)

---

## 📸 Screenshots

**Home — what to do now.** A changed IBAN first, then the last day to cancel a tacit renewal; below, the coming deadlines on a timeline.

![Home page](./docs/screenshots/home.png)

**A supplier invoice asking to be paid on a new bank account.** It can't be selected for the SEPA transfer until the change is confirmed on the supplier.

![Invoices of a contract, one flagged for a changed IBAN](./docs/screenshots/invoices-iban-changed.png)

**Renewal terms read from the contract's PDF.** The AI on BCM's own server proposes a value only where it agrees with the fixed rules, next to the sentence it read; the user confirms.

![Renewal terms read from a contract PDF, with the source sentence](./docs/screenshots/ai-terms-reading.png)

**Contracts, nearest deadline first.** For a tacit renewal the date is the last day to give notice, not the end date.

![Contract list](./docs/screenshots/contracts.png)

**On a phone.** The list becomes one card per contract; nothing important falls off the screen.

| Home | Contracts |
|---|---|
| ![Home on a phone](./docs/screenshots/mobile-home.png) | ![Contracts on a phone](./docs/screenshots/mobile-contracts.png) |

---

## ✨ What's in it

- **Home "Da fare"** — one list, in order of urgency: changed IBANs, notice deadlines, contracts ending, invoices to match; then this year's supplier invoices against expected costs
- **Contracts** — form with optional fields kept out of the way, tacit renewal with a live preview of the last day to give notice (and a check that the notice isn't longer than the contract), next-action card on every contract, history with who changed what
- **Invoices** — FatturaPA upload, match status, payment method (bank transfer, RiBa, direct debit…), SEPA file generation for what is paid by transfer
- **Counterparties** — customers and suppliers, verified IBAN, address filled in from the supplier's invoices
- **First-run setup** — business area, managers and first counterparty, so the first contract can be created right away
- **Account** — two-factor login (required for administrators), calendar feed of deadlines, data export; deleting the organization asks for the password, its name and a code by email, and can be cancelled for 30 days
- **Renewal terms read from the PDF** — "Leggi rinnovo e scadenze dal PDF" on a contract: tacit renewal, notice and renewal length proposed with the sentence they come from, applied only when the user confirms (how it works: [backend README](https://github.com/DonatoCorbacioDev/bcm-v2-backend#reading-renewal-terms-with-ai-and-what-is-switched-off))

**The public site** is in English and Italian (`/` and `/en`, with `hreflang` both ways): landing page, how it's built, privacy and AI transparency pages, and a free **notice calculator** (`/calcolo-disdetta`, `/en/notice-calculator`) that gives the last day to cancel a tacit renewal without an account. The app itself is in Italian, for Italian companies; the legal pages stay in Italian, the language they are binding in.

Features that aren't reliable yet (semantic search, the other document AI, the old analytics dashboard) are behind flags and off: see [Configuration](#-configuration).

---

## 🏗️ How it's built

### From a page to the API

```mermaid
flowchart LR
    page["Page or component<br/>app/, components/"] --> hook["Hook<br/>React Query: cache, loading, errors"]
    hook --> service["Service<br/>services/*.service.ts"]
    service --> api["api client<br/>lib/api.ts: token, refresh, errors"]
    api --> backend[("Backend REST API")]
    form["Form<br/>react-hook-form"] --> zod["Zod schema<br/>lib/validations"]
    zod --> service
```

Server data lives in React Query, never copied into a global store; the only global state (Zustand) is who is logged in. Every form is validated by a Zod schema that mirrors the backend's rules, so a user sees the error before the request.

### Staying logged in

```mermaid
sequenceDiagram
    participant P as Page
    participant A as api client
    participant B as Backend
    P->>A: request
    A->>B: with the access token (kept in memory only)
    B-->>A: 401: token expired
    A->>B: POST /auth/refresh (HttpOnly cookie)
    B-->>A: new access token, cookie rotated
    A->>B: the original request again
    B-->>P: data
```

The access token is never written to `localStorage`. Requests that fail together share one refresh call instead of racing each other.

### Folders

```
app/            routes (App Router): (auth) login and registration, (dashboard) the app
components/     UI by area: contracts, dashboard, counterparties, onboarding, ui (shadcn/ui)
hooks/          React Query hooks and small helpers (useIsMobile...)
services/       one file per API resource
lib/            api client, Zod schemas, formatting (dates with Italian articles, money, addresses)
store/          Zustand: the authenticated user
__tests__/      Jest + Testing Library: unit, validations, integration of pages and forms
e2e/            Playwright, including automated accessibility checks
```

---

## ✅ Quality

| | |
|---|---|
| **Tests** | 2,000+ with Jest and Testing Library (`npm test`), pages and forms tested the way a user uses them |
| **End-to-end and accessibility** | Playwright with axe on every main page against a mocked API, plus keyboard checks of dialogs and the phone menu (`npm run test:e2e`); every page is compiled once before the tests, so a slow first compile can't fail a test |
| **Mutation testing** | StrykerJS on the date and money logic: notice deadlines, the contract calendar, the cancellation letter, costs against budget. 100% mutation score: of 510 mutants, 509 are killed by a test and 1 is stopped by a timeout (an endless renewal loop), which Stryker also counts as detected; run by hand (`npm run test:mutation`, report in `reports/mutation/`) |
| **Types and lint** | `npm run typecheck`, `npm run lint`, both clean |

Numbers change with every commit: the commands are the source of truth.

---

## ▶️ Run it

The easiest way is the whole stack with one `docker compose up`: see [bcm-v2-docker](https://github.com/DonatoCorbacioDev/bcm-v2-docker#-quick-start).

The frontend alone, against a running backend:

```bash
npm install
cp .env.example .env.local   # NEXT_PUBLIC_API_URL=http://localhost:8090/api/v1
npm run dev                   # http://localhost:3000
```

## 🔧 Configuration

| Variable | Default | What it does |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | — | Backend base URL, e.g. `http://localhost:8090/api/v1` |
| `NEXT_PUBLIC_SITE_URL` | `https://bcm.donatocorbacio.dev` | Absolute URL for link previews (Open Graph) |
| `NEXT_PUBLIC_CONTRACT_TERMS_AI` | off (on in production) | Reading renewal and notice terms from the contract's PDF with the local AI |
| `NEXT_PUBLIC_EXPERIMENTAL_AI` | off | Semantic search and the other document AI: not reliable enough yet |
| `NEXT_PUBLIC_HOME_ANALYTICS` | off | The former charts dashboard under the home page |

---

## 📖 For users

A short guide in Italian, the five things people do most: [docs/GUIDA-RAPIDA.md](./docs/GUIDA-RAPIDA.md).

---

**Donato Corbacio** — Software Developer (Java, Python & Applied AI), based in Monopoli, Italy. Portfolio: https://donatocorbacio.dev
📧 dc@donatocorbacio.dev · 💼 [LinkedIn](https://www.linkedin.com/in/donato-corbacio/) · 🐱 [GitHub](https://github.com/DonatoCorbacioDev)

The author retains all commercial rights — see [LICENSE](./LICENSE).
