import React from 'react';
import { render, screen } from '@testing-library/react';
import { createWrapper } from '../mocks/wrapper';

// An address with something that can't be a contract id (a typo, an old link).
jest.mock('next/navigation', () => ({
  useParams: () => ({ id: 'not-a-contract' }),
  useRouter: () => ({ push: jest.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

jest.mock('@/store/authStore', () => ({
  useAuthStore: () => ({ user: { username: 'anna', role: 'ADMIN' } }),
}));

jest.mock('@/lib/api', () => ({
  __esModule: true,
  default: {
    get: jest.fn().mockResolvedValue({ data: [] }),
    post: jest.fn(), put: jest.fn(), delete: jest.fn(),
    interceptors: { request: { use: jest.fn() }, response: { use: jest.fn() } },
    defaults: { headers: { common: {} } },
  },
}));

import api from '@/lib/api';
import ContractDetailPage from '@/app/(dashboard)/contracts/[id]/page';

describe('ContractDetailPage with an address that is not a contract id', () => {
  it('says the contract was not found without asking the server', async () => {
    render(<ContractDetailPage />, { wrapper: createWrapper() });

    expect(await screen.findByText(/Contratto non trovato/)).toBeInTheDocument();
    expect(api.get).not.toHaveBeenCalled();
  });
});
