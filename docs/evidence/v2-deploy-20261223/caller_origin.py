# Traces the deployment on a fresh local Anvil and lists every CALLER/ORIGIN executed while a constructor runs.
import json, os, subprocess, sys, urllib.request, collections
OUT=os.environ['OUT']; URL="http://127.0.0.1:18631"; CAST=os.path.expanduser('~/.foundry/versions/foundry-rs/foundry/v1.8.4/cast')
def rpc(m,p):
    r=json.load(urllib.request.urlopen(urllib.request.Request(URL,json.dumps({"jsonrpc":"2.0","id":1,"method":m,"params":p}).encode(),{"content-type":"application/json"}),timeout=90))
    if "error" in r: raise SystemExit(r["error"]); 
    return r["result"]
import time
F=rpc("eth_accounts",[])[0]
bc=lambda n: json.load(open(f"{OUT}/{n}.sol/{n}.json"))["bytecode"]["object"]
enc=lambda a: subprocess.check_output([CAST,"abi-encode","c(address)",a],text=True).strip()[2:]
def send(data):
    h=rpc("eth_sendTransaction",[{"from":F,"data":data,"gas":hex(29_000_000)}]); r=None
    while r is None: r=rpc("eth_getTransactionReceipt",[h]); time.sleep(0.1)
    assert r["status"]=="0x1",r; return h,r
_,usdc=send(bc("MockUSDC")+enc(F)); usdc=usdc["contractAddress"]
for name,arg in (("V2CoreDeployment",usdc),):
    h,r=send(bc(name)+enc(arg)); core=r["contractAddress"]
    t=rpc("debug_traceTransaction",[h,{"disableStorage":True,"disableMemory":True}])
    assert len(t["structLogs"])>1000,"no opcode trace"
    ops=collections.Counter(); hits=[]; frames=[("V2CoreDeployment",1)]
    for s in t["structLogs"]:
        ops[(s["depth"],s["op"])]+=1
        if s["op"] in ("CALLER","ORIGIN"): hits.append({"op":s["op"],"depth":s["depth"],"pc":s["pc"]})
        if s["op"] in ("CREATE","CREATE2"): frames.append((s["op"],s["depth"]))
    print(json.dumps({"tx":name,"gasUsed":int(r["gasUsed"],16),"steps":len(t["structLogs"]),"createsAtDepth":frames[1:],"CALLER_or_ORIGIN":hits,"callsByDepth":{f"{d}:{o}":n for (d,o),n in ops.items() if o in("CALL","STATICCALL","DELEGATECALL","SSTORE","CALLVALUE")}},indent=1))
    nft,rr=send(bc("CredentialNFT")+enc("0x"+rpc("eth_call",[{"to":core,"data":subprocess.check_output([CAST,"sig","coordinator()"],text=True).strip()},"latest"])[-40:]))
    t=rpc("debug_traceTransaction",[nft,{"disableStorage":True,"disableMemory":True}])
    assert len(t["structLogs"])>100
    print(json.dumps({"tx":"CredentialNFT","steps":len(t["structLogs"]),"CALLER_or_ORIGIN":[{"op":s["op"],"depth":s["depth"],"pc":s["pc"]} for s in t["structLogs"] if s["op"] in("CALLER","ORIGIN")]}))
