/*
 * Copyright (c) 2025 Donato Corbacio. All rights reserved.
 * Licensed under the terms of the LICENSE file at the repository root.
 */

/**
 * The public pages' words in Italian (/, /come-e-fatto) and English (/en,
 * /en/how-its-built). The app itself stays in Italian: it is built for
 * Italian businesses. Every claim matches the product, in both languages:
 * change them together.
 */
export type Locale = "it" | "en";

export const HOME_HREF: Record<Locale, string> = { it: "/", en: "/en" };
export const BUILT_HREF: Record<Locale, string> = { it: "/come-e-fatto", en: "/en/how-its-built" };
export const CALCULATOR_HREF: Record<Locale, string> = { it: "/calcolo-disdetta", en: "/en/notice-calculator" };

export const NAV_COPY = {
  it: {
    features: "Funzionalità",
    calculator: "Calcolo disdetta",
    project: "Il progetto",
    built: "Come è fatto",
    navLabel: "Navigazione principale",
    mobileNavLabel: "Navigazione mobile",
    home: "pagina iniziale",
    toLight: "Passa alla modalità chiara",
    toDark: "Passa alla modalità scura",
    open: "Apri BCM",
    login: "Accedi",
    demo: "Prova la demo",
    openMenu: "Apri menu",
    closeMenu: "Chiudi menu",
    otherLanguage: "Read in English",
    otherLanguageShort: "EN",
  },
  en: {
    features: "Features",
    calculator: "Notice calculator",
    project: "The project",
    built: "How it's built",
    navLabel: "Main navigation",
    mobileNavLabel: "Mobile navigation",
    home: "home page",
    toLight: "Switch to light mode",
    toDark: "Switch to dark mode",
    open: "Open BCM",
    login: "Sign in",
    demo: "Try the demo",
    openMenu: "Open menu",
    closeMenu: "Close menu",
    otherLanguage: "Leggi in italiano",
    otherLanguageShort: "IT",
  },
} as const;

export const HERO_COPY = {
  it: {
    title: "Gestione dei contratti e delle scadenze per le PMI",
    lead: "BCM calcola l'ultimo giorno per disdire ogni contratto e ti avvisa 30, 14, 7 e 1 giorno prima. Controlla anche le fatture FatturaPA dei fornitori e l'IBAN su cui chiedono di pagare.",
    open: "Apri BCM",
    demo: "Prova la demo",
    built: "Come è fatto",
    intro: "BCM è un progetto del mio portfolio, sviluppato da Donato Corbacio. Puoi provarlo senza registrarti, con i dati di un'azienda fittizia.",
    frameLabel: "La Home di BCM: quattro attività nei prossimi 30 giorni, tra cui un IBAN cambiato da verificare e due disdette in scadenza.",
    frameNote: null as string | null,
  },
  en: {
    title: "Contract and deadline management for small businesses",
    lead: "BCM works out the last day to cancel each contract and reminds you 30, 14, 7 and 1 day before. It also checks your suppliers' e-invoices (FatturaPA, Italy's mandatory electronic invoice) and the bank account they ask to be paid on.",
    open: "Open BCM",
    demo: "Try the demo",
    built: "How it's built",
    intro: "BCM is a project from my portfolio, built by Donato Corbacio. You can try it without signing up, with the data of a fictitious company.",
    frameLabel: "BCM's home page, in Italian: four things to do in the next 30 days, including a changed bank account to check and two cancellation deadlines.",
    frameNote: "The app's interface is in Italian: BCM is built for Italian businesses.",
  },
} as const;

