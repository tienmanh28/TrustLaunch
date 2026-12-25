import {isOwnerReview} from '../../app/presentation';
import {ReviewerTrustNotice} from '../../features/guided/ReviewerTrustNotice';
import {useLayoutEffect, useRef} from 'react';
import {HOME_ESCROW_ANCHOR, HomeActivityLink} from '../../features/taskFlow/HomeActivityLink';
import {HomeProblemCases} from './HomeProblemCases';
import {ProtocolFlow} from '../../components/ui/ProtocolFlow';
import {Term} from '../../components/ui/Term';
import {HomeProjectDiscovery} from './HomeProjectDiscovery';
import {useGuidedMode} from '../../features/guided/GuidedMode';
import {Link, useLocation} from 'react-router-dom';
import {useProjects} from '../../features/projects/ProjectContext';
import {ProjectCard} from '../../features/projects/ProjectCard';
import {ArrowRight, Coins, FileCheck2, ShieldCheck, ArrowUpRight, Lock, Users, Plus, CheckCircle2, ExternalLink, Hash, Eye, BadgeCheck, Undo2} from 'lucide-react';
import './home-beginner-first.css';
import './ambient-motion.css';
import './home-storytelling.css';
import {messages} from '../../i18n';

const t = () => messages('sepolia').homePage;

const steps = [
  {icon: Plus, get title() {return t().stepCreateTitle;}, get body() {return t().stepCreateBody;}},
  {icon: Coins, get title() {return t().stepFundTitle;}, get body() {return t().stepFundBody;}},
  {icon: FileCheck2, get title() {return t().stepWorkTitle;}, get body() {return t().stepWorkBody;}},
  {icon: ShieldCheck, get title() {return t().reviewTitle;}, get body() {return t().stepReviewBody;}},
  {icon: ArrowUpRight, get title() {return t().stepPayTitle;}, get body() {return t().stepPayBody;}},
];
const roles = [
  {icon: Plus, get title() {return t().roleCreator;}, get body() {return t().roleCreatorBody;}, get cta() {return t().stepCreateTitle;}, to: '/sepolia/create'},
  {icon: Users, get title() {return t().roleBacker;}, get body() {return t().roleBackerBody;}, get cta() {return t().exploreProjects;}, to: '/sepolia/projects'},
  {icon: ShieldCheck, title: 'Reviewer', get body() {return t().roleReviewerBody;}, get cta() {return t().roleReviewerCta;}, to: '/sepolia/reviewer'},
];
const benefits = [
  {icon: Coins, get problem() {return t().benefitPayProblem;}, get title() {return t().benefitPayTitle;}, get body() {return t().benefitPayBody;}},
  {icon: FileCheck2, get problem() {return t().benefitEvidenceProblem;}, get title() {return t().benefitEvidenceTitle;}, get body() {return t().benefitEvidenceBody;}},
  {icon: ShieldCheck, get problem() {return t().benefitReviewProblem;}, get title() {return t().reviewTitle;}, get body() {return t().benefitReviewBody;}},
  {icon: CheckCircle2, get problem() {return t().benefitStatusProblem;}, get title() {return t().benefitStatusTitle;}, get body() {return t().benefitStatusBody;}},
];

// Published website: every role starts in a feature that works without a wallet.
const siteRoles = [
  {icon: Plus, get title() {return t().roleCreator;}, get body() {return t().siteCreatorBody;}, get cta() {return t().siteCreatorCta;}, to: '/bat-dau/tao-du-an'},
  {icon: Users, get title() {return t().roleBacker;}, get body() {return t().siteBackerBody;}, get cta() {return t().siteBackerCta;}, to: '/bat-dau/gop-von'},
  {icon: ShieldCheck, get title() {return t().siteReviewer;}, get body() {return t().siteReviewerBody;}, get cta() {return t().siteReviewerCta;}, to: '/bat-dau/tham-dinh'},
];
const blockchainValue = [
  {icon: Lock, get title() {return t().valueEscrowTitle;}, get body() {return t().valueEscrowBody;}},
  {icon: Hash, get title() {return t().valueEvidenceTitle;}, get body() {return t().valueEvidenceBody;}},
  {icon: Undo2, get title() {return t().valueRefundTitle;}, get body() {return t().valueRefundBody;}},
  {icon: Eye, get title() {return t().valueOpenTitle;}, get body() {return t().valueOpenBody;}},
  {icon: BadgeCheck, get title() {return t().valueCredentialTitle;}, get body() {return t().valueCredentialBody;}},
];

