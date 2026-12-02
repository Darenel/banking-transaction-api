import json, urllib.request, urllib.error, uuid, time
def call(path, body=None, key=None, token=None):
    headers={"Accept":"application/json"}
    if body is not None: headers["Content-Type"]="application/json"
    if key: headers["Idempotency-Key"]=key
    if token: headers["Authorization"]="Bearer "+token
    req=urllib.request.Request(BASE+path, data=None if body is None else json.dumps(body).encode(),headers=headers)
    with urllib.request.urlopen(req,timeout=10) as res:
        return json.load(res)
def wait(fn, seconds=60):
    end=time.monotonic()+seconds
    while time.monotonic()<end:
        try:
            value=fn()
            if value: return value
        except (urllib.error.URLError, TimeoutError): pass
        time.sleep(2)
    raise AssertionError("Timed out waiting for backend state")
BASE="http://localhost:8090/api/v1"
accounts=wait(lambda:call("/accounts"))
a,b=[x for x in accounts if x["currency"]=="PEN"]
from decimal import Decimal
key=str(uuid.uuid4())
body={"fromAccountId":a["id"],"toAccountId":b["id"],"amount":1.25}
transfer=call("/transfers",body,key)
assert call("/transfers",body,key)["id"]==transfer["id"]
try:
    call("/transfers",{**body,"amount":2},key)
    raise AssertionError("Expected conflict")
except urllib.error.HTTPError as e:
    assert e.code==409
after={x["id"]:Decimal(str(x["balance"])) for x in call("/accounts")}
assert after[a["id"]]==Decimal(str(a["balance"]))-Decimal("1.25")
assert after[b["id"]]==Decimal(str(b["balance"]))+Decimal("1.25")
assert any(x["transferId"]==transfer["id"] for x in call("/accounts/"+a["id"]+"/ledger"))
print("PASS: transfer, idempotent replay, conflict, balances, ledger")
