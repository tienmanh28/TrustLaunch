import {lazy, Suspense, type ComponentType, type ReactNode} from 'react';
import {RouteLoading} from '../components/feedback/RouteLoading';
import {loadBundles, useLocale, type BundleName} from './index';

/** Renders its content again when the language changes. `children` is a function: a ready-made element would be reused as it is. */
export function LocaleBoundary({children}: {children: () => ReactNode}) {
  useLocale();
  return children();
}
/** A lazy route that arrives together with its texts. */
export function lazyPage<P extends object>(bundles: BundleName[], load: () => Promise<ComponentType<P>>): (props: P) => ReactNode {
  const Page = lazy(async () => {
    const [component] = await Promise.all([load(), loadBundles(...bundles)]);
    return {default: component as ComponentType<object>};
  });
  return props => <LocaleBoundary>{() => <Suspense fallback={<RouteLoading/>}><Page {...props}/></Suspense>}</LocaleBoundary>;
}
