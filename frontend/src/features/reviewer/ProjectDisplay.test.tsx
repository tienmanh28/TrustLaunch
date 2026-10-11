// @vitest-environment happy-dom
import React, {act} from 'react';
import {createRoot} from 'react-dom/client';
import {MemoryRouter} from 'react-router-dom';
import {expect, it, vi} from 'vitest';
import {keccak256, toBytes} from 'viem';
import {activeReviewFixture} from '../../blockchain/reviewFixtures.test-support';
import {ReviewInvitationCard} from './ReviewCards';
import {GuidedModeProvider} from '../guided/GuidedMode';
import {ReviewDecisionCard} from './ReviewDecisionCard';
const metadata = vi.hoisted(() => ({version: 1, title: 'Raw canonical fixture title', description: 'Raw description', milestones: [{criteria: 'Verified criterion'}]}));
vi.mock('../../blockchain/registry', () => ({fetchVerifiedProjectMetadata: vi.fn(async () => ({metadata}))}));
it.each([
  ['0x5f738245f07113f5646582c9f56386390176bb6a7512b70395c5e0a05810be38', 'Chương trình tài trợ nghiên cứu', 'Phase 3 / D2'],
  ['0x22d7edcc6b25f222062febd29053830bf99622a0edc4b0768007122715459840', 'Quỹ đổi mới cộng đồng', 'Phase 3 / D2-M'],
])('shows %s friendly reviewer headings with canonical provenance and verification intact', async (id, title, fixture) => {
  Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true}); localStorage.setItem('trustlaunch.presentation', 'guided');
  const host = document.createElement('div'); document.body.append(host); const root = createRoot(host);
  const s = activeReviewFixture(); s.projectId = id as `0x${string}`;
  s.metadataURI = 'ipfs://test-metadata'; s.metadataHash = keccak256(toBytes(JSON.stringify(metadata))); s.review.snapshot.criteriaHash = keccak256(toBytes(metadata.milestones[0].criteria));
  const execute = vi.fn();
  try {
    for (const Component of [ReviewInvitationCard, ReviewDecisionCard]) {
      await act(async () => root.render(<MemoryRouter><GuidedModeProvider><Component snapshot={s} blocked execute={execute}/></GuidedModeProvider></MemoryRouter>));
      expect(host.querySelector('h3')?.textContent).toBe(title);
      expect(host.querySelector('a')?.getAttribute('href')).toContain(`/sepolia/projects/${id}#review`);
      const details = [...host.querySelectorAll('details')].find(node => node.textContent?.includes(fixture))!;
      expect(details).toBeDefined(); expect(details.open).toBe(false);
      expect(details.textContent).toContain(metadata.title);
      expect(execute).not.toHaveBeenCalled();
    }
    expect(host.textContent).toContain('Tiêu chí milestone đã xác minh: Verified criterion');
    expect(s.projectId).toBe(id);
  } finally {await act(async () => root.unmount()); host.remove(); localStorage.removeItem('trustlaunch.presentation');}
});
