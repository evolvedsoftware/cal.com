import { describe, it, expect, beforeEach, vi } from 'vitest';
// Import the GET handler from App Router
import { GET as handler } from '../../../../../../app/api/trpc/aiVoiceAgent/[trpc]/route';

// Mock the createNextApiHandler to simply invoke the router and return a JSON response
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

describe('Characterization test for App Router aiVoiceAgent [trpc] route', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('should return 200 and router name via GET', async () => {
    const request = new Request('http://test.com/api/trpc/aiVoiceAgent', { method: 'GET' });
    const response = await handler(request);
    const json = await response.json();
    expect(response.status).toBe(200);
    expect(json).toEqual({ ok: true, routerName: 'aiVoiceAgentRouter' });
  });
});
