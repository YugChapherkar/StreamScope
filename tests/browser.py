import json
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 page=b.new_page(viewport={'width':1440,'height':1050})
 page.set_default_timeout(6500)
 errors=[]
 def wait(js):
  for i in range(65):
   if page.evaluate(js):return
   page.wait_for_timeout(100)
  raise AssertionError(js)
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('console',lambda e:print('console',e.text[:120]) if e.type=='error' else None)
 base='http://localhost:4173'
 for name in ['mp4','mkv','hls','dash','video']:
  page.goto(base+'/'+name+'-player')
  page.get_by_text('Try ',exact=False).first.click()
  page.wait_for_selector('i.playing')
  wait("document.querySelector('video').currentTime>.25")
  if name in ['hls','dash']:
   page.locator('.qualities button').nth(1).click()
   assert page.locator('.qualities button').nth(1).get_attribute('aria-pressed')=='true'
   page.locator('.qualities button').first.click()
   assert page.locator('.qualities button').first.get_attribute('aria-pressed')=='true'
  if name=='hls':
   page.wait_for_timeout(2100)
   page.screenshot(path='evidence/stream.png',full_page=True)
  print(name,'playing',page.locator('.metric code').all_inner_texts())
 page.fill('.field input','bad')
 page.locator('.primary').first.click()
 assert page.locator('i.playing').count()
 page.goto(base+'/video-player')
 for f in ['demo.mp4','demo.mkv','ac3.mkv','silent.mp4']:
  page.locator('.secondary input').first.set_input_files('public/media/'+f)
  page.wait_for_selector('i.playing')
  page.wait_for_selector('.notice')
  print(f,page.locator('.notice').inner_text())
 page.locator('.secondary input').last.set_input_files('public/media/demo.srt')
 wait("document.querySelector('video').textTracks.length>0")
 assert 'नमस्ते' in page.evaluate("document.querySelector('video').textTracks[0].cues[0].text")
 page.locator('.yug').focus()
 page.keyboard.press('k')
 page.wait_for_selector('i.paused')
 print('subtitles and pause passed')
 page.goto(base+'/video-player?shared#v=1&src=http%3A%2F%2Flocalhost%3A4173%2Fmedia%2Fdemo.mp4%3Ftest%3DMySecret')
 assert not page.locator('video').count()
 page.locator('.primary').first.click()
 page.wait_for_selector('i.playing')
 page.get_by_text('Export JSON').click()
 report=page.locator('dialog pre').inner_text()
 assert 'MySecret' not in report and 'demo.mp4' not in report
 print('redaction passed')
 page.goto(base+'/host.html')
 page.locator('button',has_text='Load both').click()
 wait('Array.from(document.querySelectorAll("video")).filter(v=>v.currentTime>0).length===2')
 page.frame_locator('iframe').locator('video').wait_for()
 assert page.frames[-1].evaluate("document.querySelector('video').paused")
 print('host and embed passed')
 print(page.evaluate("""async()=>{let {createPlayer}=await import('/sdk/player.js'),m=document.querySelector('h1'),p=createPlayer(m,{muted:true})
 const all=Array.from({length:30},(_,i)=>p.load({url:location.origin+'/media/demo.'+(i%2?'mp4':'m3u8')},{play:true}).catch(e=>e.code))
 const results=await Promise.all(all);p.destroy();p.destroy();return [results.filter(e=>e==='CANCELLED').length,m.children.length]}"""))
 print('errors',errors);assert not errors
