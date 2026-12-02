// ─── Module mocks ────────────────────────────────────────────────────────────

jest.mock('@/lib/api', () => ({
  __esModule: true,
  EXPORT_REQUEST_TIMEOUT_MS: 900_000,
  default: {
    get: jest.fn(),
    post: jest.fn(),
    put: jest.fn(),
    patch: jest.fn(),
    delete: jest.fn(),
  },
}));

// ─── Imports that reference mocked modules ───────────────────────────────────

import api from '@/lib/api';
import { businessAreasService } from '@/services/businessAreas.service';
import { counterpartiesService } from '@/services/counterparties.service';
import { financialTypesService } from '@/services/financialTypes.service';
import { financialValuesService } from '@/services/financialValues.service';
import { managersService } from '@/services/managers.service';
import { usersService } from '@/services/users.service';
import { contractsService } from '@/services/contracts.service';
import { contractWorkflowService } from '@/services/contractWorkflow.service';
import { dashboardService } from '@/services/dashboard.service';
import { rolesService } from '@/services/roles.service';
import { contractTemplatesService } from '@/services/contractTemplates.service';
import { calendarFeedService } from '@/services/calendarFeed.service';
import { organizationService } from '@/services/organization.service';
import { twoFactorAuthService } from '@/services/twoFactorAuth.service';
import { budgetsService } from '@/services/budgets.service';
import { invoiceMatchingService } from '@/services/invoiceMatching.service';
import { invoiceBatchService } from '@/services/invoiceBatch.service';
import { uid } from "../mocks/ids";

const mockGet = api.get as jest.Mock;
const mockPost = api.post as jest.Mock;
const mockPut = api.put as jest.Mock;
const mockPatch = api.patch as jest.Mock;
const mockDelete = api.delete as jest.Mock;

beforeEach(() => jest.clearAllMocks());

// ─── businessAreasService ────────────────────────────────────────────────────

describe('businessAreasService', () => {
  it('list() calls GET /business-areas and returns data', async () => {
    const data = [{ id: uid(1), name: 'Eng', description: 'Eng' }];
    mockGet.mockResolvedValue({ data });
    const result = await businessAreasService.list();
    expect(mockGet).toHaveBeenCalledWith('/business-areas');
    expect(result).toEqual(data);
  });

  it('create() calls POST /business-areas with payload', async () => {
    const payload = { name: 'Eng', description: 'Engineering' };
    const data = { id: uid(1), ...payload };
    mockPost.mockResolvedValue({ data });
    const result = await businessAreasService.create(payload);
    expect(mockPost).toHaveBeenCalledWith('/business-areas', payload);
    expect(result).toEqual(data);
  });

  it('update() calls PUT /business-areas/:id with payload', async () => {
    const payload = { name: 'Eng Updated', description: 'Updated' };
    const data = { id: uid(1), ...payload };
    mockPut.mockResolvedValue({ data });
    const result = await businessAreasService.update(uid(1), payload);
    expect(mockPut).toHaveBeenCalledWith(`/business-areas/${uid(1)}`, payload);
    expect(result).toEqual(data);
  });

  it('delete() calls DELETE /business-areas/:id', async () => {
    mockDelete.mockResolvedValue({});
    await businessAreasService.delete(uid(1));
    expect(mockDelete).toHaveBeenCalledWith(`/business-areas/${uid(1)}`);
  });
});

// ─── counterpartiesService ───────────────────────────────────────────────────

