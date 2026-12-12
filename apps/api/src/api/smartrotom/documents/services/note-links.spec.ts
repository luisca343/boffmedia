import { extractWikiTitles } from './note-links';

describe('extractWikiTitles', () => {
  it('reads wikilink anchors and ignores ordinary links', () => {
    const html =
      '<p>Ver <a class="wikilink" data-title="Ruta 3">Ruta 3</a> y <a href="https://x.es">web</a></p>';
    expect(extractWikiTitles(html)).toEqual(['Ruta 3']);
  });

  it('dedupes case-insensitively and keeps first appearance order', () => {
    const html =
      '<a class="wikilink" data-title="B"></a><a class="wikilink" data-title="A"></a><a class="wikilink" data-title="b"></a>';
    expect(extractWikiTitles(html)).toEqual(['B', 'A']);
  });

  it('decodes entities in the attribute and accepts extra classes and attribute order', () => {
    const html =
      '<a data-title="Tom &amp; Jerry &quot;1&quot;" href="#" class="x wikilink y">t</a>';
    expect(extractWikiTitles(html)).toEqual(['Tom & Jerry "1"']);
  });

  it('skips empty titles, missing attributes and empty input', () => {
    expect(
      extractWikiTitles(
        '<a class="wikilink" data-title="  "></a><a class="wikilink"></a>',
      ),
    ).toEqual([]);
    expect(extractWikiTitles('')).toEqual([]);
    expect(extractWikiTitles(null)).toEqual([]);
  });
});
