import {useMemo,useState} from 'react';
import {useParams} from 'react-router-dom';
import {readGovernanceConfig} from './config';
import {GovernanceGateway} from './gateway';
import {useGovernance} from './useGovernance';
import {equal} from './model';
import {getAddress,type Address} from 'viem';
import {GovernanceView} from './GovernanceView';
import {MissingProposal} from './MissingProposal';

export function GovernancePage() {
  const gateway=useMemo(()=>{const config=readGovernanceConfig();return config?new GovernanceGateway(config):undefined;},[]);
  const params=useParams();
  if(!gateway)return <section className="p-4"><h1>Governance development chưa cấu hình</h1><p>Chỉ Full DApp development, manifest local, API proxy và Anvil31337. Portfolio Public không có Governance transactions.</p></section>;
  const selected=params.governor;
  if(selected&&!gateway.governors().some(g=>equal(g.address,selected)))return <MissingProposal/>;
  return <GovernanceDashboard key={selected??'overview'} gateway={gateway} routeGovernor={selected?getAddress(selected):undefined} proposalId={params.proposalId}/>;
}
export function GovernanceDashboard({gateway,routeGovernor,proposalId}:{gateway:GovernanceGateway;routeGovernor?:Address;proposalId?:string}) {
  const [governor,setGovernor]=useState<Address>(routeGovernor??gateway.governors().find(x=>x.kind==='TimelockedProtocolGovernor')!.address);
  const state=useGovernance(gateway,governor);
  return <GovernanceView gateway={gateway} governor={governor} setGovernor={setGovernor} state={state} routeGovernor={routeGovernor} proposalId={proposalId}/>;
}
