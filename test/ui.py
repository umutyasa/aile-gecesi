import asyncio, sys
from playwright.async_api import async_playwright
URL='http://localhost:8765/'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width':390,'height':844}, device_scale_factor=2)
        errs=[]
        pages=[]
        for i,name in enumerate(['Umut','Ömer','Murat']):
            pg = await ctx.new_page(); pages.append(pg)
            pg.on('console', lambda m, n=name: errs.append(f'{n}: {m.text}') if m.type=='error' else None)
            pg.on('pageerror', lambda e, n=name: errs.append(f'{n} PAGEERR: {e}'))
            if i==0:
                await pg.goto(URL+'?yerel', wait_until='domcontentloaded'); await pg.evaluate("localStorage.clear()")
            await pg.goto(URL+f'?yerel&tab={i}', wait_until='domcontentloaded'); await pg.wait_for_timeout(700)
            await pg.fill('#nm', name); await pg.screenshot(path='/tmp/shots/onb.png') if i==0 else None; await pg.click('[data-ui=onbdone]'); await pg.wait_for_timeout(300)
        await pages[0].screenshot(path='/tmp/shots/home.png')
        await pages[0].click('[data-ui=create]'); await pages[0].wait_for_timeout(800)
        code = await pages[0].evaluate("window.__app.code")
        print('code', code)
        for pg in pages[1:]:
            await pg.fill('input[name=c]', code); await pg.click('form[data-join] button'); await pg.wait_for_timeout(1500)
        await pages[0].wait_for_timeout(800)
        await pages[0].screenshot(path='/tmp/shots/lobby.png', full_page=True)
        await pages[1].screenshot(path='/tmp/shots/lobby_p2.png')
        # ISH
        await pages[0].click('[data-game=ish]'); await pages[0].wait_for_timeout(300)
        await pages[0].screenshot(path='/tmp/shots/ish_opts.png')
        await pages[0].click('[data-ui=startsel]'); await pages[0].wait_for_timeout(1000)
        for i,pg in enumerate(pages):
            ins = await pg.query_selector_all('.ish-form input')
            letter = (await pg.inner_text('.letter')).strip()
            for k in range(len(ins)): await pg.locator('.ish-form input').nth(k).fill(letter+'ELMA'+str(k%2 if i else 0))
        await pages[1].wait_for_timeout(700)
        await pages[1].screenshot(path='/tmp/shots/ish_write.png', full_page=True)
        await pages[1].click('button:has-text("STOP")'); await pages[0].wait_for_timeout(3500)
        await pages[0].screenshot(path='/tmp/shots/ish_vote.png', full_page=True)
        for pg in pages:
            try: await pg.click('button:has-text("Kontrol ettim")', timeout=3000)
            except Exception as e: print('ready skip', e.__class__.__name__)
        await pages[0].wait_for_timeout(800)
        await pages[2].screenshot(path='/tmp/shots/ish_score.png', full_page=True)
        await pages[0].evaluate("window.__app") 
        # abort -> start emlak
        await pages[0].evaluate("import('./js/app.js').then(m=>m.send({t:'start',game:'emlak',opts:{}}))"); await pages[0].wait_for_timeout(1000)
        await pages[0].screenshot(path='/tmp/shots/emlak.png', full_page=True)
        for gid in ['sonkart','papaz','yalanci','otuzbir','tombala','okey','casus','bilgi']:
            await pages[0].evaluate(f"import('./js/app.js').then(m=>m.send({{t:'start',game:'{gid}',opts:{{}}}}))"); await pages[0].wait_for_timeout(3600)
            await pages[1].screenshot(path=f'/tmp/shots/{gid}.png', full_page=True)
        print('\n'.join(errs) or 'no errors')
        await b.close()
asyncio.run(main())
