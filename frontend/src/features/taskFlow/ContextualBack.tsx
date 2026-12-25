import {
  createContext,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import {
  Link,
  useLocation,
  useNavigate,
  useNavigationType,
} from 'react-router-dom';
import type {ReactNode} from 'react';
import {messages} from '../../i18n';

const t = () => messages('core').contextualBack;
const EntryContext = createContext('standalone');
const PreviousContext = createContext(false);
const marker = 'trustlaunchPreviousEntry';
export function ContextualNavigation({children}: {children: ReactNode}) {
  const location = useLocation(),
    action = useNavigationType(),
    previous = useRef(location.key);
  const [canBack, setCanBack] = useState(
    Boolean(window.history.state?.[marker]),
  );
  const priorBack = useRef(canBack);
  useLayoutEffect(() => {
    if (
      previous.current !== location.key &&
      (action === 'PUSH' || (action === 'REPLACE' && priorBack.current))
    ) {
      window.history.replaceState(
        {...window.history.state, [marker]: true},
        '',
      );
    }
    setCanBack(window.history.state?.[marker] === true);
    priorBack.current = window.history.state?.[marker] === true;
    previous.current = location.key;
  }, [location.key, action]);
  return (
    <EntryContext.Provider value={location.key}>
      <PreviousContext.Provider value={canBack}>
        {children}
      </PreviousContext.Provider>
    </EntryContext.Provider>
  );
}
/** Native history is the sole stack. Fallback links describe a destination, never pretend to be Back. */
export function ContextualBack({
  fallback,
  label,
  fallbackInBreadcrumb = false,
}: {
  fallback: string;
  label: string;
  fallbackInBreadcrumb?: boolean;
}) {
  const canBack = useContext(PreviousContext),
    navigate = useNavigate();
  if (!canBack && fallbackInBreadcrumb) return null;
  return canBack ? (
    <button
      className="tl-action tl-action--secondary tl-link contextual-back"
      onClick={() => navigate(-1)}
    >
      {t().back}
    </button>
  ) : (
    <Link
      className="tl-action tl-action--secondary tl-link contextual-back"
      to={fallback}
    >
      {label}
    </Link>
  );
}

export function useReadingState<T>(name: string, initial: T) {
  const key = useContext(EntryContext),
    storageKey = `trustlaunch:state:${key}:${name}`;
  const [value, setValue] = useState<T>(() => {
    try {
      const raw =
        key === 'standalone' ? null : sessionStorage.getItem(storageKey);
      return raw
        ? JSON.parse(raw, (_k, v) =>
            typeof v === 'object' && v !== null && typeof v.bigint === 'string'
              ? BigInt(v.bigint)
              : v,
          )
        : initial;
    } catch {
      return initial;
    }
  });
  const update = (next: T | ((previous: T) => T)) =>
    setValue((previous) => {
      const resolved =
        typeof next === 'function' ? (next as (p: T) => T)(previous) : next;
      try {
        if (key === 'standalone') return resolved;
        sessionStorage.setItem(
          storageKey,
          JSON.stringify(resolved, (_k, v) =>
            typeof v === 'bigint' ? {bigint: String(v)} : v,
          ),
        );
        const keys = Object.keys(sessionStorage).filter((k) =>
          k.startsWith('trustlaunch:state:'),
        );
        if (keys.length > 100) sessionStorage.removeItem(keys[0]);
      } catch {
        /* unavailable storage */
      }
      return resolved;
    });
  return [value, update] as const;
}
