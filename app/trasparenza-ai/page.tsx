/*
 * Copyright (c) 2025 Donato Corbacio. All rights reserved.
 * Licensed under the terms of the LICENSE file at the repository root.
 */

import type { Metadata } from "next";
import Link from "next/link";
import { LegalPageShell } from "@/components/legal/LegalPageShell";
import { SHOW_CONTRACT_TERMS_AI } from "@/lib/featureFlags";

export const metadata: Metadata = {
  title: "Trasparenza sull'uso dell'AI | BCM - Business Contracts Manager",
  description: "Quali funzioni di intelligenza artificiale usa BCM, come funzionano e quali sono i loro limiti.",
};

const CONTACT_EMAIL = "donatocorbacio92@gmail.com";

export default function TrasparenzaAiPage() {
  return (
    <LegalPageShell title="Trasparenza sull'uso dell'intelligenza artificiale" lastUpdated="4 dicembre 2026">
      <p className="rounded-md border border-border bg-muted px-4 py-3">
        <strong>
          {SHOW_CONTRACT_TERMS_AI
            ? "Delle funzioni descritte qui è attiva solo la lettura di rinnovo, preavviso e date dai documenti (sezione 3), per ogni organizzazione registrata; nella demo pubblica la vedi sui contratti di esempio letti ogni notte. Le altre (sezioni 4 e 5) sono spente, anche sul server, finché i loro risultati non saranno affidabili."
            : "Le funzionalità di analisi AI descritte in questa pagina non sono attualmente disponibili nell'interfaccia pubblica di BCM."}
        </strong>
      </p>

      <section>
        <h2>1. Perché questa pagina</h2>
        <p>
          BCM utilizza alcune funzioni di intelligenza artificiale per aiutare chi gestisce i
          contratti a individuare più rapidamente scadenze critiche e clausole rischiose.
          Questa pagina spiega, in modo diretto, cosa fanno queste funzioni, dove girano i
          modelli e, soprattutto, cosa <strong>non</strong> fanno.
        </p>
      </section>

      <section>
        <h2>2. Scopo previsto e usi esclusi</h2>
        <p>
          Le funzioni di intelligenza artificiale di BCM servono ad aiutare un&apos;azienda a leggere e
          tenere sotto controllo i propri contratti con fornitori e clienti: scadenze, rinnovi, termini
          di disdetta, clausole da guardare con attenzione e valori economici collegati.
        </p>
        <p>Non sono progettate per:</p>
        <ul>
          <li>valutare, selezionare o controllare persone, per esempio dipendenti, candidati o collaboratori;</li>
          <li>valutare l&apos;affidabilità creditizia di persone fisiche;</li>
          <li>prendere decisioni con effetti giuridici al posto di una persona.</li>
        </ul>
        <p>
          I valori proposti da un modello, per esempio una data o un preavviso letti da un documento, sono
          mostrati come proposte, accanto alla frase da cui provengono, e diventano dati del contratto solo
          dopo la conferma di una persona. Quando le altre funzioni saranno attive, le risposte scritte da
          un modello linguistico saranno indicate come tali.
        </p>
      </section>

      <section>
        <h2>3. Lettura di rinnovo, preavviso e date dai documenti</h2>
        <p>
          Quando apri &ldquo;Rinnovo e scadenze nel documento&rdquo; su un PDF caricato, BCM cerca nel testo se il
          contratto si rinnova da solo, il preavviso per la disdetta, la durata del rinnovo e le date di inizio e
          fine. Lo fanno due sistemi diversi, che leggono il testo ciascuno per conto proprio:
        </p>
        <ul>
          <li><strong>regole fisse</strong>, scritte a mano;</li>
          <li>
            <strong>un modello linguistico piccolo</strong> (Qwen3 4B, a pesi aperti), che gira sul server di BCM
            con Ollama e riceve solo i passaggi del contratto su durata, rinnovo e disdetta.
          </li>
        </ul>
        <p>
          Un valore viene proposto <strong>solo se i due sistemi danno lo stesso risultato</strong> e se la frase
          citata dal modello si trova davvero nel testo. Non viene proposto niente se il contratto indica valori
          diversi per servizi diversi, se il preavviso riguarda i prezzi o il recesso anticipato, o se il documento
          è un modello non compilato. In tutti questi casi vedi le clausole da controllare e compili tu.
        </p>
        <p>
          Ogni valore proposto è segnato come <strong>&ldquo;Proposto dall&apos;AI, da confermare&rdquo;</strong>,
          accanto alla frase da cui proviene, e diventa un dato del contratto solo quando un amministratore lo
          conferma nel modulo.
        </p>
        <p className="mt-3">
          <strong>Limiti misurati.</strong> Su 29 condizioni generali pubbliche di aziende italiane, anonimizzate e
          lette tre volte, il sistema non ha proposto valori sbagliati, ma ha trovato solo una parte dei valori
          presenti: da circa 1 su 5 a circa 4 su 5, secondo il tipo di contratto. Il modello non risponde sempre
          allo stesso modo tra una lettura e l&apos;altra, per questo da solo non viene mai usato. Su contratti
          diversi da quelli provati potrebbe sbagliare in modi nuovi: controlla sempre la frase.
        </p>
        <p className="mt-3">
          <strong>Dati.</strong> Il testo del documento viene letto sul server di BCM e non viene inviato a servizi di
          intelligenza artificiale esterni. Della lettura vengono conservati
          solo i valori verificati e le brevi frasi citate, cancellati insieme al documento. Nell&apos;esportazione
          dei dati dell&apos;organizzazione le letture sono in un file a parte, segnate come proposte dell&apos;AI;
          chi ha confermato un valore e quando risulta dalla cronologia del contratto.
        </p>
      </section>

      <section>
        <h2>4. Punteggio di rischio contrattuale</h2>
        <p>
          Ogni contratto riceve un punteggio di rischio (Basso / Medio / Alto) calcolato da
          due componenti:
        </p>
        <ul>
          <li>
            <strong>Regole euristiche</strong>: scadenza imminente, contratto scaduto, valore
            economico anomalo rispetto allo storico, assenza di una data di fine.
          </li>
          <li>
            <strong>Modello statistico</strong> calibrato su dati pubblici reali (fonti come
            ANAC e Banca d&apos;Italia), non su un addestramento generico, e affinato nel
            tempo dal feedback che i responsabili danno direttamente su ogni punteggio
            (conferma o correzione).
          </li>
        </ul>
        <p className="mt-3">
          <strong>Limite dichiarato</strong>: questo punteggio non è ancora stato validato su
          esiti reali su larga scala. Va trattato come un segnale di attenzione, non come una
          valutazione definitiva.
        </p>
      </section>

      <section>
        <h2>5. Analisi delle clausole a rischio</h2>
        <p>
          Sui documenti contrattuali caricati, un modello linguistico può individuare ed
          evidenziare clausole potenzialmente rischiose (es. rinnovo automatico, penali, foro
          competente).
        </p>
        <p className="mt-3">
          <strong>Non è un parere legale.</strong> È un aiuto alla lettura, non una consulenza:
          le clausole segnalate vanno sempre verificate da un professionista prima di
          qualsiasi decisione.
        </p>
      </section>

      <section>
        <h2>6. Dove girano i modelli</h2>
        <p>
          Tutte le funzioni usano modelli ospitati internamente (self-hosted), nella stessa
          infrastruttura del titolare/responsabile del trattamento. Non c&apos;è alcun invio
          di documenti a servizi cloud di intelligenza artificiale di terze parti: il testo
          del contratto non lascia mai il perimetro dell&apos;organizzazione. Dettagli sul
          trattamento dei dati sono nell&apos;
          <Link href="/privacy" className="text-primary underline underline-offset-2 decoration-primary/40 hover:decoration-primary dark:text-[var(--accent-foreground)] dark:decoration-[var(--accent-foreground)]/40 dark:hover:decoration-[var(--accent-foreground)]">
            informativa privacy
          </Link>.
        </p>
      </section>

      <section>
        <h2>7. Nessuna decisione automatizzata</h2>
        <p>
          Né il punteggio di rischio, né l&apos;analisi delle clausole, né la lettura dei termini modificano, approvano o
          rifiutano un contratto in autonomia. Ogni azione sul contratto (approvazione,
          rifiuto, modifica) richiede sempre un intervento esplicito di una persona
          autorizzata. Il ruolo dell&apos;AI qui è segnalare, non decidere.
        </p>
      </section>

      <section>
        <h2>8. Stato rispetto all&apos;AI Act</h2>
        <p>
          Secondo l&apos;analisi tecnica fatta finora, la lettura dei termini non è pensata per nessuno
          degli usi che il Regolamento UE sull&apos;intelligenza artificiale (AI Act) considera ad alto
          rischio: non valuta persone, non decide al loro posto, e ogni valore proposto va confermato da
          chi usa BCM. I valori proposti sono segnati come tali nell&apos;interfaccia e
          nell&apos;esportazione. Non usare BCM per valutare dipendenti, candidati o collaboratori: i
          Termini di servizio lo escludono.
        </p>
        <p className="mt-3">
          Questa analisi non è un parere legale. Una valutazione formale da parte di un professionista
          verrà fatta prima dell&apos;avvio dei piani a pagamento.
        </p>
      </section>

      <section>
        <h2>9. Domande</h2>
        <p>
          Per qualsiasi domanda su queste funzioni, scrivi a{" "}
          <a href={`mailto:${CONTACT_EMAIL}`} className="text-primary underline underline-offset-2 decoration-primary/40 hover:decoration-primary dark:text-[var(--accent-foreground)] dark:decoration-[var(--accent-foreground)]/40 dark:hover:decoration-[var(--accent-foreground)]">
            {CONTACT_EMAIL}
          </a>.
        </p>
      </section>
    </LegalPageShell>
  );
}
