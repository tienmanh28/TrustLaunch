import {readFileSync} from 'node:fs';
import {ContractFunctionExecutionError, ContractFunctionRevertedError, encodeErrorResult, type Abi} from 'viem';
import {describe, expect, it} from 'vitest';
import {milestoneEscrowAbi} from './abi';
import {contractErrorMessage, findContractError, scheduleIssueFromError} from './contractErrors';
import {projectRegistryAbi} from './registry';
import {readableError, TransactionFlowError} from './transactions';

const artifact = (name: string) => (JSON.parse(readFileSync(new URL(`../../../contracts/out/${name}.sol/${name}.json`, import.meta.url), 'utf8')) as {abi: Abi}).abi;
const errorsOf = (abi: Abi) => abi.filter(item => item.type === 'error');
const zero = {uint256: 1n, uint8: 1, bytes32: `0x${'1'.repeat(64)}`, address: `0x${'1'.repeat(40)}`} as Record<string, unknown>;
const signature = (item: {name: string; inputs?: readonly {type: string}[]}) => `${item.name}(${(item.inputs ?? []).map(input => input.type).join(',')})`;

describe('contract error messages', () => {
  it('knows every custom error of the compiled v2 escrow and Registry', () => {
    const known = new Set(errorsOf(projectRegistryAbi as Abi).map(signature as never));
    for (const name of ['MilestoneEscrow', 'ProjectRegistry']) for (const item of errorsOf(artifact(name))) {
      expect(known, item.name).toContain(signature(item as never));
      const data = encodeErrorResult({abi: [item], errorName: item.name, args: item.inputs.map(input => zero[input.type])} as never);
      const message = contractErrorMessage(new Error('RPC error', {cause: {data}}));
      expect(message, item.name).toBeTruthy();
      expect(message, item.name).not.toContain(item.name);
    }
  });

  it('decodes schedule errors from a simulation revert chain and from raw revert data', () => {
    const data = encodeErrorResult({abi: projectRegistryAbi, errorName: 'DeadlineSpacingTooShort', args: [1n, 341n, 340n]});
    const issue = {kind: 'deadline-spacing', index: 1, required: 341n, actual: 340n};
    const reverted = new ContractFunctionRevertedError({abi: projectRegistryAbi, data, functionName: 'createProject'});
    expect(scheduleIssueFromError(new TransactionFlowError('simulation_failed', reverted))).toEqual(issue);
    expect(scheduleIssueFromError(new Error('RPC error', {cause: {data}}))).toEqual(issue);
    expect(new TransactionFlowError('simulation_failed', reverted).message).toMatch(/Chạy thử giao dịch thất bại; chưa yêu cầu ví gửi giao dịch\. Cột mốc 2 có hạn nộp quá sát/);
    const cases = [['FundingDurationTooLong', 'funding-too-long'], ['ProjectDurationTooLong', 'project-too-long'], ['ReviewPeriodTooLong', 'review-period-too-long'], ['RetryPeriodTooLong', 'retry-period-too-long']] as const;
    for (const [errorName, kind] of cases)
      expect(scheduleIssueFromError(new Error('x', {cause: {data: encodeErrorResult({abi: milestoneEscrowAbi, errorName, args: [5n, 6n]})}}))).toMatchObject({kind, actual: 6n});
    const other = encodeErrorResult({abi: projectRegistryAbi, errorName: 'DuplicateProject', args: [`0x${'a'.repeat(64)}`]});
    expect(scheduleIssueFromError(new Error('RPC error', {cause: {data: other}}))).toBeUndefined();
    expect(readableError(new Error('RPC error', {cause: {data: other}}))).toMatch(/đã tạo một dự án/);
  });

  it('explains an empty revert only for the two calls that ask the reviewer about enrollment', () => {
    const empty = (functionName: 'contribute' | 'activateProject' | 'claimRefund') => new ContractFunctionExecutionError(
      new ContractFunctionRevertedError({abi: milestoneEscrowAbi, functionName, data: '0x'}), {abi: milestoneEscrowAbi, functionName, args: functionName === 'contribute' ? [1n] : []});
    expect(contractErrorMessage(empty('contribute'))).toMatch(/chưa đăng ký hoặc reviewer là một Coordinator lạ/);
    expect(contractErrorMessage(empty('activateProject'))).toMatch(/Coordinator lạ/);
    expect(contractErrorMessage(empty('claimRefund'))).toBeUndefined();
  });

  it('leaves unknown errors untouched', () => {
    expect(findContractError(new Error('plain'))).toBeUndefined();
    expect(readableError(new Error('plain'))).toBe('plain');
    const unknown = new ContractFunctionRevertedError({abi: milestoneEscrowAbi, functionName: 'contribute', data: '0x12345678'});
    expect(readableError(unknown)).toBe(unknown.shortMessage);
  });
});