export function HomePage() {
  const site = isOwnerReview();
  const displayedRoles = site ? siteRoles : roles;
  const {hash} = useLocation();
  const escrowHeading = useRef<HTMLHeadingElement>(null);
  const returningToEscrow = hash === `#${HOME_ESCROW_ANCHOR}`;
  useLayoutEffect(() => {
    if (returningToEscrow) escrowHeading.current?.focus({preventScroll: true});
  }, [returningToEscrow]);
  const {projects} = useProjects();
  const featuredProjects = projects.slice(0, 3);
  const {advanced} = useGuidedMode();
  return <div className="home-workspace home-beginner-first home-storytelling"><div className="home-primary">
    <section className="home-hero" aria-labelledby="home-hero-title">
      <div className="home-hero-copy">
        <span className="home-eyebrow">{t().heroEyebrow}</span>
        <h1 id="home-hero-title">{t().heroTitle}</h1>
        <p>{t().heroBody}</p>
        <div className="home-actions"><a className="tl-action tl-action--primary tl-link tl-link--cta home-cta home-cta-primary" href="#real-world-problem">{t().learnMore}<ArrowRight size={16} aria-hidden="true"/></a></div>
      </div>
      <div className="home-trust-concept" aria-labelledby="home-benefit-title">
        <div className="home-concept-heading"><div className="home-concept-symbol"><Lock size={24} aria-hidden="true"/></div><span className="home-concept-eyebrow">{t().mainBenefit}</span></div>
        <h2 id="home-benefit-title">{t().benefitHeading}</h2>
        <p className="home-concept-description">{t().benefitSummary}</p>
        <ul><li>{t().pointMilestones(<CheckCircle2 size={15} aria-hidden="true"/>)}</li><li>{t().pointEvidence(<CheckCircle2 size={15} aria-hidden="true"/>)}</li><li>{t().pointEscrow(<CheckCircle2 size={15} aria-hidden="true"/>)}</li></ul>
      </div>
    </section>

    <HomeProblemCases/>

    <section className="home-why-section" aria-labelledby="home-why-title"><div className="home-section-heading"><span className="home-eyebrow">{t().approachEyebrow}</span><h2 id="home-why-title">{t().whyTitle}</h2><p>{t().whyBody}</p></div><div className="home-benefit-grid">{benefits.map(({icon: Icon, problem, title, body}) => <div key={title}><Icon size={22} aria-hidden="true"/><span className="home-benefit-problem">{problem}</span><h3>{title}</h3><p>{body}</p></div>)}</div><p className="home-risk-note">{t().riskNote}</p></section>

    <section id="how-it-works" className="home-how-section" aria-labelledby="home-how-title">
      <div className="home-section-heading"><span className="home-eyebrow">{t().howEyebrow}</span><h2 id="home-how-title">{t().howTitle}</h2></div>
      <ReviewerTrustNotice/>
      <ol className="home-steps home-story-steps">{steps.map(({icon: Icon, title, body}, index) => <li key={title}><div className="home-step-icon"><Icon size={21} aria-hidden="true"/><span>0{index + 1}</span></div><h3>{title}</h3><p>{body}</p></li>)}</ol>
      <details id="how-it-works-details" className="home-technical-education" open={advanced || returningToEscrow}><summary className="tl-action tl-action--disclosure">{t().howDetails}</summary><div className="home-education-content"><ProtocolFlow/>
        <h3>{t().whoTitle}</h3><p>{t().whoBody(x => <Term termKey="escrow">{x}</Term>, <Term termKey="creator"/>, x => <Term termKey="milestone">{x}</Term>, <Term termKey="reviewer"/>)}</p><p>{t().contractStores(<Term termKey="smart-contract"/>, <Term termKey="hash"/>)}</p><p>{t().contractLimits}</p>
        <h3 id={HOME_ESCROW_ANCHOR} ref={escrowHeading} tabIndex={-1}>{t().escrowTitle}</h3><p>{t().escrowBody}</p>
        <div className="home-detail-links"><a href="https://sepolia.etherscan.io" target="_blank" rel="noopener noreferrer" className="tl-action tl-action--external tl-link tl-link--action tl-link--external">{t().openExplorer}<ExternalLink size={14}/></a><HomeActivityLink/></div>
      </div></details>
    </section>


    <section className="home-why-section" aria-labelledby="home-chain-title"><div className="home-section-heading"><span className="home-eyebrow">{t().chainEyebrow}</span><h2 id="home-chain-title">{t().chainTitle}</h2><p>{t().chainBody}</p></div><div className="home-benefit-grid">{blockchainValue.map(({icon: Icon, title, body}) => <div key={title}><Icon size={22} aria-hidden="true"/><h3>{title}</h3><p>{body}</p></div>)}</div><p className="home-risk-note">{t().chainRisk(<Link to={site ? '/docs' : '/research'} className="tl-link">{site ? t().technicalDocs : t().research}</Link>)}</p></section>

    <section className="home-projects-section" aria-label={t().exploreProjects}>
      <HomeProjectDiscovery/>
      {!site && <details className="home-demo-disclosure"><summary className="tl-action tl-action--disclosure">{t().tryDemoProjects}</summary><p>{t().demoNote}</p><div className="home-demo-grid">{featuredProjects.map(project => <ProjectCard key={project.id} project={project}/>)}</div><div className="home-detail-links"><Link to="/explore" className="tl-action tl-action--secondary tl-link tl-link--action">{t().allDemo}<ArrowRight size={15}/></Link><Link to="/create" className="tl-action tl-action--secondary tl-link tl-link--action">{t().createDemo}<ArrowRight size={15}/></Link></div></details>}
    </section>

    <div className="home-onboarding-section"><div id="home-onboarding-slot"/></div>

    <section className="home-why-section" aria-labelledby="home-research-title"><div className="home-section-heading"><h2 id="home-research-title">{t().researchTitle}</h2><p>{t().researchBody}</p></div><Link to="/research" className="tl-action tl-action--secondary tl-link tl-link--action">{t().exploreResearch}<ArrowRight size={16}/></Link></section>

    <section className="home-roles-section" aria-labelledby="home-roles-title"><div className="home-section-heading"><h2 id="home-roles-title">{t().rolesTitle}</h2><p>{t().rolesBody}</p></div><div className="home-role-grid">{displayedRoles.map(({icon: Icon, title, body, cta, to}) => <article className="home-role-card" key={title}><Icon className="home-role-icon" size={22} aria-hidden="true"/><h3>{title}</h3><p>{body}</p><Link className="tl-action tl-action--secondary tl-link tl-link--action home-text-link" to={to}>{cta}<ArrowRight size={16} aria-hidden="true"/></Link></article>)}</div><p className="home-role-intro"><strong>{t().startTitle}</strong> {site ? t().startSite : t().startFull}</p></section>

  </div></div>;
}