describe('counterpartiesService', () => {
  it('list() calls GET /counterparties and returns data', async () => {
    const data = [{ id: uid(1), name: 'Alfa Srl', type: 'CUSTOMER' }];
    mockGet.mockResolvedValue({ data });
    const result = await counterpartiesService.list();
    expect(mockGet).toHaveBeenCalledWith('/counterparties');
    expect(result).toEqual(data);
  });

  it('create() calls POST /counterparties with payload', async () => {
    const payload = { name: 'Alfa Srl', type: 'CUSTOMER' as const };
    const data = { id: uid(1), ...payload };
    mockPost.mockResolvedValue({ data });
    const result = await counterpartiesService.create(payload);
    expect(mockPost).toHaveBeenCalledWith('/counterparties', payload);
    expect(result).toEqual(data);
  });

  it('update() calls PUT /counterparties/:id with payload', async () => {
    const payload = { name: 'Alfa Srl Updated', type: 'SUPPLIER' as const };
    const data = { id: uid(1), ...payload };
    mockPut.mockResolvedValue({ data });
    const result = await counterpartiesService.update(uid(1), payload);
    expect(mockPut).toHaveBeenCalledWith(`/counterparties/${uid(1)}`, payload);
    expect(result).toEqual(data);
  });

  it('delete() calls DELETE /counterparties/:id', async () => {
    mockDelete.mockResolvedValue({});
    await counterpartiesService.delete(uid(1));
    expect(mockDelete).toHaveBeenCalledWith(`/counterparties/${uid(1)}`);
  });

  it('getById() calls GET /counterparties/:id and returns data', async () => {
    const data = { id: uid(1), name: 'Alfa Srl', type: 'CUSTOMER' };
    mockGet.mockResolvedValue({ data });
    const result = await counterpartiesService.getById(uid(1));
    expect(mockGet).toHaveBeenCalledWith(`/counterparties/${uid(1)}`);
    expect(result).toEqual(data);
  });

  it('getInvoicingSummary() calls GET /counterparties/:id/invoicing-summary and returns data', async () => {
    const data = {
      counterpartyId: uid(1), counterpartyName: 'Alfa Srl', activeContracts: 3,
      contractedValue: 36000, invoicedYtd: 24000, variancePercent: -33.3,
      invoiceCount: 8, lastInvoiceDate: '2026-08-28',
    };
    mockGet.mockResolvedValue({ data });
    const result = await counterpartiesService.getInvoicingSummary(uid(1));
    expect(mockGet).toHaveBeenCalledWith(`/counterparties/${uid(1)}/invoicing-summary`);
    expect(result).toEqual(data);
  });

  it('confirmVerifiedIban() calls PATCH /counterparties/:id/verified-iban with payload', async () => {
    const payload = { iban: 'IT60X0542811101000000123456', bic: 'BPPIITRRXXX' };
    const data = { id: uid(1), name: 'Alfa Srl', type: 'CUSTOMER', verifiedIban: 'IT...3456' };
    mockPatch.mockResolvedValue({ data });
    const result = await counterpartiesService.confirmVerifiedIban(uid(1), payload);
    expect(mockPatch).toHaveBeenCalledWith(`/counterparties/${uid(1)}/verified-iban`, payload);
    expect(result).toEqual(data);
  });
});

// ─── financialTypesService ───────────────────────────────────────────────────

describe('financialTypesService', () => {
  it('list() calls GET /financial-types', async () => {
    const data = [{ id: uid(1), name: 'Revenue', description: 'Revenue' }];
    mockGet.mockResolvedValue({ data });
    const result = await financialTypesService.list();
    expect(mockGet).toHaveBeenCalledWith('/financial-types');
    expect(result).toEqual(data);
  });

  it('create() calls POST /financial-types', async () => {
    const payload = { name: 'Revenue', description: 'Revenue', category: 'REVENUE' as const };
    const data = { id: uid(1), ...payload };
    mockPost.mockResolvedValue({ data });
    const result = await financialTypesService.create(payload);
    expect(mockPost).toHaveBeenCalledWith('/financial-types', payload);
    expect(result).toEqual(data);
  });

  it('update() calls PUT /financial-types/:id', async () => {
    const payload = { name: 'Revenue', description: 'Revenue', category: 'REVENUE' as const };
    const data = { id: uid(1), ...payload };
    mockPut.mockResolvedValue({ data });
    const result = await financialTypesService.update(uid(1), payload);
    expect(mockPut).toHaveBeenCalledWith(`/financial-types/${uid(1)}`, payload);
    expect(result).toEqual(data);
  });

  it('delete() calls DELETE /financial-types/:id', async () => {
    mockDelete.mockResolvedValue({});
    await financialTypesService.delete(uid(1));
    expect(mockDelete).toHaveBeenCalledWith(`/financial-types/${uid(1)}`);
  });
});

// ─── budgetsService ───────────────────────────────────────────────────────────

describe('budgetsService', () => {
  it('list() calls GET /budgets', async () => {
    const data = [{ id: uid(1), businessAreaId: uid(1), areaName: 'IT', category: 'COST', year: 2025, targetAmount: 1000, actualAmount: 400, percentUsed: 40 }];
    mockGet.mockResolvedValue({ data });
    const result = await budgetsService.list();
    expect(mockGet).toHaveBeenCalledWith('/budgets');
    expect(result).toEqual(data);
  });

  it('create() calls POST /budgets', async () => {
    const payload = { businessAreaId: uid(1), category: 'COST' as const, year: 2025, targetAmount: 1000 };
    const data = { id: uid(1), ...payload };
    mockPost.mockResolvedValue({ data });
    const result = await budgetsService.create(payload);
    expect(mockPost).toHaveBeenCalledWith('/budgets', payload);
    expect(result).toEqual(data);
  });

  it('update() calls PUT /budgets/:id', async () => {
    const payload = { businessAreaId: uid(1), category: 'REVENUE' as const, year: 2025, targetAmount: 2000 };
    const data = { id: uid(1), ...payload };
    mockPut.mockResolvedValue({ data });
    const result = await budgetsService.update(uid(1), payload);
    expect(mockPut).toHaveBeenCalledWith(`/budgets/${uid(1)}`, payload);
    expect(result).toEqual(data);
  });

  it('delete() calls DELETE /budgets/:id', async () => {
    mockDelete.mockResolvedValue({});
    await budgetsService.delete(uid(1));
    expect(mockDelete).toHaveBeenCalledWith(`/budgets/${uid(1)}`);
  });
});

