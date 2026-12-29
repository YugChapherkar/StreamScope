from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 page=b.new_page()
 page.goto('http://localhost:4173/host.html')
 page.frame_locator('iframe').locator('video').wait_for()
 page.evaluate("""()=>{window.replies=[];window.addEventListener('message',e=>{if(e.data.id)replies.push(e.data)})
 let frame=document.createElement('iframe');frame.src='/embed?parent='+encodeURIComponent('https://example.org');document.body.append(frame)}""")
 page.wait_for_timeout(600)
 assert page.frames[-1].locator('body').inner_text()=='Parent origin unavailable.'
 page.frames[-1].evaluate("""()=>{parent.frames[0].postMessage({v:1,id:'fake',command:'play'},location.origin)}""")
 page.wait_for_timeout(300)
 assert page.frames[1].evaluate("document.querySelector('video').paused")
 page.evaluate("""()=>{frames[0].postMessage({v:1,id:'real',command:'getStats'},location.origin);frames[0].postMessage({v:1,id:'bad',command:'run'},location.origin)}""")
 page.wait_for_timeout(500)
 assert page.evaluate('replies.some(e=>e.id==="real"&&e.ok)&&replies.some(e=>e.id==="bad"&&!e.ok)&&!replies.some(e=>e.id==="fake")')
 print('Rejected untrusted origin, sibling frame and unknown command. Accepted parent getStats.')