export const FEATURES_COPY = {
  it: {
    title: "Cosa fa BCM",
    lead: "Per chi in azienda segue acquisti, contratti e amministrazione. Ogni riquadro è una parte dell'app, con i dati della demo.",
    noticeTitle: "Ultimo giorno per disdire, calcolato per ogni contratto",
    noticeText: "Da durata e preavviso di ogni contratto, con un riepilogo ogni lunedì.",
    ibanTitle: "Ti avvisa se cambia l'IBAN",
    ibanText: "Se una fattura chiede il pagamento su un conto diverso da quello verificato, l'avviso va in cima alla Home.",
    invoiceTitle: "Abbina le fatture ai contratti",
    invoiceText: "Importa le fatture elettroniche FatturaPA e le confronta con quanto previsto dal contratto.",
    invoiceNumber: "Fattura NCS-2026-10",
    invoiceMatched: "Abbinata",
    invoiceAmountLabel: "Importo",
    invoiceAmount: "4.800,00 € + IVA",
    invoiceContractLabel: "Contratto",
    invoiceContract: "NRT-117, in linea con il previsto",
    budgetTitle: "Confronta i costi con il budget",
    budgetText: "Mese per mese, per contratto e per reparto.",
    moreTitle: "E poi",
    more: [
      "Scadenze e ultimi giorni per disdire nel tuo Google Calendar, Outlook o Apple Calendar.",
      "I contratti che hai già in Excel, caricati tutti insieme con un modello pronto.",
      "Ogni contratto con i suoi PDF, le fatture e lo storico delle modifiche.",
      "Il file per il bonifico SEPA, pronto da caricare in banca.",
    ],
  },
  en: {
    title: "What BCM does",
    lead: "For whoever handles purchasing, contracts and admin in a small company. Each tile is a part of the app, with the demo's data.",
    noticeTitle: "The last day to cancel, worked out for every contract",
    noticeText: "From each contract's term and notice period, with a summary every Monday.",
    ibanTitle: "Warns you when the bank account changes",
    ibanText: "If an invoice asks to be paid on an account other than the verified one, the warning goes to the top of the home page.",
    invoiceTitle: "Matches invoices to contracts",
    invoiceText: "Imports FatturaPA e-invoices and compares them with what the contract foresees.",
    invoiceNumber: "Invoice NCS-2026-10",
    invoiceMatched: "Matched",
    invoiceAmountLabel: "Amount",
    invoiceAmount: "€4,800.00 + VAT",
    invoiceContractLabel: "Contract",
    invoiceContract: "NRT-117, as expected",
    budgetTitle: "Compares costs with the budget",
    budgetText: "Month by month, by contract and by department.",
    moreTitle: "And also",
    more: [
      "End dates and last days to cancel in your Google Calendar, Outlook or Apple Calendar.",
      "The contracts you already keep in Excel, uploaded all at once with a ready-made template.",
      "Each contract with its PDFs, invoices and history of changes.",
      "The SEPA bank transfer file, ready to upload to your bank.",
    ],
  },
} as const;

export const TIMELINE_COPY = {
  it: {
    dateLocale: "it-IT",
    contract: "NRT-119 · Manutenzione impianti",
    terms: "Rinnovo tacito di 12 mesi, preavviso di 90 giorni",
    label: (days: number) =>
      `Contratto di manutenzione impianti: mancano ${days} giorni all'ultimo giorno per disdirlo, poi si rinnova per altri 12 mesi.`,
    today: "oggi",
    alerts: "Avvisi via email",
    alertsValue: "Il primo è già partito",
    deadline: "Ultimo giorno per disdire",
    inDays: (days: number) => `tra ${days} giorni`,
    ifNot: "Se non disdici",
    renewsUntil: (date: string) => `Si rinnova fino al ${date}`,
    renewsFor: "Si rinnova per altri 12 mesi",
  },
  en: {
    dateLocale: "en-GB",
    contract: "NRT-119 · Plant maintenance",
    terms: "Renews automatically for 12 months, 90 days' notice",
    label: (days: number) =>
      `Plant maintenance contract: ${days} days left to the last day to cancel it, then it renews for another 12 months.`,
    today: "today",
    alerts: "Email reminders",
    alertsValue: "The first one has been sent",
    deadline: "Last day to cancel",
    inDays: (days: number) => `in ${days} days`,
    ifNot: "If you don't cancel",
    renewsUntil: (date: string) => `Renews until ${date}`,
    renewsFor: "Renews for another 12 months",
  },
} as const;

export const IBAN_COPY = {
  it: {
    invoice: "Fattura FA-2026-4T",
    onInvoice: "IBAN in fattura",
    verified: "IBAN verificato",
    excluded: "Esclusa dal file per il bonifico SEPA finché non verifichi.",
  },
  en: {
    invoice: "Invoice FA-2026-4T",
    onInvoice: "Account on the invoice",
    verified: "Verified account",
    excluded: "Left out of the SEPA transfer file until you check it.",
  },
} as const;

export const CALCULATOR_COPY = {
  it: {
    title: "Prova il calcolo su un tuo contratto",
    before: "Per un contratto alla volta, senza registrarti. Lo trovi anche nella ",
    link: "pagina del calcolo della disdetta",
    after: ".",
  },
  en: {
    title: "Try the calculation on one of your contracts",
    before: "One contract at a time, no sign-up. It also has its own ",
    link: "page",
    after: ".",
  },
} as const;

