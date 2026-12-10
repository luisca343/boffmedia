import { ConfigService } from '@nestjs/config';
import { wingullHttp } from '@/api/_utils/http/wingull-http';
import { QuestAction } from '../dto/quest-action.dto';
import { QuestActionsService } from './quest-actions.service';

jest.mock('@/api/_utils/http/wingull-http', () => ({
  wingullHttp: { post: jest.fn() },
}));

const post = wingullHttp.post as jest.Mock;
const HOST = 'http://teras.internal.example:34370';
const UUID = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa';

const refusal = (status: number, error: string) => ({
  response: {
    status,
    data: { ok: false, error, message: 'prose from teras, logs only' },
  },
});

async function failure(promise: Promise<unknown>) {
  try {
    await promise;
  } catch (e: any) {
    // Domain errors carry statusCode/code/userMessage(); the remaining HttpExceptions a response body.
    if (typeof e.userMessage === 'function') {
      return {
        status: e.statusCode,
        body: {
          code: e.code,
          userMessage: e.userMessage(),
          message: e.message,
        },
      };
    }
    return { status: e.getStatus(), body: e.getResponse() };
  }
  throw new Error('expected the call to fail');
}

describe('QuestActionsService', () => {
  let service: QuestActionsService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new QuestActionsService({
      get: () => HOST,
    } as unknown as ConfigService);
  });

  it.each([
    [QuestAction.ACCEPT, 'start'],
    [QuestAction.ABANDON, 'stop'],
    [QuestAction.FINISH, 'finish'],
  ])(
    'maps %s to POST /quests/%s with the uuid and quest id',
    async (action, route) => {
      post.mockResolvedValue({
        data: { ok: true, questId: 12, status: 'ACTIVE' },
      });

      const result = await service.run(UUID, 12, action);

      expect(result).toEqual({ questId: 12, status: 'ACTIVE' });
      expect(post).toHaveBeenCalledTimes(1);
      expect(post.mock.calls[0][0]).toBe(`${HOST}/quests/${route}`);
      expect(post.mock.calls[0][1]).toEqual({ uuid: UUID, questId: 12 });
    },
  );

  it('fails closed with the generic 503 when WINGULL_API is not set', async () => {
    const unset = new QuestActionsService({
      get: () => undefined,
    } as unknown as ConfigService);

    const { status, body } = await failure(
      unset.run(UUID, 3, QuestAction.ACCEPT),
    );

    expect(status).toBe(503);
    expect(body.message).toBe('Quest server unavailable');
    expect(post).not.toHaveBeenCalled();
  });

  it('refuses a blank uuid without calling teras', async () => {
    const { status, body } = await failure(
      service.run(' ', 1, QuestAction.ACCEPT),
    );
    expect(status).toBe(400);
    expect(body.code).toBe('MISIONES_ACTION_INVALID');
    expect(post).not.toHaveBeenCalled();
  });

  it('treats a malformed success body as the quest server being unavailable', async () => {
    post.mockResolvedValue({ data: { ok: true, questId: 1, status: 'WAT' } });
    const { status } = await failure(service.run(UUID, 1, QuestAction.ACCEPT));
    expect(status).toBe(503);
  });

  describe('teras errors', () => {
    it.each([
      [422, 'player_offline', 422, 'MISIONES_PLAYER_OFFLINE'],
      [404, 'unknown_quest', 404, 'MISIONES_QUEST_NOT_FOUND'],
      [400, 'bad_request', 400, 'MISIONES_ACTION_INVALID'],
      [409, 'already_active', 409, 'MISIONES_ACTION_REFUSED'],
      [409, 'cannot_accept', 409, 'MISIONES_ACTION_REFUSED'],
      [409, 'not_active', 409, 'MISIONES_ACTION_REFUSED'],
      [422, 'completion_not_instant', 422, 'MISIONES_FINISH_NOT_ALLOWED'],
      [422, 'objectives_not_met', 422, 'MISIONES_FINISH_NOT_ALLOWED'],
      [401, 'unauthorized', 503, undefined],
      [405, 'method_not_allowed', 503, undefined],
      [500, 'internal_error', 503, undefined],
      [503, 'server_busy', 503, undefined],
      [503, 'quests_unavailable', 503, undefined],
      [418, 'something_new', 503, undefined],
    ])('%s %s -> %s %s', async (tStatus, tCode, status, code) => {
      post.mockRejectedValue(refusal(tStatus, tCode));

      const out = await failure(service.run(UUID, 7, QuestAction.FINISH));

      expect(out.status).toBe(status);
      expect(out.body.code).toBe(code);
      expect(out.body.userMessage).toEqual(expect.any(String));
      // teras' prose is never passed on
      expect(JSON.stringify(out.body)).not.toContain('prose from teras');
    });

    it('branches on the error code, not on the message', async () => {
      post.mockRejectedValue({
        response: {
          status: 422,
          data: {
            ok: false,
            error: 'objectives_not_met',
            message: 'player_offline',
          },
        },
      });
      const { body } = await failure(service.run(UUID, 7, QuestAction.FINISH));
      expect(body.code).toBe('MISIONES_FINISH_NOT_ALLOWED');
    });

    it('answers 503 on a transport failure without leaking the upstream host', async () => {
      post.mockRejectedValue(
        Object.assign(new Error(`connect ECONNREFUSED ${HOST}`), {
          code: 'ECONNREFUSED',
        }),
      );

      const { status, body } = await failure(
        service.run(UUID, 7, QuestAction.ACCEPT),
      );

      expect(status).toBe(503);
      expect(body.message).toBe('Quest server unavailable');
      expect(JSON.stringify(body)).not.toContain('teras.internal');
      expect(JSON.stringify(body)).not.toContain('ECONNREFUSED');
    });

    it('answers 503 on a timeout', async () => {
      post.mockRejectedValue(
        Object.assign(new Error('timeout of 10000ms exceeded'), {
          code: 'ECONNABORTED',
        }),
      );
      const { status } = await failure(
        service.run(UUID, 7, QuestAction.ABANDON),
      );
      expect(status).toBe(503);
    });
  });
});
