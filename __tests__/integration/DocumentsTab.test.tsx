import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createWrapper } from '../mocks/wrapper';

jest.mock('sonner', () => ({ toast: { success: jest.fn(), error: jest.fn() } }));

// The AI actions are hidden by default (see DocumentsTabAiHidden.test); switched
// on here so they keep working for when they come back.
jest.mock('@/lib/featureFlags', () => ({ SHOW_EXPERIMENTAL_AI: true, SHOW_TERMS_READING: true }));

jest.mock('@/lib/api', () => ({
  __esModule: true,
  default: {
    get:    jest.fn(),
    post:   jest.fn(),
    delete: jest.fn(),
    interceptors: { request: { use: jest.fn() }, response: { use: jest.fn() } },
    defaults: { headers: { common: {} } },
  },
}));

import api from '@/lib/api';
import { toast } from 'sonner';
import DocumentsTab from '@/components/contracts/DocumentsTab';
import { uid } from "../mocks/ids";

const doc = {
  id: uid(1), contractId: uid(1), fileName: 'contract.pdf',
  fileSize: 1500000, contentType: 'application/pdf',
  uploadedAt: '2024-03-15T10:00:00Z', downloadUrl: '',
};

const smallDoc  = { ...doc, id: uid(2), fileName: 'tiny.pdf',   fileSize: 512 };
const mediumDoc = { ...doc, id: uid(3), fileName: 'medium.pdf', fileSize: 102400 };

const versionedDoc = {
  ...doc, id: uid(4), fileName: 'contract-v2.pdf',
  versionGroupId: uid(4), versionNumber: 2, versionCount: 2,
};

const analysis = {
  documentId: uid(1), rawText: 'Contract text here',
  detectedCustomerName: 'Acme Corp', detectedContractNumber: 'CNT-001',
  detectedStartDate: '2024-01-01', detectedEndDate: '2024-12-31',
  detectedAmount: '50000',
};

const onApply = jest.fn();

global.URL.createObjectURL = jest.fn(() => 'blob:mock');
global.URL.revokeObjectURL = jest.fn();

beforeEach(() => jest.clearAllMocks());

