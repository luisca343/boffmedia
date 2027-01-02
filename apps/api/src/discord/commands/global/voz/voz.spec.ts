import axios from 'axios';
import { joinVoiceChannel } from '@discordjs/voice';
import { CommandsService } from '@/discord/_commands/commands.service';
import { getVoice } from '@/discord/_util/audio';
import { JoinCommand } from './join';
import { SetVozCommand } from './setVoz';

jest.mock('axios');
jest.mock('@discordjs/voice', () => ({ joinVoiceChannel: jest.fn() }));

/** getVoices() numbers the autocomplete from 1. */
const LUCIA = 2;
const user = { id: '1', username: 'luis', globalName: null, avatar: null };

function setup() {
  const onDuplicateKeyUpdate = jest.fn().mockResolvedValue(undefined);
  const values = jest.fn(() => ({ onDuplicateKeyUpdate }));
  const db = { getDrizzle: () => ({ insert: () => ({ values }) }) };
  const service = new CommandsService({} as any, db as any);
  (axios.get as jest.Mock).mockResolvedValue({
    data: {
      voices: {
        Enrique: { languageName: 'Spanish' },
        Lucia: { languageName: 'Spanish' },
      },
    },
  });
  return { service, values, onDuplicateKeyUpdate };
}

describe('/setvoz', () => {
  it('saves the voice of someone the bot had never stored', async () => {
    const { service, values, onDuplicateKeyUpdate } = setup();
    const reply = jest.fn();
    await new SetVozCommand(service).onSetVoz([{ user, reply }] as any, {
      voz: LUCIA,
    });
    expect(values).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: '1',
        username: 'luis',
        ttsVoice: 'Lucia',
      }),
    );
    expect(onDuplicateKeyUpdate).toHaveBeenCalledWith({
      set: { ttsVoice: 'Lucia' },
    });
    expect(reply).toHaveBeenCalledWith('Voz cambiada a Lucia');
    expect(await getVoice(service, '1')).toBe('Lucia');
  });

  it('saves nothing for a value that is not in the list', async () => {
    const { service, values } = setup();
    const reply = jest.fn();
    await new SetVozCommand(service).onSetVoz([{ user, reply }] as any, {
      voz: 9999,
    });
    expect(values).not.toHaveBeenCalled();
    expect(reply).toHaveBeenCalledWith(expect.stringContaining('No conozco'));
  });
});

describe('/join', () => {
  const run = async (granted: string[] | null) => {
    (joinVoiceChannel as jest.Mock).mockClear();
    const reply = jest.fn();
    const channel = granted && {
      id: '9',
      name: 'Chill',
      guild: { id: '7', voiceAdapterCreator: {} },
      permissionsFor: () => ({ has: (p: string) => granted.includes(p) }),
    };
    await new JoinCommand().onJoin([
      { member: { voice: { channel } }, client: { user: {} }, reply },
    ] as any);
    return reply.mock.calls[0][0];
  };

  it('joins the channel of whoever asks', async () => {
    expect(await run(['ViewChannel', 'Connect', 'Speak'])).toBe(
      'Ya estoy en Chill',
    );
    expect(joinVoiceChannel).toHaveBeenCalledWith(
      expect.objectContaining({ channelId: '9', guildId: '7' }),
    );
  });

  it('names the missing permissions instead of claiming it joined', async () => {
    const { content } = await run(['ViewChannel']);
    expect(content).toContain('Conectar, Hablar');
    expect(joinVoiceChannel).not.toHaveBeenCalled();
  });

  it('asks for a voice channel when they are in none', async () => {
    expect((await run(null)).content).toContain('Entra primero');
    expect(joinVoiceChannel).not.toHaveBeenCalled();
  });
});
