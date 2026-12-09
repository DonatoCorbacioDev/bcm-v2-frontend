"use client";

/*
 * Copyright (c) 2025 Donato Corbacio. All rights reserved.
 * Licensed under the terms of the LICENSE file at the repository root.
 */
import { useState } from "react";
import Link from "next/link";
import { AlertTriangle, CalendarClock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { computeNoticeDeadline, validateNotice, type NoticeUnit } from "@/lib/noticeDeadline";
import { isoInDays, useToday } from "@/components/landing/useToday";

type Locale = "it" | "en";

const COPY = {
  it: {
    dateLocale: "it-IT",
    formLabel: "Calcolo della disdetta",
    endDate: "Scadenza del contratto",
    notice: "Preavviso scritto nel contratto",
    noticeExample: "Per esempio 90",
    unitLabel: "Unità del preavviso",
    days: "giorni",
    months: "mesi",
    renewal: "Se si rinnova da solo, per quanti mesi",
    optional: "(facoltativo)",
    renewalExample: "Per esempio 12",
    submit: "Calcola l'ultimo giorno",
    private: "Il calcolo avviene nel tuo browser: i dati che inserisci non vengono inviati a nessuno.",
    empty: "Inserisci la scadenza e il preavviso: qui compare l'ultimo giorno per disdire.",
    today: "oggi",
    tomorrow: "domani",
    inDays: (n: number) => `tra ${n} giorni`,
    renewed: (was: string, until: string) =>
      `Il termine per questa scadenza era ${was} ed è passato: il contratto si è rinnovato fino a ${until}.`,
    lastDay: "Ultimo giorno per disdire",
    passedTitle: "Termine passato",
    passed: (was: string, days: number) => `L'ultimo giorno per disdire era ${was}, ${days} giorni fa.`,
    passedHint: "Se il contratto si rinnova da solo, indica per quanti mesi: calcolo il prossimo termine utile.",
    weekend: "Cade di sabato o domenica: invia la disdetta qualche giorno prima.",
    arriveBefore: "La disdetta deve ",
    arrive: "arrivare",
    arriveAfter:
      " al fornitore entro quel giorno, non solo partire: mandala con PEC o raccomandata con ricevuta di ritorno, con qualche giorno di margine.",
    pitch: "BCM fa questo calcolo per tutti i tuoi contratti e ti avvisa 30, 14, 7 e 1 giorno prima.",
    demo: "Prova la demo",
    demoNote: null,
  },
  en: {
    dateLocale: "en-GB",
    formLabel: "Cancellation deadline calculator",
    endDate: "Contract end date",
    notice: "Notice period written in the contract",
    noticeExample: "For example 90",
    unitLabel: "Notice period unit",
    days: "days",
    months: "months",
    renewal: "If it renews automatically, for how many months",
    optional: "(optional)",
    renewalExample: "For example 12",
    submit: "Calculate the last day",
    private: "The calculation runs in your browser: nothing you type is sent anywhere.",
    empty: "Enter the end date and the notice period: the last day to cancel appears here.",
    today: "today",
    tomorrow: "tomorrow",
    inDays: (n: number) => `in ${n} days`,
    renewed: (was: string, until: string) =>
      `The deadline for this end date was ${was} and has passed: the contract has renewed until ${until}.`,
    lastDay: "Last day to cancel",
    passedTitle: "Deadline passed",
    passed: (was: string, days: number) => `The last day to cancel was ${was}, ${days} days ago.`,
    passedHint: "If the contract renews automatically, enter for how many months: the next usable deadline is calculated.",
    weekend: "It falls on a Saturday or Sunday: send the cancellation a few days earlier.",
    arriveBefore: "The cancellation must ",
    arrive: "reach",
    arriveAfter:
      " the supplier by that day, not just be sent: use certified email (PEC) or a registered letter with return receipt, with a few days to spare.",
    pitch: "BCM does this calculation for all your contracts and reminds you 30, 14, 7 and 1 day before.",
    demo: "Try the demo",
    demoNote: "The demo app is in Italian.",
  },
} as const;

type Copy = (typeof COPY)[Locale];

function longDate(iso: string, t: Copy): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(t.dateLocale, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
}

function when(daysLeft: number, t: Copy): string {
  if (daysLeft === 0) return t.today;
  if (daysLeft === 1) return t.tomorrow;
  return t.inDays(daysLeft);
}

const toInt = (s: string): number => (s.trim() === "" ? Number.NaN : Number(s));

/**
 * The public cancellation calculator: the end date and the notice written in
 * the contract give the last day the cancellation must reach the supplier.
 * Everything is computed in the browser (lib/noticeDeadline): nothing typed
 * here is sent anywhere. In Italian or English, as the page around it.
 */
export function NoticeCalculator({ idPrefix = "calc", locale = "it" }: { readonly idPrefix?: string; readonly locale?: Locale }) {
  const t = COPY[locale];
  const today = useToday();
  const [endDate, setEndDate] = useState("");
  const [notice, setNotice] = useState("");
  const [unit, setUnit] = useState<NoticeUnit>("days");
  const [renewal, setRenewal] = useState("");
  const [touched, setTouched] = useState(false);

  const input = {
    endDate,
    notice: toInt(notice),
    unit,
    renewalMonths: renewal.trim() === "" ? null : toInt(renewal),
  };
  const ready = endDate !== "" && notice.trim() !== "";
  const error = ready || touched ? validateNotice(input, locale) : null;
  const result = today && ready && !error ? computeNoticeDeadline({ ...input, today: isoInDays(today, 0) }) : null;

  const id = (name: string) => `${idPrefix}-${name}`;

  return (
    <div lang={locale} className="grid gap-8 md:grid-cols-2 md:gap-10">
      <form
        method="post"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          setTouched(true);
        }}
        className="space-y-5"
        aria-label={t.formLabel}
      >
        <div className="space-y-2">
          <Label htmlFor={id("end")}>{t.endDate}</Label>
          <Input id={id("end")} type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} required />
        </div>

        <div className="space-y-2">
          <Label htmlFor={id("notice")}>{t.notice}</Label>
          <div className="flex gap-3">
            <Input
              id={id("notice")}
              type="number"
              inputMode="numeric"
              min={1}
              step={1}
              placeholder={t.noticeExample}
              value={notice}
              onChange={(e) => setNotice(e.target.value)}
              className="flex-1"
              required
            />
            <Select value={unit} onValueChange={(v) => setUnit(v as NoticeUnit)}>
              <SelectTrigger id={id("unit")} aria-label={t.unitLabel} className="w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="days">{t.days}</SelectItem>
                <SelectItem value="months">{t.months}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor={id("renewal")}>
            {t.renewal} <span className="font-normal text-muted-foreground">{t.optional}</span>
          </Label>
          <Input
            id={id("renewal")}
            type="number"
            inputMode="numeric"
            min={1}
            step={1}
            placeholder={t.renewalExample}
            value={renewal}
            onChange={(e) => setRenewal(e.target.value)}
          />
        </div>

        <Button type="submit" className="w-full sm:w-auto">{t.submit}</Button>
        <p className="text-sm text-muted-foreground">{t.private}</p>
      </form>

      <div aria-live="polite" className="rounded-xl border border-border bg-muted/40 p-6 md:p-8">
        {error && <p className="text-[var(--status-red-fg)]">{error}</p>}
        {!error && result && <Outcome result={result} t={t} />}
        {!error && !result && (
          <div className="flex h-full flex-col justify-center gap-3 text-muted-foreground">
            <CalendarClock className="h-6 w-6 text-primary" aria-hidden="true" />
            <p>{t.empty}</p>
          </div>
        )}
      </div>
    </div>
  );
}

