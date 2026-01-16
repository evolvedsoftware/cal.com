import { describe, it, expect, beforeEach, vi } from 'vitest';
import { invokeHandler } from '../../../../test/utils';

// Import the handler (default export)
import handler from './[trpc]';

// Mock the createNextApiHandler to return a simple JSON response
vi.mock('@calcom/trpc/server/createNextApiHandler', () => ({
  __esModule: true,
  createNextApiHandler: (router: any) => async (req: any, res: any) => {
    res.status(200).json({ ok: true, routerName: router?.name ?? 'unknown' });
  },
}));

// Mock the router used by the handler
vi.mock('@calcom/trpc/server/routers/viewer/aiVoiceAgent/_router', () => ({
  __esModule: true,
  aiVoiceAgentRouter: { name: 'aiVoiceAgentRouter' },
}));

describe('Characterization test for pages/api/trpc/aiVoiceAgent/[trpc].ts', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('returns 200 and router name', async () => {
    const res = await invokeHandler(handler, {
      type: 'pages',
      method: 'GET',
      query: {},
      body: {},
    });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true, routerName: 'aiVoiceAgentRouter' });
  });
});