describe('DocumentsTab', () => {
  it('shows loading spinner initially', () => {
    (api.get as jest.Mock).mockReturnValue(new Promise(() => {}));
    render(<DocumentsTab contractId={uid(1)} isAdmin={true} onApply={onApply} />, { wrapper: createWrapper() });
    expect(document.querySelector('.animate-spin')).toBeInTheDocument();
  });

  it('shows empty state when there are no documents', async () => {
    (api.get as jest.Mock).mockResolvedValue({ data: [] });
    render(<DocumentsTab contractId={uid(1)} isAdmin={true} onApply={onApply} />, { wrapper: createWrapper() });
    expect(await screen.findByText(/nessun documento/i)).toBeInTheDocument();
  });

  it('renders document list with formatted file sizes', async () => {
    (api.get as jest.Mock).mockResolvedValue({ data: [doc, smallDoc, mediumDoc] });
    render(<DocumentsTab contractId={uid(1)} isAdmin={true} onApply={onApply} />, { wrapper: createWrapper() });
    expect(await screen.findByText('contract.pdf')).toBeInTheDocument();
    expect(screen.getByText('tiny.pdf')).toBeInTheDocument();
    expect(screen.getByText('medium.pdf')).toBeInTheDocument();
    // formatBytes: B, KB, MB
    expect(screen.getByText(/512 B/)).toBeInTheDocument();
    expect(screen.getByText(/100\.0 KB/)).toBeInTheDocument();
    expect(screen.getByText(/1\.4 MB/)).toBeInTheDocument();
  });

  it('hides delete button for non-admin users', async () => {
    (api.get as jest.Mock).mockResolvedValue({ data: [doc] });
    render(<DocumentsTab contractId={uid(1)} isAdmin={false} onApply={onApply} />, { wrapper: createWrapper() });
    expect(await screen.findByText('contract.pdf')).toBeInTheDocument();
    expect(screen.queryByTitle('Elimina documento')).not.toBeInTheDocument();
  });

  it('shows delete button for admin users', async () => {
    (api.get as jest.Mock).mockResolvedValue({ data: [doc] });
    render(<DocumentsTab contractId={uid(1)} isAdmin={true} onApply={onApply} />, { wrapper: createWrapper() });
    expect(await screen.findByTitle('Elimina documento')).toBeInTheDocument();
  });

  it('calls delete mutation and shows success toast', async () => {
    (api.get as jest.Mock).mockResolvedValue({ data: [doc] });
    (api.delete as jest.Mock).mockResolvedValue({});
    render(<DocumentsTab contractId={uid(1)} isAdmin={true} onApply={onApply} />, { wrapper: createWrapper() });
    expect(await screen.findByTitle('Elimina documento')).toBeInTheDocument();
    await userEvent.click(screen.getByTitle('Elimina documento'));
    await waitFor(() => expect(api.delete).toHaveBeenCalledWith(`/contracts/${uid(1)}/documents/${uid(1)}`));
    expect(toast.success).toHaveBeenCalledWith('Documento eliminato');
  });

  it('rejects non-PDF files and shows error toast', async () => {
    (api.get as jest.Mock).mockResolvedValue({ data: [] });
    render(<DocumentsTab contractId={uid(1)} isAdmin={true} onApply={onApply} />, { wrapper: createWrapper() });
    expect(await screen.findByText(/carica pdf/i)).toBeInTheDocument();
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    const file = new File(['content'], 'doc.txt', { type: 'text/plain' });
    fireEvent.change(input, { target: { files: [file] } });
    expect(toast.error).toHaveBeenCalledWith('Sono ammessi solo file PDF');
    expect(api.post).not.toHaveBeenCalled();
  });

  it('clears the chosen file at once, so the same PDF can be chosen again after a failure', async () => {
    (api.get as jest.Mock).mockResolvedValue({ data: [] });
    (api.post as jest.Mock).mockRejectedValue(new Error('upload failed'));
    render(<DocumentsTab contractId={uid(1)} isAdmin={true} onApply={onApply} />, { wrapper: createWrapper() });
    expect(await screen.findByText(/carica pdf/i)).toBeInTheDocument();
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    Object.defineProperty(input, 'value', { value: 'C:\fakepath\valid.pdf', writable: true, configurable: true });
    fireEvent.change(input, { target: { files: [new File(['%PDF-1.4'], 'valid.pdf', { type: 'application/pdf' })] } });
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(input.value).toBe('');
  });

  it('uploads a valid PDF and shows success toast', async () => {
    (api.get as jest.Mock).mockResolvedValue({ data: [] });
    (api.post as jest.Mock).mockResolvedValue({ data: doc });
    render(<DocumentsTab contractId={uid(1)} isAdmin={true} onApply={onApply} />, { wrapper: createWrapper() });
    expect(await screen.findByText(/carica pdf/i)).toBeInTheDocument();
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    const file = new File(['%PDF-1.4'], 'valid.pdf', { type: 'application/pdf' });
    fireEvent.change(input, { target: { files: [file] } });
    await waitFor(() => expect(api.post).toHaveBeenCalled());
    expect(toast.success).toHaveBeenCalledWith('Documento caricato');
  });

  it('shows analysis results after clicking analyze button', async () => {
    (api.get as jest.Mock).mockResolvedValue({ data: [doc] });
    (api.post as jest.Mock).mockResolvedValue({ data: analysis });
    render(<DocumentsTab contractId={uid(1)} isAdmin={true} onApply={onApply} />, { wrapper: createWrapper() });
    expect(await screen.findByTitle('Estrai campi')).toBeInTheDocument();
    await userEvent.click(screen.getByTitle('Estrai campi'));
    expect(await screen.findByText(/campi estratti/i)).toBeInTheDocument();
    expect(screen.getByText('Acme Corp')).toBeInTheDocument();
    expect(screen.getByText('CNT-001')).toBeInTheDocument();
    expect(screen.getByText('50000')).toBeInTheDocument();
    expect(toast.success).toHaveBeenCalledWith('Estrazione completata');
  });

  it('shows "Not detected" for null analysis fields', async () => {
    (api.get as jest.Mock).mockResolvedValue({ data: [doc] });
    (api.post as jest.Mock).mockResolvedValue({ data: { ...analysis, detectedAmount: null, detectedContractNumber: null } });
    render(<DocumentsTab contractId={uid(1)} isAdmin={true} onApply={onApply} />, { wrapper: createWrapper() });
    expect(await screen.findByTitle('Estrai campi')).toBeInTheDocument();
    await userEvent.click(screen.getByTitle('Estrai campi'));
    await waitFor(() => expect(screen.getAllByText('Non rilevato').length).toBeGreaterThan(0));
  });

  it('calls onApply with detected values when Apply button is clicked', async () => {
    (api.get as jest.Mock).mockResolvedValue({ data: [doc] });
    (api.post as jest.Mock).mockResolvedValue({ data: analysis });
    render(<DocumentsTab contractId={uid(1)} isAdmin={true} onApply={onApply} />, { wrapper: createWrapper() });
    expect(await screen.findByTitle('Estrai campi')).toBeInTheDocument();
    await userEvent.click(screen.getByTitle('Estrai campi'));
    expect(await screen.findByText(/applica al contratto/i)).toBeInTheDocument();
    await userEvent.click(screen.getByText(/applica al contratto/i));
    // customerName is intentionally no longer auto-applied: the contract's
    // counterparty is now a Select bound to an ID, not a free-text field, so
    // there's nothing for a raw detected name string to write into.
    expect(onApply).toHaveBeenCalledWith(expect.objectContaining({
      contractNumber: 'CNT-001',
    }));
    expect(onApply).toHaveBeenCalledWith(
      expect.not.objectContaining({ customerName: expect.anything() })
    );
  });

  it('collapses analysis panel when toggle button is clicked', async () => {
    (api.get as jest.Mock).mockResolvedValue({ data: [doc] });
    (api.post as jest.Mock).mockResolvedValue({ data: analysis });
    render(<DocumentsTab contractId={uid(1)} isAdmin={true} onApply={onApply} />, { wrapper: createWrapper() });
    expect(await screen.findByTitle('Estrai campi')).toBeInTheDocument();
    await userEvent.click(screen.getByTitle('Estrai campi'));
    expect(await screen.findByTitle('Comprimi analisi')).toBeInTheDocument();
    await userEvent.click(screen.getByTitle('Comprimi analisi'));
    expect(screen.queryByText(/campi estratti/i)).not.toBeInTheDocument();
    // Re-expand
    await userEvent.click(screen.getByTitle('Espandi analisi'));
    expect(screen.getByText(/campi estratti/i)).toBeInTheDocument();
  });

  it('calls download API when download button is clicked', async () => {
    (api.get as jest.Mock)
      .mockResolvedValueOnce({ data: [doc] })
      .mockResolvedValueOnce({ data: new Blob(['%PDF']) });
    render(<DocumentsTab contractId={uid(1)} isAdmin={true} onApply={onApply} />, { wrapper: createWrapper() });
    expect(await screen.findByTitle('Scarica documento')).toBeInTheDocument();
    await userEvent.click(screen.getByTitle('Scarica documento'));
    await waitFor(() => expect(api.get).toHaveBeenCalledWith(
      `/contracts/${uid(1)}/documents/${uid(1)}/download`,
      { responseType: 'blob' }
    ));
  });

  it('hides raw text section when rawText is empty', async () => {
    (api.get as jest.Mock).mockResolvedValue({ data: [doc] });
    (api.post as jest.Mock).mockResolvedValue({ data: { ...analysis, rawText: '' } });
    render(<DocumentsTab contractId={uid(1)} isAdmin={true} onApply={onApply} />, { wrapper: createWrapper() });
    expect(await screen.findByTitle('Estrai campi')).toBeInTheDocument();
    await userEvent.click(screen.getByTitle('Estrai campi'));
    expect(await screen.findByText(/campi estratti/i)).toBeInTheDocument();
    expect(screen.queryByText(/mostra testo estratto/i)).not.toBeInTheDocument();
  });

  it('apply skips null detected fields', async () => {
    const nullAnalysis = { ...analysis, detectedCustomerName: null, detectedContractNumber: null, detectedStartDate: null, detectedEndDate: null };
    (api.get as jest.Mock).mockResolvedValue({ data: [doc] });
    (api.post as jest.Mock).mockResolvedValue({ data: nullAnalysis });
    render(<DocumentsTab contractId={uid(1)} isAdmin={true} onApply={onApply} />, { wrapper: createWrapper() });
    expect(await screen.findByTitle('Estrai campi')).toBeInTheDocument();
    await userEvent.click(screen.getByTitle('Estrai campi'));
    expect(await screen.findByText(/applica al contratto/i)).toBeInTheDocument();
    await userEvent.click(screen.getByText(/applica al contratto/i));
    expect(onApply).toHaveBeenCalledWith({});
  });

  it('does nothing when file input fires with no file selected', async () => {
    (api.get as jest.Mock).mockResolvedValue({ data: [] });
    render(<DocumentsTab contractId={uid(1)} isAdmin={true} onApply={onApply} />, { wrapper: createWrapper() });
    expect(await screen.findByText(/carica pdf/i)).toBeInTheDocument();
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(input, { target: { files: null } });
    expect(api.post).not.toHaveBeenCalled();
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('shows uploading state while upload mutation is pending', async () => {
    (api.get as jest.Mock).mockResolvedValue({ data: [] });
    (api.post as jest.Mock).mockReturnValue(new Promise(() => {}));
    render(<DocumentsTab contractId={uid(1)} isAdmin={true} onApply={onApply} />, { wrapper: createWrapper() });
    expect(await screen.findByText(/carica pdf/i)).toBeInTheDocument();
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    const file = new File(['%PDF'], 'loading.pdf', { type: 'application/pdf' });
    fireEvent.change(input, { target: { files: [file] } });
    expect(await screen.findByText(/caricamento\.\.\./i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /caricamento/i })).toBeDisabled();
  });

  it('shows analyzing spinner while analyze mutation is pending', async () => {
    (api.get as jest.Mock).mockResolvedValue({ data: [doc] });
    (api.post as jest.Mock).mockReturnValue(new Promise(() => {}));
    render(<DocumentsTab contractId={uid(1)} isAdmin={true} onApply={onApply} />, { wrapper: createWrapper() });
    expect(await screen.findByTitle('Estrai campi')).toBeInTheDocument();
    await userEvent.click(screen.getByTitle('Estrai campi'));
    expect(await screen.findByTitle('Estrai campi')).toBeDisabled();
  });

  it('shows error toast when download fails', async () => {
    (api.get as jest.Mock)
      .mockResolvedValueOnce({ data: [doc] })
      .mockRejectedValueOnce(new Error('download failed'));
    render(<DocumentsTab contractId={uid(1)} isAdmin={true} onApply={onApply} />, { wrapper: createWrapper() });
    expect(await screen.findByTitle('Scarica documento')).toBeInTheDocument();
    await userEvent.click(screen.getByTitle('Scarica documento'));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Download del documento non riuscito'));
  });

  it('shows error toast when upload fails', async () => {
    (api.get as jest.Mock).mockResolvedValue({ data: [] });
    (api.post as jest.Mock).mockRejectedValue(new Error('upload failed'));
    render(<DocumentsTab contractId={uid(1)} isAdmin={true} onApply={onApply} />, { wrapper: createWrapper() });
    expect(await screen.findByText(/carica pdf/i)).toBeInTheDocument();
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    const file = new File(['%PDF'], 'test.pdf', { type: 'application/pdf' });
    fireEvent.change(input, { target: { files: [file] } });
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Caricamento del documento non riuscito'));
  });

  it('says why the backend refused the upload (antivirus, active content, antivirus not ready)', async () => {
    (api.get as jest.Mock).mockResolvedValue({ data: [] });
    (api.post as jest.Mock).mockRejectedValue(
      Object.assign(new Error('refused'), { isAxiosError: true, response: { status: 422, data: { message: "Il file è stato rifiutato dall'antivirus" } } })
    );
    render(<DocumentsTab contractId={uid(1)} isAdmin={true} onApply={onApply} />, { wrapper: createWrapper() });
    expect(await screen.findByText(/carica pdf/i)).toBeInTheDocument();
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(input, { target: { files: [new File(['%PDF'], 'test.pdf', { type: 'application/pdf' })] } });
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Il file è stato rifiutato dall'antivirus"));
  });

  it('shows error toast when delete fails', async () => {
    (api.get as jest.Mock).mockResolvedValue({ data: [doc] });
    (api.delete as jest.Mock).mockRejectedValue(new Error('delete failed'));
    render(<DocumentsTab contractId={uid(1)} isAdmin={true} onApply={onApply} />, { wrapper: createWrapper() });
    expect(await screen.findByTitle('Elimina documento')).toBeInTheDocument();
    await userEvent.click(screen.getByTitle('Elimina documento'));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Eliminazione del documento non riuscita'));
  });

  it('clicks the hidden file input when upload button is clicked', async () => {
    (api.get as jest.Mock).mockResolvedValue({ data: [] });
    render(<DocumentsTab contractId={uid(1)} isAdmin={true} onApply={onApply} />, { wrapper: createWrapper() });
    expect(await screen.findByRole('button', { name: /carica pdf/i })).toBeInTheDocument();
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    const clickSpy = jest.spyOn(input, 'click').mockImplementation(() => {});
    await userEvent.click(screen.getByRole('button', { name: /carica pdf/i }));
    expect(clickSpy).toHaveBeenCalled();
  });

  it('shows error toast when analysis fails', async () => {
    (api.get as jest.Mock).mockResolvedValue({ data: [doc] });
    (api.post as jest.Mock).mockRejectedValue(new Error('analysis failed'));
    render(<DocumentsTab contractId={uid(1)} isAdmin={true} onApply={onApply} />, { wrapper: createWrapper() });
    expect(await screen.findByTitle('Estrai campi')).toBeInTheDocument();
    await userEvent.click(screen.getByTitle('Estrai campi'));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Estrazione non riuscita'), { timeout: 3000 });
  });

  describe('versioning', () => {
    it('shows the version badge for a document', async () => {
      (api.get as jest.Mock).mockResolvedValue({ data: [doc] });
      render(<DocumentsTab contractId={uid(1)} isAdmin={true} onApply={onApply} />, { wrapper: createWrapper() });
      expect(await screen.findByText('v1')).toBeInTheDocument();
    });

    it('does not show the history button when there is only one version', async () => {
      (api.get as jest.Mock).mockResolvedValue({ data: [doc] });
      render(<DocumentsTab contractId={uid(1)} isAdmin={true} onApply={onApply} />, { wrapper: createWrapper() });
      expect(await screen.findByText('contract.pdf')).toBeInTheDocument();
      expect(screen.queryByTitle('Cronologia versioni')).not.toBeInTheDocument();
    });

    it('shows the history button with version count when multiple versions exist', async () => {
      (api.get as jest.Mock).mockResolvedValue({ data: [versionedDoc] });
      render(<DocumentsTab contractId={uid(1)} isAdmin={true} onApply={onApply} />, { wrapper: createWrapper() });
      expect(await screen.findByTitle('Cronologia versioni')).toBeInTheDocument();
      expect(screen.getByText('2')).toBeInTheDocument();
      expect(screen.getByText('v2')).toBeInTheDocument();
    });

    it('opens the version history dialog and fetches versions', async () => {
      (api.get as jest.Mock).mockImplementation((url: string) => {
        if (url.endsWith('/versions')) {
          return Promise.resolve({ data: [versionedDoc, doc] });
        }
        return Promise.resolve({ data: [versionedDoc] });
      });
      render(<DocumentsTab contractId={uid(1)} isAdmin={true} onApply={onApply} />, { wrapper: createWrapper() });
      expect(await screen.findByTitle('Cronologia versioni')).toBeInTheDocument();
      await userEvent.click(screen.getByTitle('Cronologia versioni'));
      expect(await screen.findByText(/cronologia versioni/i)).toBeInTheDocument();
      await waitFor(() => expect(api.get).toHaveBeenCalledWith(`/contracts/${uid(1)}/documents/${uid(4)}/versions`));
    });

    it('closes the version history dialog on Escape', async () => {
      (api.get as jest.Mock).mockImplementation((url: string) => {
        if (url.endsWith('/versions')) {
          return Promise.resolve({ data: [versionedDoc, doc] });
        }
        return Promise.resolve({ data: [versionedDoc] });
      });
      render(<DocumentsTab contractId={uid(1)} isAdmin={true} onApply={onApply} />, { wrapper: createWrapper() });
      expect(await screen.findByTitle('Cronologia versioni')).toBeInTheDocument();
      await userEvent.click(screen.getByTitle('Cronologia versioni'));
      expect(await screen.findByText(/cronologia versioni/i)).toBeInTheDocument();

      await userEvent.keyboard('{Escape}');

      await waitFor(() => expect(screen.queryByText(/cronologia versioni/i)).not.toBeInTheDocument());
    });

    it('uploads a new version and shows success toast', async () => {
      (api.get as jest.Mock).mockResolvedValue({ data: [doc] });
      (api.post as jest.Mock).mockResolvedValue({ data: versionedDoc });
      render(<DocumentsTab contractId={uid(1)} isAdmin={true} onApply={onApply} />, { wrapper: createWrapper() });
      expect(await screen.findByTitle('Carica nuova versione')).toBeInTheDocument();
      await userEvent.click(screen.getByTitle('Carica nuova versione'));
      const input = screen.getByTestId('version-upload-input') as HTMLInputElement;
      const file = new File(['%PDF-1.4'], 'contract-v2.pdf', { type: 'application/pdf' });
      fireEvent.change(input, { target: { files: [file] } });
      await waitFor(() => expect(api.post).toHaveBeenCalledWith(
        `/contracts/${uid(1)}/documents/${uid(1)}/versions`,
        expect.any(FormData),
        expect.objectContaining({ headers: { 'Content-Type': 'multipart/form-data' } })
      ));
      expect(toast.success).toHaveBeenCalledWith('Nuova versione caricata');
    });

    it('only shows the spinner on the document the version upload is pending for', async () => {
      (api.get as jest.Mock).mockResolvedValue({ data: [doc, smallDoc] });
      let resolveUpload!: (value: { data: typeof versionedDoc }) => void;
      (api.post as jest.Mock).mockReturnValueOnce(new Promise((resolve) => { resolveUpload = resolve; }));
      render(<DocumentsTab contractId={uid(1)} isAdmin={true} onApply={onApply} />, { wrapper: createWrapper() });

      const uploadButtons = await screen.findAllByTitle('Carica nuova versione');
      expect(uploadButtons).toHaveLength(2);
      await userEvent.click(uploadButtons[0]);
      const input = screen.getByTestId('version-upload-input') as HTMLInputElement;
      const file = new File(['%PDF-1.4'], 'contract-v2.pdf', { type: 'application/pdf' });
      fireEvent.change(input, { target: { files: [file] } });

      await waitFor(() => expect(uploadButtons[0].querySelector('.animate-spin')).toBeInTheDocument());
      expect(uploadButtons[1].querySelector('.animate-spin')).not.toBeInTheDocument();

      resolveUpload({ data: versionedDoc });
      await waitFor(() => expect(uploadButtons[0].querySelector('.animate-spin')).not.toBeInTheDocument());
    });

    it('ignores a version-upload change event where files itself is nullish', async () => {
      (api.get as jest.Mock).mockResolvedValue({ data: [doc] });
      render(<DocumentsTab contractId={uid(1)} isAdmin={true} onApply={onApply} />, { wrapper: createWrapper() });
      expect(await screen.findByTitle('Carica nuova versione')).toBeInTheDocument();
      await userEvent.click(screen.getByTitle('Carica nuova versione'));
      const input = screen.getByTestId('version-upload-input') as HTMLInputElement;

      // Real <input type="file"> elements never actually expose files as
      // null — this directly overrides the DOM property to exercise the
      // `?.` guard written for that theoretical case anyway.
      Object.defineProperty(input, 'files', { value: null, configurable: true });
      fireEvent.change(input);

      expect(api.post).not.toHaveBeenCalled();
      expect(toast.error).not.toHaveBeenCalled();
    });

    it('rejects a non-PDF file for a new version', async () => {
      (api.get as jest.Mock).mockResolvedValue({ data: [doc] });
      render(<DocumentsTab contractId={uid(1)} isAdmin={true} onApply={onApply} />, { wrapper: createWrapper() });
      expect(await screen.findByTitle('Carica nuova versione')).toBeInTheDocument();
      await userEvent.click(screen.getByTitle('Carica nuova versione'));
      const input = screen.getByTestId('version-upload-input') as HTMLInputElement;
      const file = new File(['not a pdf'], 'notes.txt', { type: 'text/plain' });
      fireEvent.change(input, { target: { files: [file] } });
      expect(toast.error).toHaveBeenCalledWith('Sono ammessi solo file PDF');
      expect(api.post).not.toHaveBeenCalled();
    });

    it('shows error toast when new version upload fails', async () => {
      (api.get as jest.Mock).mockResolvedValue({ data: [doc] });
      (api.post as jest.Mock).mockRejectedValue(new Error('upload failed'));
      render(<DocumentsTab contractId={uid(1)} isAdmin={true} onApply={onApply} />, { wrapper: createWrapper() });
      expect(await screen.findByTitle('Carica nuova versione')).toBeInTheDocument();
      await userEvent.click(screen.getByTitle('Carica nuova versione'));
      const input = screen.getByTestId('version-upload-input') as HTMLInputElement;
      const file = new File(['%PDF-1.4'], 'contract-v2.pdf', { type: 'application/pdf' });
      fireEvent.change(input, { target: { files: [file] } });
      await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Caricamento della nuova versione non riuscito'));
    });
  });

  describe('clause risk analysis', () => {
    const riskyClauses = {
      clauses: [
        {
          category: 'Rinnovo automatico',
          excerpt: 'Il contratto si rinnova automaticamente',
          riskLevel: 'HIGH' as const,
          reasoning: 'Rinnovo tacito senza preavviso adeguato.',
        },
      ],
      error: null,
    };

    it('shows detected risky clauses after clicking the button', async () => {
      (api.get as jest.Mock).mockResolvedValue({ data: [doc] });
      (api.post as jest.Mock).mockResolvedValue({ data: riskyClauses });
      render(<DocumentsTab contractId={uid(1)} isAdmin={true} onApply={onApply} />, { wrapper: createWrapper() });
      expect(await screen.findByTitle('Rileva clausole a rischio')).toBeInTheDocument();
      await userEvent.click(screen.getByTitle('Rileva clausole a rischio'));
      expect(api.post).toHaveBeenCalledWith(`/contracts/${uid(1)}/documents/${uid(1)}/analyze-clause-risk`);
      expect(await screen.findByText('Rinnovo automatico')).toBeInTheDocument();
      expect(screen.getByText(/rinnovo tacito senza preavviso/i)).toBeInTheDocument();
      expect(toast.success).toHaveBeenCalledWith('Analisi clausole completata');
    });

    it('falls back to the LOW badge for an unrecognized risk level from the API', async () => {
      (api.get as jest.Mock).mockResolvedValue({ data: [doc] });
      (api.post as jest.Mock).mockResolvedValue({
        data: {
          clauses: [{
            category: 'Penale',
            excerpt: 'Penale fuori scala',
            riskLevel: 'CRITICAL' as unknown as 'LOW',
            reasoning: 'Valore non previsto dal contratto frontend/backend.',
          }],
          error: null,
        },
      });
      render(<DocumentsTab contractId={uid(1)} isAdmin={true} onApply={onApply} />, { wrapper: createWrapper() });
      expect(await screen.findByTitle('Rileva clausole a rischio')).toBeInTheDocument();
      await userEvent.click(screen.getByTitle('Rileva clausole a rischio'));
      expect(await screen.findByText('Penale')).toBeInTheDocument();
      expect(screen.getByText('Basso')).toBeInTheDocument();
    });

    it('shows a positive message when no risky clauses are found', async () => {
      (api.get as jest.Mock).mockResolvedValue({ data: [doc] });
      (api.post as jest.Mock).mockResolvedValue({ data: { clauses: [], error: null } });
      render(<DocumentsTab contractId={uid(1)} isAdmin={true} onApply={onApply} />, { wrapper: createWrapper() });
      expect(await screen.findByTitle('Rileva clausole a rischio')).toBeInTheDocument();
      await userEvent.click(screen.getByTitle('Rileva clausole a rischio'));
      expect(await screen.findByText(/nessuna clausola a rischio rilevata/i)).toBeInTheDocument();
    });

    it('shows the error message when the ML analysis returns an error', async () => {
      (api.get as jest.Mock).mockResolvedValue({ data: [doc] });
      (api.post as jest.Mock).mockResolvedValue({
        data: { clauses: [], error: 'Ollama service unavailable' },
      });
      render(<DocumentsTab contractId={uid(1)} isAdmin={true} onApply={onApply} />, { wrapper: createWrapper() });
      expect(await screen.findByTitle('Rileva clausole a rischio')).toBeInTheDocument();
      await userEvent.click(screen.getByTitle('Rileva clausole a rischio'));
      expect(await screen.findByText('Ollama service unavailable')).toBeInTheDocument();
      expect(toast.error).toHaveBeenCalledWith('Analisi delle clausole non disponibile');
    });

    it('shows error toast when the clause risk request fails', async () => {
      (api.get as jest.Mock).mockResolvedValue({ data: [doc] });
      (api.post as jest.Mock).mockRejectedValue(new Error('network error'));
      render(<DocumentsTab contractId={uid(1)} isAdmin={true} onApply={onApply} />, { wrapper: createWrapper() });
      expect(await screen.findByTitle('Rileva clausole a rischio')).toBeInTheDocument();
      await userEvent.click(screen.getByTitle('Rileva clausole a rischio'));
      await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Analisi delle clausole non riuscita'));
    });

    it('collapses the clause risk panel when toggle button is clicked', async () => {
      (api.get as jest.Mock).mockResolvedValue({ data: [doc] });
      (api.post as jest.Mock).mockResolvedValue({ data: riskyClauses });
      render(<DocumentsTab contractId={uid(1)} isAdmin={true} onApply={onApply} />, { wrapper: createWrapper() });
      expect(await screen.findByTitle('Rileva clausole a rischio')).toBeInTheDocument();
      await userEvent.click(screen.getByTitle('Rileva clausole a rischio'));
      expect(await screen.findByTitle('Comprimi clausole a rischio')).toBeInTheDocument();
      await userEvent.click(screen.getByTitle('Comprimi clausole a rischio'));
      expect(screen.queryByText('Rinnovo automatico')).not.toBeInTheDocument();
      await userEvent.click(screen.getByTitle('Espandi clausole a rischio'));
      expect(screen.getByText('Rinnovo automatico')).toBeInTheDocument();
    });

    it('shows analyzing spinner while clause risk mutation is pending', async () => {
      (api.get as jest.Mock).mockResolvedValue({ data: [doc] });
      (api.post as jest.Mock).mockReturnValue(new Promise(() => {}));
      render(<DocumentsTab contractId={uid(1)} isAdmin={true} onApply={onApply} />, { wrapper: createWrapper() });
      expect(await screen.findByTitle('Rileva clausole a rischio')).toBeInTheDocument();
      await userEvent.click(screen.getByTitle('Rileva clausole a rischio'));
      expect(await screen.findByTitle('Rileva clausole a rischio')).toBeDisabled();
    });
  });
});