// ─── financialValuesService ──────────────────────────────────────────────────

describe('financialValuesService', () => {
  it('list() calls GET /financial-values', async () => {
    const data = [{ id: uid(1), month: 1, year: 2024, financialAmount: 1000, financialTypeId: uid(1), businessAreaId: uid(1), contractId: uid(1) }];
    mockGet.mockResolvedValue({ data });
    const result = await financialValuesService.list();
    expect(mockGet).toHaveBeenCalledWith('/financial-values');
    expect(result).toEqual(data);
  });

  it('create() calls POST /financial-values', async () => {
    const payload = { month: 1, year: 2024, financialAmount: 1000, financialTypeId: uid(1), businessAreaId: uid(1), contractId: uid(1) };
    const data = { id: uid(1), ...payload };
    mockPost.mockResolvedValue({ data });
    const result = await financialValuesService.create(payload);
    expect(mockPost).toHaveBeenCalledWith('/financial-values', payload);
    expect(result).toEqual(data);
  });

  it('update() calls PUT /financial-values/:id', async () => {
    const payload = { month: 2, year: 2024, financialAmount: 2000, financialTypeId: uid(1), businessAreaId: uid(1), contractId: uid(1) };
    const data = { id: uid(1), ...payload };
    mockPut.mockResolvedValue({ data });
    const result = await financialValuesService.update(uid(1), payload);
    expect(mockPut).toHaveBeenCalledWith(`/financial-values/${uid(1)}`, payload);
    expect(result).toEqual(data);
  });

  it('delete() calls DELETE /financial-values/:id', async () => {
    mockDelete.mockResolvedValue({});
    await financialValuesService.delete(uid(1));
    expect(mockDelete).toHaveBeenCalledWith(`/financial-values/${uid(1)}`);
  });
});

// ─── managersService ─────────────────────────────────────────────────────────

describe('managersService', () => {
  const payload = { firstName: 'John', lastName: 'Doe', email: 'j@d.com', phoneNumber: '123', department: 'IT' };

  it('list() calls GET /managers', async () => {
    const data = [{ id: uid(1), ...payload }];
    mockGet.mockResolvedValue({ data });
    const result = await managersService.list();
    expect(mockGet).toHaveBeenCalledWith('/managers');
    expect(result).toEqual(data);
  });

  it('create() calls POST /managers', async () => {
    const data = { id: uid(1), ...payload };
    mockPost.mockResolvedValue({ data });
    const result = await managersService.create(payload);
    expect(mockPost).toHaveBeenCalledWith('/managers', payload);
    expect(result).toEqual(data);
  });

  it('update() calls PUT /managers/:id', async () => {
    const data = { id: uid(1), ...payload };
    mockPut.mockResolvedValue({ data });
    const result = await managersService.update(uid(1), payload);
    expect(mockPut).toHaveBeenCalledWith(`/managers/${uid(1)}`, payload);
    expect(result).toEqual(data);
  });

  it('delete() calls DELETE /managers/:id', async () => {
    mockDelete.mockResolvedValue({});
    await managersService.delete(uid(1));
    expect(mockDelete).toHaveBeenCalledWith(`/managers/${uid(1)}`);
  });
});

// ─── usersService ────────────────────────────────────────────────────────────

