// @vitest-environment happy-dom
/** Every money field, in both languages: what the visitor types against what the contract or the wallet is asked to do. */
import {act, useState, type ReactNode} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {MemoryRouter} from 'react-router-dom';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {decodeFunctionData, encodeFunctionData, zeroAddress, type Hex} from 'viem';
import {milestoneEscrowAbi} from '../blockchain/abi';
import {projectRegistryAbi} from '../blockchain/registry';
import {reviewerFixture} from '../blockchain/reviewerFixtures.test-support';
import {formatTokenAmount} from '../blockchain/tokenAmount';
import {amountText, parseAmount} from '../features/beginner/amount';
import {draftTerms} from '../features/beginner/createTerms';
import {CreateForm, FundForm, type FooterProps} from '../features/beginner/forms';
import type {Act, Backend, CreateDraft} from '../features/beginner/types';
import {DemoAmountInput} from '../features/projects/DemoAmountInput';
import {ReviewerStakeForm, ReviewerWithdrawalCard} from '../features/reviewer/ReviewerStakingCards';
import {applyLocaleForTest, useLocale, type Locale} from './index';

(globalThis as {IS_REACT_ACT_ENVIRONMENT?: boolean}).IS_REACT_ACT_ENVIRONMENT = true;
const LANGUAGES: Locale[] = ['vi', 'en'];
/** The same text means the same amount in both languages, or is refused in both. */
const CLEAR: [string, bigint][] = [['1000', 1_000_000_000n], ['12.5', 12_500_000n], ['12,5', 12_500_000n], ['1.000,5', 1_000_500_000n], ['1,000.5', 1_000_500_000n], ['0.000001', 1n], ['1000.000001', 1_000_000_001n]];
const UNCLEAR = ['1.000', '1,000', '12.345', '12,345', '1.000.000', '1,000,000', '1 000', '1e3', '-5', '+5', '0x10', '0', '', 'NaN', '1.2.3', '1,2,3', '12.0000001', '１０００'];
const PLAIN_ONLY: [string, bigint][] = [['1000', 1_000_000_000n], ['12.5', 12_500_000n], ['1000.000001', 1_000_000_001n]];

/** The page around the form keeps the text and follows the language. */
function useTyped() {useLocale(); return useState('');}

let root: Root;
beforeEach(() => {document.body.innerHTML = '<div id="root"></div>'; root = createRoot(document.getElementById('root')!);});
afterEach(async () => {await act(async () => root.unmount()); applyLocaleForTest('vi');});
const show = (node: ReactNode) => act(async () => root.render(<MemoryRouter>{node}</MemoryRouter>));
const speak = (locale: Locale) => act(async () => applyLocaleForTest(locale));
const moneyBoxes = () => [...document.querySelectorAll<HTMLInputElement>('input[inputmode="decimal"]')];
async function type(node: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const proto = node instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  await act(async () => {Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(node, value); node.dispatchEvent(new Event('input', {bubbles: true}));});
}
let footer: FooterProps;
const capture = (props: FooterProps) => {footer = props; return null;};
const sign = async () => {let asked: Act | undefined; await act(async () => {asked = await footer.prepare!();}); return asked;};

