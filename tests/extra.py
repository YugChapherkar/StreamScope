from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 page=b.new_page()
 page.on('pageerror',lambda e:print('Error',e))
 page.goto('http://localhost:4173/host.html')
 print(page.evaluate("""async()=>{
 const {createPlayer}=await import('/sdk/player.js')
 let p=createPlayer(document.querySelector('h1'),{muted:true}),out={}
 const start=async f=>p.load({url:location.origin+'/media/'+f},{play:true})
 const wait=t=>new Promise(r=>setTimeout(r,t))
 await start('duplicate.m3u8')
 out.variants=p.getRenditions()
 await start('periods.mpd')
 out.first=p.getRenditions().map(r=>r.id)
 p.seek(39)
 await wait(3000)
 out.second=p.getRenditions().map(r=>r.id)
 out.after=p.getStats().positionSec
 await start('demo.mp4')
 p.seek(16);await wait(600);out.seek=p.getStats().positionSec
 const orig=HTMLMediaElement.prototype.play
 HTMLMediaElement.prototype.play=()=>Promise.reject(new DOMException('blocked','NotAllowedError'))
 p.on('warning',e=>out.warning=e.data.code)
 await start('demo.mp4')
 HTMLMediaElement.prototype.play=orig
 await p.play();out.recovered=p.getStats().state
 p.destroy()
 try{await p.play()}catch(e){out.destroyed=e.code}
 return out
 }"""))