describe('usersService', () => {
  const payload = { username: 'user1', managerId: uid(1), roleId: uid(1), verified: true, canApproveContracts: false };

  it('list() calls GET /users', async () => {
    const data = [{ id: uid(1), username: 'user1' }];
    mockGet.mockResolvedValue({ data });
    const result = await usersService.list();
    expect(mockGet).toHaveBeenCalledWith('/users');
    expect(result).toEqual(data);
  });

  it('create() calls POST /users', async () => {
    const data = { id: uid(1), ...payload };
    mockPost.mockResolvedValue({ data });
    const result = await usersService.create(payload);
    expect(mockPost).toHaveBeenCalledWith('/users', payload);
    expect(result).toEqual(data);
  });

  it('update() calls PUT /users/:id', async () => {
    const data = { id: uid(1), ...payload };
    mockPut.mockResolvedValue({ data });
    const result = await usersService.update(uid(1), payload);
    expect(mockPut).toHaveBeenCalledWith(`/users/${uid(1)}`, payload);
    expect(result).toEqual(data);
  });

  it('delete() calls DELETE /users/:id', async () => {
    mockDelete.mockResolvedValue({});
    await usersService.delete(uid(1));
    expect(mockDelete).toHaveBeenCalledWith(`/users/${uid(1)}`);
  });

  it('invite() calls POST /users/invite', async () => {
    const invitePayload = { username: 'newuser', role: 'VIEWER', managerId: uid(1) };
    mockPost.mockResolvedValue({ data: undefined });
    await usersService.invite(invitePayload);
    expect(mockPost).toHaveBeenCalledWith('/users/invite', invitePayload);
  });

  it('pendingInvites() calls GET /users/invites', async () => {
    const data = [{ id: uid(2), email: 'nuovo@studio.example' }];
    mockGet.mockResolvedValue({ data });
    expect(await usersService.pendingInvites()).toEqual(data);
    expect(mockGet).toHaveBeenCalledWith('/users/invites');
  });

  it('cancelInvite() calls DELETE /users/invites/:id', async () => {
    mockDelete.mockResolvedValue({});
    await usersService.cancelInvite(uid(2));
    expect(mockDelete).toHaveBeenCalledWith(`/users/invites/${uid(2)}`);
  });
});

// ─── invoiceBatchService ─────────────────────────────────────────────────────

describe('invoiceBatchService', () => {
  it('upload() sends every file as "files" in one multipart request, with time for up to 100 invoices', async () => {
    const data = [{ fileName: 'IT01234567890_00001.xml', status: 'IMPORTED' }];
    mockPost.mockResolvedValue({ data });
    const files = [
      new File(['<xml/>'], 'IT01234567890_00001.xml', { type: 'text/xml' }),
      new File(['zip'], 'cassetto.zip', { type: 'application/zip' }),
    ];

    expect(await invoiceBatchService.upload(files)).toEqual(data);

    const [url, form, config] = mockPost.mock.calls[0];
    expect(url).toBe('/invoices/batch');
    expect((form as FormData).getAll('files').map((f) => (f as File).name)).toEqual(['IT01234567890_00001.xml', 'cassetto.zip']);
    expect(config).toEqual({ headers: { 'Content-Type': 'multipart/form-data' }, timeout: 180_000 });
  });
});

// ─── contractsService ────────────────────────────────────────────────────────

