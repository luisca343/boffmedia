import { isDeepStrictEqual } from 'node:util';

function positions(spawns) {
  return spawns.map(({ x, y, z }) => JSON.stringify([x, y, z])).sort();
}

function landmarks(markers) {
  return markers.map(({ id, category, name, x, y, z }) => JSON.stringify([id, category, name, x, y, z])).sort();
}

export function compareLandmarks(seed, actual, reference) {
  const failures = [];
  if (!isDeepStrictEqual(positions(actual.spawns), positions(reference.spawns))) {
    failures.push({ seed, kind: 'spawn', actual: actual.spawns, reference: reference.spawns });
  }
  if (!isDeepStrictEqual(landmarks(actual.markers), landmarks(reference.markers))) {
    failures.push({ seed, kind: 'marker', actual: actual.markers, reference: reference.markers });
  }
  return failures;
}
