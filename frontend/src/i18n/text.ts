import type {ReactNode} from 'react';

/** What a message may insert into a sentence. */
export type Value = string | number | bigint | boolean | null | undefined;
/** Wraps part of a sentence, for example in a link, so that the sentence stays whole in the dictionary. */
export type Wrap = (text: ReactNode) => ReactNode;
/** English noun after a count: 1 day, 2 days, 1.5 days. */
export const plural = (count: unknown, one: string, many: string): string => String(count) === '1' ? one : many;
