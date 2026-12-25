import pages from './pageMeta.json' with {type: 'json'};

export interface PageMeta {title: string; description: string}
/**
 * English titles and descriptions of the main pages, written into the static HTML for search engines and shared links.
 * The page itself then uses the visitor's language (i18n/messages/core/pageMeta).
 */
export const PAGE_META: Record<string, PageMeta> = pages;
export const SITE = 'TrustLaunch', SITE_URL = 'https://trustlaunch.pages.dev', SHARE_IMAGE = '/assets/trustlaunch-share.png';
export const fullTitle = (title: string) => title.startsWith(SITE) ? title : `${title} | ${SITE}`;

const escape = (text: string) => text.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
/**
 * The published index.html with another page's title and description. Link previews read only this first answer and run
 * no script, so each main page needs its own copy. Throws when a tag is missing or doubled, instead of leaving it wrong.
 */
export function pageHtml(html: string, {title, description}: PageMeta): string {
  const put = (text: string, pattern: RegExp, value: string) => {
    if ([...text.matchAll(new RegExp(pattern, 'g'))].length !== 1) throw new Error(`Expected exactly one ${pattern}`);
    return text.replace(pattern, (_, before: string, after: string) => before + escape(value) + after);
  };
  const meta = (name: string) => new RegExp(`(<meta (?:name|property)="${name}" content=")[^"]*(")`);
  return [[/(<title>)[^<]*(<\/title>)/, fullTitle(title)], [meta('description'), description], [meta('og:title'), fullTitle(title)], [meta('og:description'), description]]
    .reduce((text, [pattern, value]) => put(text, pattern as RegExp, value as string), html);
}
