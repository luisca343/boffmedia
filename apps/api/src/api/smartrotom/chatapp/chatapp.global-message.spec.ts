import { BadRequestException } from '@nestjs/common';
import { ChatappFacadeService } from './chatapp.facade.service';
import { MessageType } from './dto/message.dto';

/**
 * POST global-message broadcasts to every socket. It must refuse the kinds only
 * the server writes, exactly like the per-chat route does.
 */
function build() {
  const logger = { log: jest.fn(), error: jest.fn(), warn: jest.fn() };
  const messageService = {
    createGlobalMessage: jest.fn(async () => ({
      messageId: 1,
      message: { id: 1, type: 'text', text: 'hola' },
    })),
  };
  const gateway = { server: { emit: jest.fn() }, users: new Map() };
  const facade = new ChatappFacadeService(
    logger as never,
    {} as never,
    messageService as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    gateway as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    { notify: jest.fn() } as never,
  );
  return { facade, messageService };
}

const A = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa';

describe('global message type whitelist', () => {
  it.each([
    MessageType.MONEY,
    MessageType.ANNOUNCEMENT,
    MessageType.SYSTEM,
    MessageType.CALL,
  ])('refuses the server-only kind %s and writes nothing', async (type) => {
    const { facade, messageService } = build();
    await expect(
      facade.createGlobalMessage({ uuid: A, message: '{}', type }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(messageService.createGlobalMessage).not.toHaveBeenCalled();
  });

  it('still accepts a text message', async () => {
    const { facade, messageService } = build();
    await facade
      .createGlobalMessage({ uuid: A, message: 'hola', type: MessageType.TEXT })
      .catch(() => undefined);
    expect(messageService.createGlobalMessage).toHaveBeenCalledTimes(1);
  });
});
