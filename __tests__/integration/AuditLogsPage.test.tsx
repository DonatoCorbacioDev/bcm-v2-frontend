import React from 'react';
import { render, screen } from '@testing-library/react';
import { createWrapper } from '../mocks/wrapper';

jest.mock('next/navigation', () => ({
  useRouter: () => ({ replace: jest.fn() }),
}));

jest.mock('@/store/authStore', () => ({
  useAuthStore: jest.fn(),
}));

jest.mock('@/lib/api', () => ({
  __esModule: true,
  default: { get: jest.fn() },
}));

import { useAuthStore } from '@/store/authStore';
import api from '@/lib/api';
import AuditLogsPage from '@/app/(dashboard)/audit-logs/page';
import { uid } from "../mocks/ids";

const baseLog = {
  id: uid(1),
  action: 'CREATE',
  entityType: 'BusinessArea',
  entityId: uid(8),
  username: 'qa_sweep_admin',
  orgId: uid(1),
  timestamp: '2026-08-20T16:35:59Z',
  details: null,
};

beforeEach(() => {
  jest.clearAllMocks();
  (useAuthStore as unknown as jest.Mock).mockReturnValue({ user: { role: 'ADMIN' } });
});

describe('AuditLogsPage — pagination count', () => {
  it('uses singular phrasing for exactly one result', async () => {
    (api.get as jest.Mock).mockResolvedValue({
      data: { content: [baseLog], totalPages: 1, totalElements: 1, number: 0, size: 20 },
    });

    render(<AuditLogsPage />, { wrapper: createWrapper() });

    expect(await screen.findByText('1 risultato totale')).toBeInTheDocument();
    expect(screen.queryByText('1 risultati totali')).not.toBeInTheDocument();
  });

  it('uses plural phrasing for more than one result', async () => {
    (api.get as jest.Mock).mockResolvedValue({
      data: { content: [baseLog], totalPages: 1, totalElements: 3, number: 0, size: 20 },
    });

    render(<AuditLogsPage />, { wrapper: createWrapper() });

    expect(await screen.findByText('3 risultati totali')).toBeInTheDocument();
  });
});

describe('AuditLogsPage — Italian labels', () => {
  it('translates the counterparty entity and the explicitly recorded events', async () => {
    (api.get as jest.Mock).mockResolvedValue({
      data: {
        content: [
          { ...baseLog, id: uid(1), entityType: 'Counterparty', entityId: '0d4704b8-2b40-4101-8cea-b897d01dedf7' },
          { ...baseLog, id: uid(2), action: 'SEPA_IBAN_MISMATCH_BLOCKED', entityType: 'Counterparty', entityId: uid(70) },
        ],
        totalPages: 1, totalElements: 2, number: 0, size: 20,
      },
    });

    render(<AuditLogsPage />, { wrapper: createWrapper() });

    expect(await screen.findByText('Ha creato una controparte')).toBeInTheDocument();
    expect(screen.getAllByText('Pagamento bloccato: IBAN diverso').length).toBeGreaterThan(0);
    expect(screen.queryByText(/Counterparty/)).not.toBeInTheDocument();
  });

  it('calls a new session a sign-in, and names a payment refused because the invoices disagree on the IBAN', async () => {
    (api.get as jest.Mock).mockResolvedValue({
      data: {
        content: [
          { ...baseLog, id: uid(1), entityType: 'RefreshToken', entityId: uid(5) },
          { ...baseLog, id: uid(2), action: 'SEPA_IBAN_CONFLICT_BLOCKED', entityType: 'Counterparty', entityId: uid(70) },
          { ...baseLog, id: uid(3), action: 'INVITE_CANCELLED', entityType: 'Manager', entityId: uid(71) },
        ],
        totalPages: 1, totalElements: 3, number: 0, size: 20,
      },
    });

    render(<AuditLogsPage />, { wrapper: createWrapper() });

    expect(await screen.findByText('Accesso effettuato')).toBeInTheDocument();
    expect(screen.queryByText(/token/i)).not.toBeInTheDocument();
    expect(screen.queryByText('Creazione')).not.toBeInTheDocument();
    expect(screen.getAllByText('Pagamento bloccato: IBAN diversi nelle fatture').length).toBeGreaterThan(0);
    expect(screen.getByText('Invito annullato')).toBeInTheDocument();
  });

  it('shows every recorded sign-in as an account event', async () => {
    (api.get as jest.Mock).mockResolvedValue({
      data: {
        content: [{ ...baseLog, id: uid(1), action: 'SIGN_IN', entityType: 'User', entityId: uid(5) }],
        totalPages: 1, totalElements: 1, number: 0, size: 20,
      },
    });

    render(<AuditLogsPage />, { wrapper: createWrapper() });

    expect(await screen.findByText('Accesso effettuato')).toBeInTheDocument();
    expect(screen.getByText('Account')).toBeInTheDocument();
    expect(screen.queryByText('SIGN_IN')).not.toBeInTheDocument();
  });
});
