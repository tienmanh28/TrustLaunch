// @vitest-environment happy-dom
import {renderToStaticMarkup} from 'react-dom/server';
import {describe, expect, it} from 'vitest';
import {AcceptanceCriteria, DescriptionContent} from './DescriptionContent';
function render(text: string) {
  const host = document.createElement('div');
  host.innerHTML = renderToStaticMarkup(<DescriptionContent text={text}/>);
  return host;
}
describe('description content fidelity', () => {
  it('preserves every D2 statement and exact contract address while separating informational notices', () => {
    const registry = '0x2CFD0c583F284E3FE6F352b927a1ba1c6E663547', coordinator = '0x7526bDd1F33f98fb30FA60eaeA404A2023713555', staking = '0xC13eE7952FcbBFf56B2538FF51e3c2fF2Df5B318';
    const summary = 'Canonical Sepolia Phase 3 acceptance, remediated generation.', historical = 'Old Project D is historical and superseded.', pending = 'This payload describes acceptance to be performed, not completed results.';
    const host = render(`${summary} Registry ${registry}; ReviewCoordinator ${coordinator}; ReviewerStaking ${staking}. ${historical} ${pending}`);
    expect(host.querySelector('.description-prose')?.textContent).toContain(summary);
    expect([...host.querySelectorAll('dd details code')].map(node => node.textContent)).toEqual([registry, coordinator, staking]);
    for (const statement of [historical, pending]) expect(host.querySelector('aside')?.textContent).toContain(statement);
    expect(host.querySelectorAll('a')).toHaveLength(0);
  });
  it('keeps an address in mixed prose with its exact surrounding meaning', () => {
    const text = 'Do not send funds to Registry 0x2CFD0c583F284E3FE6F352b927a1ba1c6E663547; this reference is historical.';
    expect(render(text).querySelector('.description-prose')?.textContent).toBe(text);
  });
  it('preserves multiple paragraphs, technical identifiers and unknown content', () => {
    const id = `0x${'a'.repeat(64)}`;
    const host = render(`First paragraph.\n\nProject reference ${id} stays public. Another sentence.`);
    for (const phrase of ['First paragraph.', `Project reference ${id} stays public.`, 'Another sentence.']) expect(host.textContent).toContain(phrase);
  });
  it('renders source HTML as inert text', () => {
    const text = '<img src=x onerror=alert(1)> is source text.';
    const host = render(text);
    expect(host.textContent).toContain(text);
    expect(host.querySelector('img')).toBeNull();
  });
  it('keeps every criteria clause and milestone order when formatting numbered goals', () => {
    const items = [{criteria: 'Demonstrate enrollment acknowledgement before activation; verify evidence and claims. No production acceptance claim.'}, {criteria: 'Keep the second goal unchanged.'}];
    const host = document.createElement('div');
    host.innerHTML = renderToStaticMarkup(<AcceptanceCriteria items={items}/>);
    const goals = host.querySelectorAll('.acceptance-list > li');
    expect(goals).toHaveLength(2);
    expect(goals[0].querySelector('.criteria-points')?.textContent).toBe('Demonstrate enrollment acknowledgement before activation; verify evidence and claims.');
    expect(goals[0].querySelector('aside')?.textContent).toContain('No production acceptance claim.');
    expect(goals[1].querySelector('.criteria-points')?.textContent).toBe(items[1].criteria);
  });
});

  it('structures Project B participant labels, factual summary and notices without borrowing Project A content', () => {
    const metadata = {"version": 1, "title": "TrustLaunch D2-M isolated timeout acceptance", "description": "Dedicated Sepolia mock-token acceptance fixture: one milestone, goal/allocation 0.000001 mUSDC (1 raw), reviewer budget 20 mUSDC, fixed 48-hour review/retry, two accepted inactivity timeouts, each slash 10 mUSDC to Creator credit. No research delivery or reviewer decision is intended. Completed D2 remains historical evidence. Creator 0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce; Coordinator 0x7526bDd1F33f98fb30FA60eaeA404A2023713555; Registry 0x2CFD0c583F284E3FE6F352b927a1ba1c6E663547; Reviewer 0x87Dd4D01056B295dEAe4396d8A7603175361A270.", "milestones": [{"criteria": "Observe the isolated two-attempt inactivity path and preserve exact receipts, review identities, collateral, compensation and independent escrow/budget refund accounting. This is an explicit mock-token acceptance fixture."}]};
    const host = render(metadata.description);
    expect(host.querySelector('.description-prose')?.textContent).toBe(metadata.description.split(' No research')[0]);
    expect([...host.querySelectorAll('dt')].map(node => node.textContent)).toEqual(['Creator', 'Coordinator', 'Registry', 'Reviewer']);
    const values = [...host.querySelectorAll('dd details code')].map(node => node.textContent);
    for (const value of metadata.description.match(/0x[0-9a-fA-F]{40}/g) ?? []) expect(values).toContain(value);
    for (const note of ['No research delivery or reviewer decision is intended.', 'Completed D2 remains historical evidence.']) expect(host.querySelector('aside')?.textContent).toContain(note);
    expect(host.querySelector('.description-facts')?.children).toHaveLength(6);
    expect(host.textContent).not.toContain('ReviewerStaking');
    expect(host.textContent).not.toContain('This payload describes acceptance to be performed, not completed results.');
    expect(host.querySelectorAll('button')).toHaveLength(4);
  });
  it('preserves Project B milestone text while separating the existing fixture notice', () => {
    const metadata = {"version": 1, "title": "TrustLaunch D2-M isolated timeout acceptance", "description": "Dedicated Sepolia mock-token acceptance fixture: one milestone, goal/allocation 0.000001 mUSDC (1 raw), reviewer budget 20 mUSDC, fixed 48-hour review/retry, two accepted inactivity timeouts, each slash 10 mUSDC to Creator credit. No research delivery or reviewer decision is intended. Completed D2 remains historical evidence. Creator 0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce; Coordinator 0x7526bDd1F33f98fb30FA60eaeA404A2023713555; Registry 0x2CFD0c583F284E3FE6F352b927a1ba1c6E663547; Reviewer 0x87Dd4D01056B295dEAe4396d8A7603175361A270.", "milestones": [{"criteria": "Observe the isolated two-attempt inactivity path and preserve exact receipts, review identities, collateral, compensation and independent escrow/budget refund accounting. This is an explicit mock-token acceptance fixture."}]};
    const host = document.createElement('div');
    host.innerHTML = renderToStaticMarkup(<AcceptanceCriteria items={metadata.milestones}/>);
    const goal = host.querySelector('.criteria-points')?.textContent, notice = host.querySelector('.acceptance-notice ul')?.textContent;
    expect(`${goal} ${notice}`).toBe(metadata.milestones[0].criteria);
    expect(notice).toBe('This is an explicit mock-token acceptance fixture.');
    expect(host.querySelectorAll('.acceptance-list > li')).toHaveLength(1);
  });
