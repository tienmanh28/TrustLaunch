// @vitest-environment happy-dom
import React, {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {MemoryRouter} from 'react-router-dom';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {applyLocaleForTest, messages, useLocale} from '../i18n';
import {Header} from '../components/layout/Header';
import {Sidebar} from '../components/layout/Sidebar';
import {Footer} from '../components/layout/Footer';
import {SectionTabs} from '../features/publication/SectionTabs';
import {OwnerReviewNotice} from '../features/publication/OwnerReviewNotice';
import {StartPage} from '../features/publication/StartPage';
import {FeatureHub, TryPage} from '../features/publication/FeatureHub';
import {WalletProvider} from '../features/wallet/WalletContext';
import {ToastProvider} from '../components/feedback/ToastContext';
import {ProjectProvider, useProjects} from '../features/projects/ProjectContext';
import {categoryLabel} from '../features/projects/demoText';
import {MOCK_PROJECTS} from '../mocks/projects';
import {MOCK_USER_VOTES} from '../mocks/user';
import v2Journey from '../features/registry/v2DemoJourney.json';

const VIETNAMESE = /[ăâđêôơưĂÂĐÊÔƠƯ\u1ea0-\u1ef9áàãạảéèẽẹẻíìĩỉịóòõọỏúùũụủýỳỹỷỵ]/;
let host: HTMLElement, root: Root;
beforeEach(() => {
  Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true}); localStorage.clear();
  host = document.createElement('div'); document.body.append(host); root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount()); host.remove(); localStorage.clear(); vi.unstubAllEnvs();
  applyLocaleForTest('vi');
});
/** Everything a visitor sees or hears, except the button that names the other language. */
const readable = () => {
  const copy = host.cloneNode(true) as HTMLElement;
  const spoken = [...copy.querySelectorAll('*')].flatMap(el => ['aria-label', 'title', 'alt', 'placeholder'].map(name => el.getAttribute(name) ?? ''));
  return [copy.textContent, ...spoken].join('\n').replaceAll('Tiếng Việt', '');
};
const vietnameseLines = () => readable().split('\n').filter(line => VIETNAMESE.test(line));
/** A new tree per language, as LocaleBoundary renders it. */
const show = (path: string, node: () => React.ReactNode) => {
  const Page = () => {useLocale(); return node();};
  return act(async () => root.render(<ToastProvider><WalletProvider><MemoryRouter initialEntries={[path]}><Page/></MemoryRouter></WalletProvider></ToastProvider>));
};
const menu = () => [...host.querySelectorAll('nav.site-nav a')].map(link => link.textContent);

describe('the shell in English', () => {
  it('names the six menu entries in one language', async () => {
    vi.stubEnv('VITE_APP_PRESENTATION', 'owner-review');
    await show('/', () => <Sidebar/>);
    const vietnamese = menu();
    expect(vietnamese).toHaveLength(6);
    await act(async () => applyLocaleForTest('en'));
    expect(menu()).toEqual(['Home', 'Try it', 'Projects on Sepolia', 'Lab', 'About', 'Docs']);
    await act(async () => applyLocaleForTest('vi'));
    expect(menu()).toEqual(vietnamese);
  });
  it.each(['/', '/dung-thu', '/features', '/sepolia/projects', '/sepolia/create', '/lab', '/research', '/about', '/docs', '/demo/journey'])('has no Vietnamese around the page %s', async path => {
    vi.stubEnv('VITE_APP_PRESENTATION', 'owner-review'); applyLocaleForTest('en');
    await show(path, () => <><Header/><Sidebar/><SectionTabs/><OwnerReviewNotice/><Footer/></>);
    expect(host.textContent!.length).toBeGreaterThan(500);
    expect(vietnameseLines()).toEqual([]);
  });
  it('has no Vietnamese in the Full DApp menu and footer', async () => {
    applyLocaleForTest('en'); await show('/', () => <><Sidebar/><Footer/></>);
    expect(host.querySelector('.sidebar-demo')).not.toBeNull();
    expect(vietnameseLines()).toEqual([]);
  });
  it.each([['start page', StartPage], ['feature hub', FeatureHub], ['try page', TryPage]] as const)('has no Vietnamese on the %s', async (_, Page) => {
    vi.stubEnv('VITE_APP_PRESENTATION', 'owner-review');
    await show('/', () => <Page/>);
    expect(vietnameseLines()).not.toEqual([]);
    await act(async () => applyLocaleForTest('en'));
    expect(host.textContent!.length).toBeGreaterThan(300);
    expect(vietnameseLines()).toEqual([]);
  });
  it('describes the recorded v2 transactions one for one', () => {
    expect(messages('core').v2DemoJourney.steps).toEqual(v2Journey.steps.map(({title, change}) => ({title, change})));
    applyLocaleForTest('en');
    expect(messages('core').v2DemoJourney.steps).toHaveLength(v2Journey.steps.length);
  });
});

