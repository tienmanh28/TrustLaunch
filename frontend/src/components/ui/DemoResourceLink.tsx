import type {ReactNode} from 'react';
import {MOCK_PROJECTS} from '../../mocks/projects';
import {resourceLink} from '../../utils/resourceLink';
import {messages} from '../../i18n';

const t = () => messages('sepolia').demoResourceLink;

// Seeded demo URLs are examples, not published project resources.
const examples = new Set(MOCK_PROJECTS.flatMap(project => [project.websiteUrl, project.githubUrl,
  ...project.documents.map(doc => doc.url), ...project.milestones.flatMap(m => m.proof?.deliverables?.map(d => d.url) ?? [])]));
export function DemoResourceLink({href, children, className}: {href: string; children: ReactNode; className?: string}) {
  const link = examples.has(href) ? undefined : resourceLink(href);
  if (!link) return <span className={`${(className ?? '').split(' ').filter(token => !token.includes('hover:') && token !== 'cursor-pointer').join(' ')} demo-resource-placeholder`} title={t().title}>{children}<small> · Demo</small></span>;
  return <a className={className} href={link} target="_blank" rel="noopener noreferrer">{children}</a>;
}
