import { describe, it, expect, vi } from 'vitest';

// Mock the server-side props function used by the embed page
vi.mock('../../../../server/lib/router/getServerSideProps', () => ({
  __esModule: true,
  getServerSideProps: vi.fn().mockResolvedValue({ props: { mocked: true } }),
}));

// Import the exports from the embed page module
import { __test, getServerSideProps } from '../../../../pages/router/embed';

describe('embed module exports coverage', () => {
  it('should have __test export set to true', () => {
    expect(__test).toBe(true);
  });

  it('getServerSideProps should return mocked props', async () => {
    const result = await getServerSideProps({
      req: { headers: {}, url: '' },
      res: {} as any,
    } as any);
    expect(result).toEqual({ props: { mocked: true } });
  });
});
