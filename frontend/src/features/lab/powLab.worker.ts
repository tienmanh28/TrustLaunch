import {createPowWorkerRuntime} from './powLabWorkerRuntime';
import {powTerminal} from './powLabUi';
const scope = globalThis as unknown as {onmessage: ((event: MessageEvent<unknown>) => void) | null; postMessage(data: unknown): void; close(): void};
const runtime = createPowWorkerRuntime({now: () => performance.now(), schedule: (fn, delay) => setTimeout(fn, delay),
  clear: handle => clearTimeout(handle as ReturnType<typeof setTimeout>), post(event) {scope.postMessage(event); if (powTerminal(event.type)) scope.close();}});
scope.onmessage = ({data}) => runtime.receive(data);
