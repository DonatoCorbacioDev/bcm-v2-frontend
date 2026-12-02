import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

jest.mock('sonner', () => ({
  toast: { success: jest.fn(), error: jest.fn() },
}));

jest.mock('@/hooks/useFinancialTypes', () => ({
  useFinancialTypes: jest.fn(),
}));

const mockMutateAsync = jest.fn();
jest.mock('@/hooks/useUpsertFinancialType', () => ({
  useUpsertFinancialType: () => ({ mutateAsync: mockMutateAsync }),
}));

import { toast } from 'sonner';
import { useFinancialTypes } from '@/hooks/useFinancialTypes';
import { SUGGESTED_CATEGORIES, SuggestedCategories } from '@/components/financial-types/SuggestedCategories';

const existing = (...names: string[]) => names.map((name, i) => ({ id: String(i), name, category: 'COST' }));

function withTypes(types: unknown[], isLoading = false) {
  (useFinancialTypes as jest.Mock).mockReturnValue({ data: types, isLoading });
}

beforeEach(() => {
  jest.clearAllMocks();
  mockMutateAsync.mockResolvedValue({});
});

describe('SuggestedCategories', () => {
  it('offers only the categories the company does not have yet, costs and revenues apart', () => {
    withTypes(existing(' affitto ', 'Vendite'));
    render(<SuggestedCategories />);

    expect(screen.getByRole('heading', { name: 'Le categorie più usate' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Aggiungi la categoria Affitto' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Aggiungi la categoria Vendite' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Aggiungi la categoria Utenze' })).toBeInTheDocument();
    expect(screen.getByText('Costi')).toBeInTheDocument();
    expect(screen.getByText('Ricavi')).toBeInTheDocument();
  });

  it('adds one category with a click', async () => {
    withTypes([]);
    render(<SuggestedCategories />);

    await userEvent.click(screen.getByRole('button', { name: 'Aggiungi la categoria Canoni clienti' }));

    expect(mockMutateAsync).toHaveBeenCalledTimes(1);
    expect(mockMutateAsync).toHaveBeenCalledWith({ payload: { name: 'Canoni clienti', description: '', category: 'REVENUE' } });
    expect(toast.success).toHaveBeenCalledWith('Categoria "Canoni clienti" aggiunta');
  });

  it('adds all the missing ones, one at a time', async () => {
    withTypes(existing('Affitto'));
    render(<SuggestedCategories />);

    await userEvent.click(screen.getByRole('button', { name: 'Aggiungile tutte' }));

    const missing = SUGGESTED_CATEGORIES.length - 1;
    expect(mockMutateAsync).toHaveBeenCalledTimes(missing);
    expect(toast.success).toHaveBeenCalledWith(`${missing} categorie aggiunte`);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Aggiungile tutte' })).toBeEnabled());
  });

  it('says how many were added when one fails halfway', async () => {
    withTypes([]);
    mockMutateAsync.mockResolvedValueOnce({}).mockResolvedValueOnce({}).mockRejectedValueOnce(new Error('429'));
    render(<SuggestedCategories />);

    await userEvent.click(screen.getByRole('button', { name: 'Aggiungile tutte' }));

    expect(mockMutateAsync).toHaveBeenCalledTimes(3);
    expect(toast.error).toHaveBeenCalledWith('2 categorie aggiunte, le altre no: riprova');
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('says so when the first one already fails', async () => {
    withTypes([]);
    mockMutateAsync.mockRejectedValueOnce(new Error('500'));
    render(<SuggestedCategories />);

    await userEvent.click(screen.getByRole('button', { name: 'Aggiungi la categoria Utenze' }));

    expect(toast.error).toHaveBeenCalledWith('Aggiunta della categoria non riuscita');
  });

  it('stays hidden while loading, once the list is long, or when nothing is missing', () => {
    withTypes([], true);
    const { container, rerender } = render(<SuggestedCategories />);
    expect(container).toBeEmptyDOMElement();

    withTypes(existing('a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'));
    rerender(<SuggestedCategories />);
    expect(container).toBeEmptyDOMElement();

    // No list yet (the query has not answered): every suggestion is missing.
    (useFinancialTypes as jest.Mock).mockReturnValue({ data: undefined, isLoading: false });
    rerender(<SuggestedCategories />);
    expect(container).not.toBeEmptyDOMElement();
  });

  it('hides a whole group once all its categories exist', () => {
    withTypes(existing('Canoni clienti', 'Servizi', 'Vendite'));
    render(<SuggestedCategories />);

    expect(screen.getByText('Costi')).toBeInTheDocument();
    expect(screen.queryByText('Ricavi')).not.toBeInTheDocument();
  });
});
