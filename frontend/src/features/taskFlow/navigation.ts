import {messages} from '../../i18n';

const t = () => messages('core').navigation;
/** Navigation hints describe entry context only. They never authorize an action. */
export const taskOrigins = {
  reviewer: {get label() {return t().reviewerTasks;}, to: '/sepolia/reviewer'},
  portfolio: {get label() {return t().myProjects;}, to: '/sepolia/dashboard'},
  projects: {get label() {return t().exploreProjects;}, to: '/sepolia/projects'},
} as const;
export type TaskOrigin = keyof typeof taskOrigins;
export interface Crumb {label: string; to?: string}
export function taskOrigin(value: string | null | undefined): TaskOrigin | undefined {
  return value === 'reviewer' || value === 'portfolio' || value === 'projects' ? value : undefined;
}
export function routeOrigin(pathname: string, search: string): TaskOrigin | undefined {
  if (pathname === '/sepolia/reviewer') return 'reviewer';
  if (pathname === '/sepolia/dashboard') return 'portfolio';
  if (pathname === '/sepolia/projects') return 'projects';
  return taskOrigin(new URLSearchParams(search).get('from'));
}
export function withTaskOrigin(path: string, origin?: TaskOrigin) {
  if (!origin || !/^\/sepolia\/projects\/0x[\da-fA-F]{64}(?:\?(?:from=(?:reviewer|portfolio|projects)(?:&registry=v[12])?|registry=v[12]))?(?:#(?:review|current-task))?$/.test(path)) return path;
  const [base, hash] = path.split('#');
  const registry = new URLSearchParams(base.split('?')[1]).get('registry');
  return `${base.split('?')[0]}?from=${origin}${registry ? `&registry=${registry}` : ''}${hash ? `#${hash}` : ''}`;
}
export function projectCrumbs(title: string, origin: TaskOrigin = 'projects', milestone?: string): Crumb[] {
  return [{label: taskOrigins[origin].label, to: taskOrigins[origin].to}, {label: title}, ...(milestone ? [{label: `Milestone ${milestone}`}]: [])];
}
export function routeTask(pathname: string): {crumbs: Crumb[]; objective: string} | undefined {
  const home = {label: t().home, to: '/'};
  const routes: Record<string, {label: string; objective: string}> = {
    '/sepolia/projects': {label: t().exploreProjects, objective: t().projectsObjective},
    '/sepolia/dashboard': {label: t().myProjects, objective: t().dashboardObjective},
    '/sepolia/reviewer': {label: t().reviewerTasks, objective: t().reviewerObjective},
    '/sepolia/create': {label: t().create, objective: t().createObjective},
    '/sepolia': {label: t().escrow, objective: t().escrowObjective},
    '/explore': {label: t().exploreDemo, objective: t().exploreDemoObjective},
    '/dashboard': {label: t().myDemo, objective: t().myDemoObjective},
    '/create': {label: t().createDemo, objective: t().createDemoObjective},
    '/demo/journey': {label: t().journey, objective: t().journeyObjective},
    '/activity': {label: t().activity, objective: t().activityObjective},
    '/research': {label: t().research, objective: t().researchObjective},
    '/lab': {label: t().hashLab, objective: t().hashLabObjective},
    '/404': {label: t().notFound, objective: t().notFoundObjective},
  };
  if (routes[pathname]) return {crumbs: [home, {label: routes[pathname].label}], objective: routes[pathname].objective};
  if (/^\/research\/mo-hinh\/[^/]+$/.test(pathname)) return {crumbs: [{label: t().research, to: '/research'}, {label: t().economics}], objective: t().economicsObjective};
  if (/^\/research\/[^/]+$/.test(pathname)) return {crumbs: [{label: t().research, to: '/research'}, {label: t().researchFile}], objective: t().researchFileObjective};
  const founder = /^\/founder\/projects\/([^/]+)$/.exec(pathname);
  const demo = /^\/projects\/([^/]+)$/.exec(pathname);
  if (founder || demo) {
    const id = (founder || demo)![1];
    return {crumbs: [{label: t().exploreDemo, to: '/explore'}, ...(founder ? [{label: t().demoProject, to: `/projects/${id}`}]: []), {label: founder ? t().creatorDemo : t().demoDetail}], objective: founder ? t().creatorDemoObjective : t().demoDetailObjective};
  }
  return undefined;
}
