import {useState} from 'react';

const storageKey = (key: string) => `trustlaunch:beginner:${key}`;
/** Text typed here survives a reload; nothing is sent anywhere. */
export function useSaved<T>(key: string, initial: T, enabled = true) {
  const load = () => {if (!enabled) return initial; try {const raw = localStorage.getItem(storageKey(key)); return raw ? JSON.parse(raw) as T : initial;} catch {return initial;}};
  const [value, setValue] = useState<T>(load);
  return [value, (next: T) => {setValue(next); if (enabled) try {localStorage.setItem(storageKey(key), JSON.stringify(next));} catch {/* private mode: keep it in memory */}}] as const;
}
export function forget(key: string) {try {localStorage.removeItem(storageKey(key));} catch {/* nothing stored */}}
export const CREATE_DRAFT = 'create:v1';