describe('demo data saved in the other language', () => {
  let state: ReturnType<typeof useProjects>;
  const Probe = () => {state = useProjects(); return null;};
  const mount = () => act(async () => root.render(<ProjectProvider><Probe/></ProjectProvider>));
  const reload = async () => {await act(async () => root.unmount()); root = createRoot(host); await mount();};
  const stored = () => ['projects', 'votes', 'refunds', 'activities'].map(key => localStorage.getItem(`trustlaunch_${key}`));
  const TEXT_FIELDS = new Set(['tagline', 'description', 'detailedOverview', 'founderName', 'title', 'titleVi', 'summary', 'notes', 'label', 'timestamp', 'milestoneTitle', 'reason', 'projectTitle']);
  /** Amounts, votes, dates, states, addresses and hashes: all that is not a sentence. */
  const facts = (value: unknown) => JSON.stringify(value, (key, item) => TEXT_FIELDS.has(key) ? undefined : item);
  const all = () => ({projects: state.projects, votes: state.userVotes, refunds: state.userRefunds, activities: state.globalActivities});
  const wallet = '0x19D4e2b82C317187c3e5C0b784E07b87e24820A7';

  it('shows built-in projects in English with the same numbers and leaves storage alone', async () => {
    await mount();
    await act(async () => {state.contributeToProject('opentrace', 25, wallet);});
    await act(async () => {state.voteMilestone('opentrace', 'ms-2', 'REJECT', wallet, 525);});
    await act(async () => {state.releaseMilestoneFunds('opentrace', 'ms-2');});
    await act(async () => {state.claimRefund('peer-tutor-guild', wallet);});
    const before = facts(all()), bytes = stored(), vietnamese = JSON.stringify(all());
    expect(vietnamese).toContain('Cột mốc 2: Giao diện Web3 Client'); expect(vietnamese).toContain('Bỏ phiếu TỪ CHỐI');

    applyLocaleForTest('en'); await reload();
    const opentrace = state.getProjectById('opentrace')!;
    expect(opentrace.tagline).toBe('An open-source protocol for transparent auditing and supply chain traceability.');
    expect(opentrace.totalRaisedUSDC).toBe(7225); expect(opentrace.userContributionUSDC).toBe(525);
    expect(opentrace.activities[0].titleVi).toBe('New contribution: 25 Mock USDC');
    expect(opentrace.activities[1].timestamp).toBe('18 Sep 2026, 14:20');
    expect(state.globalActivities.slice(0, 4).map(item => item.titleVi)).toEqual(['Escrow refund claimed', 'Milestone paid out', 'Voted to REJECT', 'New contribution']);
    expect(state.userVotes[0]).toMatchObject({choice: 'REJECT', votingWeightUSDC: 525, milestoneTitle: 'Milestone 2: Web3 client interface & field traceability SDK'});
    const words = JSON.stringify(all(), (key, value) => key === 'category' ? undefined : value);
    expect(words.match(new RegExp(`.{0,40}${VIETNAMESE.source}.{0,40}`))?.[0]).toBeUndefined();
    expect(facts(all())).toBe(before); expect(stored()).toEqual(bytes);

    await act(async () => applyLocaleForTest('vi'));
    expect(JSON.stringify(all())).toBe(vietnamese); expect(stored()).toEqual(bytes);
  });
  it('shows data saved in English in Vietnamese', async () => {
    const vietnamese = structuredClone(MOCK_PROJECTS);
    applyLocaleForTest('en'); await mount(); expect(state.projects[0].milestones[0].title).toMatch(/^Milestone 1/);
    applyLocaleForTest('vi'); await reload(); expect(state.projects).toEqual(vietnamese);
  });
  it('keeps typed text, also in a project that takes the id of a built-in one', async () => {
    await mount();
    await act(async () => {state.submitMilestoneProof('opentrace', 'ms-3', 'Báo cáo của tôi', [{label: 'Tệp của tôi', url: 'https://example.com'}], 'Ghi chú');});
    await act(async () => {state.submitMilestoneProof('opentrace', 'ms-2', 'Nộp lại', [{label: 'Bản mới', url: 'https://example.com/2'}]);});
    const {id: _id, contractAddress: _address, documents: _documents, activities: _activities, ...typed} = structuredClone(MOCK_PROJECTS[1]);
    await act(async () => {state.createProject({...typed, title: 'OpenTrace', tagline: 'Dự án tôi tự viết'});});
    applyLocaleForTest('en'); await reload();
    expect(state.projects[0]).toMatchObject({id: 'opentrace', tagline: 'Dự án tôi tự viết'});
    expect(state.projects[0].milestones[0].title).toMatch(/^Cột mốc 1/);
    expect(state.projects[0].activities[0].titleVi).toBe('Campaign created on Sepolia');
    const [, second, third] = state.projects[1].milestones;
    expect(third).toMatchObject({title: 'Milestone 3: Independent security audit report & mainnet deployment', proof: {summary: 'Báo cáo của tôi', deliverables: [{label: 'Tệp của tôi'}], notes: 'Ghi chú'}});
    expect(second.proof).toMatchObject({summary: 'Nộp lại', deliverables: [{label: 'Bản mới'}]});
  });
  it('names a milestone the same way in the votes as in its project, and has a label for every category', () => {
    for (const locale of ['vi', 'en'] as const) {
      applyLocaleForTest(locale);
      for (const vote of MOCK_USER_VOTES) expect(vote.milestoneTitle).toBe(MOCK_PROJECTS.find(p => p.id === vote.projectId)!.milestones.find(m => m.id === vote.milestoneId)!.title);
      for (const {category} of MOCK_PROJECTS) expect(categoryLabel(category)).toEqual(locale === 'vi' ? category : expect.not.stringMatching(VIETNAMESE));
    }
  });
});
