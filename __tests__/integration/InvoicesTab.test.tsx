import React from 'react';
import { render, screen, waitFor, fireEvent, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createWrapper } from '../mocks/wrapper';

jest.mock('sonner', () => ({ toast: { success: jest.fn(), error: jest.fn() } }));

jest.mock('@/lib/api', () => ({
  __esModule: true,
  default: {
    get:    jest.fn(),
    post:   jest.fn(),
    put:    jest.fn(),
    patch:  jest.fn(),
    delete: jest.fn(),
    interceptors: { request: { use: jest.fn() }, response: { use: jest.fn() } },
    defaults: { headers: { common: {} } },
  },
}));

import api from '@/lib/api';
import { toast } from 'sonner';
import InvoicesTab from '@/components/contracts/InvoicesTab';
import { uid } from "../mocks/ids";

// ── fixtures ──────────────────────────────────────────────────────────────────

const lineItem = {
  lineNumber: 1,
  description: 'Consulting services',
  quantity: 10,
  unitOfMeasure: 'HH',
  unitPrice: 100,
  totalPrice: 1000,
  vatRate: 22,
};

const invoice = {
  id: uid(1),
  contractId: uid(1),
  fileName: 'fattura.xml',
  fileSize: 2097152,          // 2 MB → "2.0 MB"
  uploadedAt: '2024-03-15T10:00:00Z',
  downloadUrl: '',
  supplierName: 'Fornitore SRL',
  supplierVatNumber: 'IT12345678901',
  documentType: 'TD01',
  invoiceNumber: 'FT-2024-001',
  invoiceDate: '2024-03-01',
  totalAmount: 1220,
  currency: 'EUR',
  lineItems: [lineItem],
  supplierIban: 'IT60X0542811101000000123456',
  supplierBic: 'UNCRITMMXXX',
  paymentDueDate: '2024-04-01',
  sepaBatchId: null,
  matchStatus: 'UNMATCHED',
  matchedFinancialValueId: null,
  matchConfidence: null,
  matchedAt: null,
  matchedByUsername: null,
};

const invoiceSuggested = { ...invoice, id: uid(7), fileName: 'suggerita.xml', matchStatus: 'SUGGESTED', matchConfidence: 0.84 };
const invoiceConfirmed = { ...invoice, id: uid(8), fileName: 'confermata.xml', matchStatus: 'CONFIRMED' };
const invoiceRejected = { ...invoice, id: uid(9), fileName: 'rifiutata.xml', matchStatus: 'REJECTED' };
const invoiceMismatch = { ...invoice, id: uid(10), fileName: 'fornitore-diverso.xml', matchStatus: 'COUNTERPARTY_MISMATCH' };

const invoiceKB   = { ...invoice, id: uid(2), fileName: 'piccola.xml', fileSize: 512    }; // 512 B
const invoiceMed  = { ...invoice, id: uid(3), fileName: 'media.xml',   fileSize: 102400 }; // 100 KB
const invoiceNoIban = { ...invoice, id: uid(4), fileName: 'no-iban.xml', supplierIban: null, supplierBic: null };
const invoicePaid = { ...invoice, id: uid(5), fileName: 'pagata.xml', sepaBatchId: uid(99) };
const invoiceNoPaymentDetails = {
  ...invoice, id: uid(6), fileName: 'no-payment-details.xml',
  supplierIban: null, supplierBic: null, paymentDueDate: null,
};

const sepaBatch = {
  id: uid(99),
  contractId: uid(1),
  executionDate: '2024-04-05',
  totalAmount: 1220,
  currency: 'EUR',
  numberOfTransactions: 1,
  fileName: 'sepa-1-2024-04-05.xml',
  createdAt: '2024-04-04T09:00:00Z',
};

global.URL.createObjectURL = jest.fn(() => 'blob:mock');
global.URL.revokeObjectURL = jest.fn();

beforeEach(() => jest.clearAllMocks());

// ── helpers ───────────────────────────────────────────────────────────────────

function renderTab(isAdmin = true, supplier?: { id: string; name: string; verifiedIban: string | null }) {
  return render(
    <InvoicesTab contractId={uid(1)} isAdmin={isAdmin} supplier={supplier} />,
    { wrapper: createWrapper() },
  );
}

type MockConfig = {
  invoices?: unknown[];
  invoicesError?: Error;
  detail?: unknown;
  detailError?: Error;
  download?: Blob;
  downloadError?: Error;
  sepaPayments?: unknown[];
  sepaPaymentsError?: Error;
  /** The organization (admin only): its IBAN is the account the SEPA file pays from. */
  organization?: unknown;
};

/** URL-based GET mock so concurrent queries (invoices + sepa-payments) don't fight over a positional queue. */
function mockApiGet(config: MockConfig) {
  (api.get as jest.Mock).mockImplementation((url: string) => {
    if (url.includes('/sepa-payments') && !url.includes('/download')) {
      return config.sepaPaymentsError
        ? Promise.reject(config.sepaPaymentsError)
        : Promise.resolve({ data: config.sepaPayments ?? [] });
    }
    if (url === '/organizations/me' && config.organization !== undefined) {
      return Promise.resolve({ data: config.organization });
    }
    if (url.endsWith('/download')) {
      return config.downloadError
        ? Promise.reject(config.downloadError)
        : Promise.resolve({ data: config.download ?? new Blob(['<xml/>']) });
    }
    if (/\/invoices\/[0-9a-f-]{36}$/.test(url)) {
      return config.detailError
        ? Promise.reject(config.detailError)
        : Promise.resolve({ data: config.detail });
    }
    if (url.endsWith('/invoices')) {
      return config.invoicesError
        ? Promise.reject(config.invoicesError)
        : Promise.resolve({ data: config.invoices ?? [] });
    }
    return Promise.reject(new Error(`Unhandled GET ${url} in test mock`));
  });
}

// ── tests ─────────────────────────────────────────────────────────────────────

