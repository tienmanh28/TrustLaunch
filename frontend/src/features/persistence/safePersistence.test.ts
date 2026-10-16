import {describe, expect, it, vi} from 'vitest';
import {createSafePersistence, hasShape, isFiniteNumber, MOCK_STORAGE_KEYS} from './safePersistence';

const guard = (value: unknown): value is {n: number} => hasShape(value, {n: isFiniteNumber});
const defaults = () => ({n: 10});
function fixture(raw: string | null) {
  const map = new Map<string, string>();
  if (raw !== null) for (const key of MOCK_STORAGE_KEYS) map.set(key, raw);
  return {map, storage: {getItem: vi.fn((key: string) => map.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => {map.set(key, value);})}};
}

describe('per-key raw preservation and write locks', () => {
  it.each(MOCK_STORAGE_KEYS)('guards inaccessible getter and read for %s', key => {
    const denied = () => {throw new DOMException('blocked', 'SecurityError');};
    for (const access of [denied, () => ({getItem: denied, setItem: vi.fn()})]) {
      const session = createSafePersistence(key, guard, defaults, access);
      expect(session.initialValue).toEqual({n: 10});
      expect(session.issue?.reason).toBe('read-failed');
      expect(session.persist({n: 20})).toBe(session.issue);
    }
  });
  it.each(['', '{', 'not-json', 'null', 'true', '1', '"text"', '[]', '{}', '{"n":"1"}',
    '{"n":1,"version":2}', '{"n":1e400}', '{"n":1,"__proto__":{}}'])('never overwrites invalid raw %j', raw => {
    for (const key of MOCK_STORAGE_KEYS) {
      const f = fixture(raw), session = createSafePersistence(key, guard, defaults, () => f.storage);
      expect(session.initialValue).toEqual({n: 10});
      expect(session.issue?.reason).toBe('invalid-data');
      session.persist(session.initialValue); session.persist({n: 30});
      expect(f.storage.setItem).not.toHaveBeenCalled();
      expect(f.map.get(key)).toBe(raw);
      expect(createSafePersistence(key, guard, defaults, () => f.storage).issue?.reason).toBe('invalid-data');
    }
  });
  it('does not rewrite valid bytes on mount, but persists changed values', () => {
    const raw = ' { "n" : 1 }\n', f = fixture(raw);
    const s = createSafePersistence('trustlaunch_wallet', guard, defaults, () => f.storage);
    expect(s.initialValue).toEqual({n: 1}); s.persist(s.initialValue);
    expect(f.storage.setItem).not.toHaveBeenCalled();
    expect(f.map.get('trustlaunch_wallet')).toBe(raw);
    s.persist({n: 2}); expect(f.map.get('trustlaunch_wallet')).toBe('{"n":2}');
    expect(createSafePersistence('trustlaunch_wallet', guard, defaults, () => f.storage).initialValue).toEqual({n: 2});
  });
  it('initializes only a genuinely missing key, once even with effect replay', () => {
    const f = fixture(null), s = createSafePersistence('trustlaunch_projects', guard, defaults, () => f.storage);
    s.persist(s.initialValue); s.persist(s.initialValue);
    expect(f.storage.setItem).toHaveBeenCalledTimes(1);
  });
  it.each([null, '{"n":1}'])('locks after one quota failure, raw=%j', raw => {
    const f = fixture(raw); f.storage.setItem.mockImplementation(() => {throw new DOMException('full', 'QuotaExceededError');});
    const s = createSafePersistence('trustlaunch_projects', guard, defaults, () => f.storage);
    const value = raw === null ? s.initialValue : {n: 2};
    s.persist(value); s.persist(value); s.persist({n: 3});
    expect(s.issue?.reason).toBe('write-failed');
    expect(f.storage.setItem).toHaveBeenCalledTimes(1);
    expect(f.map.get('trustlaunch_projects') ?? null).toBe(raw);
  });
  it.each([null, '{"n":1}'])('protects external changes before initialization or save, raw=%j', raw => {
    const f = fixture(raw), s = createSafePersistence('trustlaunch_projects', guard, defaults, () => f.storage);
    f.map.set('trustlaunch_projects', '{"future":true}');
    s.persist({n: 2}); expect(s.issue?.reason).toBe('external-change');
    f.map.set('trustlaunch_projects', raw ?? ''); s.persist({n: 3});
    expect(f.storage.setItem).not.toHaveBeenCalled();
  });
  it('also detects external deletion and does not recreate the old state', () => {
    const f = fixture('{"n":1}'), s = createSafePersistence('trustlaunch_projects', guard, defaults, () => f.storage);
    f.map.delete('trustlaunch_projects'); s.persist({n: 2});
    expect(s.issue?.reason).toBe('external-change'); expect(f.storage.setItem).not.toHaveBeenCalled();
  });
  it('locks when access or serialization fails during a later write', () => {
    const f = fixture('{"n":1}'); let denied = false;
    const s = createSafePersistence('trustlaunch_projects', guard, defaults, () => {
      if (denied) throw new DOMException('blocked', 'SecurityError'); return f.storage;
    });
    denied = true; s.persist({n: 2}); denied = false; s.persist({n: 3});
    expect(s.issue?.reason).toBe('write-failed'); expect(f.storage.setItem).not.toHaveBeenCalled();
    const circular: Record<string, unknown> = {}; circular.self = circular;
    const serial = createSafePersistence('trustlaunch_votes', (v): v is object => typeof v === 'object', () => ({}), () => fixture(null).storage);
    serial.persist(circular); expect(serial.issue?.reason).toBe('write-failed');
  });
  it('new mount can read repaired data without merging prior memory', () => {
    const f = fixture('null'), s = createSafePersistence('trustlaunch_projects', guard, defaults, () => f.storage);
    s.persist({n: 50}); f.map.set('trustlaunch_projects', '{"n":7}'); s.persist({n: 51});
    expect(createSafePersistence('trustlaunch_projects', guard, defaults, () => f.storage).initialValue).toEqual({n: 7});
    expect(f.storage.setItem).not.toHaveBeenCalled();
  });
  it('failure in one key never blocks another healthy session', () => {
    const f = fixture('{"n":1}'); f.map.set('trustlaunch_projects', 'null');
    const bad = createSafePersistence('trustlaunch_projects', guard, defaults, () => f.storage);
    const good = createSafePersistence('trustlaunch_wallet', guard, defaults, () => f.storage);
    bad.persist({n: 2}); good.persist({n: 2});
    expect(f.map.get('trustlaunch_projects')).toBe('null'); expect(f.map.get('trustlaunch_wallet')).toBe('{"n":2}');
  });
});
