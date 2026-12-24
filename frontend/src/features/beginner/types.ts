import type {Address, Hash, Hex} from 'viem';
import type {ContractAction} from '../../blockchain/gateway';
import type {OnchainSnapshot, TransactionUpdate} from '../../blockchain/types';
import type {ProjectReviewSnapshot} from '../../blockchain/reviewModel';
import type {ReviewerAction, ReviewerSnapshot} from '../../blockchain/reviewerModel';
import type {BeginnerFacts} from '../guided/model';

export type Role = BeginnerFacts['intent'];
export interface ProjectInfo {id: Hash; escrow: Address; creator: Address; title?: string; description?: string; criteria: string[]; metadataURI: string; metadataHash: Hash}
/** Everything the screens show, read at one block. */
export interface World {project?: OnchainSnapshot; review?: ProjectReviewSnapshot; me?: ReviewerSnapshot; badge?: BeginnerFacts['badge']; info?: ProjectInfo; /** Words of the last refusal. Only the simulation knows them; the chain keeps a hash. */ refusal?: string}
export interface ProjectItem {id: Hash; title: string; state: OnchainSnapshot}
export interface CreateDraft {
  title: string; description: string; fundingDays: number;
  /** `days`: after funding closes for the first milestone, after the previous milestone for the others. */
  milestones: {criteria: string; amount: string; days: number}[];
}
export type Act =
  | {via: 'create'; draft: CreateDraft; uri: string}
  | {via: 'escrow'; action: ContractAction}
  | {via: 'review'; action: ReviewerAction}
  | {via: 'badge'};
export type FileCheck = {status: 'match'} | {status: 'missing'} | {status: 'mismatch'; found: Hex};
export type FlowTx = Omit<TransactionUpdate, 'phase'> & {phase: TransactionUpdate['phase'] | 'preparing'};
/** Why this is the second try: the first was refused, or nobody answered it. undefined on the first try. */
export type Retry = 'refused' | 'unanswered' | undefined;
/** Words for every form that asks the visitor to write, so that the simulation can be walked through without typing. */
export interface Examples {
  draft(): CreateDraft;
  evidence(criterion: string, retry: Retry): string;
  reason(criterion: string, approved: boolean, retry: Retry): string;
  reviewer: Address;
}
/** Something another person (or time) does, offered on the simulated site while a step is waiting. */
export interface Helper {id: string; label: string; run(): void}

/** The live backend signs through the existing gateways; the simulated one keeps everything in memory. */
export interface Backend {
  simulated: boolean;
  chainName: string;
  account?: Address;
  walletReady: boolean;
  correctNetwork: boolean;
  connecting: boolean;
  connect(): Promise<void>;
  switchNetwork(): Promise<void>;
  projectId?: Hash;
  selectProject(id?: Hash): void;
  world: World;
  /** undefined while the first read is running. */
  mine?: ProjectItem[];
  open?: ProjectItem[];
  loading: boolean;
  updating: boolean;
  readError: string;
  refresh(): Promise<void>;
  tx: FlowTx;
  busy: boolean;
  error?: FlowError;
  dismissError(): void | Promise<void>;
  recheck(): Promise<void>;
  /** Runs one signature; true once the contract has recorded it. `wallet` is what the page has just told the visitor to expect. */
  run(act: Act, wallet: {operation: string; money: string; detail?: string}): Promise<boolean>;
  checkFile(uri: string, expected: Hash): Promise<FileCheck>;
  loadText(uri: string): Promise<{text: string; hash: string}>;
  /** Simulated storage only: puts the file "online" in memory. */
  publish?(bytes: Uint8Array): string;
  helpers?(role: Role, task: string): Helper[];
  /** Simulation only: something the visitor should know about how this wallet got here. */
  note?: string;
  reviewerState?(address: Address): Promise<ReviewerSnapshot>;
  /** Contract addresses and other wallets the Coordinator refuses. */
  reviewerReason?(address: string): string;
  /** Simulation only. A form that leads to a real signature never offers made-up words. */
  examples?: Examples;
  transactionUrl(hash: Hash): string | undefined;
  projectPath(id: Hash): string | undefined;
}
export interface FlowError {title: string; text: string; phase: FlowTx['phase']}
