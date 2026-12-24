// @vitest-environment happy-dom
// Completion criterion 1: a newcomer who only accepts defaults and picks a date gets a project that can take money.
import React, {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {MemoryRouter} from 'react-router-dom';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {getAddress} from 'viem';
import type {ReviewerConfig} from '../../blockchain/config';
import {reviewConfig} from '../../blockchain/reviewFixtures.test-support';
import {findScheduleIssue} from '../../blockchain/v2Rules';
import {deadlineParts} from '../../components/ui/createDeadline';
import {GuidedModeProvider} from '../../features/guided/GuidedMode';
import {SepoliaCreateProjectPage} from './SepoliaCreateProjectPage';

const mocks = vi.hoisted(() => ({create: vi.fn(), periods: vi.fn(), verify: vi.fn(), config: null as ReviewerConfig | null}));
vi.mock('../../blockchain/config', async original => ({...await original<typeof import('../../blockchain/config')>(),
  readReviewerConfig: () => mocks.config,
  readRegistryConfig: () => ({chainId: 11155111, rpcUrl: 'https://rpc.invalid', registryAddress: '0x1111111111111111111111111111111111111111', mockUSDCAddress: '0x2222222222222222222222222222222222222222'})}));
vi.mock('../../blockchain/reviewerGateway', () => ({ReviewerGateway: class {read = async () => ({blockNumber: 100n});}}));
const block = () => ({timestamp: BigInt(Math.floor(Date.now() / 1000)), number: 321n});
vi.mock('../../blockchain/registryGateway', () => ({RegistryGateway: class {
  publicClient = {getBlock: async () => block(), getCode: async () => '0x', readContract: mocks.periods}; createProject = mocks.create;
}}));
vi.mock('../../blockchain/registry', async original => ({...await original<typeof import('../../blockchain/registry')>(), fetchVerifiedProjectMetadata: mocks.verify}));

const account = getAddress('0x' + 'a'.repeat(40)), DAY = 86_400;
const DRAFT = 'trustlaunch:create-draft:v1';
let root: Root;
const saved = () => JSON.parse(sessionStorage.getItem(DRAFT)!).fields;
const button = (text: string) => [...document.querySelectorAll('button')].find(node => node.textContent === text)!;
const settle = () => act(async () => {await new Promise(resolve => setTimeout(resolve, 100));});
const click = async (text: string) => {await act(async () => button(text).click()); await settle();};
const type = async (label: string, value: string, index = 0) => {
  const node = document.querySelectorAll<HTMLInputElement>(`[aria-label="${label}"]`)[index];
  await act(async () => {Object.getOwnPropertyDescriptor(node.constructor.prototype, 'value')!.set!.call(node, value); node.dispatchEvent(new Event('input', {bubbles: true}));});
};
async function open(mode: 'guided' | 'advanced') {
  localStorage.setItem('trustlaunch.presentation', mode);
  await act(async () => root.render(<MemoryRouter><GuidedModeProvider><SepoliaCreateProjectPage/></GuidedModeProvider></MemoryRouter>));
  await settle();
}
beforeEach(() => {
  vi.stubGlobal('window', new Proxy(window, {})); vi.stubGlobal('confirm', vi.fn(() => true));
  Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true}); sessionStorage.clear(); localStorage.clear(); vi.clearAllMocks();
  mocks.config = reviewConfig;
  mocks.periods.mockImplementation(async ({functionName}: {functionName: string}) => functionName === 'REWARD_PER_REVIEW' ? 10_000_000n : 172_800n);
  mocks.verify.mockResolvedValue({metadata: {milestones: [{criteria: 'Bản demo chạy được'}]}});
  mocks.create.mockResolvedValue({project: {projectId: 'created'}});
  const provider = {isMetaMask: true, request: async ({method}: {method: string}) => method === 'eth_chainId' ? '0xaa36a7' : [account]};
  Object.defineProperty(window, 'ethereum', {configurable: true, value: provider});
  document.body.innerHTML = '<div id="root"></div>'; root = createRoot(document.getElementById('root')!);
});
afterEach(async () => {await act(async () => root.unmount()); delete window.ethereum; vi.unstubAllGlobals(); localStorage.clear();});

