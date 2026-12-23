import {describe,expect,it} from 'vitest';
import {encodeFunctionData,parseUnits,parseAbi} from 'viem';
import {formatTokenAmount,parseTokenAmount,tokenAmountError,UINT128_MAX,UINT256_MAX} from './tokenAmount';
const abi=[{type:'function',name:'approve',stateMutability:'nonpayable',inputs:[{name:'spender',type:'address'},{name:'amount',type:'uint256'}],outputs:[{type:'bool'}]}] as const;
describe('exact six-decimal token inputs',()=>{
  it.each([['1',1000000n],['0.000001',1n],['1.123456',1123456n],['001.20',1200000n],['.1',100000n],['1.',1000000n]])('preserves %s raw units and existing calldata', (text,raw)=>{
    expect(parseTokenAmount(text as string)).toBe(raw);
    expect(parseTokenAmount(text as string)).toBe(parseUnits(text as string,6));
    const encode=(amount:bigint)=>encodeFunctionData({abi,functionName:'approve',args:['0x1111111111111111111111111111111111111111',amount]});
    expect(encode(parseTokenAmount(text as string))).toBe(encode(parseUnits(text as string,6)));
    const writes=parseAbi(['function contribute(uint256 amount)','function stake(uint256 amount)','function requestWithdraw(uint256 amount)']);
    for(const functionName of ['contribute','stake','requestWithdraw'] as const)expect(encodeFunctionData({abi:writes,functionName,args:[parseTokenAmount(text as string)]})).toBe(encodeFunctionData({abi:writes,functionName,args:[parseUnits(text as string,6)]}));
  });
  it.each(['',' ','0','-1','1.1234567','0.0000009','1.0000000','.1234567','1e3','1,000','NaN','Infinity','+1','1..2','abc','9'.repeat(100)])('rejects %j without rounding',text=>{
    expect(()=>parseTokenAmount(text)).toThrow();expect(tokenAmountError(text)).toBeTruthy();
  });
  it.each([[1_000_000_000n,'1.000'],[1_500_000n,'1,5'],[1n,'0,000001'],[0n,'0'],[1_234_567_890_123n,'1.234.567,890123'],[UINT128_MAX,'340.282.366.920.938.463.463.374.607.431.768,211455']])('shows %s raw units as %s',(raw,text)=>expect(formatTokenAmount(raw)).toBe(text));
  it.each(['1.000','1.250','12.345.678','300.000'])('refuses %s, which the site itself would print for a thousand times more',text=>{
    expect(tokenAmountError(text)).toMatch(/hàng nghìn/);expect(()=>parseTokenAmount(text)).toThrow();
  });
  it('accepts the unambiguous spellings the message suggests',()=>{expect(parseTokenAmount('1000')).toBe(1_000_000_000n);expect(parseTokenAmount('1.2500')).toBe(1_250_000n);expect(parseTokenAmount('0.125')).toBe(125_000n);});
  it('enforces the actual ABI ranges exactly',()=>{
    const decimal=(n:bigint)=>`${n/1000000n}.${(n%1000000n).toString().padStart(6,'0')}`;
    expect(parseTokenAmount(decimal(UINT128_MAX),UINT128_MAX)).toBe(UINT128_MAX);
    expect(()=>parseTokenAmount(decimal(UINT128_MAX+1n),UINT128_MAX)).toThrow();
    expect(parseTokenAmount(decimal(UINT256_MAX))).toBe(UINT256_MAX);
    expect(()=>parseTokenAmount(decimal(UINT256_MAX+1n))).toThrow();
  });
});
