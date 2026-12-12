import { toSnippet } from './note-snippet';

describe('toSnippet', () => {
  it('returns an empty string for empty content', () => {
    expect(toSnippet('', 'T')).toBe('');
    expect(toSnippet(null, 'T')).toBe('');
  });

  it('strips tags and decodes entities', () => {
    expect(
      toSnippet(
        '<p>Tom &amp; <strong>Jerry</strong>&nbsp;&#39;s &lt;b&gt;</p>',
        'x',
      ),
    ).toBe("Tom & Jerry 's <b>");
  });

  it('skips a leading heading equal to the title', () => {
    expect(toSnippet('<h1>Mi Nota</h1><p>Cuerpo</p>', 'mi nota')).toBe(
      'Cuerpo',
    );
  });

  it('keeps a leading heading that differs from the title', () => {
    expect(toSnippet('<h2>Otro</h2><p>Cuerpo</p>', 'Mi nota')).toBe(
      'Otro Cuerpo',
    );
  });

  it('keeps wikilink text', () => {
    expect(
      toSnippet(
        '<p>Ver <a class="wikilink" data-title="Ruta 1" href="#">Ruta 1</a> luego</p>',
        'x',
      ),
    ).toBe('Ver Ruta 1 luego');
  });

  it('reads a to-do list as its item text', () => {
    expect(
      toSnippet(
        '<ul class="todo-list"><li><label><input type="checkbox" disabled><span>Comprar</span></label></li><li><label><input type="checkbox" checked><span>Vender</span></label></li></ul>',
        'x',
      ),
    ).toBe('Comprar Vender');
  });

  it('separates table cells', () => {
    expect(
      toSnippet(
        '<table><tr><td>A</td><td>B</td></tr><tr><td>C</td><td>D</td></tr></table>',
        'x',
      ),
    ).toBe('A B C D');
  });

  it('drops base64 images and a tag cut by the head limit', () => {
    const img = `<img src="data:image/png;base64,${'A'.repeat(500)}">`;
    expect(
      toSnippet(`<p>Antes</p>${img}<p>Despues</p><img src="data:ima`, 'x'),
    ).toBe('Antes Despues');
  });

  it('cuts at 140 characters on a word boundary with an ellipsis', () => {
    const words = Array.from({ length: 60 }, (_, i) => `palabra${i}`).join(' ');
    const out = toSnippet(`<p>${words}</p>`, 'x');
    expect(out.endsWith('…')).toBe(true);
    expect(out.length).toBeLessThanOrEqual(141);
    expect(words.startsWith(out.slice(0, -1))).toBe(true);
    expect(words[out.length - 1]).toBe(' ');
  });

  it('does not cut text that fits', () => {
    expect(toSnippet('<p>corto</p>', 'x')).toBe('corto');
  });
});
