import {readFileSync} from 'node:fs';
import {describe, expect, it} from 'vitest';
import paths from '../../publication.paths.json';
import {fullTitle, PAGE_META, pageHtml, SHARE_IMAGE, SITE_URL} from './pageMeta';

const index = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
describe('titles and descriptions of the public pages', () => {
  it('belong to published pages, differ from each other and fit in a search result or a link preview', () => {
    const entries = Object.entries(PAGE_META);
    for (const [path, {title, description}] of entries) {
      expect(paths.routes.includes(path) || path.startsWith('/bat-dau/'), path).toBe(true);
      expect(fullTitle(title).length, path).toBeLessThanOrEqual(75); expect(description.length, path).toBeGreaterThanOrEqual(60); expect(description.length, path).toBeLessThanOrEqual(160);
    }
    expect(new Set(entries.map(([, item]) => item.title)).size).toBe(entries.length); expect(new Set(entries.map(([, item]) => item.description)).size).toBe(entries.length);
  });
  it('index.html is the home page', () => {expect(pageHtml(index, PAGE_META['/'])).toBe(index);});
  it('index.html points link previews at the share image by its full address, with its real size', () => {
    for (const tag of ['property="og:image"', 'name="twitter:image"']) expect(index).toContain(`<meta ${tag} content="${SITE_URL}${SHARE_IMAGE}" />`);
    const png = readFileSync(new URL(`../../public${SHARE_IMAGE}`, import.meta.url));
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]); expect(png.length).toBeLessThan(600_000);
    expect(index).toContain('<meta property="og:image:width" content="1200" />'); expect(index).toContain('<meta property="og:image:height" content="630" />');
  });
  it('escapes the words and refuses a page without its tags', () => {
    const html = pageHtml(index, {title: 'A "B" <c> & $1', description: 'x"><script>'});
    expect(html).toContain('<title>A &quot;B&quot; &lt;c&gt; &amp; $1 | TrustLaunch</title>'); expect(html).not.toContain('x"><script>');
    expect(() => pageHtml('<title>a</title>', PAGE_META['/'])).toThrow('Expected exactly one');
  });
});
