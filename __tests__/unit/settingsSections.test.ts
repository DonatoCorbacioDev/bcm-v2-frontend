/** The pages a feature flag switches off are left out of Impostazioni, and come back when it is on. */
describe('settingsSections: pages behind a flag', () => {
  afterEach(() => jest.resetModules());

  it('lists the contract templates only with their flag on', () => {
    jest.isolateModules(() => {
      jest.doMock('@/lib/featureFlags', () => ({ ...jest.requireActual('@/lib/featureFlags'), SHOW_CONTRACT_TEMPLATES: true }));
      const { HIDDEN_ROUTES } = jest.requireActual('@/components/settings/settingsSections') as { HIDDEN_ROUTES: string[] };
      expect(HIDDEN_ROUTES).toEqual([]);
    });
    jest.isolateModules(() => {
      jest.doMock('@/lib/featureFlags', () => ({ ...jest.requireActual('@/lib/featureFlags'), SHOW_CONTRACT_TEMPLATES: false }));
      const { HIDDEN_ROUTES } = jest.requireActual('@/components/settings/settingsSections') as { HIDDEN_ROUTES: string[] };
      expect(HIDDEN_ROUTES).toEqual(['/contract-templates']);
    });
  });
});
