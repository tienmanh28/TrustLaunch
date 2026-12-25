import type core from './messages/core/index.vi';
import type full from './messages/full/index.vi';
import type lab from './messages/lab/index.vi';
import type research from './messages/research/index.vi';
import type sepolia from './messages/sepolia/index.vi';

/** Vietnamese defines the shape; an English file that misses or adds a key does not compile. */
export interface Bundles {
  core: typeof core;
  full: typeof full;
  lab: typeof lab;
  research: typeof research;
  sepolia: typeof sepolia;
}