it('defaults plus one date create a Coordinator project whose schedule the v2 contract accepts', async () => {
  await open('guided');
  await type('Tên dự án', 'Dự án đầu tiên');
  await act(async () => {const area = document.querySelector('textarea')!; Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(area, 'Mô tả'); area.dispatchEvent(new Event('input', {bubbles: true}));});
  await click('2. Gọi vốn'); await click('+14 ngày');
  await type('Tiêu chí hoàn thành', 'Bản demo chạy được'); await type('Metadata URI', 'https://example.com/metadata.json');
  await click('5. Kiểm tra & tạo'); await click('Tạo dự án');
  expect(document.querySelector('.text-rose-700[role="alert"]')?.textContent).toBeUndefined();
  expect(mocks.create).toHaveBeenCalledOnce();
  const input = mocks.create.mock.calls[0][1];
  expect(input).toMatchObject({reviewer: getAddress(reviewConfig.coordinatorAddress), reviewPeriod: 172_800n, retryPeriod: 172_800n});
  expect(findScheduleIssue({...input, deadlines: input.milestones.map((m: {submissionDeadline: bigint}) => m.submissionDeadline)}, block().timestamp)).toBeUndefined();
});

it('reads the periods from the Coordinator, shows them in hours and offers no control to change them', async () => {
  await open('guided'); await click('4. Reviewer');
  const names = mocks.periods.mock.calls.map(([call]) => [call.address, call.functionName]);
  expect(names).toContainEqual([reviewConfig.coordinatorAddress, 'REVIEW_PERIOD']); expect(names).toContainEqual([reviewConfig.coordinatorAddress, 'RETRY_PERIOD']);
  expect(document.querySelector('[data-testid="locked-periods"]')?.textContent).toMatch(/Đánh giá.*48 giờ.*Nộp lại.*48 giờ/);
  expect(document.querySelector('[data-testid="locked-periods"] input')).toBeNull();
  expect(document.querySelector('input[type="checkbox"]')).toBeNull(); expect(document.body.textContent).not.toContain('Phase 3');
  const main = document.body.cloneNode(true) as HTMLElement; main.querySelectorAll('details').forEach(node => node.remove()); expect(main.textContent).not.toContain('172800');
});

it('says so when the periods cannot be read, instead of showing a guess as a chain value', async () => {
  mocks.periods.mockRejectedValue(new Error('HTTP 503')); await open('guided');
  expect(document.querySelector('[data-testid="locked-periods"]')?.textContent).toContain('Chưa đọc được từ Coordinator');
});

it('offers another reviewer only in advanced mode, with the consequence next to the choice', async () => {
  await open('advanced');
  expect(document.querySelector('[aria-label="Địa chỉ ví reviewer"]')).toBeNull();
  const choice = document.querySelector<HTMLInputElement>('input[type="checkbox"]')!; expect(choice.checked).toBe(false);
  await act(async () => choice.click());
  expect(document.querySelector('[aria-label="Địa chỉ ví reviewer"]')).not.toBeNull();
  expect(document.querySelector('[data-testid="other-reviewer-warning"]')?.textContent).toMatch(/khóa góp vốn.*không có khoản bảo đảm/s);
});

it('upgrades an old untouched draft to the default reviewer but keeps a reviewer the user typed', async () => {
  await open('guided'); const draft = JSON.parse(sessionStorage.getItem(DRAFT)!);
  const reopen = async (fields: object) => {
    await act(async () => root.unmount()); root = createRoot(document.getElementById('root')!);
    sessionStorage.setItem(DRAFT, JSON.stringify({...draft, fields: {...draft.fields, ...fields}})); await open('guided');
  };
  await reopen({phase3: false, reviewer: '', retryPeriod: '259200'}); expect(saved().phase3).toBe(true);
  await reopen({phase3: false, reviewer: '0x' + 'b'.repeat(40)}); expect(saved().phase3).toBe(false);
  expect(document.querySelector('[data-testid="other-reviewer-warning"]')).not.toBeNull();
  await click('Dùng reviewer mặc định'); expect(saved().phase3).toBe(true);
});

