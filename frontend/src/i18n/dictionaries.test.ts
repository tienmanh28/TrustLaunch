import {isValidElement, type ReactNode} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {createElement, Fragment} from 'react';
import {MemoryRouter} from 'react-router-dom';
import {afterEach, describe, expect, it} from 'vitest';
import {applyLocaleForTest, messages, type BundleName, type Locale} from './index';

/** Every text of every bundle. Texts with values are called with recognisable ones, so a value lost in translation shows. */
const BUNDLES: BundleName[] = ['core', 'sepolia', 'lab', 'research', 'full'];
const VIETNAMESE = /[ăâđêôơưĂÂĐÊÔƠƯ\u1ea0-\u1ef9áàãạảéèẽẹẻíìĩỉịóòõọỏúùũụủýỳỹỷỵ]/;
/** Vietnamese that an English text may contain: the name of the Vietnamese version. */
const allowed = (text: string) => text.replaceAll('Tiếng Việt', '');

type Leaf = {path: string; value: unknown};
function leaves(value: unknown, path: string): Leaf[] {
  if (value && typeof value === 'object' && !isValidElement(value)) return Object.entries(value).flatMap(([key, item]) => leaves(item, `${path}.${key}`));
  return [{path, value}];
}
const read = (locale: Locale) => {applyLocaleForTest(locale); return new Map(BUNDLES.flatMap(name => leaves(messages(name), name)).map(leaf => [leaf.path, leaf.value]));};
afterEach(() => applyLocaleForTest('vi'));
const vi = read('vi'), en = read('en');

const wrap = (text: ReactNode) => createElement(Fragment, null, text);
/** 7 for counts and "7" for prepared text print alike; a function stands for a link around part of the sentence. */
function call(value: unknown, sample: unknown): string | undefined {
  try {
    const out = typeof value === 'function' ? value(...Array.from({length: Math.max(value.length, 1)}, (_, index) => sample === 'wrap' ? wrap : index === 0 && sample === 'mixed' ? wrap : 41 + index)) : value;
    return textOf(out);
  } catch {return undefined;}
}
function textOf(out: unknown): string | undefined {
  if (out === undefined || out === null || typeof out === 'boolean') return '';
  if (typeof out === 'string' || typeof out === 'number') return String(out);
  if (typeof out === 'object' && !isValidElement(out) && !Array.isArray(out)) return Object.values(out as object).map(textOf).join(' ');
  return renderToStaticMarkup(createElement(MemoryRouter, null, out as ReactNode));
}
const samples = ['values', 'wrap', 'mixed'];
const rendered = (value: unknown) => {for (const sample of samples) {const text = call(value, sample); if (text !== undefined) return text;} return undefined;};
const source = (value: unknown) => typeof value === 'function' ? String(value) : '';

describe('the two dictionaries', () => {
  it('have the same keys, and the same kind of text under each', () => {
    expect([...en.keys()].sort()).toEqual([...vi.keys()].sort());
    expect([...vi].filter(([path, value]) => typeof value !== typeof en.get(path)).map(([path]) => path)).toEqual([]);
  });
  it('have no empty text on one side only', () => {
    expect([...vi].filter(([path, value]) => typeof value === 'string' && !value.trim() !== !String(en.get(path)).trim()).map(([path]) => path)).toEqual([]);
  });
  it('leave no Vietnamese in the English one', () => {
    // The source of a function shows the branches that one call does not reach.
    expect([...en].filter(([, value]) => VIETNAMESE.test(allowed(`${rendered(value) ?? ''}${source(value)}`))).map(([path, value]) => `${path}: ${rendered(value)}`)).toEqual([]);
  });
  it('print every value they are given', () => {
    const lost = [...vi].flatMap(([path, value]) => {
      const a = rendered(value), b = rendered(en.get(path));
      if (typeof value !== 'function' || a === undefined || b === undefined) return [];
      return ['41', '42', '43', '44'].filter(token => a.includes(token) !== b.includes(token)).map(token => `${path} (${token}): ${a} | ${b}`);
    });
    expect(lost).toEqual([]);
  });
});
