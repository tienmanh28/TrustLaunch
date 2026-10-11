# Authoritative preview changed-file provenance — 2026-10-11

Base: `0f5601096c74310822684daeed30188dc4ab71ae`. Recovery donor: `7991a4e2f7631771d42ca373002ec741454b7d0e`; exact feature commits are recorded in the reconciliation report. Content was ported selectively, without rewriting either history.

Contracts, CI, canonical deployment addresses/ABIs/pins, indexer, package/lockfile, operational scripts, BI engine/research routes and portfolio remain from checkpoint. No generated outputs, private/local metadata, .env, caches or screenshots are included.

| Changed path | Source / resolution |
|---|---|
| `docs/AUTHORITATIVE_PREVIEW_RECONCILIATION_2026-10-11.md` | New reconciliation record |
| `docs/FULL_UI_RECOVERY_GUIDED_UX_RC_2026-10-09.md` | Recovery content unchanged (`7991a4e` tip) |
| `docs/FULL_UI_REVIEWER_PANEL_FIX_2026-10-09.md` | Recovery content unchanged (`7991a4e` tip) |
| `docs/GUIDED_UX_RELEASE_CANDIDATE_2026-10-09.md` | Recovery content unchanged (`7991a4e` tip) |
| `docs/UI_RC_RECONSTRUCTION_LEDGER_2026-10-10.md` | Recovery content unchanged (`7991a4e` tip) |
| `docs/evidence/IPFS_EVIDENCE_RETRIEVAL_ROOT_CAUSE_2026-10-10.md` | Recovery content unchanged (`7991a4e` tip) |
| `docs/evidence/PROJECT_CONTENT_READABILITY_2026-10-10.md` | Recovery content unchanged (`7991a4e` tip) |
| `docs/evidence/TWO_PROJECT_DETAIL_VISUAL_PARITY_2026-10-10.md` | Recovery content unchanged (`7991a4e` tip) |
| `frontend/src/action-system.css` | Recovery content unchanged (`7991a4e` tip) |
| `frontend/src/app/router.tsx` | Checkpoint + semantically reconciled recovery delta |
| `frontend/src/blockchain/canonicalFinancialHistory.test.ts` | Recovery content unchanged (`7991a4e` tip) |
| `frontend/src/blockchain/canonicalFinancialHistory.ts` | Recovery content unchanged (`7991a4e` tip) |
| `frontend/src/blockchain/financialHistory.fixture.json` | Recovery content unchanged (`7991a4e` tip) |
| `frontend/src/blockchain/reviewDiscovery.ts` | Checkpoint discovery; isolate optional closed-proposal history and retain diagnostics |
| `frontend/src/blockchain/reviewGateway.test.ts` | Checkpoint discovery; isolate optional closed-proposal history and retain diagnostics |
| `frontend/src/blockchain/reviewGateway.ts` | Checkpoint discovery; isolate optional closed-proposal history and retain diagnostics |
| `frontend/src/blockchain/reviewModel.ts` | Checkpoint discovery; isolate optional closed-proposal history and retain diagnostics |
| `frontend/src/components/feedback/ToastContext.tsx` | Recovery content unchanged (`7991a4e` tip) |
| `frontend/src/components/layout/Footer.tsx` | Recovery content unchanged (`7991a4e` tip) |
| `frontend/src/components/layout/Header.tsx` | Recovery content unchanged (`7991a4e` tip) |
| `frontend/src/components/layout/HeaderPopovers.test.tsx` | Recovery content unchanged (`7991a4e` tip) |
| `frontend/src/components/layout/HeaderPopovers.tsx` | Recovery content unchanged (`7991a4e` tip) |
| `frontend/src/components/layout/Sidebar.test.tsx` | Checkpoint + semantically reconciled recovery delta |
| `frontend/src/components/layout/Sidebar.tsx` | Checkpoint + semantically reconciled recovery delta |
| `frontend/src/components/layout/sidebar-glass.css` | Recovery content unchanged (`7991a4e` tip) |
| `frontend/src/components/ui/ActionIcon.tsx` | Recovery content unchanged (`7991a4e` tip) |
| `frontend/src/components/ui/Button.tsx` | Recovery content unchanged (`7991a4e` tip) |
| `frontend/src/components/ui/ConfirmationDialog.tsx` | Recovery content unchanged (`7991a4e` tip) |
| `frontend/src/components/ui/DescriptionContent.test.tsx` | Recovery content unchanged (`7991a4e` tip) |
| `frontend/src/components/ui/DescriptionContent.tsx` | Recovery content unchanged (`7991a4e` tip) |
| `frontend/src/components/ui/EmptyState.tsx` | Recovery content unchanged (`7991a4e` tip) |
| `frontend/src/components/ui/EvidenceIntegrityCard.tsx` | Recovery content unchanged (`7991a4e` tip) |
| `frontend/src/components/ui/HashDisplay.tsx` | Recovery content unchanged (`7991a4e` tip) |
| `frontend/src/components/ui/Modal.tsx` | Checkpoint + semantically reconciled recovery delta |
| `frontend/src/components/ui/Tabs.tsx` | Checkpoint + semantically reconciled recovery delta |
| `frontend/src/components/ui/TechnicalValue.tsx` | Recovery content unchanged (`7991a4e` tip) |
| `frontend/src/components/ui/description-content.css` | Recovery content unchanged (`7991a4e` tip) |
| `frontend/src/features/contributions/ContributeModal.tsx` | Checkpoint + semantically reconciled recovery delta |
| `frontend/src/features/evidence/EvidenceAction.tsx` | Recovery content unchanged (`7991a4e` tip) |
| `frontend/src/features/evidence/RawEvidenceLink.test.tsx` | Recovery content unchanged (`7991a4e` tip) |
| `frontend/src/features/evidence/RawEvidenceLink.tsx` | Recovery content unchanged (`7991a4e` tip) |
| `frontend/src/features/evidence/evidenceViewer.test.ts` | Recovery content unchanged (`7991a4e` tip) |
| `frontend/src/features/evidence/evidenceViewer.ts` | Recovery content unchanged (`7991a4e` tip) |
| `frontend/src/features/evidence/ipfsRetrieval.test.ts` | Recovery content unchanged (`7991a4e` tip) |
| `frontend/src/features/guided/ContributorGuide.tsx` | Recovery content unchanged (`7991a4e` tip) |
| `frontend/src/features/guided/Guidance.tsx` | Recovery content unchanged (`7991a4e` tip) |
| `frontend/src/features/guided/GuidedMode.tsx` | Checkpoint + semantically reconciled recovery delta |
| `frontend/src/features/guided/GuidedProject.tsx` | Recovery content unchanged (`7991a4e` tip) |
| `frontend/src/features/guided/TransactionPreview.tsx` | Recovery content unchanged (`7991a4e` tip) |
| `frontend/src/features/milestones/MilestoneTimeline.tsx` | Checkpoint + semantically reconciled recovery delta |
| `frontend/src/features/projects/ProjectCard.tsx` | Checkpoint + semantically reconciled recovery delta |
| `frontend/src/features/registry/RegistryProjectCard.test.tsx` | Checkpoint + semantically reconciled recovery delta |
| `frontend/src/features/registry/RegistryProjectCard.tsx` | Checkpoint + semantically reconciled recovery delta |
| `frontend/src/features/registry/registry-project-card.css` | Recovery content unchanged (`7991a4e` tip) |
| `frontend/src/features/reviewer/FinancialClaimCards.tsx` | Recovery content unchanged (`7991a4e` tip) |
| `frontend/src/features/reviewer/ProjectReviewerPanel.tsx` | Checkpoint + semantically reconciled recovery delta |
| `frontend/src/features/reviewer/ReviewCards.tsx` | Checkpoint + semantically reconciled recovery delta |
| `frontend/src/features/reviewer/ReviewDecisionCard.tsx` | Checkpoint + semantically reconciled recovery delta |
| `frontend/src/features/reviewer/ReviewEnrollmentCard.tsx` | Recovery content unchanged (`7991a4e` tip) |
| `frontend/src/features/reviewer/ReviewLifecycle.test.tsx` | Checkpoint + semantically reconciled recovery delta |
| `frontend/src/features/reviewer/ReviewTimeoutCard.tsx` | Recovery content unchanged (`7991a4e` tip) |
| `frontend/src/features/reviewer/ReviewTransaction.tsx` | Checkpoint + semantically reconciled recovery delta |
| `frontend/src/features/reviewer/ReviewerHistoryPanel.test.tsx` | Recovery content unchanged (`7991a4e` tip) |
| `frontend/src/features/reviewer/ReviewerHistoryPanel.tsx` | Recovery content unchanged (`7991a4e` tip) |
| `frontend/src/features/reviewer/ReviewerInvitations.tsx` | Recovery content unchanged (`7991a4e` tip) |
| `frontend/src/features/reviewer/ReviewerStakingCards.tsx` | Recovery content unchanged (`7991a4e` tip) |
| `frontend/src/features/voting/VoteModal.tsx` | Checkpoint + semantically reconciled recovery delta |
| `frontend/src/features/wallet/OnchainWalletControl.tsx` | Checkpoint + semantically reconciled recovery delta |
| `frontend/src/guided-ux.css` | Recovery content unchanged (`7991a4e` tip) |
| `frontend/src/index.css` | Checkpoint + semantically reconciled recovery delta |
| `frontend/src/link-system.css` | Recovery content unchanged (`7991a4e` tip) |
| `frontend/src/main.tsx` | Checkpoint + semantically reconciled recovery delta |
| `frontend/src/pages/ActivityPage/ActivityPage.tsx` | Checkpoint + semantically reconciled recovery delta |
| `frontend/src/pages/DashboardPage/DashboardPage.tsx` | Checkpoint + semantically reconciled recovery delta |
| `frontend/src/pages/EvidencePage/EvidencePage.test.tsx` | Recovery content unchanged (`7991a4e` tip) |
| `frontend/src/pages/EvidencePage/EvidencePage.tsx` | Recovery content unchanged (`7991a4e` tip) |
| `frontend/src/pages/EvidencePage/evidence-viewer.css` | Recovery content unchanged (`7991a4e` tip) |
| `frontend/src/pages/ExplorePage/ExplorePage.tsx` | Checkpoint + semantically reconciled recovery delta |
| `frontend/src/pages/FounderDashboardPage/FounderDashboardPage.tsx` | Checkpoint + semantically reconciled recovery delta |
| `frontend/src/pages/HomePage/HomePage.tsx` | Checkpoint + semantically reconciled recovery delta |
| `frontend/src/pages/HomePage/HomeProjectDiscovery.test.tsx` | Recovery content unchanged (`7991a4e` tip) |
| `frontend/src/pages/HomePage/HomeProjectDiscovery.tsx` | Recovery content unchanged (`7991a4e` tip) |
| `frontend/src/pages/HomePage/home-beginner-first.css` | Recovery content unchanged (`7991a4e` tip) |
| `frontend/src/pages/NotFoundPage/NotFoundPage.tsx` | Checkpoint + semantically reconciled recovery delta |
| `frontend/src/pages/ProjectDetailPage/ProjectDetailPage.tsx` | Checkpoint + semantically reconciled recovery delta |
| `frontend/src/pages/SepoliaCreateProjectPage/PublicMetadataUpload.tsx` | Recovery content unchanged (`7991a4e` tip) |
| `frontend/src/pages/SepoliaCreateProjectPage/SepoliaCreateProjectPage.tsx` | Checkpoint + semantically reconciled recovery delta |
| `frontend/src/pages/SepoliaEscrowPage/SepoliaEscrowPage.tsx` | Checkpoint + semantically reconciled recovery delta |
| `frontend/src/pages/SepoliaEscrowPage/WalletReconnectStatus.tsx` | Recovery content unchanged (`7991a4e` tip) |
| `frontend/src/pages/SepoliaEscrowPage/WalletRecoveryControls.tsx` | Checkpoint + semantically reconciled recovery delta |
| `frontend/src/pages/SepoliaProjectPage/HistoricalActivity.tsx` | Recovery content unchanged (`7991a4e` tip) |
| `frontend/src/pages/SepoliaProjectPage/HistoricalProject.tsx` | Checkpoint + semantically reconciled recovery delta |
| `frontend/src/pages/SepoliaProjectPage/SepoliaProjectPage.reviewerIdentity.test.tsx` | Checkpoint + semantically reconciled recovery delta |
| `frontend/src/pages/SepoliaProjectPage/SepoliaProjectPage.tsx` | Checkpoint + semantically reconciled recovery delta |
| `frontend/src/pages/SepoliaProjectsPage/SepoliaProjectsPage.interactions.test.tsx` | Recovery content unchanged (`7991a4e` tip) |
| `frontend/src/pages/SepoliaProjectsPage/SepoliaProjectsPage.tsx` | Checkpoint + semantically reconciled recovery delta |
| `frontend/src/pages/SepoliaReviewerPage/SepoliaReviewerPage.tsx` | Checkpoint + semantically reconciled recovery delta |
| `frontend/src/utils/ipfs.ts` | Recovery content unchanged (`7991a4e` tip) |
| `frontend/src/utils/presentation.test.ts` | Checkpoint + semantically reconciled recovery delta |
| `frontend/src/utils/resourceLink.ts` | Recovery content unchanged (`7991a4e` tip) |
| `frontend/src/visual-fidelity.css` | Checkpoint + semantically reconciled recovery delta |
