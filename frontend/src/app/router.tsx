import {createBrowserRouter} from 'react-router-dom';
import {presentationRoutes} from '@presentation/routes';
import {AppLayout} from '../components/layout/AppLayout';
import {RouteErrorRecovery} from '../components/feedback/Recovery';
import {PresentationGate} from './PortfolioPresentation';

if (!window.history.state?.key) {
  window.history.replaceState({...window.history.state, key: crypto.randomUUID()}, '');
}
export const router = createBrowserRouter([{
  path: '/', element: <PresentationGate><AppLayout/></PresentationGate>, errorElement: <RouteErrorRecovery/>,
  children: presentationRoutes.map(route => ({...route, errorElement: <RouteErrorRecovery/>})),
}], {basename: import.meta.env.BASE_URL === '/owner/' ? '/owner' : undefined});
