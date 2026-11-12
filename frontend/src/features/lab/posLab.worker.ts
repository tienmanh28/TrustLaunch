import {createPosWorkerRuntime} from './posLabWorkerRuntime';
import {posTerminal} from './posLabUi';
const scope = globalThis as unknown as {onmessage: ((event: MessageEvent<unknown>) => void) | null; postMessage(data: unknown): void; close(): void};
const runtime = createPosWorkerRuntime({now: () => performance.now(), schedule: (fn, delay) => setTimeout(fn, delay),
  clear: handle => clearTimeout(handle as ReturnType<typeof setTimeout>),
  post(event) {scope.postMessage(event); if (posTerminal(event.type)) {scope.onmessage = null; scope.close();}}});
scope.onmessage = ({data}) => runtime.receive(data);
