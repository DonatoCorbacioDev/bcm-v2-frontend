/*
 * Copyright (c) 2025 Donato Corbacio. All rights reserved.
 * Licensed under the terms of the LICENSE file at the repository root.
 */

import type { Metadata } from "next";
import Link from "next/link";
import { LegalPageShell } from "@/components/legal/LegalPageShell";

export const metadata: Metadata = {
  title: "Informativa Privacy | BCM - Business Contracts Manager",
  description: "Come BCM tratta i dati personali: titolare, finalità, conservazione e diritti dell'interessato.",
};

const CONTACT_EMAIL = "dc@donatocorbacio.dev";
const LINK =
  "text-primary underline underline-offset-2 decoration-primary/40 hover:decoration-primary dark:text-[var(--accent-foreground)] dark:decoration-[var(--accent-foreground)]/40 dark:hover:decoration-[var(--accent-foreground)]";

export default function PrivacyPage() {
  return (
    <LegalPageShell title="Informativa sulla privacy" lastUpdated="18 dicembre 2026">
      <section>
        <h2>1. Titolare e responsabile del trattamento</h2>
        <p>
          BCM (Business Contracts Manager) è un software multi-tenant per la gestione del
          ciclo di vita dei contratti aziendali: scadenze, valori finanziari, documenti,
          fatture, pagamenti e analisi del rischio contrattuale.
        </p>
        <p>
          Ogni organizzazione che utilizza BCM è <strong>titolare autonoma</strong> dei
          propri dati (contratti, controparti, dipendenti). Il fornitore di BCM,{" "}
          <strong>Donato Corbacio</strong>, agisce come <strong>responsabile del trattamento</strong>{" "}
          per conto delle organizzazioni clienti, ai sensi dell&apos;art. 28 GDPR, alle condizioni
          della sezione 7 dei <Link href="/termini" className={LINK}>Termini di servizio</Link>.
        </p>
        <p className="mt-3">
          Per i soli dati che BCM tratta per conto proprio (registrazione delle organizzazioni,
          prova dell&apos;accettazione dei Termini, log di sicurezza, registro tecnico delle
          richieste al sito ed email che ci scrivi) il <strong>titolare del trattamento</strong> è Donato Corbacio,
          contattabile all&apos;indirizzo{" "}
          <a href={`mailto:${CONTACT_EMAIL}`} className={LINK}>{CONTACT_EMAIL}</a>.
        </p>
      </section>

      <section>
        <h2>2. Quali dati trattiamo</h2>
        <ul>
          <li>Dati identificativi di dipendenti e responsabili (nome, cognome, email, telefono, reparto)</li>
          <li>Credenziali utente (nome utente, password protetta con hash, secret per l&apos;autenticazione a due fattori cifrato)</li>
          <li>Dati delle controparti contrattuali (in genere ragione sociale, raramente persona fisica)</li>
          <li>
            Coordinate bancarie (IBAN/BIC) dell&apos;organizzazione e dei suoi fornitori. Quelle di un
            fornitore che è una ditta individuale o un professionista sono dati di una persona fisica.
            Nelle schermate e nelle risposte del Servizio l&apos;IBAN compare sempre mascherato
            (per esempio IT...3456); per intero solo nei file di pagamento SEPA e
            nell&apos;esportazione completa dei dati
          </li>
          <li>
            Fatture elettroniche dei fornitori (FatturaPA) caricate dall&apos;organizzazione: dati del
            fornitore, importi, scadenze e coordinate di pagamento
          </li>
          <li>Contenuto dei documenti contrattuali caricati: può includere qualunque dato personale presente nel contratto stesso</li>
          <li>Log applicativi di sicurezza (azione, tipo di operazione, utente, organizzazione; mai il contenuto dei documenti)</li>
          <li>
            Registro tecnico delle richieste al sito: indirizzo IP, data e ora, pagina richiesta
            (senza i codici segreti che alcuni link contengono), esito e durata. Non contiene
            cookie né il contenuto di ciò che viene inviato o ricevuto
          </li>
          <li>
            Segnalazioni di attacchi: quando un indirizzo IP si comporta da attaccante (per esempio
            molti tentativi di accesso falliti o la ricerca di file riservati), l&apos;indirizzo, il
            tipo di attacco e l&apos;ora. Gli indirizzi di chi usa il sito normalmente non vengono
            segnalati
          </li>
          <li>
            Prova dell&apos;accettazione dei Termini di servizio alla registrazione: versione accettata,
            data e ora, email a cui è stato inviato il codice di conferma, indirizzo IP e browser
            utilizzati
          </li>
        </ul>
        <p className="mt-3">
          BCM non è pensato per categorie particolari di dati (art. 9 GDPR: salute, origine
          etnica, orientamento, ecc.) e nessuna sua funzione le richiede. Possono comparire per
          caso nel testo di un contratto caricato da un utente: in quel caso è
          l&apos;organizzazione cliente, come titolare, a dover disporre di una delle condizioni
          dell&apos;art. 9, par. 2 GDPR. Chiediamo di non caricare documenti con questi dati se
          non servono alla gestione del contratto.
        </p>
      </section>

      <section>
        <h2>3. Finalità e base giuridica</h2>
        <p>
          Per i dati che BCM tratta per conto delle organizzazioni clienti (sezione 1), la base
          giuridica la stabilisce l&apos;organizzazione, come titolare, per ogni finalità e per
          ogni tipo di persona. Di norma:
        </p>
        <ul>
          <li>utenti e responsabili, dipendenti o collaboratori dell&apos;organizzazione: gestione del rapporto di lavoro o di collaborazione (art. 6.1.b GDPR) o legittimo interesse dell&apos;organizzazione a organizzare il proprio lavoro (art. 6.1.f GDPR)</li>
          <li>controparte persona fisica, come una ditta individuale o un professionista: esecuzione del contratto di cui è parte (art. 6.1.b GDPR)</li>
          <li>persone di riferimento delle controparti e nomi che compaiono nei documenti: legittimo interesse dell&apos;organizzazione a gestire i propri contratti (art. 6.1.f GDPR)</li>
          <li>fatture e documenti che la legge chiede di conservare: obbligo di legge (art. 6.1.c GDPR)</li>
        </ul>
        <p className="mt-3">Per i dati che BCM tratta per conto proprio:</p>
        <ul>
          <li>registrazione dell&apos;organizzazione e account dei suoi amministratori: legittimo interesse a concludere e gestire il contratto di servizio con l&apos;organizzazione (art. 6.1.f GDPR); se il cliente è una persona fisica, esecuzione del contratto (art. 6.1.b GDPR)</li>
          <li>log di sicurezza, registro tecnico delle richieste e segnalazioni di attacchi: legittimo interesse alla sicurezza del servizio, a riconoscere, bloccare e ricostruire gli attacchi (art. 6.1.f GDPR)</li>
          <li>prova dell&apos;accettazione dei Termini: legittimo interesse a poter dimostrare il contratto concluso e a difendersi in caso di contestazione (art. 6.1.f GDPR)</li>
        </ul>
      </section>

      <section>
        <h2>4. Dove sono i dati e sub-responsabili</h2>
        <p>
          I dati di BCM sono conservati <strong>in Italia</strong>. Per i documenti non si usano
          servizi di intelligenza artificiale di terze parti. I sub-responsabili del trattamento
          sono i seguenti:
        </p>
        <ul>
          <li>
            <strong>Oracle Cloud Infrastructure</strong>, regione di Milano (Italia): hosting del
            servizio, database, documenti caricati e backup. Contiene tutti i dati del Servizio.
          </li>
          <li>
            <strong>Brevo</strong> (Sendinblue SAS, Francia, UE): invio delle email transazionali
            (inviti, avvisi di scadenza, riepiloghi, reset password). Riceve solo l&apos;indirizzo del
            destinatario e il contenuto della singola notifica.
          </li>
          <li>
            <strong>Stripe</strong> (Stripe Payments Europe Ltd, Irlanda, UE): solo per i piani a
            pagamento, gestione dell&apos;abbonamento e dei pagamenti. Riceve i dati di fatturazione
            dell&apos;organizzazione; i dati della carta sono gestiti esclusivamente da Stripe e non
            arrivano a BCM. Stripe può trasferire dati negli Stati Uniti con le garanzie previste
            dal GDPR (Data Privacy Framework e clausole contrattuali standard).
          </li>
        </ul>
        <p className="mt-3">
          Per la sicurezza del sito, le sole segnalazioni di attacchi (indirizzo IP
          dell&apos;attaccante, tipo di attacco, ora) sono condivise con <strong>CrowdSec</strong>{" "}
          (CrowdSec SAS, Francia, UE), una rete di sicurezza che in cambio fornisce l&apos;elenco
          degli indirizzi noti per attacchi, così da bloccarli prima che arrivino. CrowdSec le
          tratta come titolare autonomo secondo la propria informativa: conserva un indirizzo per
          al massimo 3 mesi, poi lo rende progressivamente non identificabile, e può usare
          fornitori fuori dall&apos;UE con le clausole contrattuali standard della Commissione
          europea. Non riceve mai dati dei clienti, degli utenti o dei documenti.
        </p>
        <p className="mt-3">
          Se scrivi a {CONTACT_EMAIL}, riceviamo il tuo indirizzo, il tuo nome e il contenuto del
          messaggio. Li usiamo solo per risponderti e seguire la tua richiesta: misure
          precontrattuali chieste da te (art. 6.1.b GDPR) o legittimo interesse a risponderti
          (art. 6.1.f GDPR). Li conserviamo per il tempo necessario a gestire la richiesta e
          l&apos;eventuale rapporto che ne nasce. La casella è fornita da <strong>Zoho Mail</strong>,
          con un account nella regione europea dei suoi data center. Come Zoho tratta i dati,
          compresi eventuali trasferimenti fuori dall&apos;UE, è descritto nella{" "}
          <a href="https://www.zoho.com/privacy.html" target="_blank" rel="noopener noreferrer" className={LINK}>
            sua informativa
          </a>.
        </p>
        <p className="mt-3">Elaborazioni eseguite direttamente sull&apos;infrastruttura di BCM, senza terzi:</p>
        <ul>
          <li>
            <strong>Estrazione clausole a rischio e analisi assistita</strong>: eseguita da un
            modello linguistico ospitato internamente (self-hosted). Il testo del documento non
            lascia mai questo perimetro.
          </li>
          <li>
            <strong>Lettura di rinnovo, preavviso e date dai documenti</strong>: eseguita da un
            modello linguistico ospitato internamente (self-hosted), insieme a regole fisse. Si
            conservano solo i valori verificati e le brevi frasi citate, cancellati con il documento.
          </li>
          <li>
            <strong>Riconoscimento testo su documenti scansionati (OCR)</strong>: eseguito
            localmente, nessuna chiamata a servizi esterni.
          </li>
        </ul>
        <p className="mt-3">Per approfondire l&apos;uso dell&apos;intelligenza artificiale, vedi la pagina{" "}
          <Link href="/trasparenza-ai" className="text-primary underline underline-offset-2 decoration-primary/40 hover:decoration-primary dark:text-[var(--accent-foreground)] dark:decoration-[var(--accent-foreground)]/40 dark:hover:decoration-[var(--accent-foreground)]">
            Trasparenza sull&apos;uso dell&apos;AI
          </Link>.
        </p>
      </section>

      <section>
        <h2>5. Conservazione e cancellazione</h2>
        <ul>
          <li>I documenti restano archiviati finché non vengono eliminati esplicitamente dall&apos;organizzazione titolare.</li>
          <li>Utenti e responsabili possono essere rimossi su richiesta dell&apos;organizzazione titolare, salvo obblighi di conservazione fiscale o contrattuale su dati storici collegati.</li>
          <li>I refresh token di accesso hanno una durata limitata e vengono ruotati automaticamente per motivi di sicurezza.</li>
          <li>
            Il registro tecnico delle richieste al sito e le segnalazioni di attacchi conservate sul
            server vengono cancellati automaticamente dopo 14 giorni. Una copia cifrata di questi
            registri, tenuta per ricostruire eventuali incidenti, è conservata nello spazio di backup
            su Oracle Cloud (Milano) e cancellata automaticamente dopo 180 giorni.
          </li>
          <li>I log applicativi di sicurezza (registro attività) vengono cancellati automaticamente dopo 180 giorni.</li>
          <li>
            I file di pagamento SEPA generati, che contengono gli IBAN per intero, vengono cancellati
            automaticamente dopo 2 anni, in linea con la conservazione dei documenti di pagamento.
          </li>
          <li>
            Alla chiusura dell&apos;account dell&apos;organizzazione i dati restano esportabili per 30
            giorni, poi vengono cancellati definitivamente.
          </li>
          <li>
            Le copie di backup cifrate sono conservate su Oracle Cloud (Milano) e cancellate
            automaticamente: quelle giornaliere dopo 10 giorni, quelle settimanali dopo 35 giorni.
            Per poter ripristinare il Servizio anche se l&apos;account cloud non fosse più
            disponibile, il fornitore conserva inoltre in Italia, su un proprio dispositivo, una
            copia cifrata mensile dei backup: si tengono solo le ultime tre, quindi un dato
            cancellato sparisce anche da queste entro circa 3 mesi.
          </li>
          <li>
            Una registrazione non confermata con il codice inviato via email viene cancellata entro
            un&apos;ora dalla scadenza del codice. La prova dell&apos;accettazione dei Termini è
            conservata per 10 anni dalla fine del rapporto, il termine di prescrizione ordinario
            (art. 2946 c.c.), anche dopo la cancellazione dell&apos;account.
          </li>
        </ul>
      </section>

      <section>
        <h2>6. I tuoi diritti</h2>
        <p>
          In quanto interessato puoi esercitare, nei confronti dell&apos;organizzazione
          titolare del trattamento, i diritti previsti dagli articoli 15-22 GDPR: accesso,
          rettifica, cancellazione, portabilità, opposizione e limitazione del trattamento.
        </p>
        <p className="mt-3">
          La rettifica dei tuoi dati principali è disponibile direttamente dal tuo profilo
          utente. L&apos;amministratore dell&apos;organizzazione può scaricare in qualsiasi
          momento tutti i dati dell&apos;organizzazione in un file ZIP (portabilità, art. 20 GDPR),
          rimuovere utenti e responsabili dalle rispettive pagine e chiudere l&apos;account dalla
          pagina Organizzazione.
          Per qualsiasi altra richiesta, o se non riesci a ottenere risposta dalla tua
          organizzazione, scrivi a{" "}
          <a href={`mailto:${CONTACT_EMAIL}`} className={LINK}>{CONTACT_EMAIL}</a>{" "}
          indicando l&apos;organizzazione di appartenenza: la inoltreremo al titolare e lo
          assisteremo nella risposta.
        </p>
        <p className="mt-3">
          Hai inoltre il diritto di proporre reclamo all&apos;autorità di controllo: in Italia il{" "}
          <a href="https://www.garanteprivacy.it" target="_blank" rel="noopener noreferrer" className={LINK}>
            Garante per la protezione dei dati personali
          </a>{" "}
          (art. 77 GDPR).
        </p>
      </section>

      <section>
        <h2>7. Decisioni automatizzate</h2>
        <p>
          Il punteggio di rischio contrattuale e l&apos;analisi delle clausole a rischio{" "}
          <strong>non sono decisioni automatizzate con effetti giuridici</strong>: sono
          segnalazioni sottoposte a un revisore umano. Nessun contratto viene approvato,
          rifiutato o modificato senza un&apos;azione esplicita di una persona autorizzata.
        </p>
      </section>

      <section>
        <h2>8. Misure di sicurezza</h2>
        <p>
          Password protette con hashing, secret per l&apos;autenticazione a due fattori
          cifrati, separazione rigorosa dei dati tra organizzazioni diverse, refresh token
          rotanti con rilevamento del riutilizzo, upload di documenti limitati e validati.
        </p>
      </section>

      <section>
        <h2>9. Contatti</h2>
        <p>
          Per qualsiasi domanda su questa informativa o sul trattamento dei tuoi dati,
          scrivi a{" "}
          <a href={`mailto:${CONTACT_EMAIL}`} className={LINK}>{CONTACT_EMAIL}</a>.
        </p>
      </section>
    </LegalPageShell>
  );
}
