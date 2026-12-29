from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 page=b.new_page()
 page.goto('http://localhost:4173/host.html')
 page.on('request',lambda r:print(r.url[:90],flush=True))
 page.on('pageerror',lambda e:print(e))
 print(page.evaluate("""async()=>{let {createPlayer}=await import('/sdk/player.js');let p=createPlayer(document.querySelector('h1'),{muted:true});await p.load({url:'http://localhost:4175/media/live/demo.mpd'},{play:true});return p.getStats()}"""))
