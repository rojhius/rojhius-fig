import asyncio,json,sys
from playwright.async_api import async_playwright
OK=[];BAD=[]
def ck(n,c,x=''):
    (OK if c else BAD).append(n)
    if not c: print('FALLA',n,x)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); c=await b.new_context(viewport={'width':1440,'height':900},accept_downloads=True); await c.grant_permissions(['clipboard-read','clipboard-write']); g=await c.new_page()
        g.on('pageerror',lambda e:(BAD.append('js'),print('ERR',(e.stack or str(e))[:600]))); g.on('console',lambda m:print('CON',m.text[:300]) if m.type=='error' else None)
        J=lambda s:g.evaluate(s); W=lambda t=120:g.wait_for_timeout(t); K=g.keyboard; M=g.mouse
        await g.goto('http://localhost:8123/index.html#test'); await W(1800)
        r=await J("[...byId.values()].length"); ck('demo',r>80,r)
        ck('ficha',await J("page().children[2].children.find(c=>c.name==='Horas').children[1].fills[0].color")=='#0b3c49')
        await J("newFile()"); await W(300)
        B=await J("(()=>{const r=stage.getBoundingClientRect();return [r.left,r.top]})()")
        async def drag(x,y,X,Y,mods=(),steps=6):
            await M.move(x,y); await M.down()
            for m in mods: await K.down(m)
            await M.move(X,Y,steps=steps); await W(40); await M.up()
            for m in mods: await K.up(m)
            await W()
        S1="(()=>{const n=selNodes()[0];return n&&{t:n.type,x:n.x,y:n.y,w:n.w,h:n.h,rot:n.rot,p:par(n)&&par(n).name,name:n.name}})()"
        await K.press('f'); await drag(420,150,820,750); f=await J(S1); ck('marco',f['t']=='frame' and f['w']==400 and f['h']==600,f)
        await K.press('r'); await drag(460,200,560,260); r=await J(S1); ck('rect dentro',r['p']=='Marco' and r['w']==100 and r['x']==40,r)
        await drag(510,230,610,330); r=await J(S1); ck('mover',abs(r['x']-140)<=6 and abs(r['y']-150)<=6,r)
        q=await J("(()=>{const b=wbox(selNodes()[0]),a=toS({x:b.x+b.w,y:b.y+b.h});return[a.x,a.y]})()")
        await drag(B[0]+q[0],B[1]+q[1],B[0]+q[0]+57,B[1]+q[1]+33); r2=await J(S1); ck('redimensionar',abs(r2['w']-157)<=7 and abs(r2['h']-93)<=7,r2)
        await K.press('Control+z'); r=await J(S1); ck('deshacer',r['w']==100,r); await K.press('Control+Shift+Z'); r=await J(S1); ck('rehacer',r['w']==r2['w'],r)
        await K.press('Control+d'); await W(); ck('duplicar',await J("page().children[0].children.length")==2)
        await K.press('ArrowRight'); await K.press('Shift+ArrowDown'); await W()
        await K.press('Control+a'); ck('todo',await J("S.sel.length")==2); await K.press('Shift+A'); await W(); r=await J("(()=>{const n=selNodes()[0];return [n.layout&&n.layout.dir,n.children.length,n.sw]})()"); ck('autolayout',r[1]==2 and r[0] and r[2]=='hug',r)
        await K.press('Control+Alt+k'); await W(); ck('componente',await J("selNodes()[0].type")=='component'); await K.press('Control+d'); await W(); r=await J("(()=>{const n=selNodes()[0];return[n.type,n.children.length]})()"); ck('copia',r==['instance',2],r)
        await J("(()=>{const i=selNodes()[0];setP([i.children[0]],{fills:[solid('#ff0000')]});commit()})()"); await W()
        await J("(()=>{const m=[...mains.values()][0];resizeNode(m.children[0],200,50);m.children[1].fills=[solid('#00ff00')];commit()})()"); await W(); r=await J("(()=>{const i=selNodes()[0];return[i.children[0].fills[0].color,i.children[0].w,i.children[1].fills[0].color,i.w===mains.get(i.main).w]})()"); ck('sincroniza',r==['#ff0000',200,'#00ff00',True],r)
        await K.press('Control+Alt+b'); await W(); ck('separar',await J("selNodes()[0].type")=='frame')
        await K.press('Escape'); await K.press('Escape'); await K.press('t'); await M.click(460,640); await W(); await K.type('Hola mundo'); await W(); await K.press('Escape'); await W(); r=await J("(()=>{const n=selNodes()[0];return[n.text,n.name,n.w>50]})()"); ck('texto',r==['Hola mundo','Hola mundo',True],r)
        await M.dblclick(490,640); await W(200); ck('reeditar texto',await J("!!S.textEdit"),await J(S1)); await K.press('Escape')
        await K.press('p'); 
        for x,y in((900,200),(1000,200),(1000,300)): await M.click(x,y); await W(30)
        await drag(900,300,860,330); await M.click(900,200); await W(); r=await J("(()=>{const n=selNodes()[0];return[n.type,n.subs[0].closed,n.subs[0].pts.length,Math.round(n.w)]})()"); ck('pluma',r[0]=='path' and r[1] and r[2]==4,r)
        await M.dblclick(960,250); await W(); ck('puntos',await J("!!S.edit")); await drag(1000,300,1050,350); r=await J("Math.round(selNodes()[0].w)"); ck('mover punto',r>=145,r); await K.press('Escape'); await K.press('Escape')
        await K.press('Shift+P'); await drag(900,500,1000,560,steps=15); ck('lápiz',await J("selNodes()[0].name")=='Dibujo'); await K.press('v')
        await K.press('o'); await drag(900,600,1000,700); await K.press('r'); await drag(950,620,1050,720); await M.click(1040,710); await K.down('Shift'); await M.click(910,650); await K.up('Shift'); await W(); ck('mayús sel',await J("S.sel.length")==2,await J("S.sel.length")); await J("run('subtract')"); await W(); r=await J("(()=>{const n=selNodes()[0];return[n.name,n.type,Math.round(n.w)]})()"); ck('resta',r[1]=='path',r)
        await K.press('Control+c'); await W(); await K.press('Control+v'); await W(200); ck('pegar',await J("selNodes()[0].name")=='Resta')
        await K.press('Shift+L'); await drag(700,800,850,830); r=await J("selNodes()[0].capB"); ck('flecha',r=='arrow',r)
        # campos
        await K.press('r'); await drag(1060,400,1140,480); i=g.locator('[data-f=w]'); await i.fill('60*2'); await i.press('Enter'); await W(); r=await J(S1); ck('campo cálculo',r['w']==120,r)
        await g.locator('[data-f=radius]').fill('12'); await K.press('Tab'); await W(); ck('radio',await J("selNodes()[0].radius[2]")==12)
        await g.locator('[data-f="hex:fills:0"]').fill('F80'); await K.press('Enter'); await W(); ck('hex',await J("selNodes()[0].fills[0].color")=='#ff8800')
        await g.locator('[data-a="paint:fills:0"]').first.click(); await W(); await g.locator('[data-t=linear]').click(); await W(); ck('degradado',await J("selNodes()[0].fills[0].type")=='linear'); sv=await g.locator('.sv').bounding_box(); await drag(sv['x']+20,sv['y']+20,sv['x']+150,sv['y']+30); await W(); r=await J("selNodes()[0].fills[0].stops[0].color"); ck('color SV',r!='#ff8800',r); await g.screenshot(path='/tmp/pick.png')
        await K.press('Escape'); await g.locator('[data-a=efadd]').click(); await W(); ck('sombra',await J("selNodes()[0].effects.length")==1)
        # rotar
        q=await J("(()=>{const e=document.querySelector('[data-h=rot]').getBoundingClientRect();return[e.x+e.width/2,e.y+e.height/2]})()"); await drag(q[0]-3,q[1]-3,q[0]+60,q[1]-10); r=await J(S1); ck('rotar',abs(r['rot'])>5,r)
        # capas: arrastrar, nombre
        n0=await J("page().children.map(n=>n.name)"); rows=g.locator('.ly'); await rows.nth(0).drag_to(rows.nth(2),target_position={'x':60,'y':26}); await W(); n1=await J("page().children.map(n=>n.name)"); ck('ordenar capas',n0!=n1,(n0,n1))
        await rows.nth(0).locator('span').dblclick(); await K.type('Nueva'); await K.press('Enter'); await W(); ck('renombrar',await J("[...byId.values()].some(n=>n.name==='Nueva')"))
        await g.locator('[data-a="ltab:res"]').first.click(); await W(200); await g.locator('#iq').fill('casa'); await W(200); await g.screenshot(path='/tmp/res.png'); await g.locator('[data-icon=house]').click(); await W(); ck('icono',await J("selNodes()[0].name")=='house')
        t0=await J("snap().length"); await J("for(let i=0;i<200;i++)go(-1)"); await W(); await J("for(let i=0;i<200;i++)go(1)"); await W(); ck('historial íntegro',await J("snap().length")==t0)
        # exportar
        for f in('png','jpg','svg','html'): 
            async with g.expect_download() as d: await J(f"quickExport('{f}')")
            v=await d.value; await v.save_as('/tmp/exp.'+f); ck('export '+f,True)
        # guardar y reabrir
        a=await J("(()=>{const t=JSON.stringify(S.doc);const d=cleanDoc(JSON.parse(t));const k=S.doc;const s=snap();S.doc=d;process_(true);const z=snap();S.doc=k;process_(true);return[s.length,z.length]})()"); ck('guardar/abrir',abs(a[0]-a[1])<1500,a)
        ck('malicioso',await J("(()=>{const d=cleanDoc({pages:[{children:[{type:'rect',id:'\"><img>',fills:[{type:'solid',color:'\"/><script>'}],w:'\"><x'}]}]});const n=d.pages[0].children[0];return n.fills[0].color==='#000000'&&n.w===0&&!/[<\"]/.test(n.id)})()"))
        await J("goHome()"); await W(500); await g.screenshot(path='/tmp/home.png'); ck('inicio',await g.locator('[data-file]').count()==2,await g.locator('[data-file]').count())
        await g.locator('[data-file]',has_text='Marea').click(); await W(500); await J("select([page().children[1].children.find(c=>c.name==='Botón')]);zoomTo(wbox(page().children[1]),1)"); await W(200); await g.screenshot(path='/tmp/sel.png')
        async with g.expect_download() as d: await J("(select([page().children[0]]),quickExport('png'))")
        await (await d.value).save_as('/tmp/hoy.png')
        await g.locator('[data-a="mode:proto"]').click(); await J("fitAll()"); await W(200); await g.screenshot(path='/tmp/proto.png'); await g.locator('[data-a="mode:code"]').click(); await W(); 
        await J("(S.sel=[],S.mode='design',play())"); await W(300); q=await J("(()=>{const f=get(PL.cur),b=f.children.find(c=>c.name==='Botón');const r=document.querySelector(`.ps [data-id=\"${b.id}\"]`).getBoundingClientRect();return[r.x+r.width/2,r.y+r.height/2]})()"); await M.click(*q); await W(150); await g.screenshot(path='/tmp/play1.png'); await W(700); ck('prototipo',await J("get(PL.cur).name")=='Playa',await J("get(PL.cur).name")); await M.click(*q); await W(800); ck('prototipo 2',await J("get(PL.cur).name")=='Clase'); await g.screenshot(path='/tmp/play2.png'); await K.press('Escape'); await W()
        # rendimiento
        r=await J("(async()=>{const k=[];for(let i=0;i<1500;i++)k.push(mk('rect',{x:(i%50)*30,y:2000+Math.floor(i/50)*30,w:24,h:24}));page().children.push(...k);commit();await new Promise(r=>setTimeout(r,300));const t=performance.now();for(let i=0;i<10;i++){k[0].x++;process_(false);paintAll();cv.getBBox()}return (performance.now()-t)/10})()"); print('ms por fotograma con 1500 objetos',round(r,1))
        await K.press('Control+k'); await W(); await g.screenshot(path='/tmp/pal.png'); await K.press('Escape'); await J("toggleTheme('dark')"); await W(200); await g.locator('#menub').click(); await W(); await g.locator('.mg').nth(2).hover(); await W(); await g.screenshot(path='/tmp/dark.png')
        print(len(OK),'bien;',len(BAD),'mal',BAD); await b.close()
asyncio.run(main())