describe('contractsService', () => {
  const payload = {
    counterpartyId: uid(1), contractNumber: 'CNT-001', wbsCode: 'WBS-001',
    projectName: 'Project A', startDate: '2024-01-01', endDate: '2024-12-31',
    status: 'ACTIVE' as const, areaId: uid(1), managerId: uid(1),
  };

  it('list() calls GET /contracts', async () => {
    const data = [{ id: uid(1), ...payload }];
    mockGet.mockResolvedValue({ data });
    const result = await contractsService.list();
    expect(mockGet).toHaveBeenCalledWith('/contracts');
    expect(result).toEqual(data);
  });

  it('create() calls POST /contracts', async () => {
    const data = { id: uid(1), ...payload };
    mockPost.mockResolvedValue({ data });
    const result = await contractsService.create(payload);
    expect(mockPost).toHaveBeenCalledWith('/contracts', payload);
    expect(result).toEqual(data);
  });

  it('update() calls PUT /contracts/:id', async () => {
    const data = { id: uid(1), ...payload };
    mockPut.mockResolvedValue({ data });
    const result = await contractsService.update(uid(1), payload);
    expect(mockPut).toHaveBeenCalledWith(`/contracts/${uid(1)}`, payload);
    expect(result).toEqual(data);
  });

  it('getById() calls GET /contracts/:id', async () => {
    const data = { id: uid(1), ...payload };
    mockGet.mockResolvedValue({ data });
    const result = await contractsService.getById(uid(1));
    expect(mockGet).toHaveBeenCalledWith(`/contracts/${uid(1)}`);
    expect(result).toEqual(data);
  });

  it('delete() calls DELETE /contracts/:id', async () => {
    mockDelete.mockResolvedValue({});
    await contractsService.delete(uid(1));
    expect(mockDelete).toHaveBeenCalledWith(`/contracts/${uid(1)}`);
  });

  it('generateFinancialValues() calls POST /contracts/:id/generate-financial-values', async () => {
    const data = { created: 2, regenerated: 0, skippedManual: 1, values: [] };
    mockPost.mockResolvedValue({ data });
    const result = await contractsService.generateFinancialValues(uid(1));
    expect(mockPost).toHaveBeenCalledWith(`/contracts/${uid(1)}/generate-financial-values`);
    expect(result).toEqual(data);
  });

  it('searchPaged() calls GET /contracts/search with default params', async () => {
    const data = { content: [], totalElements: 0, totalPages: 0, number: 0, size: 10 };
    mockGet.mockResolvedValue({ data });
    await contractsService.searchPaged({});
    expect(mockGet).toHaveBeenCalledWith('/contracts/search?page=0&size=10');
  });

  it('searchPaged() appends query and status params', async () => {
    const data = { content: [], totalElements: 0, totalPages: 0, number: 0, size: 10 };
    mockGet.mockResolvedValue({ data });
    await contractsService.searchPaged({ query: 'acme', status: 'ACTIVE', page: 1, size: 5 });
    const call = mockGet.mock.calls[0][0] as string;
    expect(call).toContain('q=acme');
    expect(call).toContain('status=ACTIVE');
    expect(call).toContain('page=1');
  });

  it('exportExcel() calls GET /contracts/export/excel with blob responseType', async () => {
    const blob = new Blob(['data']);
    mockGet.mockResolvedValue({ data: blob });
    const result = await contractsService.exportExcel();
    expect(mockGet).toHaveBeenCalledWith('/contracts/export/excel', { responseType: 'blob' });
    expect(result).toBe(blob);
  });

  it('exportPdf() calls GET /contracts/export/pdf with blob responseType', async () => {
    const blob = new Blob(['data']);
    mockGet.mockResolvedValue({ data: blob });
    const result = await contractsService.exportPdf();
    expect(mockGet).toHaveBeenCalledWith('/contracts/export/pdf', { responseType: 'blob' });
    expect(result).toBe(blob);
  });

  it('getContractsByArea() calls GET /contracts/stats/by-area', async () => {
    const data = [{ areaName: 'Eng', count: 5 }];
    mockGet.mockResolvedValue({ data });
    const result = await contractsService.getContractsByArea();
    expect(mockGet).toHaveBeenCalledWith('/contracts/stats/by-area');
    expect(result).toEqual(data);
  });

  it('getContractsTimeline() calls GET /contracts/stats/timeline', async () => {
    const data = [{ month: '2024-01', count: 3 }];
    mockGet.mockResolvedValue({ data });
    const result = await contractsService.getContractsTimeline();
    expect(mockGet).toHaveBeenCalledWith('/contracts/stats/timeline');
    expect(result).toEqual(data);
  });

  it('getTopManagers() calls GET /contracts/stats/top-managers', async () => {
    const data = [{ managerName: 'John', contractsCount: 10 }];
    mockGet.mockResolvedValue({ data });
    const result = await contractsService.getTopManagers();
    expect(mockGet).toHaveBeenCalledWith('/contracts/stats/top-managers');
    expect(result).toEqual(data);
  });

  it('downloadImportTemplate() calls GET /contracts/import/template with blob responseType', async () => {
    const blob = new Blob(['data']);
    mockGet.mockResolvedValue({ data: blob });
    const result = await contractsService.downloadImportTemplate();
    expect(mockGet).toHaveBeenCalledWith('/contracts/import/template', { responseType: 'blob' });
    expect(result).toBe(blob);
  });

  it('importExcel() calls POST /contracts/import/excel with a multipart form', async () => {
    const result = { imported: 3, errors: [] };
    mockPost.mockResolvedValue({ data: result });
    const file = new File(['content'], 'contracts.xlsx');
    const returned = await contractsService.importExcel(file);
    expect(mockPost).toHaveBeenCalledWith(
      '/contracts/import/excel',
      expect.any(FormData),
      { headers: { 'Content-Type': 'multipart/form-data' } },
    );
    expect(returned).toEqual(result);
  });
});

// ─── contractWorkflowService ─────────────────────────────────────────────────

