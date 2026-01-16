import { describe, it, expect, vi } from 'vitest';
import { invokeHandler } from '../../../../test/utils';

// Mock dependencies for App Router implementation
vi.mock('@calcom/features/routing-forms/lib/getRoutedUrl', () => ({
  __esModule: true,
  getRoutedUrl: vi.fn().mockResolvedValue({ props: { mocked: true } }),
  hasEmbedPath: vi.fn().mockReturnValue(false),
}));
vi.mock('isbot', () => ({ __esModule: true, isbot: vi.fn().mockReturnValue(false) }));
vi.mock('@calcom/lib/logger', () => ({
  __esModule: true,
  default: { getSubLogger: () => ({ info: () => {} }) },
}));

describe('App Router embed route', () => {
  it('handles GET request and returns mocked body via invokeHandler', async () => {
    const mod = await import('../../../../app/router/route');
    const result = await invokeHandler(mod.GET, {
      type: 'app',
      method: 'GET',
      query: {},
      body: {},
    });
    expect(result.body).toEqual({ mocked: true });
  });
});
