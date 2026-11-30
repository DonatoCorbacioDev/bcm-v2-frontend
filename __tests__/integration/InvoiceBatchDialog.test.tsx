import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createWrapper } from '../mocks/wrapper';

jest.mock('@/services/invoiceBatch.service', () => ({ invoiceBatchService: { upload: jest.fn() } }));

import { invoiceBatchService, type InvoiceBatchItem } from '@/services/invoiceBatch.service';
import { InvoiceBatchDialog, groupReport } from '@/components/invoices/InvoiceBatchDialog';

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

describe('groupReport', () => {
  it('puts every line in exactly one group', () => {
    const report = groupReport([
      item({}), item({ ibanChanged: true }), item({ status: 'DUPLICATE' }),
      item({ status: 'NO_CONTRACT' }), item({ status: 'UNREADABLE' }), item({ status: 'REFUSED' }),
    ]);
    expect([report.assigned.length, report.ibanChanged.length, report.duplicates.length, report.toFix.length]).toEqual([1, 1, 1, 3]);
  });
});
