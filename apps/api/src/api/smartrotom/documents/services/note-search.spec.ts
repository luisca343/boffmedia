import { escapeLike, toSearchWindow } from './note-search';

describe('escapeLike', () => {
  it('escapes %, _ and backslash', () => {
    expect(escapeLike('50%_off\\x')).toBe('50\\%\\_off\\\\x');
  });
});

describe('toSearchWindow', () => {
  it('marks the first body hit, ignoring tags and case', () => {
    const w = toSearchWindow('<p>Compra <b>Pociones</b> hoy</p>', 'pociones');
    expect(w.snippet).toBe('Compra Pociones hoy');
    expect(w.snippet.substr(w.matchStart, w.matchLength)).toBe('Pociones');
  });

  it('windows a long body with ellipses and a relative offset', () => {
    const long = `${'palabra '.repeat(60)}TESORO ${'otra '.repeat(60)}`;
    const w = toSearchWindow(`<p>${long}</p>`, 'tesoro');
    expect(w.snippet.length).toBeLessThan(200);
    expect(w.snippet.startsWith('…')).toBe(true);
    expect(w.snippet.endsWith('…')).toBe(true);
    expect(w.snippet.substr(w.matchStart, w.matchLength)).toBe('TESORO');
  });

  it('decodes entities before matching', () => {
    const w = toSearchWindow('<p>Tom &amp; Jerry</p>', '& jerry');
    expect(w.snippet.substr(w.matchStart, w.matchLength)).toBe('& Jerry');
  });

  it('title-only match returns the body start with no mark', () => {
    const w = toSearchWindow('<p>Nada que ver</p>', 'zzz');
    expect(w).toEqual({
      snippet: 'Nada que ver',
      matchStart: 0,
      matchLength: 0,
    });
  });

  it('is safe on empty content', () => {
    expect(toSearchWindow('', 'ab')).toEqual({
      snippet: '',
      matchStart: 0,
      matchLength: 0,
    });
  });
});
