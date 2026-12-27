import asyncio
from playwright.async_api import async_playwright
OK=[];BAD=[]
def ck(n,c,x=''):
    (OK if c else BAD).append(n)
    if not c: print('FALLA',n,x)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); c=await b.new_context(viewport={'width':1440,'height':900},accept_downloads=True); g=await c.new_page()
        def watch(g):
            g.on('pageerror',lambda e:(BAD.append('js'),print('ERR',(e.stack or str(e))[:600]))); g.on('console',lambda m:print('CON',m.text[:300]) if m.type=='error' else None)
        watch(g); J=lambda s:g.evaluate(s); W=lambda t=150:g.wait_for_timeout(t)
        await g.goto('http://localhost:8123/index.html#test'); await W(1800)
        # variantes
        await J("select([page().children.find(n=>n.name==='Ficha')])"); await W(); await g.locator('[data-a="run:states"]').click(); await W(300)
        ck('estados',await J("setOf(selNodes()[0]).map(vname).join()")=='Normal,Encima,Pulsado,Desactivado',await J("setOf(selNodes()[0]).map(vname).join()")); await g.screenshot(path='/tmp/var.png')
        await J("(()=>{const s=page().children.find(n=>n.name==='Playa');select([s.children.find(n=>n.name==='Botón')])})()"); await W()
        v=await J("setOf(mains.get(selNodes()[0].main))[3].id"); await g.locator('[data-f=variant]').select_option(v); await W(); r=await J("(()=>{const n=selNodes()[0];return[n.opacity,n.children[0].text]})()"); ck('cambiar variante conserva texto',r==[.42,'Reservar una clase'],r)
        await J("go(-1)"); await W()
        await J("(S.sel=[],play())"); await W(300); q=await J("(()=>{const f=get(PL.cur),b=f.children.find(c=>c.name==='Botón');const r=document.querySelector(`.ps [data-id=\"${b.id}\"]`).getBoundingClientRect();return[b.id,r.x+r.width/2,r.y+r.height/2]})()")
        fill="document.querySelector(`.ps [data-id=\""+q[0]+"\"]>path`).getAttribute('fill')"; f0=await J(fill); await g.mouse.move(q[1],q[2]); await W(); f1=await J(fill); await g.mouse.down(); await W(); f2=await J(fill); ck('encima/pulsado',len({f0,f1,f2})==3,(f0,f1,f2)); t=await J("$('.ps').textContent.includes('Ver Cala Lluna')"); ck('texto en estado',t); await g.mouse.up(); await W(900); ck('navega',await J("get(PL.cur).name")=='Playa',await J("get(PL.cur).name")); await g.keyboard.press('Escape')
        s=await J("(()=>{const d=cleanDoc(JSON.parse(JSON.stringify(S.doc)));return d.pages[0].children.filter(n=>n.vs).length})()"); ck('guarda variantes',s==8,s)
        # plantillas
        await J("templatesDlg()"); await W(300); await g.screenshot(path='/tmp/tpl.png'); await g.locator('[data-t="4"]').click(); await W(300); ck('plantilla en diseño',await J("S.sel.length")==2)
        await J("goHome()"); await W(400); await g.locator('[data-hm=tpl]').click(); await W(200); await g.locator('[data-t="0"]').click(); await W(400); ck('plantilla nueva',await J("S.doc.name")=='Tienda artesana')
        for i in range(8):
            await J(f"(()=>{{const d=newDoc('t');const f=TPL[{i}].make();let x=0;for(const k of f){{k.x=x;x+=k.w+30}}d.pages[0].children=f;load(d)}})()"); await W(150)
            async with g.expect_download() as d: await J("(select([page().children[0]]),quickExport('png',1))")
            await (await d.value).save_as(f'/tmp/t{i}.png')
        # marca
        await J("brandDlg()"); await W(200)
        async with g.expect_file_chooser() as fc: await g.locator('[data-b=logo]').click()
        await (await fc.value).set_files('/tmp/t6.png'); await W(300); await g.locator('[data-b=title]').fill('Jordi Espel'); await W(); await g.screenshot(path='/tmp/brand.png'); await g.locator('[data-b=ok]').click(); await W(300); ck('logo',await J("$('#menub img').src.startsWith('data:')")); await J("goHome()"); await W(500); await g.screenshot(path='/tmp/home2.png'); ck('marca no sale como diseño',await J("!$$('[data-file]').some(x=>x.dataset.file==='_marca')"))
        await g.goto('http://localhost:8123/index.html'); await W(900); ck('portada propia',await J("$('#cover h1').textContent")=='Jordi Espel'); await c.close()
        # móvil
        c=await b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,device_scale_factor=2); g=await c.new_page(); watch(g); await g.goto('http://localhost:8123/index.html'); await W(1300); await g.screenshot(path='/tmp/mob0.png'); await g.touchscreen.tap(200,400); await W(1500); await g.screenshot(path='/tmp/mob1.png')
        cd=await c.new_cdp_session(g); z0=await J("S.zoom"); T=lambda t,P:cd.send('Input.dispatchTouchEvent',{'type':t,'touchPoints':[{'x':x,'y':y,'id':i} for i,(x,y) in enumerate(P)]}); n0=await J("H.stack.length")
        await T('touchStart',[(150,300)]); await T('touchStart',[(150,300),(250,400)])
        for k in range(1,8): await T('touchMove',[(150-10*k,300-10*k),(250+10*k,400+10*k)])
        await T('touchEnd',[]); await W(200); z=await J("S.zoom"); ck('pellizcar',z>z0*1.8,(z0,z)); ck('pellizcar no edita',await J("H.stack.length")==n0)
        await J("fitAll()"); await W(); q=await J("(()=>{const f=page().children[0],n=f.children.find(c=>c.name==='Tarjeta de marea'),b=wbox(n),s=toS({x:b.x+b.w/2,y:b.y+20}),r=stage.getBoundingClientRect();return[s.x+r.left,s.y+r.top]})()"); await g.touchscreen.tap(*q); await W(200); ck('tocar selecciona',await J("S.sel.length")==1)
        await g.locator('[data-a="drawer:r"]').tap(); await W(400); await g.screenshot(path='/tmp/mob2.png'); ck('sin desplazar',await J("$('#top').getBoundingClientRect().top===0")); ck('cajón',await J("$('#right').getBoundingClientRect().top<innerHeight*.6")); await g.locator('[data-a="drawer:l"]').tap(); await W(400); await g.screenshot(path='/tmp/mob3.png'); await J("(S.sel=[],play())"); await W(300); await g.screenshot(path='/tmp/mob4.png'); q=await J("(()=>{const f=get(PL.cur),b=f.children.find(c=>c.name==='Botón');const r=document.querySelector(`.ps [data-id=\"${b.id}\"]`).getBoundingClientRect();return[r.x+r.width/2,r.y+r.height/2]})()"); await g.touchscreen.tap(*q); await W(900); ck('prototipo táctil',await J("get(PL.cur).name")=='Playa'); await J("stopPlay();goHome()"); await W(500); await g.screenshot(path='/tmp/mob5.png'); ck('sin desborde',await J("document.documentElement.scrollWidth<=innerWidth"))
        print(len(OK),'bien;',len(BAD),'mal',BAD); await b.close()
asyncio.run(main())