describe('contractWorkflowService', () => {
  it('submit() calls POST /contracts/:id/workflow/submit', async () => {
    mockPost.mockResolvedValue({});
    await contractWorkflowService.submit(uid(1));
    expect(mockPost).toHaveBeenCalledWith(`/contracts/${uid(1)}/workflow/submit`);
  });

  it('approve() calls POST /contracts/:id/workflow/approve', async () => {
    mockPost.mockResolvedValue({});
    await contractWorkflowService.approve(uid(1));
    expect(mockPost).toHaveBeenCalledWith(`/contracts/${uid(1)}/workflow/approve`);
  });

  it('reject() calls POST /contracts/:id/workflow/reject with a comment', async () => {
    mockPost.mockResolvedValue({});
    await contractWorkflowService.reject(uid(1), 'Missing signature');
    expect(mockPost).toHaveBeenCalledWith(`/contracts/${uid(1)}/workflow/reject`, { comment: 'Missing signature' });
  });

  it('getEvents() calls GET /contracts/:id/workflow/events and returns the events', async () => {
    const events = [{
      id: uid(1), fromStage: null, toStage: 'IN_REVIEW' as const, action: 'SUBMIT' as const,
      actorUsername: 'user1', comment: null, createdAt: '2025-01-01',
    }];
    mockGet.mockResolvedValue({ data: events });
    const result = await contractWorkflowService.getEvents(uid(1));
    expect(mockGet).toHaveBeenCalledWith(`/contracts/${uid(1)}/workflow/events`);
    expect(result).toEqual(events);
  });
});

// ─── dashboardService ────────────────────────────────────────────────────────

describe('dashboardService', () => {
  it('getStats() calls GET /contracts/stats', async () => {
    const data = { total: 10, active: 5, expiring: 2, expired: 3, draft: 0 };
    mockGet.mockResolvedValue({ data });
    const result = await dashboardService.getStats();
    expect(mockGet).toHaveBeenCalledWith('/contracts/stats');
    expect(result).toEqual(data);
  });

  it('getInvoicingSummary() calls GET /contracts/stats/invoicing-summary', async () => {
    const data = { year: 2026, expectedYtd: 100000, invoicedYtd: 94500, variance: -5500, variancePercent: -5.5 };
    mockGet.mockResolvedValue({ data });
    const result = await dashboardService.getInvoicingSummary();
    expect(mockGet).toHaveBeenCalledWith('/contracts/stats/invoicing-summary');
    expect(result).toEqual(data);
  });
});

// ─── rolesService ────────────────────────────────────────────────────────────

describe('rolesService', () => {
  it('list() calls GET /roles', async () => {
    const data = [{ id: uid(1), name: 'ADMIN' }];
    mockGet.mockResolvedValue({ data });
    const result = await rolesService.list();
    expect(mockGet).toHaveBeenCalledWith('/roles');
    expect(result).toEqual(data);
  });
});

// ─── contractTemplatesService ─────────────────────────────────────────────────

describe('contractTemplatesService', () => {
  const template = { id: uid(1), name: 'NDA', autoRenew: false };
  const payload = { name: 'NDA', autoRenew: false };

  it('list() calls GET /contract-templates', async () => {
    mockGet.mockResolvedValue({ data: [template] });
    const result = await contractTemplatesService.list();
    expect(mockGet).toHaveBeenCalledWith('/contract-templates');
    expect(result).toEqual([template]);
  });

  it('getById() calls GET /contract-templates/:id', async () => {
    mockGet.mockResolvedValue({ data: template });
    const result = await contractTemplatesService.getById(uid(1));
    expect(mockGet).toHaveBeenCalledWith(`/contract-templates/${uid(1)}`);
    expect(result).toEqual(template);
  });

  it('create() calls POST /contract-templates', async () => {
    mockPost.mockResolvedValue({ data: { id: uid(1), ...payload } });
    const result = await contractTemplatesService.create(payload);
    expect(mockPost).toHaveBeenCalledWith('/contract-templates', payload);
    expect(result).toEqual({ id: uid(1), ...payload });
  });

  it('update() calls PUT /contract-templates/:id', async () => {
    mockPut.mockResolvedValue({ data: { id: uid(1), ...payload } });
    const result = await contractTemplatesService.update(uid(1), payload);
    expect(mockPut).toHaveBeenCalledWith(`/contract-templates/${uid(1)}`, payload);
    expect(result).toEqual({ id: uid(1), ...payload });
  });

  it('delete() calls DELETE /contract-templates/:id', async () => {
    mockDelete.mockResolvedValue({});
    await contractTemplatesService.delete(uid(1));
    expect(mockDelete).toHaveBeenCalledWith(`/contract-templates/${uid(1)}`);
  });

  it('instantiate() calls POST /contract-templates/:id/instantiate', async () => {
    const instantiatePayload = { counterpartyId: uid(1), contractNumber: 'CTR-001', startDate: '2024-01-01' };
    const contract = { id: uid(10), counterparty: { id: uid(1), name: 'Acme', type: 'CUSTOMER' } };
    mockPost.mockResolvedValue({ data: contract });
    const result = await contractTemplatesService.instantiate(uid(1), instantiatePayload);
    expect(mockPost).toHaveBeenCalledWith(`/contract-templates/${uid(1)}/instantiate`, instantiatePayload);
    expect(result).toEqual(contract);
  });
});

