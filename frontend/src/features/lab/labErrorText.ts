import {messages} from '../../i18n';

type LabErrors = 'merkleLabUi' | 'signatureLabUi' | 'evmTransactionLabUi' | 'powLabUi' | 'posLabUi';

/**
 * Text for an error code that came from a lab Worker, such as "rootFormat" or "indexRange:2".
 * Workers have no language, so they send the code and the page writes the sentence. An unknown code is shown as it is.
 */
export function labErrorText(module: LabErrors, code: string): string {
  const texts = messages('lab')[module] as Record<string, string | ((value: string) => string)>;
  const cut = code.indexOf(':'), key = cut < 0 ? code : code.slice(0, cut);
  const text = Object.prototype.hasOwnProperty.call(texts, key) ? texts[key] : code;
  return typeof text === 'function' ? text(code.slice(cut + 1)) : text;
}

/** Keys of the plain texts of a dictionary module: state keeps the key, so a shown notice follows the language. */
export type TextKey<T> = {[K in keyof T]: T[K] extends string ? K : never}[keyof T];
