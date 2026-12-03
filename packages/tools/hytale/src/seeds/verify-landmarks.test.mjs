import { expect, it } from 'vitest';
import { compareLandmarks } from '../../../../../services/hytale-seed-worker/scripts/verify-landmarks.mjs';

const spawn = { x: 1, y: 2, z: 3 };
const spawnMarker = { ...spawn, id: 'spawn:1:3', name: 'spawn', category: 'spawn' };
const temple = { x: 4, y: 5, z: 6, id: 'temple:4:6', name: 'temple', category: 'temple' };
const reference = { spawns: [spawn], markers: [spawnMarker, temple] };

it('requires the complete landmark collections regardless of order', () => {
  expect(compareLandmarks('1', { ...reference, markers: [temple, spawnMarker] }, reference)).toEqual([]);
  expect(compareLandmarks('1', { ...reference, markers: [spawnMarker] }, reference)).toMatchObject([{ kind: 'marker' }]);
  expect(compareLandmarks('1', { ...reference, markers: [spawnMarker, temple, temple] }, reference)).toMatchObject([{ kind: 'marker' }]);
  expect(compareLandmarks('1', { ...reference, spawns: [] }, reference)).toMatchObject([{ kind: 'spawn' }]);
  expect(compareLandmarks('1', { ...reference, markers: [spawnMarker, { ...temple, y: 0 }] }, reference)).toMatchObject([{ kind: 'marker' }]);
});