// ─── calendarFeedService ─────────────────────────────────────────────────────

describe('calendarFeedService', () => {
  it('getUrl() calls GET /users/me/calendar-feed and returns the url', async () => {
    mockGet.mockResolvedValue({ data: { url: 'https://api.example.com/feed/abc.ics' } });
    const result = await calendarFeedService.getUrl();
    expect(mockGet).toHaveBeenCalledWith('/users/me/calendar-feed');
    expect(result).toBe('https://api.example.com/feed/abc.ics');
  });

  it('regenerate() calls POST /users/me/calendar-feed/regenerate and returns the new url', async () => {
    mockPost.mockResolvedValue({ data: { url: 'https://api.example.com/feed/def.ics' } });
    const result = await calendarFeedService.regenerate();
    expect(mockPost).toHaveBeenCalledWith('/users/me/calendar-feed/regenerate');
    expect(result).toBe('https://api.example.com/feed/def.ics');
  });
});

// ─── organizationService ─────────────────────────────────────────────────────

describe('organizationService', () => {
  const organization = {
    id: uid(1), name: 'Acme', slug: 'acme', subscriptionTier: 'FREE',
    iban: null, bic: null, createdAt: '2024-01-01',
  };

  it('getMine() calls GET /organizations/me', async () => {
    mockGet.mockResolvedValue({ data: organization });
    const result = await organizationService.getMine();
    expect(mockGet).toHaveBeenCalledWith('/organizations/me');
    expect(result).toEqual(organization);
  });

  it('update() calls PUT /organizations/me with payload', async () => {
    const payload = { name: 'Acme Corp', iban: 'IT60X0542811101000000123456' };
    const updated = { ...organization, ...payload };
    mockPut.mockResolvedValue({ data: updated });
    const result = await organizationService.update(payload);
    expect(mockPut).toHaveBeenCalledWith('/organizations/me', payload);
    expect(result).toEqual(updated);
  });

  it('getUsage() calls GET /organizations/me/usage', async () => {
    const usage = { contractsUsed: 8, contractsLimit: 15 };
    mockGet.mockResolvedValue({ data: usage });
    const result = await organizationService.getUsage();
    expect(mockGet).toHaveBeenCalledWith('/organizations/me/usage');
    expect(result).toEqual(usage);
  });

  it('startProCheckout() calls POST /billing/checkout-session and returns the URL', async () => {
    mockPost.mockResolvedValue({ data: { url: 'https://checkout.stripe.com/c/pay/cs_test_1' } });
    const result = await organizationService.startProCheckout();
    expect(mockPost).toHaveBeenCalledWith('/billing/checkout-session');
    expect(result).toBe('https://checkout.stripe.com/c/pay/cs_test_1');
  });

  it('openBillingPortal() calls POST /billing/portal-session and returns the URL', async () => {
    mockPost.mockResolvedValue({ data: { url: 'https://billing.stripe.com/p/session/test_1' } });
    const result = await organizationService.openBillingPortal();
    expect(mockPost).toHaveBeenCalledWith('/billing/portal-session');
    expect(result).toBe('https://billing.stripe.com/p/session/test_1');
  });

  it('requestDeletion() posts password and retyped name, returns the code timings', async () => {
    mockPost.mockResolvedValue({ data: { expiresInMinutes: 15, resendCooldownSeconds: 60 } });
    const result = await organizationService.requestDeletion({ password: 'p', organizationName: 'Acme' });
    expect(mockPost).toHaveBeenCalledWith('/organizations/me/deletion', { password: 'p', organizationName: 'Acme' });
    expect(result).toEqual({ expiresInMinutes: 15, resendCooldownSeconds: 60 });
  });

  it('confirmDeletion() posts the code and returns the scheduled date', async () => {
    mockPost.mockResolvedValue({ data: { scheduledFor: '2026-12-03T02:00:00' } });
    const result = await organizationService.confirmDeletion('123456');
    expect(mockPost).toHaveBeenCalledWith('/organizations/me/deletion/confirm', { code: '123456' });
    expect(result.scheduledFor).toBe('2026-12-03T02:00:00');
  });

  it('cancelDeletion() calls DELETE /organizations/me/deletion', async () => {
    mockDelete.mockResolvedValue({ data: undefined });
    await organizationService.cancelDeletion();
    expect(mockDelete).toHaveBeenCalledWith('/organizations/me/deletion');
  });

  it('exportAll() downloads the ZIP as a blob with the long export timeout', async () => {
    const blob = new Blob(['zip']);
    mockGet.mockResolvedValue({
      data: blob,
      headers: { 'content-disposition': 'attachment; filename="bcm-export-acme-2026-10-29.zip"' },
    });
    const result = await organizationService.exportAll();
    expect(mockGet).toHaveBeenCalledWith('/organizations/me/export', {
      responseType: 'blob',
      timeout: 900_000,
    });
    expect(result).toEqual({ blob, filename: 'bcm-export-acme-2026-10-29.zip' });
  });

  it('exportAll() falls back to a dated name when Content-Disposition is not readable', async () => {
    mockGet.mockResolvedValue({ data: new Blob(['zip']), headers: {} });
    const result = await organizationService.exportAll();
    expect(result.filename).toMatch(/^bcm-export-\d{4}-\d{2}-\d{2}\.zip$/);
  });
});

