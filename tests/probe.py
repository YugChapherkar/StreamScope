from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 page=b.new_page()
 page.on('pageerror',lambda e:print('err',e))
 page.goto('http://localhost:4173/host.html')
 page.evaluate("""async()=>{let {createPlayer}=await import('/sdk/player.js');window.p=createPlayer(document.querySelector('h1'),{stats:true,muted:true})}""")
 for f in ['mp4','m3u8','mpd','mkv']:
  print(f,page.evaluate("""async f=>{try{await p.load({url:location.origin+'/media/demo.'+f},{play:true});await new Promise(r=>setTimeout(r,600));return p.getStats()}catch(e){return e}}""",f))
