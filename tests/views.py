from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 page=b.new_page()
 page.on('pageerror',lambda e:print('error',e))
 page.on('console',lambda e:print(e.text[:140]) if e.type=='error' else None)
 page.goto('http://localhost:4173/')
 for w in [1440,390,360,768,1024,1920]:
  page.set_viewport_size(dict(width=w,height=960))
  page.wait_for_timeout(200)
  print(w,page.evaluate('document.body.scrollWidth'))
  if w in [1440,360]:page.screenshot(path=f'evidence/{w}.png',full_page=True)
