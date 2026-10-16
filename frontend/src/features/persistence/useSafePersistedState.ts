import {useEffect, useState} from 'react';
import {createSafePersistence, type Guard, type MockStorageKey, type PersistenceIssue} from './safePersistence';

export function useSafePersistedState<T>(key: MockStorageKey, validate: Guard<T>, defaults: () => T) {
  const [session] = useState(() => createSafePersistence(key, validate, defaults));
  const [value, setValue] = useState<T>(() => session.initialValue);
  const [issue, setIssue] = useState<PersistenceIssue | null>(() => session.issue);
  useEffect(() => {
    const next = session.persist(value);
    setIssue(previous => previous === next ? previous : next);
  }, [session, value]);
  return [value, setValue, issue] as const;
}