describe('InvoicesTab', () => {
  // ── loading ────────────────────────────────────────────────────────────────

  it('shows skeleton loader while fetching', () => {
    (api.get as jest.Mock).mockReturnValue(new Promise(() => {}));
    renderTab();
    expect(document.querySelector('.animate-pulse')).toBeInTheDocument();
  });

  // ── empty state ────────────────────────────────────────────────────────────

  it('shows empty state when invoice list is empty', async () => {
    mockApiGet({ invoices: [] });
    renderTab();
    expect(await screen.findByText(/nessuna fattura/i)).toBeInTheDocument();
  });

  it('shows empty state when data is undefined/null', async () => {
    (api.get as jest.Mock).mockImplementation((url: string) => {
      if (url.includes('/sepa-payments')) return Promise.resolve({ data: [] });
      return Promise.resolve({ data: null });
    });
    renderTab();
    expect(await screen.findByText(/nessuna fattura/i)).toBeInTheDocument();
  });

  // ── list rendering ─────────────────────────────────────────────────────────

  it('renders invoice table with formatted file sizes', async () => {
    mockApiGet({ invoices: [invoice, invoiceKB, invoiceMed] });
    renderTab();
    expect(await screen.findByText('fattura.xml')).toBeInTheDocument();
    // 2 MB
    expect(screen.getByText(/2\.0 MB/)).toBeInTheDocument();
    // 512 B
    expect(screen.getByText(/512 B/)).toBeInTheDocument();
    // 100.0 KB
    expect(screen.getByText(/100\.0 KB/)).toBeInTheDocument();
  });

  it('renders supplier name and invoice number in the table', async () => {
    mockApiGet({ invoices: [invoice] });
    renderTab();
    expect(await screen.findByText('Fornitore SRL')).toBeInTheDocument();
    expect(screen.getByText('FT-2024-001')).toBeInTheDocument();
    // Italian format with the thousands grouped and the euro sign after the amount.
    expect(screen.getByText('1.220,00 €')).toBeInTheDocument();
  });

  // ── imponibile vs contract ─────────────────────────────────────────────────

  it('shows the taxable amount, the one compared with the contract, with the total below', async () => {
    mockApiGet({ invoices: [{ ...invoice, taxableAmount: 1000, vatAmount: 220 }] });
    renderTab();
    expect(await screen.findByText('1.000,00 €')).toBeInTheDocument();
    expect(screen.getByText('Totale 1.220,00 € IVA inclusa')).toBeInTheDocument();
  });

  it('says when the invoice is in line with the instalment, and when a difference needs checking', async () => {
    mockApiGet({ invoices: [
      { ...invoiceSuggested, taxableAmount: 1000, expectedAmount: 1000, amountDifference: 0 },
      { ...invoiceConfirmed, taxableAmount: 1150, expectedAmount: 1000, amountDifference: 150 },
      { ...invoiceRejected, taxableAmount: 900, expectedAmount: 1000, amountDifference: -100 },
    ] });
    renderTab();
    expect(await screen.findByText('In linea con il previsto')).toBeInTheDocument();
    expect(screen.getByText('Differenza +150,00 € da verificare')).toHaveAttribute('title', expect.stringMatching(/^Previsto 1\.000,00\s€$/));
    expect(screen.getByText('Differenza −100,00 € da verificare')).toBeInTheDocument();
  });

  it('marks a credit note and says nothing about a difference without a matched instalment', async () => {
    mockApiGet({ invoices: [{ ...invoice, documentType: 'TD04', taxableAmount: 200 }] });
    renderTab();
    expect(await screen.findByText('Nota di credito')).toBeInTheDocument();
    expect(screen.queryByText(/da verificare|In linea/)).not.toBeInTheDocument();
  });

  // ── admin guard ────────────────────────────────────────────────────────────

  it('hides delete button for non-admin users', async () => {
    mockApiGet({ invoices: [invoice] });
    renderTab(false);
    expect(await screen.findByText('fattura.xml')).toBeInTheDocument();
    expect(screen.queryByTitle('Elimina fattura')).not.toBeInTheDocument();
  });

  it('shows delete button for admin users', async () => {
    mockApiGet({ invoices: [invoice] });
    renderTab(true);
    expect(await screen.findByTitle('Elimina fattura')).toBeInTheDocument();
  });

  // ── upload ─────────────────────────────────────────────────────────────────

  it('does nothing when file input fires with no file', async () => {
    mockApiGet({ invoices: [] });
    renderTab();
    expect(await screen.findByText(/carica fattura/i)).toBeInTheDocument();
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(input, { target: { files: null } });
    expect(api.post).not.toHaveBeenCalled();
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('rejects non-XML files and shows error toast', async () => {
    mockApiGet({ invoices: [] });
    renderTab();
    expect(await screen.findByText(/carica fattura/i)).toBeInTheDocument();
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    const file = new File(['content'], 'document.pdf', { type: 'application/pdf' });
    fireEvent.change(input, { target: { files: [file] } });
    expect(toast.error).toHaveBeenCalledWith('Sono ammessi solo file XML FatturaPA, anche firmati (.p7m)');
    expect(api.post).not.toHaveBeenCalled();
  });

  it('uploads a signed invoice (.xml.p7m), in capitals too, as it comes from the SdI', async () => {
    mockApiGet({ invoices: [] });
    (api.post as jest.Mock).mockResolvedValue({ data: invoice });
    renderTab();
    expect(await screen.findByText(/carica fattura/i)).toBeInTheDocument();
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    expect(input).toHaveAttribute('accept', '.xml,.p7m');
    const file = new File(['firmata'], 'IT01234567890_00001.XML.P7M', { type: 'application/pkcs7-mime' });
    fireEvent.change(input, { target: { files: [file] } });
    await waitFor(() => expect(api.post).toHaveBeenCalled());
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('uploads a valid XML file and shows success toast', async () => {
    mockApiGet({ invoices: [] });
    (api.post as jest.Mock).mockResolvedValue({ data: invoice });
    renderTab();
    expect(await screen.findByText(/carica fattura/i)).toBeInTheDocument();
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    const file = new File(['<xml/>'], 'fattura.xml', { type: 'text/xml' });
    Object.defineProperty(file, 'name', { value: 'fattura.xml' });
    fireEvent.change(input, { target: { files: [file] } });
    await waitFor(() => expect(api.post).toHaveBeenCalledWith(
      `/contracts/${uid(1)}/invoices`,
      expect.any(FormData),
      expect.objectContaining({ headers: { 'Content-Type': 'multipart/form-data' } }),
    ));
    expect(toast.success).toHaveBeenCalledWith('Fattura caricata');
  });

  it('says why the backend refused the invoice', async () => {
    mockApiGet({ invoices: [] });
    (api.post as jest.Mock).mockRejectedValue(
      Object.assign(new Error('refused'), { isAxiosError: true, response: { status: 503, data: { message: 'Analisi antivirus non disponibile: riprova tra qualche minuto' } } })
    );
    renderTab();
    expect(await screen.findByText(/carica fattura/i)).toBeInTheDocument();
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(input, { target: { files: [new File(['<xml/>'], 'fattura.xml', { type: 'text/xml' })] } });
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith('Analisi antivirus non disponibile: riprova tra qualche minuto'),
    );
  });

  it('shows error toast when upload fails', async () => {
    mockApiGet({ invoices: [] });
    (api.post as jest.Mock).mockRejectedValue(new Error('upload failed'));
    renderTab();
    expect(await screen.findByText(/carica fattura/i)).toBeInTheDocument();
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    const file = new File(['<xml/>'], 'fattura.xml', { type: 'text/xml' });
    fireEvent.change(input, { target: { files: [file] } });
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith('Caricamento della fattura non riuscito'),
    );
  });

  it('shows a specific toast when the upload is rejected as a duplicate (409)', async () => {
    mockApiGet({ invoices: [] });
    (api.post as jest.Mock).mockRejectedValue({ response: { status: 409, data: { message: 'Questa fattura risulta già caricata' } } });
    renderTab();
    expect(await screen.findByText(/carica fattura/i)).toBeInTheDocument();
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    const file = new File(['<xml/>'], 'fattura.xml', { type: 'text/xml' });
    fireEvent.change(input, { target: { files: [file] } });
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith('Questa fattura è già stata caricata'),
    );
  });

  it('shows uploading state while mutation is pending', async () => {
    mockApiGet({ invoices: [] });
    (api.post as jest.Mock).mockReturnValue(new Promise(() => {}));
    renderTab();
    expect(await screen.findByText(/carica fattura/i)).toBeInTheDocument();
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    const file = new File(['<xml/>'], 'fattura.xml', { type: 'text/xml' });
    fireEvent.change(input, { target: { files: [file] } });
    expect(await screen.findByText(/caricamento\.\.\./i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /caricamento/i })).toBeDisabled();
  });

  // ── delete ─────────────────────────────────────────────────────────────────

  it('calls delete API and shows success toast', async () => {
    mockApiGet({ invoices: [invoice] });
    (api.delete as jest.Mock).mockResolvedValue({});
    renderTab();
    expect(await screen.findByTitle('Elimina fattura')).toBeInTheDocument();
    await userEvent.click(screen.getByTitle('Elimina fattura'));
    await waitFor(() =>
      expect(api.delete).toHaveBeenCalledWith(`/contracts/${uid(1)}/invoices/${uid(1)}`),
    );
    expect(toast.success).toHaveBeenCalledWith('Fattura eliminata');
  });

  it('shows error toast when delete fails', async () => {
    mockApiGet({ invoices: [invoice] });
    (api.delete as jest.Mock).mockRejectedValue(new Error('delete failed'));
    renderTab();
    expect(await screen.findByTitle('Elimina fattura')).toBeInTheDocument();
    await userEvent.click(screen.getByTitle('Elimina fattura'));
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith('Eliminazione della fattura non riuscita'),
    );
  });

  it('delete button is disabled while mutation is pending', async () => {
    mockApiGet({ invoices: [invoice] });
    (api.delete as jest.Mock).mockReturnValue(new Promise(() => {}));
    renderTab();
    expect(await screen.findByTitle('Elimina fattura')).toBeInTheDocument();
    await userEvent.click(screen.getByTitle('Elimina fattura'));
    expect(await screen.findByTitle('Elimina fattura')).toBeDisabled();
  });

  // ── download ───────────────────────────────────────────────────────────────

  it('downloads invoice file when download button is clicked', async () => {
    mockApiGet({ invoices: [invoice], download: new Blob(['<xml/>']) });
    renderTab();
    expect(await screen.findByTitle('Scarica fattura')).toBeInTheDocument();
    await userEvent.click(screen.getByTitle('Scarica fattura'));
    await waitFor(() =>
      expect(api.get).toHaveBeenCalledWith(
        `/contracts/${uid(1)}/invoices/${uid(1)}/download`,
        { responseType: 'blob' },
      ),
    );
    expect(URL.createObjectURL).toHaveBeenCalled();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:mock');
  });

  it('shows error toast when download fails', async () => {
    mockApiGet({ invoices: [invoice], downloadError: new Error('network error') });
    renderTab();
    expect(await screen.findByTitle('Scarica fattura')).toBeInTheDocument();
    await userEvent.click(screen.getByTitle('Scarica fattura'));
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith('Download della fattura non riuscito'),
    );
  });

  // ── stopPropagation on actions cell ───────────────────────────────────────

  it('clicking the actions cell does not open the detail dialog', async () => {
    mockApiGet({ invoices: [invoice] });
    renderTab();
    expect(await screen.findByTitle('Scarica fattura')).toBeInTheDocument();
    // Click the actions <td> directly — propagation should be stopped
    const actionsTd = screen.getByTitle('Scarica fattura').closest('td')!;
    fireEvent.click(actionsTd);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  // ── row click → detail dialog ──────────────────────────────────────────────

  it('shows taxable amount, VAT and what the contract expects in the detail dialog', async () => {
    const full = { ...invoice, taxableAmount: 1000, vatAmount: 220, expectedAmount: 1000 };
    mockApiGet({ invoices: [full], detail: full });
    renderTab();
    await userEvent.click(await screen.findByText('fattura.xml'));
    const dialog = await screen.findByRole('dialog');

    expect(within(dialog).getByText('Imponibile')).toBeInTheDocument();
    expect(within(dialog).getByText('IVA')).toBeInTheDocument();
    expect(within(dialog).getByText('Previsto dal contratto')).toBeInTheDocument();
  });

  it('leaves VAT out of the detail dialog when the XML has only the taxable amount', async () => {
    const noVat = { ...invoice, taxableAmount: 1000, vatAmount: null, expectedAmount: null };
    mockApiGet({ invoices: [noVat], detail: noVat });
    renderTab();
    await userEvent.click(await screen.findByText('fattura.xml'));
    const dialog = await screen.findByRole('dialog');

    expect(within(dialog).getByText('Imponibile')).toBeInTheDocument();
    expect(within(dialog).queryByText('IVA')).not.toBeInTheDocument();
    expect(within(dialog).queryByText('Previsto dal contratto')).not.toBeInTheDocument();
  });

  it('opens detail dialog with full invoice info on row click', async () => {
    mockApiGet({ invoices: [invoice], detail: invoice });
    renderTab();
    expect(await screen.findByText('fattura.xml')).toBeInTheDocument();
    await userEvent.click(screen.getByText('fattura.xml'));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    const dialog = screen.getByRole('dialog');
    // Unique-to-dialog fields (not in the table)
    expect(within(dialog).getByText('IT12345678901')).toBeInTheDocument();
    expect(within(dialog).getByText('TD01')).toBeInTheDocument();
    // Line items table
    expect(within(dialog).getByText('Voci di dettaglio')).toBeInTheDocument();
    expect(within(dialog).getByText('Consulting services')).toBeInTheDocument();
    expect(within(dialog).getByText('HH')).toBeInTheDocument();
    expect(within(dialog).getByText('22%')).toBeInTheDocument();
  });

  it('opens the detail dialog from the invoice number, which is reachable by keyboard', async () => {
    mockApiGet({ invoices: [invoice], detail: invoice });
    renderTab();
    const open = await screen.findByRole('button', { name: 'FT-2024-001' });
    open.focus();
    await userEvent.keyboard('{Enter}');
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });

  it('falls back to the file name when the invoice has no number', async () => {
    mockApiGet({ invoices: [{ ...invoice, invoiceNumber: '' }] });
    renderTab();
    expect(await screen.findByRole('button', { name: 'fattura.xml' })).toBeInTheDocument();
  });

  it('does not render line items section when lineItems is empty', async () => {
    const invoiceNoItems = { ...invoice, lineItems: [] };
    mockApiGet({ invoices: [invoiceNoItems], detail: invoiceNoItems });
    renderTab();
    expect(await screen.findByText('fattura.xml')).toBeInTheDocument();
    await userEvent.click(screen.getByText('fattura.xml'));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.queryByText('Voci di dettaglio')).not.toBeInTheDocument();
  });

  it('shows error toast when row click detail fetch fails', async () => {
    mockApiGet({ invoices: [invoice], detailError: new Error('fetch failed') });
    renderTab();
    expect(await screen.findByText('fattura.xml')).toBeInTheDocument();
    await userEvent.click(screen.getByText('fattura.xml'));
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith('Caricamento dei dettagli della fattura non riuscito'),
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  // ── SEPA: selection state ──────────────────────────────────────────────────

  it('disables the selection checkbox when the supplier IBAN is missing', async () => {
    mockApiGet({ invoices: [invoiceNoIban] });
    renderTab();
    expect(await screen.findByText('no-iban.xml')).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: /seleziona fattura/i })).toBeDisabled();
    expect(screen.getByText('IBAN mancante')).toBeInTheDocument();
  });

  it('disables the selection checkbox and shows "Pagata" once the invoice is already batched', async () => {
    mockApiGet({ invoices: [invoicePaid] });
    renderTab();
    expect(await screen.findByText('pagata.xml')).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: /seleziona fattura/i })).toBeDisabled();
    expect(screen.getByText('Pagata')).toBeInTheDocument();
  });

  it('does not offer a RiBa invoice for SEPA: the supplier collects it, a transfer would pay it twice', async () => {
    mockApiGet({ invoices: [{ ...invoice, paymentMethod: 'MP12', paymentDueDate: '2026-11-30' }] });
    renderTab();
    expect(await screen.findByText('RiBa: incassa il fornitore')).toBeInTheDocument();
    expect(screen.getByText(/nessun bonifico da fare · scadenza 30\/11\/2026/i)).toBeInTheDocument();
    expect(screen.queryByText('Pronta per SEPA')).not.toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: /seleziona fattura/i })).toBeDisabled();
  });

  it('says a direct debit without a due date is collected by the supplier, with no date', async () => {
    mockApiGet({ invoices: [{ ...invoice, paymentMethod: 'MP19', paymentDueDate: null }] });
    renderTab();
    expect(await screen.findByText(/^Nessun bonifico da fare\.$/)).toBeInTheDocument();
  });

  it('says an invoice paid by card is paid outside BCM', async () => {
    mockApiGet({ invoices: [{ ...invoice, paymentMethod: 'MP08' }] });
    renderTab();
    expect(await screen.findByText('Si paga fuori da BCM (carta di pagamento)')).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: /seleziona fattura/i })).toBeDisabled();
  });

  it('says when the invoice gives no IBAN at all, next to the verified one', async () => {
    mockApiGet({ invoices: [{ ...invoice, ibanChanged: true, supplierIban: null }] });
    render(<InvoicesTab contractId={uid(1)} isAdmin supplier={{ id: uid(70), name: 'Ferri', verifiedIban: 'IT...8400' }} />,
      { wrapper: createWrapper() });

    expect(await screen.findByText('IBAN cambiato: da verificare')).toBeInTheDocument();
    expect(screen.getByText('IT...8400')).toBeInTheDocument();
    expect(screen.getByText('—')).toBeInTheDocument();
  });

  it('without the supplier at hand, treats a flagged invoice as invoices that disagree', async () => {
    mockApiGet({ invoices: [{ ...invoice, ibanChanged: true }] });
    renderTab();
    expect(await screen.findByText('IBAN diversi: da verificare')).toBeInTheDocument();
    expect(screen.getByText('nessuno')).toBeInTheDocument();
  });

  it('with no verified IBAN, says the invoices disagree and still blocks the payment', async () => {
    mockApiGet({ invoices: [{ ...invoice, ibanChanged: true }] });
    renderTab(true, { id: uid(70), name: 'Ferri', verifiedIban: null });
    expect(await screen.findByText('IBAN diversi: da verificare')).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: /seleziona fattura/i })).toBeDisabled();

    await userEvent.click(screen.getByRole('button', { name: 'Verifica IBAN' }));
    const dialog = await screen.findByRole('dialog', { name: 'IBAN diversi nelle fatture: come verificarlo' });
    expect(dialog).toHaveTextContent('nessuno è ancora verificato');
    expect(dialog).toHaveTextContent(/Quando sai qual è il conto giusto, salvalo come IBAN verificato/);
  });

  it('blocks an invoice whose IBAN differs from the verified one instead of calling it ready', async () => {
    mockApiGet({ invoices: [{ ...invoice, ibanChanged: true }] });
    renderTab(true, { id: uid(70), name: 'Ferri', verifiedIban: 'IT...8400' });
    expect(await screen.findByText('IBAN cambiato: da verificare')).toBeInTheDocument();
    expect(screen.queryByText('Pronta per SEPA')).not.toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: /seleziona fattura/i })).toBeDisabled();

    // The button opens what to do, in order (IbanCheckDialog).
    await userEvent.click(screen.getByRole('button', { name: 'Verifica IBAN' }));
    expect(await screen.findByRole('dialog', { name: 'IBAN cambiato: come verificarlo' })).toBeInTheDocument();
    expect(screen.getByText(/numero che conosci già/)).toBeInTheDocument();

    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('allows selecting an eligible invoice and shows the generate button with the count', async () => {
    mockApiGet({ invoices: [invoice] });
    renderTab();
    expect(await screen.findByText('Pronta per SEPA')).toBeInTheDocument();
    const checkbox = screen.getByRole('checkbox', { name: /seleziona fattura/i });
    expect(checkbox).not.toBeDisabled();
    await userEvent.click(checkbox);
    expect(screen.getByRole('button', { name: /genera pagamento sepa \(1\)/i })).toBeInTheDocument();
  });

  it('deselects an invoice and hides the generate button again', async () => {
    mockApiGet({ invoices: [invoice] });
    renderTab();
    expect(await screen.findByText('Pronta per SEPA')).toBeInTheDocument();
    const checkbox = screen.getByRole('checkbox', { name: /seleziona fattura/i });
    await userEvent.click(checkbox);
    expect(screen.getByRole('button', { name: /genera pagamento sepa/i })).toBeInTheDocument();
    await userEvent.click(checkbox);
    expect(screen.queryByRole('button', { name: /genera pagamento sepa/i })).not.toBeInTheDocument();
  });

  it('clears the chosen file at once, so the same file can be chosen again after a failure', async () => {
    mockApiGet({ invoices: [] });
    (api.post as jest.Mock).mockRejectedValue(new Error('upload failed'));
    renderTab();
    expect(await screen.findByText(/carica fattura/i)).toBeInTheDocument();
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    Object.defineProperty(input, 'value', { value: 'C:\fakepath\fattura.xml', writable: true, configurable: true });
    fireEvent.change(input, { target: { files: [new File(['<xml/>'], 'fattura.xml', { type: 'text/xml' })] } });
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(input.value).toBe('');
  });

  // ── SEPA: generate payment ─────────────────────────────────────────────────

  it('generates a SEPA payment for the selected invoice and triggers a download', async () => {
    mockApiGet({ invoices: [invoice] });
    (api.post as jest.Mock).mockResolvedValue({ data: new Blob(['<Document/>']) });
    renderTab();
    expect(await screen.findByText('Pronta per SEPA')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('checkbox', { name: /seleziona fattura/i }));
    await userEvent.click(screen.getByRole('button', { name: /genera pagamento sepa/i }));
    const today = new Date().toISOString().slice(0, 10);
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(
        `/contracts/${uid(1)}/sepa-payments`,
        { invoiceIds: [uid(1)], executionDate: today },
        expect.objectContaining({ responseType: 'blob' }),
      ),
    );
    expect(toast.success).toHaveBeenCalledWith('Pagamento SEPA generato');
  });

  it('saves the SEPA file under the name the server gave it', async () => {
    const names: string[] = [];
    const click = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      names.push(this.download);
    });
    mockApiGet({ invoices: [invoice] });
    (api.post as jest.Mock).mockResolvedValue({
      data: new Blob(['<Document/>']),
      headers: { 'content-disposition': 'attachment; filename="sepa-ACME-2026-01-2026-12-07.xml"' },
    });
    renderTab();
    expect(await screen.findByText('Pronta per SEPA')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('checkbox', { name: /seleziona fattura/i }));
    await userEvent.click(screen.getByRole('button', { name: /genera pagamento sepa/i }));
    await waitFor(() => expect(names).toEqual(['sepa-ACME-2026-01-2026-12-07.xml']));
    click.mockRestore();
  });

  it('falls back to a name with the contract id when the server sends none', async () => {
    const names: string[] = [];
    const click = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      names.push(this.download);
    });
    mockApiGet({ invoices: [invoice] });
    (api.post as jest.Mock).mockResolvedValue({ data: new Blob(['<Document/>']) });
    renderTab();
    expect(await screen.findByText('Pronta per SEPA')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('checkbox', { name: /seleziona fattura/i }));
    await userEvent.click(screen.getByRole('button', { name: /genera pagamento sepa/i }));
    await waitFor(() => expect(names).toEqual([`sepa-${uid(1)}.xml`]));
    click.mockRestore();
  });

  it('asks for the paying account the first time, saves it, then generates the payment', async () => {
    mockApiGet({ invoices: [invoice], organization: { id: uid(50), name: 'Acme', iban: null, bic: null } });
    (api.put as jest.Mock).mockResolvedValue({ data: { id: uid(50), name: 'Acme', iban: 'IT60...3456', bic: null } });
    (api.post as jest.Mock).mockResolvedValue({ data: new Blob(['<Document/>']) });
    renderTab();
    expect(await screen.findByText('Pronta per SEPA')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('checkbox', { name: /seleziona fattura/i }));

    const field = await screen.findByLabelText(/da quale conto paghi/i);
    const generate = screen.getByRole('button', { name: /genera pagamento sepa/i });
    expect(generate).toBeDisabled();
    await userEvent.type(field, 'it60 x054 2811 1010 0000 0123 456');
    await userEvent.click(generate);

    await waitFor(() => expect(api.put).toHaveBeenCalledWith('/organizations/me', { iban: 'IT60X0542811101000000123456' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledWith(
      `/contracts/${uid(1)}/sepa-payments`, expect.objectContaining({ invoiceIds: [uid(1)] }), expect.anything(),
    ));
  });

  it('says what is wrong with a mistyped paying account, and sends nothing', async () => {
    mockApiGet({ invoices: [invoice], organization: { id: uid(50), name: 'Acme', iban: null, bic: null } });
    renderTab();
    expect(await screen.findByText('Pronta per SEPA')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('checkbox', { name: /seleziona fattura/i }));
    await userEvent.type(await screen.findByLabelText(/da quale conto paghi/i), '12345');
    await userEvent.click(screen.getByRole('button', { name: /genera pagamento sepa/i }));

    expect(await screen.findByText(/scrivi un iban valido/i)).toBeInTheDocument();
    expect(api.put).not.toHaveBeenCalled();
    expect(api.post).not.toHaveBeenCalled();
  });

  it('shows the account it pays from, with a way to change it, once it is set', async () => {
    mockApiGet({ invoices: [invoice], organization: { id: uid(50), name: 'Acme', iban: 'IT60...3456', bic: null } });
    renderTab();
    expect(await screen.findByText('Pronta per SEPA')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('checkbox', { name: /seleziona fattura/i }));

    expect(await screen.findByText('IT60...3456')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Cambia' })).toHaveAttribute('href', '/organization#conto-bonifici');
    expect(screen.queryByLabelText(/da quale conto paghi/i)).not.toBeInTheDocument();
  });

  it('tells a responsabile who can set the missing paying account', async () => {
    mockApiGet({ invoices: [invoice] });
    const { AxiosError } = jest.requireActual('axios');
    const refused = new AxiosError('Bad Request', '400', undefined, undefined, {
      status: 400, data: { message: "L'organizzazione non ha un IBAN configurato per i pagamenti SEPA" },
    });
    (api.post as jest.Mock).mockRejectedValue(refused);
    renderTab(false);
    expect(await screen.findByText('Pronta per SEPA')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('checkbox', { name: /seleziona fattura/i }));
    await userEvent.click(screen.getByRole('button', { name: /genera pagamento sepa/i }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/chiedi a un amministratore/i)));
  });

  it('sends a custom execution date when the user changes it', async () => {
    mockApiGet({ invoices: [invoice] });
    (api.post as jest.Mock).mockResolvedValue({ data: new Blob(['<Document/>']) });
    renderTab();
    expect(await screen.findByText('Pronta per SEPA')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('checkbox', { name: /seleziona fattura/i }));

    const dateInput = screen.getByLabelText(/data esecuzione/i);
    await userEvent.clear(dateInput);
    await userEvent.type(dateInput, '2030-01-15');

    await userEvent.click(screen.getByRole('button', { name: /genera pagamento sepa/i }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(
        `/contracts/${uid(1)}/sepa-payments`,
        { invoiceIds: [uid(1)], executionDate: '2030-01-15' },
        expect.objectContaining({ responseType: 'blob' }),
      ),
    );
  });

  it('disables the generate button when the execution date is cleared', async () => {
    mockApiGet({ invoices: [invoice] });
    renderTab();
    expect(await screen.findByText('Pronta per SEPA')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('checkbox', { name: /seleziona fattura/i }));

    const dateInput = screen.getByLabelText(/data esecuzione/i);
    await userEvent.clear(dateInput);

    expect(screen.getByRole('button', { name: /genera pagamento sepa/i })).toBeDisabled();
  });

  it('shows error toast when SEPA generation fails', async () => {
    mockApiGet({ invoices: [invoice] });
    (api.post as jest.Mock).mockRejectedValue(new Error('generation failed'));
    renderTab();
    expect(await screen.findByText('Pronta per SEPA')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('checkbox', { name: /seleziona fattura/i }));
    await userEvent.click(screen.getByRole('button', { name: /genera pagamento sepa/i }));
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith('Generazione del pagamento SEPA non riuscita'),
    );
  });

  it('shows a spinner on the generate button while SEPA generation is pending', async () => {
    mockApiGet({ invoices: [invoice] });
    (api.post as jest.Mock).mockReturnValue(new Promise(() => {}));
    renderTab();
    expect(await screen.findByText('Pronta per SEPA')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('checkbox', { name: /seleziona fattura/i }));
    const generateButton = screen.getByRole('button', { name: /genera pagamento sepa/i });
    await userEvent.click(generateButton);
    await waitFor(() => expect(generateButton).toBeDisabled());
    expect(generateButton.querySelector('.animate-spin')).toBeInTheDocument();
  });

  // ── SEPA: payment details dialog ──────────────────────────────────────────

  it('opens the payment details dialog and saves a new IBAN', async () => {
    mockApiGet({ invoices: [invoiceNoIban] });
    (api.patch as jest.Mock).mockResolvedValue({ data: { ...invoiceNoIban, supplierIban: 'IT60X0542811101000000123456' } });
    renderTab();
    expect(await screen.findByText('IBAN mancante')).toBeInTheDocument();
    await userEvent.click(screen.getByText('IBAN mancante'));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();

    const ibanField = screen.getByLabelText(/IBAN \*/i);
    await userEvent.type(ibanField, 'IT60X0542811101000000123456');
    await userEvent.click(screen.getByRole('button', { name: /^salva$/i }));

    await waitFor(() =>
      expect(api.patch).toHaveBeenCalledWith(
        `/contracts/${uid(1)}/invoices/${uid(4)}/payment-details`,
        expect.objectContaining({ supplierIban: 'IT60X0542811101000000123456' }),
      ),
    );
    expect(toast.success).toHaveBeenCalledWith('Dati di pagamento aggiornati');
  });

  it('shows a validation error when saving payment details without an IBAN', async () => {
    mockApiGet({ invoices: [invoiceNoIban] });
    renderTab();
    expect(await screen.findByText('IBAN mancante')).toBeInTheDocument();
    await userEvent.click(screen.getByText('IBAN mancante'));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /^salva$/i }));

    expect(toast.error).toHaveBeenCalledWith("L'IBAN è obbligatorio");
    expect(api.patch).not.toHaveBeenCalled();
  });

  it('opens the payment details dialog showing the masked current IBAN/BIC, with blank inputs for a new value, and updates the BIC and due date', async () => {
    mockApiGet({ invoices: [invoice] });
    (api.patch as jest.Mock).mockResolvedValue({ data: invoice });
    renderTab();
    expect(await screen.findByTitle('Modifica dati di pagamento')).toBeInTheDocument();
    await userEvent.click(screen.getByTitle('Modifica dati di pagamento'));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();

    // Current (masked) values are shown as read-only text, not in the inputs.
    expect(screen.getByText(invoice.supplierIban as string)).toBeInTheDocument();
    expect(screen.getByText(invoice.supplierBic as string)).toBeInTheDocument();
    expect(screen.getByLabelText(/Nuovo IBAN/i)).toHaveValue('');
    expect(screen.getByLabelText(/Nuovo BIC \/ SWIFT/i)).toHaveValue('');
    expect(screen.getByLabelText(/Scadenza pagamento/i)).toHaveValue('2024-04-01');

    await userEvent.type(screen.getByLabelText(/Nuovo BIC \/ SWIFT/i), 'BCITITMM');
    const dueDateField = screen.getByLabelText(/Scadenza pagamento/i);
    fireEvent.change(dueDateField, { target: { value: '2024-05-01' } });

    await userEvent.click(screen.getByRole('button', { name: /^salva$/i }));

    await waitFor(() =>
      expect(api.patch).toHaveBeenCalledWith(
        `/contracts/${uid(1)}/invoices/${uid(1)}/payment-details`,
        expect.objectContaining({ supplierIban: undefined, supplierBic: 'BCITITMM', paymentDueDate: '2024-05-01' }),
      ),
    );
  });

  it('shows an error toast when saving payment details fails', async () => {
    mockApiGet({ invoices: [invoiceNoIban] });
    (api.patch as jest.Mock).mockRejectedValue(new Error('save failed'));
    renderTab();
    expect(await screen.findByText('IBAN mancante')).toBeInTheDocument();
    await userEvent.click(screen.getByText('IBAN mancante'));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText(/IBAN \*/i), 'IT60X0542811101000000123456');
    await userEvent.click(screen.getByRole('button', { name: /^salva$/i }));

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith('Aggiornamento dei dati di pagamento non riuscito'),
    );
  });

  it('closes the payment details dialog when cancelled', async () => {
    mockApiGet({ invoices: [invoiceNoIban] });
    renderTab();
    expect(await screen.findByText('IBAN mancante')).toBeInTheDocument();
    await userEvent.click(screen.getByText('IBAN mancante'));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /^annulla$/i }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('closes the payment details dialog on escape', async () => {
    mockApiGet({ invoices: [invoiceNoIban] });
    renderTab();
    expect(await screen.findByText('IBAN mancante')).toBeInTheDocument();
    await userEvent.click(screen.getByText('IBAN mancante'));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();

    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('prefills an empty due date field when the invoice has none, and saves with a null due date', async () => {
    mockApiGet({ invoices: [invoiceNoPaymentDetails] });
    (api.patch as jest.Mock).mockResolvedValue({ data: invoiceNoPaymentDetails });
    renderTab();
    expect(await screen.findByText('IBAN mancante')).toBeInTheDocument();
    await userEvent.click(screen.getByText('IBAN mancante'));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();

    expect(screen.getByLabelText(/Scadenza pagamento/i)).toHaveValue('');

    await userEvent.type(screen.getByLabelText(/IBAN \*/i), 'IT60X0542811101000000123456');
    await userEvent.click(screen.getByRole('button', { name: /^salva$/i }));

    await waitFor(() =>
      expect(api.patch).toHaveBeenCalledWith(
        `/contracts/${uid(1)}/invoices/${uid(6)}/payment-details`,
        expect.objectContaining({ supplierBic: undefined, paymentDueDate: null }),
      ),
    );
  });

  it('shows a "Salvataggio..." label on the save button while the payment details mutation is pending', async () => {
    mockApiGet({ invoices: [invoiceNoIban] });
    (api.patch as jest.Mock).mockReturnValue(new Promise(() => {}));
    renderTab();
    expect(await screen.findByText('IBAN mancante')).toBeInTheDocument();
    await userEvent.click(screen.getByText('IBAN mancante'));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText(/IBAN \*/i), 'IT60X0542811101000000123456');
    await userEvent.click(screen.getByRole('button', { name: /^salva$/i }));

    expect(await screen.findByRole('button', { name: /salvataggio/i })).toBeDisabled();
  });

  // ── SEPA: payment history ──────────────────────────────────────────────────

  it('renders the SEPA payment history and re-downloads a generated file', async () => {
    mockApiGet({ invoices: [invoice], sepaPayments: [sepaBatch] });
    renderTab();
    expect(await screen.findByText('Pagamenti SEPA generati')).toBeInTheDocument();
    expect(screen.getByText('sepa-1-2024-04-05.xml')).toBeInTheDocument();

    await userEvent.click(screen.getByTitle('Scarica di nuovo'));
    await waitFor(() =>
      expect(api.get).toHaveBeenCalledWith(
        `/contracts/${uid(1)}/sepa-payments/${uid(99)}/download`,
        { responseType: 'blob' },
      ),
    );
  });

  it('does not render the SEPA payment history section when there are no batches yet', async () => {
    mockApiGet({ invoices: [invoice], sepaPayments: [] });
    renderTab();
    expect(await screen.findByText('fattura.xml')).toBeInTheDocument();
    expect(screen.queryByText('Pagamenti SEPA generati')).not.toBeInTheDocument();
  });

  it('shows an error toast when re-downloading a generated SEPA payment fails', async () => {
    (api.get as jest.Mock).mockImplementation((url: string) => {
      if (url.includes('/sepa-payments') && url.endsWith('/download')) {
        return Promise.reject(new Error('network error'));
      }
      if (url.includes('/sepa-payments')) return Promise.resolve({ data: [sepaBatch] });
      if (url.endsWith('/invoices')) return Promise.resolve({ data: [invoice] });
      return Promise.reject(new Error(`Unhandled GET ${url} in test mock`));
    });
    renderTab();
    expect(await screen.findByText('Pagamenti SEPA generati')).toBeInTheDocument();

    await userEvent.click(screen.getByTitle('Scarica di nuovo'));
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith('Download del pagamento SEPA non riuscito'),
    );
  });

  // ── invoice matching ───────────────────────────────────────────────────────

  it('shows "N/D" for an unmatched invoice with no confirm/reject buttons', async () => {
    mockApiGet({ invoices: [invoice] });
    renderTab();
    expect(await screen.findByText('N/D')).toBeInTheDocument();
    expect(screen.queryByTitle('Conferma abbinamento')).not.toBeInTheDocument();
  });

  it('shows the suggested match with its confidence percentage and admin actions', async () => {
    mockApiGet({ invoices: [invoiceSuggested] });
    renderTab(true);
    expect(await screen.findByText('Suggerito · 84%')).toBeInTheDocument();
    expect(screen.getByTitle('Conferma abbinamento')).toBeInTheDocument();
    expect(screen.getByTitle('Rifiuta abbinamento')).toBeInTheDocument();
  });

  it("lets the contract's responsabile confirm or reject a suggested match too: they know the supplier", async () => {
    mockApiGet({ invoices: [invoiceSuggested] });
    renderTab(false);
    expect(await screen.findByText('Suggerito · 84%')).toBeInTheDocument();
    expect(screen.getByTitle('Conferma abbinamento')).toBeInTheDocument();
    expect(screen.getByTitle('Rifiuta abbinamento')).toBeInTheDocument();
  });

  it('shows "Verificata" for a confirmed match', async () => {
    mockApiGet({ invoices: [invoiceConfirmed] });
    renderTab();
    expect(await screen.findByText('Verificata')).toBeInTheDocument();
  });

  it('shows "Rifiutata" for a rejected match', async () => {
    mockApiGet({ invoices: [invoiceRejected] });
    renderTab();
    expect(await screen.findByText('Rifiutata')).toBeInTheDocument();
  });

  it('shows a mismatch warning when the supplier does not correspond to the counterparty', async () => {
    mockApiGet({ invoices: [invoiceMismatch] });
    renderTab();
    expect(await screen.findByText('Fornitore non corrisponde')).toBeInTheDocument();
  });

  it('falls back to the "N/D" badge for an unrecognized matchStatus value', async () => {
    const invoiceUnknownStatus = { ...invoice, id: uid(11), fileName: 'stato-sconosciuto.xml', matchStatus: 'SOME_FUTURE_STATUS' };
    mockApiGet({ invoices: [invoiceUnknownStatus] });
    renderTab();
    expect(await screen.findByText('N/D')).toBeInTheDocument();
  });

  it('confirms a suggested match and shows a success toast', async () => {
    mockApiGet({ invoices: [invoiceSuggested] });
    (api.post as jest.Mock).mockResolvedValue({ data: { ...invoiceSuggested, matchStatus: 'CONFIRMED' } });
    renderTab();
    expect(await screen.findByTitle('Conferma abbinamento')).toBeInTheDocument();
    await userEvent.click(screen.getByTitle('Conferma abbinamento'));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(`/contracts/${uid(1)}/invoices/${uid(7)}/match/confirm`, {}),
    );
    expect(toast.success).toHaveBeenCalledWith('Abbinamento confermato');
  });

  it('shows an error toast when confirming a match fails', async () => {
    mockApiGet({ invoices: [invoiceSuggested] });
    (api.post as jest.Mock).mockRejectedValue(new Error('confirm failed'));
    renderTab();
    expect(await screen.findByTitle('Conferma abbinamento')).toBeInTheDocument();
    await userEvent.click(screen.getByTitle('Conferma abbinamento'));
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("Conferma dell'abbinamento non riuscita"),
    );
  });

  it('rejects a suggested match and shows a success toast', async () => {
    mockApiGet({ invoices: [invoiceSuggested] });
    (api.post as jest.Mock).mockResolvedValue({ data: { ...invoiceSuggested, matchStatus: 'REJECTED' } });
    renderTab();
    expect(await screen.findByTitle('Rifiuta abbinamento')).toBeInTheDocument();
    await userEvent.click(screen.getByTitle('Rifiuta abbinamento'));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(`/contracts/${uid(1)}/invoices/${uid(7)}/match/reject`),
    );
    expect(toast.success).toHaveBeenCalledWith('Abbinamento rifiutato');
  });

  it('shows an error toast when rejecting a match fails', async () => {
    mockApiGet({ invoices: [invoiceSuggested] });
    (api.post as jest.Mock).mockRejectedValue(new Error('reject failed'));
    renderTab();
    expect(await screen.findByTitle('Rifiuta abbinamento')).toBeInTheDocument();
    await userEvent.click(screen.getByTitle('Rifiuta abbinamento'));
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("Rifiuto dell'abbinamento non riuscito"),
    );
  });

  it('clicking the matching cell does not open the detail dialog', async () => {
    mockApiGet({ invoices: [invoiceSuggested] });
    renderTab();
    const badge = await screen.findByText('Suggerito · 84%');
    fireEvent.click(badge.closest('td')!);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
