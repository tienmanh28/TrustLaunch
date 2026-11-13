import {createBrowserRouter} from 'react-router-dom';
import {presentationRoutes} from '@presentation/routes';
import {AppLayout} from '../components/layout/AppLayout';
import {RouteErrorRecovery} from '../components/feedback/Recovery';
import {PresentationGate} from './PresentationGate';
import {canonicalizeLegacyOwnerLocation} from './legacyOwnerPath';

// Before the router reads the URL: /owner/... deep links become the same root route.
canonicalizeLegacyOwnerLocation();
if (!window.history.state?.key) {
  window.history.replaceState({...window.history.state, key: crypto.randomUUID()}, '');
}
export const router = createBrowserRouter([{
  path: '/', element: <PresentationGate><AppLayout/></PresentationGate>, errorElement: <RouteErrorRecovery/>,
  children: presentationRoutes.map(route => ({...route, errorElement: <RouteErrorRecovery/>})),
}]);
