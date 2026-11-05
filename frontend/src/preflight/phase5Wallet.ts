/** Explicit Owner account disclosure only. No transaction signing methods are implemented. */
import {getAddress,isAddress,type Address} from 'viem';
export type DevelopmentProvider={isMetaMask?:boolean;request:(input:{method:string;params?:unknown[]})=>Promise<unknown>;on?:(event:string,listener:(value:unknown)=>void)=>void;removeListener?:(event:string,listener:(value:unknown)=>void)=>void};
export class OwnerWalletSession {
  revision=0;active:Address|undefined;valid=false;private cleanup:(()=>void)|undefined;private connecting=false;
  constructor(private readonly provider:DevelopmentProvider,private readonly changed:()=>void=()=>{}){}
  invalidate(){this.revision++;this.active=undefined;this.valid=false;this.changed();}
  async connect(explicitClick:boolean,origin:string){
    if(this.provider.isMetaMask!==true||!explicitClick||origin!=='http://127.0.0.1:4337')throw Error('Explicit local Owner connect action required');
    if(this.connecting)throw Error('Wallet connection already pending');this.connecting=true;
    try{
      this.invalidate();
      if(!this.cleanup){const listener=()=>this.invalidate();for(const event of ['accountsChanged','chainChanged','disconnect'])this.provider.on?.(event,listener);this.cleanup=()=>{for(const event of ['accountsChanged','chainChanged','disconnect'])this.provider.removeListener?.(event,listener);};}
      await this.provider.request({method:'eth_requestAccounts'});const revision=this.revision;
      const [accounts,chain]=await Promise.all([this.provider.request({method:'eth_accounts'}),this.provider.request({method:'eth_chainId'})]);
      if(revision!==this.revision)throw Error('Session changed during connection');
      if(chain!=='0xaa36a7'||!Array.isArray(accounts)||!accounts.length||accounts.some(a=>typeof a!=='string'||!isAddress(a)))throw Error('Select Sepolia/test accounts in wallet; no automatic chain switch');
      this.active=getAddress(accounts[0]);this.valid=true;return {accounts:accounts.map(a=>getAddress(a)),chainId:11155111,revision:this.revision,ownership:'OWNER_CONFIRMATION_STILL_REQUIRED',signingAllowed:false as const};
    }finally{this.connecting=false;}
  }

  async check(expected:Address,revision:number){if(!this.valid||this.revision!==revision||this.active?.toLowerCase()!==expected.toLowerCase())throw Error('Wallet session invalidated');const chain=await this.provider.request({method:'eth_chainId'}),accounts=await this.provider.request({method:'eth_accounts'});if(!this.valid||revision!==this.revision||chain!=='0xaa36a7'||!Array.isArray(accounts)||accounts[0]?.toLowerCase()!==expected.toLowerCase()){this.invalidate();throw Error('Wrong wallet/account/chain');}return {signingAllowed:false as const};}
  dispose(){this.invalidate();this.cleanup?.();this.cleanup=undefined;}
}
