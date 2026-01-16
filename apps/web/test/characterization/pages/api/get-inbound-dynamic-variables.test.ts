import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest';
// Mock dependencies
let mockRetellResponse: any = { general_tools: [], states: [] };
vi.mock('@calcom/lib/retellAIFetcher', () => ({
  __esModule: true,
  fetcher: vi.fn(() => Promise.resolve(mockRetellResponse)),
}));

vi.mock('@calcom/features/calAIPhone/zod-utils', () => ({
  __esModule: true,
  ZGetRetellLLMSchema: {
    parse: (x: any) => x,
  },
}));

vi.mock('@calcom/prisma', () => ({
  __esModule: true,
  default: {
    eventType: {
      findUnique: vi.fn(),
    },
  },
}));

import { fetcher } from '@calcom/lib/retellAIFetcher';
import prisma from '@calcom/prisma';

vi.mock('@calcom/features/di/containers/AvailableSlots', () => ({
  __esModule: true,
  getAvailableSlotsService: () => ({
    getAvailableSlots: vi.fn().mockResolvedValue({
      slots: {
        '2023-01-01': [{ time: '2023-01-01T10:00:00Z' }],
      },
    }),
  }),
}));

// Handler will be imported after mocks
let handler: any;
import { invokeHandler } from '../../utils';

describe('get-inbound-dynamic-variables API', () => {
beforeAll(async () => {
  const mod = await import('../../../../pages/api/get-inbound-dynamic-variables');
  handler = mod.default || mod.handler;
});

beforeEach(() => {
  mockRetellResponse = { general_tools: [], states: [] };
  vi.clearAllMocks();
});

  




  it('returns 400 for invalid payload', async () => {
    const res = await invokeHandler(handler, {
      type: 'pages',
      method: 'POST',
      body: { llm_id: 'id' }, // missing required fields
    });
    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ message: 'Invalid Payload' });
  });

  it('returns 404 when eventTypeId or timezone not found', async () => {
    // Mock fetcher to return retellLLM without tools
    // No tools, keep empty response
    const res = await invokeHandler(handler, {
      type: 'pages',
      method: 'POST',
      body: { llm_id: 'id', from_number: '123', to_number: '456' },
    });
    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({ message: 'eventTypeId or Timezone not found' });
  });

  it('returns 404 when event type not found', async () => {
    // Mock fetcher to return retellLLM with a tool
    mockRetellResponse = { general_tools: [{ event_type_id: 1, timezone: 'America/New_York' }] };
    // Prisma returns null
    prisma.eventType.findUnique.mockResolvedValueOnce(null);
    const res = await invokeHandler(handler, {
      type: 'pages',
      method: 'POST',
      body: { llm_id: 'id', from_number: '123', to_number: '456' },
    });
    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({ message: 'eventType not found id' });
  });

  it('returns 200 with formatted next_available', async () => {
    // Mock fetcher to return retellLLM with a tool
    mockRetellResponse = { general_tools: [{ event_type_id: 2, timezone: 'America/New_York' }] };
    // Prisma returns an event type
    prisma.eventType = { findUnique: vi.fn().mockResolvedValueOnce({
      id: 2,
      teamId: null,
      team: { parent: { slug: 'orgslug' } },
    }) };
    const res = await invokeHandler(handler, {
      type: 'pages',
      method: 'POST',
      body: { llm_id: 'id', from_number: '123', to_number: '456' },
    });
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('next_available');
    // The formatted string should contain the timezone abbreviation
    expect(res.body.next_available).toContain('America/New_York timezone');

  });
  it('returns 200 when eventTypeId found in states', async () => {
    // Mock fetcher to return retellLLM with a tool in states
    mockRetellResponse = {
      general_tools: [],
      states: [
        {
          tools: [{ event_type_id: 3, timezone: 'Europe/London' }],
        },
      ],
    };
    // Prisma returns an event type
    prisma.eventType = { findUnique: vi.fn().mockResolvedValueOnce({
      id: 3,
      teamId: null,
      team: { parent: { slug: null } },
    }) };
    const res = await invokeHandler(handler, {
      type: 'pages',
      method: 'POST',
      body: { llm_id: 'id', from_number: '123', to_number: '456' },
    });
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('next_available');
    // Verify formatted includes timezone
    expect(res.body.next_available).toContain('Europe/London timezone');
  });

  });
