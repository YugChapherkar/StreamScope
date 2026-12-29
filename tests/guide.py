"""Start the web launcher, tests/origin.mjs and tests/live.sh before running."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
base = os.getenv('TEST_BASE', 'http://localhost:4173')
origin = 'http://localhost:4175/media/'
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    page = browser.new_page(viewport={'width':1440,'height':920})
    page.set_default_timeout(18000)
    errors=[]
    page.on('pageerror', lambda exc: errors.append(str(exc)))
    def docs():
        page.goto(base+'/docs')
        page.wait_for_selector('.guide section')
    def playing(fmt):
        page.wait_for_selector('i.playing')
        for _ in range(100):
            if page.locator('video').evaluate('(v)=>v.currentTime>0 && v.videoWidth>0 && v.getVideoPlaybackQuality().totalVideoFrames>0'): break
            page.wait_for_timeout(100)
        else: raise AssertionError('No frame for '+fmt)
        engine = page.locator('.metric code').first.inner_text()
        assert engine.startswith({'hls':'hls.js','dash':'dash.js','mp4':'Browser native'}[fmt]),engine
        return engine
    docs()
    assert page.locator('.guide section').count()==9
    for a in page.locator('.guide a[download]').all():
        r=page.request.get(base+a.get_attribute('href'))
        assert r.status==200 and len(r.body())>100
        if a.get_attribute('href').endswith('.md'):assert r.body()==Path('GUIDE.md').read_bytes()
    for w in [1440, 360]:
        page.set_viewport_size({'width':w,'height':920})
        page.evaluate('document.fonts.ready')
        assert page.evaluate('document.body.scrollWidth')==w
        page.screenshot(path=f'evidence/docs-{w}.png')
    page.set_viewport_size({'width':1280,'height':920})
    print('Guide and reference downloads passed at desktop and phone widths')
    for i, (fmt, ext) in enumerate([('hls','m3u8'),('dash','mpd'),('mp4','mp4')]):
        docs()
        page.locator('.examples a').nth(i).click()
        page.wait_for_selector('.field input')
        assert page.locator('.field input').input_value().endswith('demo.'+ext)
        assert page.locator('video').count()==0
        page.locator('form .primary').click()
        print('Guide link',ext,playing(fmt))
        for folder in (['','live/'] if fmt!='mp4' else ['']):
            page.goto(base+'/video-player')
            field=page.locator('.field input')
            field.fill(origin+folder+'demo.'+ext+'?a=One%2FTwo&b=3')
            field.press('Enter')
            engine=playing(fmt)
            if folder: page.wait_for_selector('aside h2 small:text-is("live")')
            print('Universal cross-origin',folder or 'VOD',ext,engine)
    for section,script in [('player-sdk','watch.js'),('iframe-integration','embed-host.js')]:
        docs()
        html,code=page.locator('#'+section+' pre code').all_text_contents()[:2]
        page.route('**/example.html',lambda route:route.fulfill(body=html,content_type='text/html'))
        page.route('**/'+script,lambda route:route.fulfill(body=code,content_type='text/javascript'))
        page.goto(base+'/example.html')
        if section=='player-sdk':
            page.click('#start')
            page.wait_for_selector('#status:text-is("playing")')
        else:
            frame=page.frame_locator('iframe')
            frame.locator('video').wait_for()
            frame.locator('.yug-center').click()
            for _ in range(100):
                if frame.locator('video').evaluate('(v)=>v.currentTime>0 && v.videoWidth>0'):break
                page.wait_for_timeout(100)
            else:raise AssertionError('iframe did not play')
        print(section,'sample code passed')
    assert not errors,errors