function Outcome({ result, t }: { readonly result: ReturnType<typeof computeNoticeDeadline>; readonly t: Copy }) {
  const open = result.renewed ?? (result.passed ? null : result);
  return (
    <div className="space-y-5">
      {result.renewed && (
        <p className="text-muted-foreground">{t.renewed(longDate(result.deadline, t), longDate(result.renewed.endDate, t))}</p>
      )}

      {open ? (
        <div>
          <p className="text-sm font-medium text-muted-foreground">{t.lastDay}</p>
          <p className="mt-1 font-display text-3xl font-medium text-foreground first-letter:uppercase">{longDate(open.deadline, t)}</p>
          <p className="mt-1 text-lg font-medium text-[var(--status-red-fg)]">{when(open.daysLeft, t)}</p>
        </div>
      ) : (
        <div>
          <p className="text-sm font-medium text-muted-foreground">{t.passedTitle}</p>
          <p className="mt-1 text-lg text-foreground">{t.passed(longDate(result.deadline, t), -result.daysLeft)}</p>
          <p className="mt-2 text-muted-foreground">{t.passedHint}</p>
        </div>
      )}

      {open?.weekend && (
        <p className="flex gap-2 text-sm text-foreground">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--status-amber-fg)]" aria-hidden="true" />
          {t.weekend}
        </p>
      )}

      {open && (
        <p className="text-sm leading-relaxed text-muted-foreground">
          {t.arriveBefore}
          <strong className="font-medium text-foreground">{t.arrive}</strong>
          {t.arriveAfter}
        </p>
      )}

      <div className="border-t border-border pt-5">
        <p className="text-sm text-muted-foreground">{t.pitch}</p>
        <Button asChild variant="outline" className="mt-3">
          <Link href="/demo">{t.demo}</Link>
        </Button>
        {t.demoNote && <p className="mt-2 text-xs text-muted-foreground">{t.demoNote}</p>}
      </div>
    </div>
  );
}
