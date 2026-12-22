# V2-B2 Gate 1: read-only simulations of the V2CoreDeployment transaction on real Sepolia. Nothing is signed or sent.
import json, os, subprocess, sys, time, urllib.request, urllib.error
OUT=os.environ['OUT']; CAST=os.path.expanduser('~/.foundry/versions/foundry-rs/foundry/v1.8.4/cast')
D="0x778e766f6A761914e1B5363108F4F2a3F732F008"; U="0xB6e887c91aEE5bF543545ccdF2Df717844ECd609"
RPCS=sys.argv[1:] or ["https://ethereum-sepolia-rpc.publicnode.com","https://sepolia.gateway.tenderly.co"]
def rpc(url,m,p):
    req=urllib.request.Request(url,json.dumps({"jsonrpc":"2.0","id":1,"method":m,"params":p}).encode(),{"content-type":"application/json","user-agent":"curl/8"})
    try: r=json.load(urllib.request.urlopen(req,timeout=40))
    except urllib.error.HTTPError as e: return {"http":e.code,"body":e.read()[:300].decode(errors='replace')}
    except Exception as e: return {"net":str(e)[:200]}
    return r["result"] if "result" in r else {"error":r.get("error")}
art=json.load(open(f"{OUT}/V2CoreDeployment.sol/V2CoreDeployment.json"))["bytecode"]["object"]
data=art+subprocess.check_output([CAST,"abi-encode","c(address)",U],text=True).strip()[2:]
big="0x"+"617530"+"5f"+"f3"  # PUSH2 30000 PUSH0 RETURN: returns 30,000 zero bytes as runtime (> 24,576, < 65,536)
def short(x): return x if not isinstance(x,str) else (int(x,16) if len(x)<20 else f"ok:{(len(x)-2)//2} bytes")
res=[]
for u in RPCS:
    r={"rpc":u}; c=rpc(u,"eth_chainId",[]); r["chainId"]=short(c)
    if r["chainId"]!=11155111: print(json.dumps(r)); res.append(r); continue
    b=rpc(u,"eth_getBlockByNumber",["latest",False]); r["block"]=int(b["number"],16); r["blockGasLimit"]=int(b["gasLimit"],16); r["baseFee"]=int(b["baseFeePerGas"],16)
    r["nonce"]=short(rpc(u,"eth_getTransactionCount",[D,"latest"]))
    tx={"from":D,"data":data}
    e=rpc(u,"eth_estimateGas",[tx]); r["estimate"]=short(e)
    r["runtime30000_estimate"]=short(rpc(u,"eth_estimateGas",[{"from":D,"data":big}]))
    for lim in (50_000_000,60_000_000,82_000_000):
        r[f"call@{lim}"]=short(rpc(u,"eth_call",[{**tx,"gas":hex(lim)},"latest"]))
        r[f"estimate@{lim}"]=short(rpc(u,"eth_estimateGas",[{**tx,"gas":hex(lim)},"latest"]))
    if isinstance(e,str):
        lim=(int(e,16)*13+9)//10; r["limit_x1.3"]=lim
        r["call@x1.3"]=short(rpc(u,"eth_call",[{**tx,"gas":hex(lim)},"latest"])); r["estimate@x1.3"]=short(rpc(u,"eth_estimateGas",[{**tx,"gas":hex(lim)},"latest"]))
    print(json.dumps(r)); res.append(r)
open(os.path.dirname(os.path.abspath(__file__))+"/estimate-"+time.strftime("%H%M%S")+".json","w").write(json.dumps(res,indent=1))