it.each(['guided', 'advanced'] as const)('%s: dates are picked in local time with the accepted range shown; Unix seconds are read-only', async mode => {
  const now = Math.floor(Date.now() / 1000); // before the page reads its own clock, or a second passing between the two fails the range check
  await open(mode);
  const funding = document.querySelector('[data-testid="deadline-range"]')!;
  const [earliest, latest] = ['earliest', 'latest'].map(key => Number(funding.getAttribute('data-' + key)));
  expect(earliest - now).toBeGreaterThanOrEqual(30 * 60); expect(earliest - now).toBeLessThan(2 * 3600); // room to read and sign
  expect(latest).toBeLessThan(now + 90 * DAY); expect(latest).toBeGreaterThan(now + 90 * DAY - 2 * 3600);
  for (const value of [earliest, latest]) expect(funding.textContent).toContain(deadlineParts(String(value)).date);
  await click('+14 ngày');
  expect(Number(saved().milestones[0].submissionDeadline)).toBeGreaterThanOrEqual(Number(saved().fundingDeadline) + 8 * DAY);
  const milestone = document.querySelectorAll('[data-testid="deadline-range"]')[1];
  expect(Number(milestone.getAttribute('data-earliest'))).toBe(Number(saved().fundingDeadline) + 8 * DAY);
  expect([...document.querySelectorAll('input')].some(input => /Unix|seconds/.test(input.getAttribute('aria-label') ?? '') || input.value === saved().fundingDeadline)).toBe(false);
  const unix = document.querySelector('[data-testid="unix-deadlines"]')!;
  expect(unix.closest('details')).not.toBeNull(); expect(unix.textContent).toContain(saved().fundingDeadline);
});

it('refuses a funding deadline that leaves no time to sign', async () => {
  await open('advanced'); await click('Tùy chọn');
  const soon = deadlineParts(String(Math.floor(Date.now() / 1000) + 300));
  await type('Hạn huy động · Ngày kết thúc', soon.date); await type('Hạn huy động · Giờ kết thúc', soon.time);
  expect(document.body.textContent).toContain('quá sát');
  await type('Tiêu đề', 'Dự án sát giờ'); await type('Tiêu chí hoàn thành', 'Bản demo chạy được'); await type('Metadata URI', 'https://example.com/metadata.json');
  await click('Tạo dự án'); expect(mocks.create).not.toHaveBeenCalled(); expect(window.confirm).not.toHaveBeenCalled();
});

it('moves suggested milestone dates with the funding deadline and never one the user chose', async () => {
  await open('advanced'); await click('+7 ngày'); await click('+ Thêm milestone');
  const first = saved().milestones.map((m: {submissionDeadline: string}) => Number(m.submissionDeadline));
  expect(first[1] - first[0]).toBeGreaterThanOrEqual(7 * DAY);
  await click('+30 ngày');
  const moved = saved().milestones.map((m: {submissionDeadline: string}) => Number(m.submissionDeadline));
  expect(moved[0]).toBeGreaterThan(first[0]); expect(moved[1] - moved[0]).toBeGreaterThanOrEqual(7 * DAY);
  const chosen = deadlineParts(String(moved[0] + 5 * DAY));
  await type('Cột mốc 1 · Hạn nộp bằng chứng · Ngày kết thúc', chosen.date);
  const mine = saved().milestones[0].submissionDeadline; expect(deadlineParts(mine).date).toBe(chosen.date);
  expect(Number(saved().milestones[1].submissionDeadline)).toBeGreaterThanOrEqual(Number(mine) + 7 * DAY);
  await click('+14 ngày'); expect(saved().milestones[0].submissionDeadline).toBe(mine);
});

it('keeps every typed field when the visitor leaves the tab and comes back, and when the page clock ticks', async () => {
  await open('advanced');
  await type('Tiêu đề', 'Dự án đang gõ dở'); await type('Metadata URI', 'ipfs://bafy-draft');
  const title = document.querySelector<HTMLInputElement>('[aria-label="Tiêu đề"]')!;
  for (const event of ['blur', 'focus', 'pageshow']) await act(async () => {window.dispatchEvent(new Event(event));});
  await act(async () => {document.dispatchEvent(new Event('visibilitychange'));}); await settle();
  expect(title.isConnected).toBe(true); expect(title.disabled).toBe(false); expect(title.value).toBe('Dự án đang gõ dở');
  expect(document.querySelector<HTMLInputElement>('[aria-label="Metadata URI"]')!.value).toBe('ipfs://bafy-draft');
});