export const STEPS_COPY = {
  it: {
    title: "Come funziona",
    lead: "Si usa dal browser, senza installare niente. Nella demo trovi un'azienda già impostata.",
    step: (n: number) => `Passo ${n}`,
    steps: [
      {
        title: "Imposta l'organizzazione",
        description:
          "L'amministratore aggiunge i reparti e le persone che seguono i contratti. Ogni persona vede i contratti di cui si occupa, l'amministratore li vede tutti.",
      },
      {
        title: "Carica i tuoi contratti",
        description:
          "Se li hai già in Excel, scarichi il modello, lo compili e li carichi tutti insieme: le righe da correggere te le indica una per una. Poi colleghi a ogni contratto i suoi PDF e le fatture: dal PDF BCM ti propone rinnovo tacito, preavviso e scadenza, con la frase del contratto da cui li ha letti, e li confermi tu.",
      },
      {
        title: "Ricevi gli avvisi",
        description:
          "BCM controlla ogni giorno scadenze e termini di disdetta e ti scrive quando serve. In Home trovi sempre cosa fare nei prossimi 30 giorni.",
      },
    ],
  },
  en: {
    title: "How it works",
    lead: "It runs in the browser, nothing to install. The demo has a company already set up.",
    step: (n: number) => `Step ${n}`,
    steps: [
      {
        title: "Set up the organization",
        description:
          "The administrator adds the departments and the people who look after the contracts. Each person sees the contracts they handle; the administrator sees them all.",
      },
      {
        title: "Upload your contracts",
        description:
          "If you already keep them in Excel, download the template, fill it in and upload them all at once: BCM points out the rows to fix one by one. Then attach each contract's PDFs and invoices: from the PDF, BCM proposes the tacit renewal, notice period and end date, with the contract's sentence it read them from, and you confirm them.",
      },
      {
        title: "Get the reminders",
        description:
          "Every day BCM checks end dates and cancellation deadlines and emails you when it matters. The home page always shows what to do in the next 30 days.",
      },
    ],
  },
} as const;

export const TRUST_COPY = {
  it: {
    title: "Come BCM tratta i dati",
    before: "Le regole complete sono nei ",
    terms: "Termini di servizio",
    middle: " e nell'",
    privacy: "Informativa privacy",
    after: ".",
    promises: [
      {
        title: "Restano in Italia",
        text: "Su server Oracle Cloud a Milano. Ogni azienda ha il suo spazio separato e nessun'altra azienda può vedere i suoi contratti.",
      },
      {
        title: "Si esportano quando si vuole",
        text: "Dalla pagina dell'organizzazione l'amministratore scarica un archivio con tutti i contratti, le fatture e i documenti caricati.",
      },
      {
        title: "Ognuno vede il suo",
        text: "Ogni persona vede i contratti che segue, l'amministratore tutti. L'accesso può richiedere anche un codice a due fattori.",
      },
      {
        title: "Nessuna AI esterna sui documenti",
        text: "Anche l'AI che legge rinnovo e preavviso dai PDF gira sui server di BCM: i documenti non vengono mandati a servizi di intelligenza artificiale di altre aziende.",
      },
    ],
  },
  en: {
    title: "How BCM handles data",
    before: "The full rules are in the ",
    terms: "Terms of Service",
    middle: " and the ",
    privacy: "Privacy Notice",
    after: " (in Italian).",
    promises: [
      {
        title: "It stays in Italy",
        text: "On Oracle Cloud servers in Milan. Each company has its own separate space, and no other company can see its contracts.",
      },
      {
        title: "Exported whenever you like",
        text: "From the organization page the administrator downloads an archive with all the contracts, invoices and documents uploaded.",
      },
      {
        title: "Each person sees their own",
        text: "Each person sees the contracts they handle, the administrator sees them all. Sign-in can also ask for a two-factor code.",
      },
      {
        title: "No outside AI on your documents",
        text: "The AI that reads renewal and notice from your PDFs runs on BCM's servers too: documents are never sent to other companies' artificial intelligence services.",
      },
    ],
  },
} as const;

