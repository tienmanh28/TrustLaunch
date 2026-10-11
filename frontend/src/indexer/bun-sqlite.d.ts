declare module 'bun:sqlite' {
  export class Database {
    constructor(path: string, options?: {create?: boolean});
    exec(sql: string): void;
    query(sql: string): {
      get(...params: unknown[]): unknown;
      run(...params: unknown[]): unknown;
      all(...params: unknown[]): unknown[];
    };
    transaction<T>(fn: () => T): () => T;
    close(): void;
  }
}

declare module 'bun:test' {
  export function test(name: string, fn: () => void | Promise<void>): void;
  export function expect(actual: unknown): {
    toEqual(expected: unknown): void;
    toThrow(expected?: string): void;
    toBe(expected: unknown): void;
    toBeUndefined(): void;
    toBeDefined(): void;
    toBeNull(): void;
    toMatchObject(expected: unknown): void;
    rejects: {toThrow(expected?: string): Promise<void>};
  };
}
