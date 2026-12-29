/*
 * Copyright (c) 2025 Donato Corbacio. All rights reserved.
 * Licensed under the terms of the LICENSE file at the repository root.
 */

import type { Metadata } from "next";
import Link from "next/link";
import { LegalPageShell } from "@/components/legal/LegalPageShell";
import { ONEROUS_CLAUSES, TERMS_LAST_UPDATED, TERMS_VERSION } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Termini di servizio | BCM - Business Contracts Manager",
  description:
    "Condizioni generali di utilizzo di BCM: piano gratuito, protezione dei dati, responsabilità, recesso e foro competente.",
};

const CONTACT_EMAIL = "dc@donatocorbacio.dev";
const LINK =
  "text-primary underline underline-offset-2 decoration-primary/40 hover:decoration-primary dark:text-[var(--accent-foreground)] dark:decoration-[var(--accent-foreground)]/40 dark:hover:decoration-[var(--accent-foreground)]";

export default function TerminiPage() {
  return (
    <LegalPageShell title="Termini di servizio" lastUpdated={`${TERMS_LAST_UPDATED} (versione ${TERMS_VERSION})`}>
      <section>
        <h2>1. Ambito e destinatari</h2>
        <p>
          I presenti Termini di servizio (&quot;Termini&quot;) regolano l&apos;utilizzo di BCM
          (Business Contracts Manager), software in cloud per la gestione del ciclo di vita dei
          contratti aziendali (&quot;Servizio&quot;).
        </p>
        <p>
          Il Servizio è riservato <strong>esclusivamente a imprese, professionisti ed enti</strong> che
          agiscono nell&apos;ambito della propria attività imprenditoriale o professionale. Chi si
          registra dichiara di agire per tali scopi e non in qualità di consumatore: non si
          applicano pertanto le disposizioni del Codice del Consumo (D.Lgs. 206/2005) riservate ai
          consumatori.
        </p>
      </section>

      <section>
        <h2>2. Fornitore del Servizio</h2>
        <p>
          Il Servizio è fornito da <strong>Donato Corbacio</strong> (&quot;Fornitore&quot;), contattabile
          all&apos;indirizzo <a href={`mailto:${CONTACT_EMAIL}`} className={LINK}>{CONTACT_EMAIL}</a>.
        </p>
      </section>

      <section>
        <h2>3. Il Servizio</h2>
        <p>
          BCM consente di gestire contratti, scadenze, controparti, documenti, fatture elettroniche
          FatturaPA e pagamenti SEPA, e offre funzionalità di analisi basate su intelligenza
          artificiale. Le funzionalità e i limiti del piano Free sono quelli indicati nella{" "}
          <Link href="/#pricing" className={LINK}>pagina dei prezzi</Link> al momento della
          registrazione.
        </p>
        <p>
          Il Fornitore può migliorare, modificare o sostituire singole funzionalità, purché il
          Servizio nel suo complesso non risulti sostanzialmente ridotto rispetto a quanto indicato
          al momento della registrazione.
        </p>
      </section>

      <section>
        <h2>4. Registrazione e account</h2>
        <ul>
          <li>Il Cliente fornisce dati veritieri e aggiornati e ne è responsabile.</li>
          <li>
            Il Cliente custodisce le credenziali di accesso e risponde delle attività svolte con il
            proprio account, comprese quelle degli utenti che invita nella propria organizzazione.
          </li>
          <li>
            Il Cliente comunica senza ritardo al Fornitore qualsiasi uso non autorizzato
            dell&apos;account di cui venga a conoscenza.
          </li>
        </ul>
      </section>

      <section>
        <h2>5. Piani e prezzi</h2>
        <ul>
          <li>
            Il Servizio è offerto solo con il piano Free, <strong>gratuito e senza scadenza</strong>,
            nei limiti indicati nella pagina dei prezzi.
          </li>
          <li>
            Il piano Pro descritto nella pagina dei prezzi non è acquistabile: il Fornitore non
            vende piani a pagamento e non chiede alcun pagamento.
          </li>
          <li>
            Se in futuro saranno introdotti piani a pagamento, le loro condizioni (prezzo, durata,
            rinnovo e recesso) e i dati fiscali del Fornitore saranno pubblicati in una nuova
            versione di questi Termini, e si applicheranno solo al Cliente che le accetta
            espressamente prima di qualsiasi addebito.
          </li>
        </ul>
      </section>

      <section>
        <h2>6. Uso consentito</h2>
        <p>Il Cliente si impegna a non:</p>
        <ul>
          <li>utilizzare il Servizio per attività illecite o per trattare dati senza una valida base giuridica;</li>
          <li>caricare malware o contenuti che violino diritti di terzi;</li>
          <li>tentare di accedere ai dati di altre organizzazioni, aggirare le misure di sicurezza o sovraccaricare il Servizio;</li>
          <li>usare il Servizio, e in particolare le funzionalità di intelligenza artificiale, per valutare, selezionare o controllare persone (per esempio dipendenti, candidati o collaboratori) o per valutare l&apos;affidabilità creditizia di persone fisiche;</li>
          <li>decompilare il software, salvo i casi consentiti dalla legge, o rivendere il Servizio senza accordo scritto.</li>
        </ul>
      </section>

      <section>
        <h2>7. Dati del Cliente e protezione dei dati personali</h2>
        <p>
          I dati inseriti nel Servizio restano di proprietà del Cliente. Per i dati personali in
          essi contenuti, il Cliente è <strong>titolare del trattamento</strong> e il Fornitore è{" "}
          <strong>responsabile del trattamento</strong> ai sensi dell&apos;art. 28 del Regolamento
          (UE) 2016/679 (&quot;GDPR&quot;). Con l&apos;accettazione dei presenti Termini il Cliente
          nomina il Fornitore responsabile del trattamento, alle condizioni seguenti.
        </p>
        <p>Oggetto e caratteristiche del trattamento:</p>
        <ul>
          <li><strong>oggetto e finalità</strong>: erogazione del Servizio, cioè archiviazione, gestione e analisi di contratti, scadenze, controparti, documenti, fatture e pagamenti del Cliente;</li>
          <li><strong>durata</strong>: per tutta la durata del rapporto, e fino alla cancellazione dei dati prevista alla sezione 13;</li>
          <li><strong>natura</strong>: raccolta, conservazione, consultazione, elaborazione anche automatizzata, invio di notifiche, esportazione e cancellazione;</li>
          <li><strong>tipi di dati personali</strong>: dati identificativi e di contatto (nome, cognome, email, telefono, ruolo), credenziali di accesso, dati presenti nei contratti e nei documenti caricati dal Cliente, dati di fatturazione e coordinate bancarie;</li>
          <li><strong>categorie di interessati</strong>: utenti e dipendenti del Cliente, referenti delle controparti e altre persone menzionate nei contratti e nei documenti.</li>
        </ul>
        <p>Obblighi del Fornitore:</p>
        <ul>
          <li>il Fornitore tratta i dati solo per erogare il Servizio e secondo le istruzioni documentate del Cliente, che consistono nell&apos;uso delle funzionalità del Servizio, anche per quanto riguarda i trasferimenti verso paesi terzi, salvo che lo richieda il diritto dell&apos;Unione o nazionale: in tal caso ne informa il Cliente prima del trattamento, se la legge lo consente. Il Fornitore informa subito il Cliente se ritiene che un&apos;istruzione violi la normativa sulla protezione dei dati;</li>
          <li>le persone autorizzate al trattamento sono vincolate alla riservatezza;</li>
          <li>il Fornitore adotta misure tecniche e organizzative adeguate ai sensi dell&apos;art. 32 GDPR, tra cui cifratura delle comunicazioni, isolamento dei dati tra organizzazioni, backup giornalieri e controllo degli accessi;</li>
          <li>
            i dati sono conservati su server situati <strong>in Italia</strong> (Oracle Cloud,
            regione di Milano). Il Cliente autorizza i sotto-responsabili elencati
            nell&apos;<Link href="/privacy" className={LINK}>Informativa privacy</Link>; il Fornitore
            comunica in anticipo l&apos;aggiunta o la sostituzione di sotto-responsabili, e il Cliente
            può opporsi recedendo. Ai sotto-responsabili il Fornitore impone per contratto obblighi
            di protezione dei dati equivalenti a quelli di questa sezione, e resta responsabile
            verso il Cliente del loro adempimento;
          </li>
          <li>le funzionalità di intelligenza artificiale sono eseguite su infrastruttura del Fornitore: i contenuti del Cliente non vengono inviati a fornitori di AI terzi;</li>
          <li>il Fornitore assiste il Cliente nel rispondere alle richieste degli interessati e negli adempimenti previsti dagli artt. 32-36 GDPR;</li>
          <li>il Fornitore notifica al Cliente, senza ingiustificato ritardo, le violazioni dei dati personali di cui venga a conoscenza;</li>
          <li>alla cessazione del rapporto il Fornitore, a scelta del Cliente, restituisce i dati tramite esportazione e poi li cancella, secondo quanto previsto alla sezione 13, salvo che la legge ne imponga la conservazione;</li>
          <li>il Fornitore mette a disposizione le informazioni necessarie a dimostrare il rispetto di questi obblighi e consente e contribuisce alle attività di revisione, comprese le ispezioni, svolte dal Cliente o da un revisore da questi incaricato, con un preavviso ragionevole e senza compromettere la riservatezza dei dati degli altri clienti.</li>
        </ul>
        <p>
          Per il trattamento dei dati degli utenti del Servizio da parte del Fornitore si rinvia
          all&apos;<Link href="/privacy" className={LINK}>Informativa privacy</Link>.
        </p>
      </section>

      <section>
        <h2>8. Funzionalità di intelligenza artificiale</h2>
        <p>
          Previsioni finanziarie, punteggi di rischio, segnalazioni di anomalie e risposte
          dell&apos;assistente sono <strong>elaborazioni automatiche a supporto delle decisioni</strong>:
          possono contenere errori e non costituiscono consulenza legale, fiscale o finanziaria. Il
          Cliente resta responsabile delle decisioni prese sulla base di tali elaborazioni.
          Funzionamento e limiti sono descritti nella pagina{" "}
          <Link href="/trasparenza-ai" className={LINK}>Trasparenza AI</Link>.
        </p>
      </section>

      <section>
        <h2>9. Disponibilità del Servizio</h2>
        <p>
          Il Fornitore si impegna a mantenere il Servizio disponibile con la diligenza professionale
          richiesta, ma non garantisce un funzionamento ininterrotto o privo di errori. Possono
          verificarsi interruzioni per manutenzione, preferibilmente comunicate in anticipo, o per
          cause non imputabili al Fornitore. Non sono previsti livelli di servizio garantiti (SLA).
        </p>
        <p>
          Gli avvisi di scadenza e le notifiche sono uno strumento di supporto: il Cliente resta
          responsabile del rispetto dei propri termini contrattuali e legali, anche nel caso in cui
          un avviso non venga recapitato. Il Cliente conserva copia dei documenti originali caricati
          nel Servizio.
        </p>
      </section>

      <section>
        <h2>10. Proprietà intellettuale</h2>
        <p>
          Il software, il marchio e i contenuti del Servizio appartengono al Fornitore. Al Cliente è
          concessa una licenza d&apos;uso non esclusiva e non trasferibile, limitata alla durata del
          rapporto. Nessun diritto sui dati del Cliente è trasferito al Fornitore, salvo quanto
          necessario all&apos;erogazione del Servizio.
        </p>
      </section>

      <section>
        <h2>11. Limitazione di responsabilità</h2>
        <p>Nei limiti consentiti dalla legge, e in ogni caso esclusi dolo e colpa grave (art. 1229 c.c.):</p>
        <ul>
          <li>il Fornitore non risponde di danni indiretti o consequenziali, quali mancato guadagno, perdita di opportunità commerciali o danni d&apos;immagine;</li>
          <li>il Fornitore non risponde della perdita di dati successivi all&apos;ultimo backup disponibile;</li>
          <li>la responsabilità complessiva del Fornitore è limitata all&apos;importo dei corrispettivi pagati dal Cliente nei 12 mesi precedenti l&apos;evento dannoso.</li>
        </ul>
      </section>

      <section>
        <h2>12. Durata, recesso, sospensione e cancellazione dei dati</h2>
        <ul>
          <li>Il rapporto è a tempo indeterminato.</li>
          <li>Il Cliente può recedere in qualsiasi momento chiudendo l&apos;account dalla pagina Organizzazione o chiedendone la chiusura via email.</li>
          <li>Il Fornitore può recedere con un preavviso di 30 giorni via email.</li>
          <li>
            Il Fornitore può sospendere l&apos;account, informandone il Cliente, in caso di
            violazione della sezione 6 o per proteggere la sicurezza del Servizio e degli altri
            clienti. In caso di violazione grave può risolvere il rapporto.
          </li>
          <li>
            Alla cessazione del rapporto il Cliente ha <strong>almeno 30 giorni</strong> per
            esportare i propri dati, secondo quanto previsto alla sezione 13.
          </li>
        </ul>
      </section>

      <section>
        <h2>13. Cambio di fornitore e portabilità dei dati</h2>
        <p>
          In conformità al Regolamento (UE) 2023/2854 (&quot;Data Act&quot;), il Cliente può passare a
          un altro fornitore o a un&apos;infrastruttura propria, portando con sé i propri dati, alle
          condizioni seguenti:
        </p>
        <ul>
          <li>
            <strong>richiesta</strong>: il Cliente può chiedere in qualsiasi momento, via email
            all&apos;indirizzo indicato alla sezione 2, il passaggio a un altro fornitore (indicandolo), a un&apos;infrastruttura
            propria oppure la sola cancellazione dei dati. Non è richiesto alcun preavviso, e in ogni
            caso il preavviso non può superare i due mesi;
          </li>
          <li>
            <strong>periodo di transizione</strong>: il passaggio si completa senza ritardo e
            comunque entro <strong>30 giorni</strong> dalla richiesta. In questo periodo il Servizio
            resta pienamente attivo e sicuro, e il Fornitore assiste il Cliente, fornisce le
            informazioni utili alla sua strategia di uscita e segnala gli eventuali rischi noti per
            la continuità. Il Cliente può prorogare questo periodo una volta. Se i 30 giorni non
            fossero tecnicamente sufficienti, il Fornitore lo comunica entro 14 giorni lavorativi
            dalla richiesta, con le motivazioni e un periodo alternativo non superiore a sette mesi,
            durante il quale il Servizio resta attivo;
          </li>
          <li>
            <strong>dati esportabili</strong>: tutti i dati inseriti o generati dal Cliente con
            l&apos;uso del Servizio, compresi i relativi metadati: contratti e loro storico,
            controparti, valori finanziari e budget, scadenze, documenti e fatture caricati (nei file
            originali), pagamenti SEPA generati, utenti e responsabili, punteggi di rischio, analisi
            e notifiche prodotte dal Servizio. Sono esclusi solo il software, i modelli di
            intelligenza artificiale e gli altri beni del Fornitore protetti da diritti di proprietà
            intellettuale o segreto commerciale, purché ciò non ostacoli né ritardi il passaggio;
          </li>
          <li>
            <strong>modalità e formati</strong>: tramite le funzioni di esportazione del Servizio e,
            per i dati non coperti da esse, su richiesta via email, entro 10 giorni lavorativi, in
            formati strutturati, di uso comune e leggibili da dispositivo automatico (CSV o JSON),
            insieme ai file originali;
          </li>
          <li>
            <strong>periodo di recupero</strong>: terminato il periodo di transizione, il Cliente
            dispone di <strong>almeno 30 giorni</strong> per recuperare i dati;
          </li>
          <li>
            <strong>fine del contratto e cancellazione</strong>: il contratto cessa quando il
            passaggio è completato oppure, se il Cliente ha chiesto la sola cancellazione, al termine
            del periodo indicato. Concluso il periodo di recupero, il Fornitore cancella
            definitivamente tutti i dati esportabili del Cliente e ne dà conferma. Le copie di backup
            sono eliminate al termine del loro ciclo di conservazione: entro 35 giorni quelle sul
            cloud, entro circa 3 mesi la copia mensile cifrata che il Fornitore conserva in Italia
            fuori dal cloud per poter ripristinare il Servizio in caso di disastro.
            Restano esclusi i dati che il Fornitore è tenuto a conservare per obbligo di legge e la
            prova dell&apos;accettazione dei presenti Termini, conservata come indicato
            nell&apos;<Link href="/privacy" className={LINK}>Informativa privacy</Link>;
          </li>
          <li>
            <strong>costi</strong>: il passaggio e l&apos;esportazione dei dati sono{" "}
            <strong>gratuiti</strong>.
          </li>
        </ul>
        <p>
          L&apos;infrastruttura del Servizio si trova in Italia, nell&apos;Unione europea (Oracle Cloud,
          regione di Milano). Le misure adottate contro l&apos;accesso non autorizzato ai dati, anche
          da parte di autorità di paesi terzi, sono descritte alla sezione 7 e
          nell&apos;<Link href="/privacy" className={LINK}>Informativa privacy</Link>.
        </p>
      </section>

      <section>
        <h2>14. Modifiche ai Termini</h2>
        <p>
          Il Fornitore può modificare i presenti Termini comunicandolo via email con almeno 30 giorni
          di preavviso. Le modifiche sostanziali richiedono una nuova accettazione nel Servizio. Il
          Cliente che non accetta le modifiche può recedere senza penali prima della loro entrata in
          vigore. Ogni versione dei Termini è identificata dalla data indicata in cima a questa pagina.
        </p>
      </section>

      <section>
        <h2>15. Comunicazioni</h2>
        <p>
          Le comunicazioni tra le parti avvengono via email: per il Fornitore all&apos;indirizzo
          indicato alla sezione 2, per il Cliente all&apos;indirizzo dell&apos;amministratore
          dell&apos;organizzazione registrato nel Servizio.
        </p>
      </section>

      <section>
        <h2>16. Legge applicabile e foro competente</h2>
        <p>
          I presenti Termini sono regolati dalla legge italiana. Per qualsiasi controversia relativa
          alla loro interpretazione, esecuzione o cessazione è competente in via esclusiva il{" "}
          <strong>Foro di Bari</strong>.
        </p>
      </section>

      <section>
        <h2>17. Disposizioni finali</h2>
        <ul>
          <li>I presenti Termini, l&apos;Informativa privacy e la pagina dei prezzi costituiscono l&apos;intero accordo tra le parti relativo al Servizio.</li>
          <li>L&apos;eventuale nullità di una clausola non comporta la nullità delle altre.</li>
          <li>Il Cliente non può cedere il contratto senza il consenso scritto del Fornitore.</li>
        </ul>
      </section>

      <section>
        <h2>18. Approvazione specifica</h2>
        <p>
          Ai sensi degli artt. 1341 e 1342 c.c., al momento della registrazione il Cliente approva
          specificamente, con un&apos;apposita dichiarazione separata, le seguenti clausole:{" "}
          {ONEROUS_CLAUSES}. La dichiarazione è sottoscritta con firma elettronica, inserendo il
          codice inviato all&apos;indirizzo email dell&apos;amministratore; il Fornitore conserva
          versione dei Termini, data e ora, indirizzo email, indirizzo IP e browser utilizzati.
        </p>
      </section>
    </LegalPageShell>
  );
}
