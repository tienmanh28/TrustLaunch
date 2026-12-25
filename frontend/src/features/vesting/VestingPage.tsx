import {useMemo} from 'react';
import {isPortfolioPublic} from '../../app/presentation';
import {readVestingConfig} from './config';
import {VestingGateway} from './gateway';
import {useVesting} from './useVesting';
import {VestingView} from './VestingView';
import {messages} from '../../i18n';

const t = () => messages('full').vestingPage;

export function VestingPage() {
  const gateway = useMemo(() => {const config = readVestingConfig(); return config ? new VestingGateway(config) : undefined;}, []);
  if (isPortfolioPublic() || !import.meta.env.DEV || !gateway) return <section className="mx-auto max-w-6xl p-4"><h1>{t().notConfiguredTitle}</h1>
    <p>{t().notConfiguredText}</p></section>;
  return <VestingDashboard gateway={gateway}/>;
}
export function VestingDashboard({gateway}: {gateway: VestingGateway}) {
  const state = useVesting(gateway);
  return <VestingView state={state} vault={gateway.config.vault}/>;
}
