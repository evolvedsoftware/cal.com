import { describe, it, expect, vi, beforeAll } from 'vitest';

// Mock the createNextApiHandler to capture its arguments
vi.mock('@calcom/trpc/server/createNextApiHandler', () => ({
  __esModule: true,
  createNextApiHandler: vi.fn((router, flag, name) => {
    // Return a simple object so we can inspect it later
    return { router, flag, name };
  }),
}));

// Mock the i18nRouter module
vi.mock('@calcom/trpc/server/routers/viewer/i18n/_router', () => ({
  __esModule: true,
  i18nRouter: { __mocked: true },
}));

describe('Characterization test for apps/web/pages/api/trpc/i18n/[trpc].ts', () => {
  let handler: any;
  let createNextApiHandlerMock: any;

  beforeAll(async () => {
    // Import the module after mocks are set up
    const mod = await import('../../../../../../pages/api/trpc/i18n/[trpc]');
    handler = mod.default;
    // Retrieve the mocked function for assertions
    const imported = await import('@calcom/trpc/server/createNextApiHandler');
    createNextApiHandlerMock = imported.createNextApiHandler;
  });

  it('should call createNextApiHandler with correct arguments and export its result', () => {
    expect(createNextApiHandlerMock).toHaveBeenCalledTimes(1);
    const args = createNextApiHandlerMock.mock.calls[0];
    expect(args[0]).toEqual({ __mocked: true }); // i18nRouter
    expect(args[1]).toBe(true);
    expect(args[2]).toBe('i18n');
    // The default export should be the object returned by the mock
    expect(handler).toEqual({ router: { __mocked: true }, flag: true, name: 'i18n' });
  });
});
