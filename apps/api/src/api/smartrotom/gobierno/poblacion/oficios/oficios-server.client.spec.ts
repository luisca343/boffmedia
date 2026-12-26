import { wingullHttp } from '@api/_utils/http/wingull-http';
import { OficiosServerClient } from './oficios-server.client';

jest.mock('@api/_utils/http/wingull-http', () => ({
  wingullHttp: { post: jest.fn() },
}));

const post = wingullHttp.post as jest.Mock;
const UUID = '11111111-1111-4111-8111-111111111111';
const client = (url?: string) =>
  new OficiosServerClient({ get: () => url } as any);

describe('OficiosServerClient', () => {
  beforeEach(() => post.mockReset());

  it('sends the whole list and reads what was applied', async () => {
    post.mockResolvedValue({
      data: { data: { done: ['WINGULL2_MECANICO', 'WINGULL2_ADMIN', 7] } },
    });
    expect(
      await client('http://teras').apply(UUID, ['WINGULL2_MECANICO']),
    ).toEqual(['WINGULL2_MECANICO']);
    expect(post).toHaveBeenCalledWith(
      'http://teras/oficios',
      { uuid: UUID, oficios: ['WINGULL2_MECANICO'] },
      { timeout: 8000 },
    );
  });

  it('answers null on an error, a strange body or no address', async () => {
    post.mockRejectedValueOnce({ response: { status: 401 } });
    expect(await client('http://teras').apply(UUID, [])).toBeNull();
    post.mockResolvedValueOnce({ data: 'ok' });
    expect(await client('http://teras').apply(UUID, [])).toBeNull();
    post.mockClear();
    expect(await client().apply(UUID, [])).toBeNull();
    expect(post).not.toHaveBeenCalled();
  });
});