export const PRICING_COPY = {
  it: {
    title: "Piani",
    lead: "Puoi iniziare subito con il piano gratuito.",
    free: {
      price: "Gratuito",
      tagline: "Per iniziare",
      status: "Disponibile",
      cta: "Inizia gratis",
      features: [
        "Fino a 15 contratti",
        "Scadenze, rinnovi taciti, termini di disdetta e promemoria email",
        "Home con le attività da seguire",
        "Importazione delle fatture FatturaPA XML e confronto con il previsto",
        "Segnalazione di IBAN diversi da quello registrato",
        "Documenti, esportazioni e file per i bonifici SEPA",
      ],
    },
    pro: {
      price: "In arrivo",
      tagline: "Per chi gestisce più contratti",
      features: ["Fino a 200 contratti", "Tutte le funzionalità del piano Free"],
    },
  },
  en: {
    title: "Pricing",
    lead: "You can start right away with the free plan.",
    free: {
      price: "€0",
      tagline: "To get started",
      status: "Available",
      cta: "Start for free",
      features: [
        "Up to 15 contracts",
        "End dates, automatic renewals, cancellation deadlines and email reminders",
        "A home page with what needs doing",
        "FatturaPA XML invoice import, compared with what the contract foresees",
        "A warning when an invoice's bank account differs from the registered one",
        "Documents, exports and SEPA transfer files",
      ],
    },
    pro: {
      price: "Coming soon",
      tagline: "For more contracts",
      features: ["Up to 200 contracts", "Everything in the Free plan"],
    },
  },
} as const;

/**
 * The section that says what BCM is today: an example of Donato's work, not
 * a product on sale (decided 2027-01-02). It says what he can build and
 * invites a team or a company to write; no prices, plans or quotes. Same
 * tone as the portfolio's contact line.
 */
export const PROJECT_COPY = {
  it: {
    title: "Un esempio del mio lavoro",
    lead: "Ho progettato e costruito BCM da solo, dall'analisi dei problemi al server in produzione. Con lo stesso metodo posso realizzare applicazioni su misura: gestionali interni, automazioni per fatture e scadenze, integrazioni tra sistemi.",
    demo: "Prova la demo",
    built: "Come è fatto",
    seeking: "Vivo a Monopoli (BA) e cerco un ruolo da sviluppatore Java/Spring Boot.",
    contactBefore: "Cerchi uno sviluppatore per il tuo team, o ti serve uno strumento simile per la tua azienda? Scrivimi a ",
    contactAfter: ".",
    profileBefore: "Il mio profilo completo è nel ",
    portfolio: "portfolio",
    profileMiddle: " e su ",
    profileAfter: ".",
    points: [
      {
        title: "Cosa ho sviluppato",
        text: "Le API REST in Java e Spring Boot, l'importazione delle fatture elettroniche FatturaPA con il controllo sullo schema ufficiale, la generazione dei file per i bonifici SEPA, l'import da Excel che indica quale riga correggere e la lettura di rinnovo e preavviso dai PDF con un modello di intelligenza artificiale locale.",
      },
      {
        title: "Cosa provi nella demo",
        text: "Sei il responsabile di un'azienda fittizia, con contratti, fatture e scadenze già caricati. Puoi passare all'amministratore, che vede anche costi e budget dell'anno.",
      },
      {
        title: "La demo è condivisa",
        text: "Usa solo dati di fantasia: quello che modifichi come responsabile lo vedono anche gli altri visitatori, fino al ripristino automatico di ogni notte.",
      },
    ],
  },
  en: {
    title: "An example of my work",
    lead: "I designed and built BCM on my own, from the analysis of the problems to the production server. With the same method I can build custom applications: internal management tools, automations for invoices and deadlines, integrations between systems.",
    demo: "Try the demo",
    built: "How it's built",
    seeking: "I live in Monopoli (Bari, Italy) and I'm looking for a Java/Spring Boot developer role.",
    contactBefore: "Looking for a developer for your team, or need a similar tool for your company? Write to me at ",
    contactAfter: ".",
    profileBefore: "My full profile is on my ",
    portfolio: "portfolio",
    profileMiddle: " and on ",
    profileAfter: ".",
    points: [
      {
        title: "What I built",
        text: "The REST API in Java and Spring Boot, the import of FatturaPA e-invoices checked against the official schema, the SEPA bank transfer files, the Excel import that points out which row to fix, and the reading of renewal and notice period from PDFs with a local AI model.",
      },
      {
        title: "What you try in the demo",
        text: "You are the manager of a fictitious company, with contracts, invoices and deadlines already loaded. You can switch to the administrator, who also sees the year's costs and budget.",
      },
      {
        title: "The demo is shared",
        text: "Use made-up data only: what you change as the manager is seen by other visitors too, until the automatic reset every night.",
      },
    ],
  },
} as const;

