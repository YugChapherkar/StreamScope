from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 page=b.new_page()
 page.set_default_timeout(8000)
 page.goto('http://localhost:4173/')
 link=page.locator('.field input')
 def submit(s):
  link.fill(s);link.press('Enter')
 seen=[]
 def intercept(route):
  req=route.request
  seen.append((req.url,req.headers.get('range')))
  if 'blocked' in req.url and req.headers.get('range'):route.abort()
  elif 'M3U8' in req.url:route.fulfill(path='public/media/demo.m3u8',content_type='application/vnd.apple.mpegurl')
  else:route.fulfill(path='public/media/demo.mpd',content_type='application/dash+xml')
 page.route('**/media/*M3U8*',intercept)
 page.route('**/media/extensionless*',intercept)
 base='http://localhost:4173/media/'
 signed=base+'DEMO.M3U8?b=Q%2F&a=Hi%2b3'
 link.fill(signed)
 assert not seen
 link.press('Enter')
 page.wait_for_selector('i.playing')
 assert seen==[(signed,None)],seen
 assert page.get_by_text('Copy test link').is_disabled()
 print('T01 preserved signed query, no probe')
 submit(base+'extensionless')
 page.wait_for_selector('i.playing')
 assert seen[-2][1]=='bytes=0-16383' and seen[-1][1]==None
 submit(base+'extensionless-blocked')
 page.wait_for_selector('i.error')
 page.select_option('form select','dash')
 page.locator('.notice button',has_text='Retry').click()
 page.wait_for_selector('i.playing')
 print('T02 detected DASH and recovered from blocked probe')
 page.locator('.tabs a').nth(1).click()
 assert not page.locator('video').count() and link.input_value().endswith('blocked')
 submit(base+'missing.m3u8')
 page.wait_for_selector('i.error')
 print('T10',page.locator('.notice').inner_text())
 page.goto('http://localhost:4173/host.html')
 for ext in ['m3u8','mpd']:
  print('live',ext,page.evaluate("""async ext=>{
   let {createPlayer}=await import('/sdk/player.js'),m=document.querySelector('h1'),p=createPlayer(m,{muted:true})
   try{
   await p.load({url:'http://localhost:4175/media/live/demo.'+ext},{play:true})
   let v=m.querySelector('video')
   let wait=ms=>new Promise(r=>setTimeout(r,ms))
   await wait(800)
   p.pause();let start=v.seekable.end(0);await wait(4400)
   let end=v.seekable.end(0),before=p.getStats().liveEdgeDistanceSec;await p.play();p.goLive();await wait(600)
   return {start,end,before,after:p.getStats().liveEdgeDistanceSec,kind:p.getStats().kind}
   }catch(e){return e.code||e.message}finally{p.destroy()}
  }""",ext))
