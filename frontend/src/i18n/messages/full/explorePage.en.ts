import {plural, type Value} from '../../text';
import type vi from './explorePage.vi';

const en: typeof vi = {
  allStatuses: 'All statuses',
  statusFunding: 'Raising money',
  statusInProgress: 'In progress',
  statusVoting: 'Voting',
  statusCompleted: 'Completed',
  statusTerminated: 'Terminated',
  allCategories: 'All categories',
  sortNewest: 'Newest',
  sortMostFunded: 'Most money raised',
  sortHighestGoal: 'Highest funding goal',
  sortEndingSoon: 'Ending soon',
  title: 'Explore fundraising campaigns',
  intro: 'Demo Mode data for trying out the interface. Live projects are under On-chain projects.',
  errorOff: 'Turn off Error State',
  searchLabel: 'Search projects',
  searchPlaceholder: 'Search projects, technologies, keywords...',
  filterStatus: 'Filter by status',
  filterCategory: 'Filter by category',
  sortLabel: 'Sort projects',
  showing: 'Showing:',
  matching: (count: Value) => `matching ${plural(count,'campaign','campaigns')}`,
  clearAll: 'Clear all filters',
  errorTitle: "The campaign list couldn't be loaded from Sepolia RPC",
  errorText: 'This is a simulated network connection error or gateway timeout. Try again to sync the data.',
  errorRetry: 'Try connecting again',
  emptyTitle: 'No matching campaigns',
  emptyText: 'Try another keyword, or remove the status and category filters.',
  clearFilters: 'Clear the filters',
};

export default en;