export const BUILT_COPY = {
  it: {
    line: "BCM è progettato, scritto e gestito da una persona, Donato Corbacio, con controlli di sicurezza documentati e un'autovalutazione rispetto agli standard OWASP. ",
    link: "Vedi come è fatto",
    codeBefore: "Il codice è pubblico su GitHub: ",
    codeLinks: ["il backend", "il frontend", "il servizio di machine learning"],
    codeJoin: [", ", " e "],
    codeAfter: ".",
    pageTitle: "Come è fatto BCM",
    pageLead:
      "BCM è progettato, scritto e messo in produzione da una persona, Donato Corbacio. Qui le tecnologie, i controlli e l'infrastruttura, per chi vuole i dettagli tecnici.",
    facts: [
      { title: "Backend", text: "Java 21 e Spring Boot 4, API REST con MySQL e Redis." },
      { title: "Frontend", text: "Next.js 16 e React 19 in TypeScript, con Tailwind CSS e shadcn/ui." },
      {
        title: "Intelligenza artificiale",
        text: "Rinnovo, preavviso e date letti dai PDF da un modello locale (Qwen3 4B su Ollama, tramite Spring AI) insieme a regole fisse: un valore è proposto solo se i due concordano, e l'utente lo conferma. Misurato su condizioni generali pubbliche anonimizzate, con test ciechi.",
      },
      {
        title: "Sicurezza",
        text: "Autovalutazione sui requisiti OWASP ASVS 5.0, livello 2, e sulle OWASP API Top 10, con scansioni OWASP ZAP passive e attive su una copia locale.",
      },
      {
        title: "Test",
        text: "Più di 5.000 test automatici, unitari, di integrazione su MySQL reale e di accessibilità, eseguiti a ogni modifica.",
      },
      {
        title: "Infrastruttura",
        text: "Docker su Oracle Cloud a Milano, backup con una copia fuori da Oracle e ripristino provato, monitoraggio continuo.",
      },
    ],
  },
  en: {
    line: "BCM is designed, written and run by one person, Donato Corbacio, with documented security checks and a self-assessment against the OWASP standards. ",
    link: "See how it's built",
    codeBefore: "The code is public on GitHub: ",
    codeLinks: ["the backend", "the frontend", "the machine learning service"],
    codeJoin: [", ", " and "],
    codeAfter: ".",
    pageTitle: "How BCM is built",
    pageLead:
      "BCM is designed, written and put into production by one person, Donato Corbacio. Here are the technologies, the checks and the infrastructure, for readers who want the technical details.",
    facts: [
      { title: "Backend", text: "Java 21 and Spring Boot 4, a REST API with MySQL and Redis." },
      { title: "Frontend", text: "Next.js 16 and React 19 in TypeScript, with Tailwind CSS and shadcn/ui." },
      {
        title: "Artificial intelligence",
        text: "Renewal, notice period and dates read from PDFs by a local model (Qwen3 4B on Ollama, through Spring AI) together with fixed rules: a value is proposed only when both agree, and the user confirms it. Measured on anonymized public terms and conditions, with blind tests.",
      },
      {
        title: "Security",
        text: "Self-assessed against OWASP ASVS 5.0 level 2 and the OWASP API Top 10, with passive and active OWASP ZAP scans of a local copy.",
      },
      {
        title: "Tests",
        text: "More than 5,000 automated tests (unit, integration on a real MySQL, accessibility) run on every change.",
      },
      {
        title: "Infrastructure",
        text: "Docker on Oracle Cloud in Milan, backups with a copy outside Oracle and a tested restore, continuous monitoring.",
      },
    ],
  },
} as const;

export const FOOTER_COPY = {
  it: {
    tagline: "Gestione dei contratti per le piccole e medie imprese, un progetto del portfolio di Donato Corbacio.",
    product: "Prodotto",
    howItWorks: "Come funziona",
    account: "Account",
    login: "Accedi",
    legal: "Legale",
    legalLinks: ["Termini di servizio", "Informativa Privacy", "Cookie Policy", "Trasparenza sull'AI"],
    rights: "Tutti i diritti riservati.",
    by: "Sviluppato da",
    language: "Lingua",
  },
  en: {
    tagline: "Contract management for small and medium businesses, a project from Donato Corbacio's portfolio.",
    product: "Product",
    howItWorks: "How it works",
    account: "Account",
    login: "Sign in",
    legal: "Legal (in Italian)",
    legalLinks: ["Terms of Service", "Privacy Notice", "Cookie Policy", "AI transparency"],
    rights: "All rights reserved.",
    by: "Built by",
    language: "Language",
  },
} as const;
