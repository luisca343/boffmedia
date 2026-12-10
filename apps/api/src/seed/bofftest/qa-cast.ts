import { ROSTER } from './roster';

function player(username: string) {
  const entry = ROSTER.find(([name]) => name === username);
  if (!entry) throw new Error('Unknown fixture actor: ' + username);
  return { username: entry[0], boffmediaName: entry[1], uuid: entry[2] };
}

export const DEMO_CAST = [
  ['LolaBrujulaQA', 'Lola Brújula', 'Yinarimi'],
  ['NicoTramaQA', 'Nico Trama', 'ProfesorFicus'],
  ['VeraMareaQA', 'Vera Marea', 'Hammer20lancer'],
  ['InesTintaQA', 'Inés Tinta', 'PrimaDonnut'],
  ['AlbaNieblaQA', 'Alba Niebla', 'potimax'],
].map(([oldName, byline, username], index) => ({
  ...player(username),
  oldName,
  byline,
  oldUuid: '87cc3c9f-befa-4bb5-ba01-' + String(index + 1).padStart(12, '0'),
}));

export const FURRET_CAST = [
  'Luisca343',
  'Yinarimi',
  'PrimaDonnut',
  'SrKamina',
  'Shu_MkII',
  'NeosMaxi',
].map((username, index) => ({
  ...player(username),
  oldName: 'QA_Furret' + String(index + 1),
  oldUuid: '00000000-0000-0000-0000-00000000f00' + String(index + 1),
}));

export const PLATFORM_CAST = [
  ['alba', 'Yinarimi'],
  ['bruno', 'seventvt'],
  ['celia', 'PrimaDonnut'],
  ['dario', 'Drillagann'],
  ['spectator', 'BikMoore'],
  ['content', 'ProfesorFicus'],
  ['admin', 'SrKamina'],
  ['unverified', 'perezosoman'],
  ['reset', 'steel486'],
].map(([alias, username]) => ({
  ...player(username),
  oldName: 'qa-p3-' + alias,
}));
