import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createWrapper } from '../mocks/wrapper';

jest.mock('@/services/invoiceBatch.service', () => ({ invoiceBatchService: { upload: jest.fn() } }));

import { invoiceBatchService, type InvoiceBatchItem } from '@/services/invoiceBatch.service';
import { InvoiceBatchDialog, groupReport, summaryLine } from '@/components/invoices/InvoiceBatchDialog';

const item = (over: Partial<InvoiceBatchItem>): InvoiceBatchItem => ({
  fileName: 'f.xml', status: 'ASSIGNED', message: null, supplierName: 'Nuvola Cloud', supplierVatNumber: 'IT07824150960',
  invoiceNumber: 'FT-1', invoiceDate: '2026-11-20', taxableAmount: 100, contractId: 'c1', contractNumber: 'NUV-1',
  counterpartyId: 'cp1', ibanChanged: false, ...over,
});

const pick = (files: File[]) => {
  const input = document.querySelector('input[type="file"]') as HTMLInputElement;
  fireEvent.change(input, { target: { files } });
};

beforeEach(() => jest.clearAllMocks());

describe('InvoiceBatchDialog', () => {
  it('takes the ZIP and the invoices, says which files are not invoices, and sends only the right ones', async () => {
    (invoiceBatchService.upload as jest.Mock).mockResolvedValue([item({})]);
    render(<InvoiceBatchDialog open onOpenChange={jest.fn()} />, { wrapper: createWrapper() });

    expect(document.querySelector('input[type="file"]')).toHaveAttribute('accept', '.zip,.xml,.p7m');
    const zip = new File(['PK'], 'fatture-novembre.zip');
    pick([zip, new File(['x'], 'contratto.pdf')]);

    expect(screen.getByRole('alert')).toHaveTextContent('Non sono fatture: contratto.pdf');
    expect(screen.getByText('1 file scelto: fatture-novembre.zip')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Carica' }));

    await waitFor(() => expect(invoiceBatchService.upload).toHaveBeenCalledWith([zip]));
  });

  it('reports what went where: IBAN warnings first, what to fix with its reason and link, then the rest', async () => {
    (invoiceBatchService.upload as jest.Mock).mockResolvedValue([
      item({ fileName: 'a.xml' }),
      item({ fileName: 'b.xml', supplierName: 'Ferri', ibanChanged: true, contractId: 'c2', contractNumber: 'FER-1' }),
      item({ fileName: 'c.xml', status: 'AMBIGUOUS', supplierName: 'Rossi', message: 'Più contratti con Rossi: caricala nel contratto giusto', contractId: null, contractNumber: null, counterpartyId: 'cp9' }),
      item({ fileName: 'd.xml', status: 'DUPLICATE', message: 'Già caricata' }),
    ]);
    render(<InvoiceBatchDialog open onOpenChange={jest.fn()} />, { wrapper: createWrapper() });
    pick([new File(['x'], 'tante.zip')]);
    await userEvent.click(screen.getByRole('button', { name: 'Carica' }));

    expect(await screen.findByText('2 caricate, 1 era già presente, 1 da sistemare.')).toBeInTheDocument();
    const iban = screen.getByRole('region', { name: 'IBAN cambiato: verifica prima di pagare' });
    expect(iban).toHaveTextContent('Ferri');
    expect(screen.getByRole('link', { name: 'Apri FER-1' })).toHaveAttribute('href', '/contracts/c2?tab=invoices');
    const toFix = screen.getByRole('region', { name: 'Da sistemare' });
    expect(toFix).toHaveTextContent('Più contratti con Rossi');
    expect(screen.getByRole('link', { name: 'Apri il fornitore' })).toHaveAttribute('href', '/counterparties/cp9');
    expect(screen.getByRole('region', { name: 'Già caricate, saltate' })).toHaveTextContent('Nuvola Cloud');
  });

  it("says the server's reason when the whole batch is refused", async () => {
    const { AxiosError } = jest.requireActual('axios');
    (invoiceBatchService.upload as jest.Mock).mockRejectedValue(new AxiosError('Bad Request', '400', undefined, undefined,
      { status: 400, data: { message: 'Troppe fatture in una volta: al massimo 100' } } as never));
    render(<InvoiceBatchDialog open onOpenChange={jest.fn()} />, { wrapper: createWrapper() });
    pick([new File(['x'], 'enorme.zip')]);
    await userEvent.click(screen.getByRole('button', { name: 'Carica' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Troppe fatture in una volta: al massimo 100');
  });
});

describe('InvoiceBatchDialog, more ways in and out', () => {
  const zone = () => screen.getByText('Trascina qui le fatture, o scegli i file').closest('label')!;

  it('takes files dropped on the area, and counts several', () => {
    render(<InvoiceBatchDialog open onOpenChange={jest.fn()} />, { wrapper: createWrapper() });

    fireEvent.dragOver(zone());
    expect(zone().className).toContain('border-primary');
    fireEvent.dragLeave(zone());
    expect(zone().className).not.toContain('bg-primary/5');

    fireEvent.drop(zone(), { dataTransfer: { files: [new File(['x'], 'a.xml'), new File(['x'], 'b.p7m')] } });

    expect(screen.getByText('2 file scelti')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Carica' })).toBeEnabled();
  });

  it('ignores a pick with no files', () => {
    render(<InvoiceBatchDialog open onOpenChange={jest.fn()} />, { wrapper: createWrapper() });
    fireEvent.change(document.querySelector('input[type="file"]') as HTMLInputElement, { target: { files: null } });
    expect(screen.getByRole('button', { name: 'Carica' })).toBeDisabled();
  });

  it('"Carica altre" starts again from an empty choice, "Fatto" closes', async () => {
    (invoiceBatchService.upload as jest.Mock).mockResolvedValue([item({ fileName: 'a.xml' })]);
    const onOpenChange = jest.fn();
    render(<InvoiceBatchDialog open onOpenChange={onOpenChange} />, { wrapper: createWrapper() });
    pick([new File(['x'], 'a.xml')]);
    await userEvent.click(screen.getByRole('button', { name: 'Carica' }));

    expect(await screen.findByText('La fattura è nel suo contratto.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Carica altre' }));
    expect(screen.getByRole('button', { name: 'Carica' })).toBeDisabled();
    expect(screen.queryByText(/file scelt/)).not.toBeInTheDocument();

    pick([new File(['x'], 'a.xml')]);
    await userEvent.click(screen.getByRole('button', { name: 'Carica' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Fatto' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('cannot be closed while the invoices are being sent', async () => {
    let finish!: (items: InvoiceBatchItem[]) => void;
    (invoiceBatchService.upload as jest.Mock).mockReturnValue(new Promise((resolve) => { finish = resolve; }));
    const onOpenChange = jest.fn();
    render(<InvoiceBatchDialog open onOpenChange={onOpenChange} />, { wrapper: createWrapper() });
    pick([new File(['x'], 'a.xml')]);
    await userEvent.click(screen.getByRole('button', { name: 'Carica' }));

    expect(await screen.findByText('Carico e abbino…')).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(onOpenChange).not.toHaveBeenCalled();

    finish([item({})]);
    expect(await screen.findByText('La fattura è nel suo contratto.')).toBeInTheDocument();
  });

  it('"Annulla" closes and forgets the choice', async () => {
    const onOpenChange = jest.fn();
    render(<InvoiceBatchDialog open onOpenChange={onOpenChange} />, { wrapper: createWrapper() });
    pick([new File(['x'], 'a.xml'), new File(['x'], 'nota.txt')]);

    await userEvent.click(screen.getByRole('button', { name: 'Annulla' }));

    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.queryByText(/file scelt/)).not.toBeInTheDocument();
  });

  it('sends a supplier BCM does not know yet to the list to add it', async () => {
    (invoiceBatchService.upload as jest.Mock).mockResolvedValue([
      item({ status: 'NO_CONTRACT', counterpartyId: null, contractId: null, invoiceNumber: null, taxableAmount: null, supplierName: null, fileName: 'x.xml' }),
    ]);
    render(<InvoiceBatchDialog open onOpenChange={jest.fn()} />, { wrapper: createWrapper() });
    pick([new File(['x'], 'x.xml')]);
    await userEvent.click(screen.getByRole('button', { name: 'Carica' }));

    expect(await screen.findByRole('link', { name: 'Aggiungi il fornitore' })).toHaveAttribute('href', '/counterparties');
    expect(screen.getByRole('region', { name: 'Da sistemare' })).toHaveTextContent('x.xml');
  });
});

describe('summaryLine', () => {
  it('words the outcome for one, all, and a mix', () => {
    const one = groupReport([item({})]);
    expect(summaryLine(one, 1)).toBe('La fattura è nel suo contratto.');
    expect(summaryLine(groupReport([item({}), item({ ibanChanged: true })]), 2)).toBe('Tutte le 2 fatture sono nel loro contratto.');
    expect(summaryLine(groupReport([item({}), item({ status: 'DUPLICATE' }), item({ status: 'DUPLICATE' })]), 3))
      .toBe('1 caricata, 2 erano già presenti.');
    expect(summaryLine(groupReport([item({ status: 'REFUSED' })]), 1)).toBe('0 caricate, 1 da sistemare.');
  });
});

describe('groupReport', () => {
  it('puts every line in exactly one group', () => {
    const report = groupReport([
      item({}), item({ ibanChanged: true }), item({ status: 'DUPLICATE' }),
      item({ status: 'NO_CONTRACT' }), item({ status: 'UNREADABLE' }), item({ status: 'REFUSED' }),
    ]);
    expect([report.assigned.length, report.ibanChanged.length, report.duplicates.length, report.toFix.length]).toEqual([1, 1, 1, 3]);
  });
});