describe.each(LANGUAGES)('money typed in %s', locale => {
  beforeEach(() => applyLocaleForTest(locale));

  describe('contribution on the beginner screen', () => {
    const backend = (allowance: bigint) => ({simulated: true, world: {me: {balance: 5_000_000_000n}, project: {creator: zeroAddress, fundingGoal: 9_000_000_000n, totalContributed: 0n, accountAllowance: allowance, milestones: []}}}) as unknown as Backend;
    function Host({allowance}: {allowance: bigint}) {const [amount, setAmount] = useTyped(); return <FundForm backend={backend(allowance)} footer={capture} locked={false} amount={amount} onAmount={setAmount}/>;}
    it.each(CLEAR)('%j is sent as %i units', async (text, units) => {
      await show(<Host allowance={0n}/>); await type(moneyBoxes()[0], text);
      expect(await sign()).toEqual({via: 'escrow', action: {kind: 'approve', amount: units}});
      await show(<Host key="2" allowance={units}/>); await type(moneyBoxes()[0], text);
      const asked = await sign(); expect(asked).toEqual({via: 'escrow', action: {kind: 'contribute', amount: units}});
      const data = encodeFunctionData({abi: milestoneEscrowAbi, functionName: 'contribute', args: [(asked as {action: {amount: bigint}}).action.amount]});
      expect(decodeFunctionData({abi: milestoneEscrowAbi, data}).args).toEqual([units]);
    });
    it.each(UNCLEAR)('%j is refused with a reason', async text => {
      await show(<Host allowance={10n ** 18n}/>); await type(moneyBoxes()[0], text);
      expect(await sign()).toBeUndefined(); expect(document.querySelector('[role="alert"]')!.textContent!.length).toBeGreaterThan(10);
      expect(moneyBoxes()[0].value).toBe(text);
    });
    it('the shortcut buttons fill amounts that mean the same after a switch', async () => {
      await show(<Host allowance={10n ** 18n}/>);
      for (const button of [...document.querySelectorAll<HTMLButtonElement>('.bf-inline button')]) {
        await speak(locale); await act(async () => button.click()); const before = await sign();
        await speak(locale === 'vi' ? 'en' : 'vi'); expect(before).toBeDefined(); expect(await sign()).toEqual(before);
      }
    });
  });

  describe('milestone amounts of a new project', () => {
    const write = async (amount: string) => {
      await show(<CreateForm backend={{simulated: true, world: {}} as unknown as Backend} footer={capture} locked={false}/>);
      await type(document.querySelector<HTMLInputElement>('input:not([inputmode]):not([type="radio"])')!, 'Garden');
      for (const box of document.querySelectorAll('textarea')) await type(box, 'Three beds planted');
      await type(moneyBoxes()[0], amount); await act(async () => footer.plain!.run());
    };
    it.each(CLEAR)('%j becomes a goal of %i units', async (text, units) => {
      await write(text); expect(document.querySelector('.bf-summary')).not.toBeNull();
      expect(document.querySelector('.bf-summary')!.textContent).toContain(formatTokenAmount(units));
      const draft: CreateDraft = {title: 'Garden', description: 'x', fundingDays: 7, milestones: [{criteria: 'x', amount: text, days: 14}]};
      const terms = draftTerms(draft, zeroAddress, 1_800_000_000n);
      expect(terms.fundingGoal).toBe(units); expect(terms.milestones[0].allocation).toBe(units); expect(terms.slug).toBe('garden');
    });
    it.each(UNCLEAR)('%j does not get past the first page', async text => {
      await write(text); expect(document.querySelector('.bf-summary')).toBeNull(); expect(document.querySelector('[role="alert"]')).not.toBeNull();
    });
  });

  describe.each(['stake', 'requestWithdraw'] as const)('reviewer %s', kind => {
    const execute = vi.fn(async () => {});
    const open = async (text: string) => {
      execute.mockClear(); const s = {...reviewerFixture(), balance: 2_000_000_000n, available: 2_000_000_000n, pending: 0n, allowance: 2_000_000_000n};
      await show(kind === 'stake' ? <ReviewerStakeForm snapshot={s} blocked={false} execute={execute}/> : <ReviewerWithdrawalCard snapshot={s} blocked={false} execute={execute}/>);
      await type(moneyBoxes()[0], text);
    };
    const confirm = async () => {
      await act(async () => document.querySelector<HTMLButtonElement>('button.tl-action--primary')!.click());
      await act(async () => [...document.querySelectorAll<HTMLButtonElement>('[role="dialog"] button')].at(-1)!.click());
    };
    it.each(PLAIN_ONLY)('%j asks for %i units', async (text, units) => {
      await open(text); await confirm(); expect(execute.mock.calls).toEqual([[expect.objectContaining({kind, amount: units})]]);
    });
    it.each(UNCLEAR)('%j cannot be sent', async text => {
      await open(text); expect(document.querySelector<HTMLButtonElement>('button.tl-action--primary')!.disabled).toBe(true); expect(execute).not.toHaveBeenCalled();
    });
  });

  it('the demo forms read the same rule', async () => {
    const seen = vi.fn(); await show(<DemoAmountInput label="x" value={1234.5} onAmount={seen}/>);
    expect(parseAmount(moneyBoxes()[0].value)).toBe(1_234_500_000n);
    for (const [text, units] of CLEAR) {await type(moneyBoxes()[0], text); expect(seen).toHaveBeenLastCalledWith(Number(units) / 1e6);}
    for (const text of ['1.000', '1,000', '12.345']) {await type(moneyBoxes()[0], text); expect(seen).toHaveBeenLastCalledWith(0);}
  });
});

describe('switching the language while typing', () => {
  it.each(CLEAR)('%j keeps its text and its %i units', async (text, units) => {
    const backend = {simulated: true, world: {me: {balance: 5_000_000_000n}, project: {creator: zeroAddress, fundingGoal: 9_000_000_000n, totalContributed: 0n, accountAllowance: 10n ** 18n, milestones: []}}} as unknown as Backend;
    function Host() {const [amount, setAmount] = useTyped(); return <FundForm backend={backend} footer={capture} locked={false} amount={amount} onAmount={setAmount}/>;}
    await show(<Host/>); const box = moneyBoxes()[0]; await type(box, text);
    for (const locale of ['en', 'vi', 'en'] as const) {
      await speak(locale); expect(moneyBoxes()[0]).toBe(box); expect(box.value).toBe(text);
      expect(await sign()).toEqual({via: 'escrow', action: {kind: 'contribute', amount: units}});
    }
  });
  it('text written by the page in one language is read back exactly in the other', () => {
    for (const units of [1n, 500_000n, 133_333_000n, 133_333_334n, 1_000_000_000n, 1_234_567_890n, 10_000_000_000_001n]) for (const from of LANGUAGES) {
      applyLocaleForTest(from); const text = amountText(units);
      for (const to of LANGUAGES) {applyLocaleForTest(to); expect(parseAmount(text)).toBe(units);}
    }
  });
  it('a project written once gives the same calldata in both languages', () => {
    const draft: CreateDraft = {title: 'Vườn rau', description: 'Trồng rau.', fundingDays: 7, milestones: [{criteria: 'Ba luống', amount: '1.000,5', days: 14}, {criteria: 'Thu hoạch', amount: '12.5', days: 30}]};
    const data = LANGUAGES.map((locale): Hex => {
      applyLocaleForTest(locale); const {milestones, ...terms} = draftTerms(draft, zeroAddress, 1_800_000_000n), hash = `0x${'11'.repeat(32)}` as Hex;
      return encodeFunctionData({abi: projectRegistryAbi, functionName: 'createProject', args: [{...terms, metadataURI: 'ipfs://x', metadataHash: hash, milestones: milestones.map(item => ({...item, criteriaHash: hash}))}] as never});
    });
    expect(data[0]).toBe(data[1]);
  });
});
