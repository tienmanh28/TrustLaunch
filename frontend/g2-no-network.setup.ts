import {vi} from 'vitest';
vi.stubGlobal('fetch', async()=>{throw new Error('G2 OFFLINE guard: real network forbidden');});
