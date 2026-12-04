/*
 * Copyright (c) 2025 Donato Corbacio. All rights reserved.
 * Licensed under the terms of the LICENSE file at the repository root.
 */

import type { Metadata } from "next";
import Link from "next/link";
import { LegalPageShell } from "@/components/legal/LegalPageShell";

export const metadata: Metadata = {
  title: "Cookie Policy | BCM - Business Contracts Manager",
  description: "Quali cookie e quali dati salvati nel browser usa BCM, e perché.",
};

const CONTACT_EMAIL = "donatocorbacio92@gmail.com";

export default function CookiePolicyPage() {
  return (
    <LegalPageShell title="Cookie Policy" lastUpdated="4 dicembre 2026">
      <section>
        <h2>1. Perché questa pagina</h2>
        <p>
          Questa pagina elenca, in modo diretto, tutto ciò che BCM salva nel browser di chi lo
          usa, sia sotto forma di cookie sia come dati nel <code>localStorage</code>. Per il
          trattamento dei dati personali in generale vedi l&apos;
          <Link href="/privacy" className="text-primary underline underline-offset-2 decoration-primary/40 hover:decoration-primary dark:text-[var(--accent-foreground)] dark:decoration-[var(--accent-foreground)]/40 dark:hover:decoration-[var(--accent-foreground)]">
            informativa privacy
          </Link>.
        </p>
      </section>

      <section>
        <h2>2. Cookie tecnici essenziali</h2>
        <p>BCM usa un solo cookie, impostato dal backend al login:</p>
        <ul>
          <li>
            <strong>__Secure-refresh_token</strong>: <code>HttpOnly</code>, <code>Secure</code>,{" "}
            <code>SameSite=Strict</code>, inviato solo alle richieste di autenticazione. Il prefisso{" "}
            <code>__Secure-</code> fa sì che il browser lo accetti solo su connessioni HTTPS. Serve
            esclusivamente a mantenere la sessione attiva e a
            rinnovare il token di accesso. Non è leggibile da JavaScript, non è usato per
            profilazione o tracciamento, e non viene condiviso con nessun servizio esterno.
          </li>
        </ul>
        <p className="mt-3">
          Essendo strettamente necessario al funzionamento del servizio che l&apos;utente ha
          esplicitamente richiesto (restare autenticato), questo cookie non richiede consenso
          preventivo (art. 122 Codice Privacy, art. 5.3 direttiva ePrivacy).
        </p>
      </section>

      <section>
        <h2>3. Dati salvati nel browser (localStorage)</h2>
        <p>
          Oltre al cookie, BCM salva alcune informazioni in <code>localStorage</code>. Non sono
          cookie in senso tecnico (non vengono inviate al server ad ogni richiesta), ma li
          documentiamo con la stessa trasparenza:
        </p>
        <ul>
          <li>
            <strong>Profilo della sessione</strong>: nome, nome utente, ruolo e organizzazione
            dell&apos;utente collegato, per mostrare l&apos;interfaccia giusta senza chiederli al
            server a ogni pagina. Si cancella all&apos;uscita.
          </li>
          <li>
            <strong>Ultima attività</strong>: data e ora dell&apos;ultima azione, per chiudere la
            sessione dopo un periodo di inattività anche quando BCM è aperto in più schede.
          </li>
          <li>
            <strong>Viste salvate</strong> della tabella contratti e <strong>promemoria della
            configurazione iniziale</strong> (passaggi completati o nascosti): per ritrovare le
            proprie scelte alla visita successiva.
          </li>
          <li><strong>Preferenza tema</strong> (chiaro/scuro): solo per ricordare la scelta visiva.</li>
          <li><strong>Promemoria banner cookie</strong>: per non mostrare più questo avviso dopo la prima chiusura.</li>
        </ul>
        <p className="mt-3">
          Il token di accesso non viene mai salvato nel browser: resta solo nella memoria della
          pagina aperta e sparisce quando la chiudi.
        </p>
        <p className="mt-3">
          Sono tutti dati tecnici necessari al funzionamento richiesto dall&apos;utente, quindi
          non richiedono consenso. Restano solo nel tuo browser, non vengono usati per profilazione
          e puoi cancellarli in qualsiasi momento dalle impostazioni del browser, senza contattarci.
        </p>
      </section>

      <section>
        <h2>4. Cosa NON usiamo</h2>
        <p>
          Nessun cookie di profilazione, nessun cookie pubblicitario, nessun servizio di
          analytics o tracciamento di terze parti (Google Analytics, Meta Pixel, o simili).
          Nessun dato di navigazione viene ceduto o venduto a terzi.
        </p>
      </section>

      <section>
        <h2>5. Domande</h2>
        <p>
          Per qualsiasi domanda su questa pagina, scrivi a{" "}
          <a href={`mailto:${CONTACT_EMAIL}`} className="text-primary underline underline-offset-2 decoration-primary/40 hover:decoration-primary dark:text-[var(--accent-foreground)] dark:decoration-[var(--accent-foreground)]/40 dark:hover:decoration-[var(--accent-foreground)]">
            {CONTACT_EMAIL}
          </a>.
        </p>
      </section>
    </LegalPageShell>
  );
}
