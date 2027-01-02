import {
  createAudioPlayer,
  createAudioResource,
  getVoiceConnection,
  AudioPlayerStatus,
  StreamType,
  VoiceConnection,
  NoSubscriberBehavior,
} from '@discordjs/voice';
import { env } from '@/config/env';
import { Message, User } from 'discord.js';
import { Readable } from 'stream';
import axios from 'axios';
import { CommandsService } from '../_commands/commands.service';
import pino from 'pino';

const logger = pino({ name: 'util' });

const voiceCache = new Map<string, string>();

interface QueueEntry {
  connection: VoiceConnection;
  buffer: Buffer;
}

const audioQueue: QueueEntry[] = [];

/** What the bot says out loud: the message without its links. `[text](url)`
 *  keeps its text. Empty when there was nothing else to read. */
export function spokenText(content: string): string {
  return content
    .replace(/\[([^\]]+)\]\(<?https?:\/\/[^)\s]+\)/gi, '$1')
    .replace(/<?(?:https?:\/\/|www\.)\S+/gi, ' ')
    .replace(/(?<!\S)(?:[\w-]+\.)+[a-z]{2,}\/\S*/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function playAudio(message: Message, service: CommandsService) {
  const voiceChannel = message.member!.voice.channel;

  if (!voiceChannel) {
    const channel = message.channel as any;
    return channel.send('You need to be in a voice channel to play music!');
  }

  const text = spokenText(message.content);
  if (!text) return;

  const voice = (await getVoice(service, message.author.id)) || 'Enrique';
  const buffer = await downloadAudio(voice, text.replace('#', 'almohadilla'));

  if (!buffer) {
    const channel = message.channel as any;
    return channel.send('There was an error downloading the audio');
  }

  const connection = getVoiceConnection(voiceChannel.guild.id);

  if (!connection) {
    logger.error(
      { guildId: voiceChannel.guild.id },
      'No active voice connection for guild',
    );
    return;
  }

  audioQueue.push({ connection, buffer });

  if (audioQueue.length === 1) {
    playNext();
  }
}

function playNext() {
  if (audioQueue.length === 0) return;

  const { connection, buffer } = audioQueue[0];

  const resource = createAudioResource(Readable.from(buffer), {
    inputType: StreamType.Arbitrary,
  });

  const player = createAudioPlayer({
    behaviors: { noSubscriber: NoSubscriberBehavior.Play },
  });

  player.on('stateChange', (_, newState) => {
    if (newState.status === AudioPlayerStatus.Idle) {
      audioQueue.shift();
      playNext();
    }
  });

  player.on('error', (err) => logger.error({ err }, 'Audio player error'));

  connection.subscribe(player);
  player.play(resource);
}

export async function downloadAudio(
  voice: string,
  text: string,
): Promise<Buffer | null> {
  const key = env.STREAMELEMENTS_KEY;
  const url = `https://api.streamelements.com/kappa/v2/speech?voice=${voice}&text=${encodeURIComponent(text)}&key=${key}`;

  try {
    const response = await axios.get<ArrayBuffer>(url, {
      responseType: 'arraybuffer',
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      },
    });

    return Buffer.from(response.data);
  } catch (error: any) {
    // Never the axios error itself: its config carries the full URL, which has
    // the message and our key in it.
    logger.error(
      { status: error.response?.status, code: error.code },
      'Error downloading audio',
    );
    return null;
  }
}

export async function getVoices() {
  const url = 'https://api.streamelements.com/kappa/v2/speech/voices';
  const response = await axios.get(url);

  const voices: any[] = [];
  Object.keys(response.data.voices).forEach((key, id) => {
    const nombre = `[${response.data.voices[key].languageName}] ${key}`;
    voices.push({ id: id++, value: id++, name: nombre });
  });
  return voices;
}

export async function getVoiceName(value: number): Promise<string | null> {
  const url = 'https://api.streamelements.com/kappa/v2/speech/voices';
  const response = await axios.get(url);

  const voices: any[] = [];
  Object.keys(response.data.voices).forEach((key, id) => {
    voices.push({ id: id++, value: id++, name: key });
  });

  const voice = voices.find((v) => v.value === value);
  return voice ? voice.name : null;
}

/** Saves the voice and returns its name, or null when the value is not one of
 *  the autocomplete's (a number typed by hand). */
export async function setVoice(
  service: CommandsService,
  user: User,
  value: number,
): Promise<string | null> {
  const voice = await getVoiceName(value);
  if (!voice) return null;
  await service.setTTSVoice(user, voice);
  voiceCache.set(user.id, voice);
  return voice;
}

export async function getVoice(
  service: CommandsService,
  userId: string,
): Promise<string | null> {
  return voiceCache.get(userId) || (await service.getTTSVoice(userId));
}