// ─── twoFactorAuthService ────────────────────────────────────────────────────

describe('twoFactorAuthService', () => {
  it('getStatus() calls GET /users/me/2fa/status and returns enabled flag', async () => {
    mockGet.mockResolvedValue({ data: { enabled: true } });
    const result = await twoFactorAuthService.getStatus();
    expect(mockGet).toHaveBeenCalledWith('/users/me/2fa/status');
    expect(result).toBe(true);
  });

  it('setup() calls POST /users/me/2fa/setup and returns secret + otpAuthUri', async () => {
    const setup = { secret: 'ABC123', otpAuthUri: 'otpauth://totp/BCM:user?secret=ABC123' };
    mockPost.mockResolvedValue({ data: setup });
    const result = await twoFactorAuthService.setup();
    expect(mockPost).toHaveBeenCalledWith('/users/me/2fa/setup');
    expect(result).toEqual(setup);
  });

  it('confirm() calls POST /users/me/2fa/confirm with code and returns recovery codes', async () => {
    const recoveryCodes = ['code1', 'code2'];
    mockPost.mockResolvedValue({ data: { recoveryCodes } });
    const result = await twoFactorAuthService.confirm('123456');
    expect(mockPost).toHaveBeenCalledWith('/users/me/2fa/confirm', { code: '123456' });
    expect(result).toEqual(recoveryCodes);
  });

  it('disable() calls POST /users/me/2fa/disable with no body (the re-authentication carries the code)', async () => {
    mockPost.mockResolvedValue({});
    await twoFactorAuthService.disable();
    expect(mockPost).toHaveBeenCalledWith('/users/me/2fa/disable');
  });
});

// ─── invoiceMatchingService ──────────────────────────────────────────────────

describe('invoiceMatchingService', () => {
  it('confirm() calls POST .../match/confirm with no body when no override is given', async () => {
    const data = { id: uid(1), matchStatus: 'CONFIRMED' };
    mockPost.mockResolvedValue({ data });
    const result = await invoiceMatchingService.confirm(uid(1), uid(7));
    expect(mockPost).toHaveBeenCalledWith(`/contracts/${uid(1)}/invoices/${uid(7)}/match/confirm`, {});
    expect(result).toEqual(data);
  });

  it('confirm() sends the financialValueId when overriding the suggestion', async () => {
    const data = { id: uid(1), matchStatus: 'CONFIRMED' };
    mockPost.mockResolvedValue({ data });
    await invoiceMatchingService.confirm(uid(1), uid(7), uid(42));
    expect(mockPost).toHaveBeenCalledWith(`/contracts/${uid(1)}/invoices/${uid(7)}/match/confirm`, { financialValueId: uid(42) });
  });

  it('reject() calls POST .../match/reject and returns the updated invoice', async () => {
    const data = { id: uid(1), matchStatus: 'REJECTED' };
    mockPost.mockResolvedValue({ data });
    const result = await invoiceMatchingService.reject(uid(1), uid(7));
    expect(mockPost).toHaveBeenCalledWith(`/contracts/${uid(1)}/invoices/${uid(7)}/match/reject`);
    expect(result).toEqual(data);
  });

  it('recompute() calls POST .../invoices/match/recompute and returns the updated invoices', async () => {
    const data = [{ id: uid(1), matchStatus: 'SUGGESTED' }];
    mockPost.mockResolvedValue({ data });
    const result = await invoiceMatchingService.recompute(uid(1));
    expect(mockPost).toHaveBeenCalledWith(`/contracts/${uid(1)}/invoices/match/recompute`);
    expect(result).toEqual(data);
  });
});
