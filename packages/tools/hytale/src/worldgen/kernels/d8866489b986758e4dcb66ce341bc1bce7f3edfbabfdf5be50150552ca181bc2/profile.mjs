/** Resolve a seed-independent graph emitted by the development exporter. */
export function loadProfile(input) {
  if (input?.schema !== 1 || input.provider !== 'Hytale' || input.config !== 'Default' || !Array.isArray(input.nodes) || input.nodes.length > 200000) throw new Error('Unsupported Hytale profile');
  const nodes = input.nodes.map((node) => {
    if (!node || typeof node.type !== 'string' || node.type.length > 200) throw new Error('Invalid profile node');
    return Object.create(null);
  });
  const resolve = (value) => {
    if (Array.isArray(value)) return value.map(resolve);
    if (value && typeof value === 'object') {
      if (Object.keys(value).length === 1 && Object.hasOwn(value, 'ref')) {
        if (!Number.isInteger(value.ref) || !nodes[value.ref]) throw new Error('Invalid profile reference');
        return nodes[value.ref];
      }
      const result = Object.create(null);
      for (const [key, entry] of Object.entries(value)) {
        if (['__proto__', 'constructor', 'prototype'].includes(key)) throw new Error('Unsafe profile key');
        result[key] = resolve(entry);
      }
      return result;
    }
    return value;
  };
  for (let i = 0; i < nodes.length; i++) Object.assign(nodes[i], resolve(input.nodes[i]));
  return resolve(input.roots);
}
