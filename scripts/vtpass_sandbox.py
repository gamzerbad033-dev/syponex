import os
import time
from datetime import datetime
from zoneinfo import ZoneInfo
from urllib.parse import urlencode
import requests

BASE = "https://sandbox.vtpass.com/api/"
PHONE = "08011111111"
headers = {"api-key": os.environ["VT_KEY"], "secret-key": os.environ["VT_SECRET"]}
session = requests.Session()

def get(path, **params):
    return session.get(BASE + path, params=params, timeout=15).json()["content"]

def plan(service, **params):
    catalogue = get("service-variations", serviceID=service, **params)
    rows = catalogue.get("variations") or catalogue["varations"]
    return min(rows, key=lambda row: float(row.get("variation_amount") or 0) or 1e9)["variation_code"]

def payload(service):
    fields = dict(serviceID=service, phone=PHONE)
    if service in ("airtel","glo","etisalat","smile-airtime","smsclone","vtpass-pos"):
        return dict(fields, amount=100)
    if service.endswith("-electric"):
        return dict(fields, billersCode="1111111111111", variation_code="prepaid", amount=5000)
    customer = PHONE
    extra = {}
    params = {}
    if service in ("dstv","gotv","startimes","spectranet"):
        customer = "1212121212"
        extra = dict(quantity=1)
        if service in ("dstv","gotv"):
            extra["subscription_type"] = "change"
    if service == "jamb":
        customer = "0123456789"
    if service == "foreign-airtime":
        operator = get("get-international-airtime-operators", code="GH", product_type_id=4)[0]["operator_id"]
        params = dict(operator_id=operator, product_type_id=4)
        extra = dict(params, country_code="GH", email="sandbox@example.com", amount=100)
    if service == "personal-accident-insurance":
        customer = "Testimetri Adams"
        extra = dict(full_name=customer, address="1 Sandbox Street",dob="1990-01-01",
                     next_kin_name="Test Adams", next_kin_phone=PHONE, business_occupation="Developer")
    if service == "ui-insure":
        customer = "ATU480ER"
        extra = dict(Insured_Name="Sandbox Test",engine_capacity="1",Chasis_Number="TEST0000000000001",
                     Plate_Number=customer, vehicle_make="1",vehicle_color="20",vehicle_model="1",
                     YearofMake="2020",state="1",lga="770",email="sandbox@example.com")
    if service == "home-cover":
        customer = "Testimetri Adams"
        extra = dict(full_name=customer,address="1 Sandbox Street",email="sandbox@example.com")
    return dict(fields, billersCode=customer, variation_code=plan(service, **params), **extra)

services = """airtel glo etisalat smile foreign-airtime airtel-data mtn-data glo-data etisalat-data
smile-direct spectranet glo-sme-data 9mobile-sme-data dstv gotv startimes showmax ikeja-electric
eko-electric abuja-electric kano-electric portharcourt-electric jos-electric kaduna-electric enugu-electric
ibadan-electric benin-electric aba-electric yola-electric waec waec-registration jamb ui-insure
personal-accident-insurance home-cover""".split()
if os.environ["GITHUB_RUN_ATTEMPT"] != "1":
    raise SystemExit("Use the original references for status enquiries.")
selected = os.getenv("SERVICES","").split()
for category in ("other-services","insurance","airtime","data"):
    try:
        print("CATALOGUE",category,[(p["serviceID"],p["name"]) for p in get("services",identifier=category)],flush=True)
    except Exception as error:
        print("Catalogue unavailable",category,type(error).__name__)
previous = {}
for index, service in enumerate(services):
    if selected and service not in selected:
        continue
    prefix = datetime.now(ZoneInfo("Africa/Lagos")).strftime("%Y%m%d%H%M")
    ref = f"{prefix}s{os.environ['GITHUB_RUN_ID']}x{index}"
    try:
        body = payload(service)
        recipient = body.get("billersCode",PHONE)
        for identifier in (recipient, PHONE):
            time.sleep(max(0,previous.get(identifier,0)+32-time.monotonic()))
        res = session.post(BASE+"pay", json=dict(body, request_id=ref), headers=headers, timeout=25, allow_redirects=False).json()
        previous[recipient] = previous[PHONE] = time.monotonic()
        tx = (res.get("content") or {})
        tx = tx.get("transactions",{}) if isinstance(tx,dict) else {}
        confirmed = res.get("code")=="000" and res.get("requestId")==ref and tx.get("status")=="delivered"
        print("RESULT", service, "OK" if confirmed else "CHECK", ref, res.get("code"), str(res.get("response_description",""))[:100], flush=True)
    except (KeyError, ValueError, IndexError, requests.RequestException) as error:
        print("RESULT", service, "UNCONFIRMED", ref, type(error).__name__, str(error)[:100], flush=True)
