import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createWrapper } from '../mocks/wrapper';

jest.mock('sonner', () => ({
  toast: { success: jest.fn(), error: jest.fn() },
}));

const mockMutateAsync = jest.fn();
let mockPending = false;
jest.mock('@/hooks/useUpsertFinancialType', () => ({
  useUpsertFinancialType: () => ({ mutateAsync: mockMutateAsync, isPending: mockPending }),
}));

import { toast } from 'sonner';
import { NewCategoryInline } from '@/components/contracts/NewCategoryInline';

beforeEach(() => {
  jest.clearAllMocks();
  mockPending = false;
  mockMutateAsync.mockResolvedValue({ id: 42 });
});

function openIt(onCreated = jest.fn()) {
  render(<NewCategoryInline defaultKind="COST" onCreated={onCreated} />, { wrapper: createWrapper() });
  fireEvent.click(screen.getByRole('button', { name: 'Nuova categoria' }));
  return { onCreated, field: screen.getByLabelText('Nome della nuova categoria') };
}

describe('NewCategoryInline', () => {
  it('creates a revenue category with Enter, then hands its id to the form and closes', async () => {
    const { onCreated, field } = openIt();
    fireEvent.click(screen.getByRole('radio', { name: 'Ricavo' }));
    expect(screen.getByRole('radio', { name: 'Ricavo' })).toHaveAttribute('aria-checked', 'true');
    fireEvent.change(field, { target: { value: '  Canoni  ' } });

    fireEvent.keyDown(field, { key: 'Enter' });

    await waitFor(() => expect(onCreated).toHaveBeenCalledWith('42'));
    expect(mockMutateAsync).toHaveBeenCalledWith({ payload: { name: 'Canoni', description: '', category: 'REVENUE' } });
    expect(toast.success).toHaveBeenCalledWith('Categoria "Canoni" creata');
    expect(screen.getByRole('button', { name: 'Nuova categoria' })).toBeInTheDocument();
  });

  it('does nothing with a name of one letter, or while a creation is running', () => {
    const { field } = openIt();
    fireEvent.change(field, { target: { value: 'A' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(mockMutateAsync).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Aggiungi' })).toBeDisabled();
  });

  it('ignores Enter while the previous creation is still running', () => {
    mockPending = true;
    const { field } = openIt();
    fireEvent.change(field, { target: { value: 'Noleggi' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(mockMutateAsync).not.toHaveBeenCalled();
  });

  it('says why when the creation fails, and keeps what was typed', async () => {
    mockMutateAsync.mockRejectedValue(new Error('409'));
    const { field } = openIt();
    fireEvent.change(field, { target: { value: 'Affitto' } });

    fireEvent.click(screen.getByRole('button', { name: 'Aggiungi' }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(
      'Creazione della categoria non riuscita: forse esiste già con questo nome',
    ));
    expect(screen.getByLabelText('Nome della nuova categoria')).toHaveValue('Affitto');
  });

  it('closes with Escape or Annulla, and ignores other keys', () => {
    const { field } = openIt();
    fireEvent.keyDown(field, { key: 'a' });
    expect(screen.getByLabelText('Nome della nuova categoria')).toBeInTheDocument();

    fireEvent.keyDown(field, { key: 'Escape' });
    expect(screen.queryByLabelText('Nome della nuova categoria')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Nuova categoria' }));
    fireEvent.click(screen.getByRole('button', { name: 'Annulla' }));
    expect(screen.queryByLabelText('Nome della nuova categoria')).not.toBeInTheDocument();
  });
});
