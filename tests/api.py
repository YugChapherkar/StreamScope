import json,requests,yaml,os
api='http://127.0.0.1:8787/v1/inspect'
headers={'Authorization':'Bearer '+os.environ['STREAMSCOPE_KEY']}
doc=yaml.safe_load(open('contracts/openapi.yaml'))['paths']['/inspect']['post']
examples=lambda schema:schema['content']['application/json']['examples']
for kind,case in examples(doc['requestBody']).items():
 r=requests.post(api,json=case['value'],headers=headers)
 data=r.json();expected=examples(doc['responses']['200'])[kind]['value']
 print(kind,r.status_code,data)
 assert r.headers['Cache-Control']=='no-store'
 for k,v in expected.items():
  if k!='requestId':assert data[k]==v
for payload,status in [({'url':'http://localhost'},400),({'manifest':'<MPD/>'},422),({'manifest':'x'*1048576},413),({'manifest':'<!DOCTYPE MPD SYSTEM "http://localhost/"><MPD><Period/></MPD>'},422)]:
 assert requests.post(api,json=payload,headers=headers).status_code==status
assert requests.post(api,json={}).status_code==401
assert requests.post(api,data='text',headers={**headers,'Content-Type':'text/plain'}).status_code==415
print('HTTP limits and validation passed')
