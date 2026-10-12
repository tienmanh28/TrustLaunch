export const MOCK_STORAGE_KEYS = [
  'trustlaunch_projects', 'trustlaunch_votes', 'trustlaunch_refunds',
  'trustlaunch_activities', 'trustlaunch_wallet',
] as const;
export type MockStorageKey = typeof MOCK_STORAGE_KEYS[number];
export type PersistenceReason = 'read-failed' | 'invalid-data' | 'write-failed' | 'external-change';
export interface PersistenceIssue {key: MockStorageKey; reason: PersistenceReason}
export type Guard<T> = (value: unknown) => value is T;
type StorageAccess = () => Pick<Storage, 'getItem' | 'setItem'>;
export interface PersistenceSession<T> {
  readonly initialValue: T;
  readonly issue: PersistenceIssue | null;
  persist(value: T): PersistenceIssue | null;
}

/** One key, one mount lifetime. Never delete, salvage, migrate or automatically unlock. */
export function createSafePersistence<T>(key: MockStorageKey, validate: Guard<T>, defaults: () => T,
  getStorage: StorageAccess = () => window.localStorage): PersistenceSession<T> {
  let baseline: string | null = null;
  let issue: PersistenceIssue | null = null;
  let initialValue: T;
  let initializeMissing = false;
  try {
    baseline = getStorage().getItem(key);
    if (baseline === null) {
      initialValue = defaults();
      initializeMissing = true;
    } else {
      const parsed: unknown = JSON.parse(baseline);
      if (validate(parsed)) initialValue = parsed;
      else {issue = {key, reason: 'invalid-data'}; initialValue = defaults();}
    }
  } catch {
    // A parse error is distinct from inaccessible storage, without exposing raw data.
    issue = {key, reason: baseline === null ? 'read-failed' : 'invalid-data'};
    initialValue = defaults();
  }
  let lastValue = initialValue;
  return {
    initialValue,
    get issue() {return issue;},
    persist(value) {
      if (issue || !initializeMissing && Object.is(lastValue, value)) return issue;
      try {
        if (!validate(value)) {issue = {key, reason: 'invalid-data'}; return issue;}
        const encoded = JSON.stringify(value);
        const storage = getStorage();
        if (storage.getItem(key) !== baseline) {
          issue = {key, reason: 'external-change'};
          return issue;
        }
        storage.setItem(key, encoded);
        baseline = encoded;
        lastValue = value;
        initializeMissing = false;
      } catch {
        // Lock immediately, including StrictMode effect replay and later actions.
        issue = {key, reason: 'write-failed'};
      }
      return issue;
    },
  };
}

export const isString = (value: unknown): value is string => typeof value === 'string';
export const isFiniteNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);
export const isBoolean = (value: unknown): value is boolean => typeof value === 'boolean';
type Check = (value: unknown) => boolean;
export const oneOf = (values: readonly string[]): Check => value =>
  typeof value === 'string' && values.includes(value);
export const arrayOf = (check: Check): Check => value => Array.isArray(value) && Array.from(value).every(check);
/** Reject extra fields so a future schema cannot be silently rewritten by an older client. */
export function hasShape(value: unknown, required: Record<string, Check>, optional: Record<string, Check> = {}): boolean {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const record = value as Record<string, unknown>;
  const known = [...Object.keys(required), ...Object.keys(optional)];
  return Object.keys(record).every(key => known.includes(key))
    && Object.entries(required).every(([key, check]) => Object.hasOwn(record, key) && check(record[key]))
    && Object.entries(optional).every(([key, check]) => !Object.hasOwn(record, key)
      || record[key] === undefined || check(record[key]));
}
