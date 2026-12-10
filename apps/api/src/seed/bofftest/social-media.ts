import { MessageType } from '../../api/smartrotom/chatapp/dto/message.dto';

export const portPhoto = '/boffmedia/img/events/wingull/banner.png';
export const wingullPhoto = '/smartrotom/img/wingull.avif';
export const furretPhoto = '/smartrotom/img/apps/furrettoday/furret2.png';

export function text(content: string) {
  return { type: MessageType.TEXT, content };
}

export function emoji(content: string) {
  return { type: MessageType.EMOJI, content };
}

export function sticker(name: string) {
  return {
    type: MessageType.STICKER,
    content: '/smartrotom/img/apps/chatapp/stickers/' + name + '.webp',
  };
}

export function photo(imageUrl: string, id: string, caption: string) {
  return {
    type: MessageType.IMAGE,
    content: JSON.stringify({
      imageUrl,
      meta: { id, caption, timestamp: Date.UTC(2026, 4, 29, 17) },
    }),
  };
}

export function point(name: string, x: number, y: number, z: number) {
  return {
    type: MessageType.WAYPOINT,
    content: JSON.stringify({
      name,
      x,
      y,
      z,
      dimension: 'minecraft:overworld',
      color: '#0d9488',
    }),
  };
}

export function call(seconds: number) {
  return { type: MessageType.CALL, content: String(seconds) };
}
