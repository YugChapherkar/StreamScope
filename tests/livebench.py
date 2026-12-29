from playwright.sync_api import sync_playwright
import json,math,platform
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 out=open('evidence/live-trials.jsonl','w')
 print(b.version,platform.platform(),flush=True)
 for fmt in ['m3u8','mpd']:
  for mode in ['cold','warm']:
   times=[]
   ctx=b.new_context()
   page=ctx.new_page()
   c=ctx.new_cdp_session(page)
   c.send('Network.enable')
   c.send('Network.emulateNetworkConditions',dict(offline=False,latency=40,downloadThroughput=2500000,uploadThroughput=625000))
   for i in range(-1 if mode=='warm' else 0,30):
    if i<1 or mode=='cold':
     page.goto('http://localhost:4173/host.html')
     page.evaluate("""async()=>{let {createPlayer}=await import('/sdk/player.js');window.p=createPlayer(document.querySelector('main>div'),{stats:true,muted:true})}""")
    if mode=='cold': c.send('Network.clearBrowserCache')
    result=page.evaluate("""async f=>{try{let frame=new Promise(resolve=>{let off=p.on('firstframe',e=>{off();resolve(e.data)});setTimeout(()=>resolve({failure:'timeout'}),16000)});await p.load({url:'http://localhost:4175/media/live/demo.'+f},{play:true});let r=await frame;p.pause();return r}catch(e){return {failure:e.code}}}""",fmt)
    if i<0: continue
    print(json.dumps(dict(fmt=fmt,mode=mode,trial=i+1,**result)),file=out,flush=True)
    if result.get('method')=='frame-callback':times.append(result['ms'])
   ctx.close()
   print(fmt,mode,len(times),[round(sorted(times)[math.ceil(len(times)*q)-1]) for q in [.5,.75,.95]] if times else 'failed',flush=True)
