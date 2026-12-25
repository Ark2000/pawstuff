# play.test.py <part> [url]: plays in a real browser with a finger on the screen.
# Parts: first (new player, whole first level), turn (cats turn around), long
# (big boxes filled by hand), travel (from one place to the next, and the end),
# tools (take out, push out, hint, tip out, resume, levels, language, keys),
# speed (frame times), sizes (every box in many windows, PLACE=5 to 11 for one place).
# Needs `python ../pawkit/serve.py` running, or the address of a live copy.
import sys,json,os
from playwright.sync_api import sync_playwright
part=sys.argv[1];url=sys.argv[2] if len(sys.argv)>2 else 'http://127.0.0.1:8123/pawstuff/';shots=os.environ.get('SHOTS');engine=os.environ.get('ENGINE','chrome');finger=engine=='chrome'
here=os.path.dirname(os.path.abspath(__file__));answers=json.load(open(here+'/levels.json'));kit=json.load(open(here+'/../pawkit/kit/long.json'))
open_=[]
def start(w,save,vw=390,vh=844):
    for old in open_:old.close()
    open_.clear()
    b=w.chromium.launch(channel='chrome',args=['--autoplay-policy=no-user-gesture-required']) if engine=='chrome' else getattr(w,engine).launch(executable_path=os.environ.get('BROWSER'))
    open_.append(b);c=b.new_context(viewport={'width':vw,'height':vh},device_scale_factor=2,locale='zh-CN',**({} if engine=='firefox' else {'has_touch':True}));g=c.new_page();g.errors=[]
    g.on('pageerror',lambda e:g.errors.append(str(e)));g.on('console',lambda m:m.type=='error' and g.errors.append(m.text));g.on('response',lambda r:r.status>=400 and g.errors.append(f'{r.status} {r.url}'))
    if save is not None:g.add_init_script("if(!localStorage['pawstuff.v1'])localStorage['pawstuff.v1']="+json.dumps(json.dumps(save)))
    g.goto(url);settle(g);g.cdp=c.new_cdp_session(g) if finger else None;return g
def settle(g):
    'Wait until no cat has moved for some frames, however slow the browser is.'
    g.wait_for_selector('.body',state='attached')
    g.evaluate("new Promise(done=>{let last,same=0,at=performance.now();const f=()=>{const now=[...document.querySelectorAll('.body')].map(e=>e.style.transform).join();same=now===last?same+1:0;last=now;same>5&&performance.now()-at>200?done():requestAnimationFrame(f)};requestAnimationFrame(f)})")
def shot(g,name):
    if shots:g.screenshot(path=f'{shots}/{name}.png')
# The middle of the head of a cat, and of a square of the box.
heads=lambda g:g.evaluate("[...document.querySelectorAll('#cats .cat')].map(e=>{const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})")
def square(g,x,y):return g.evaluate("([x,y])=>{const b=document.querySelector('#box').getBoundingClientRect(),u=parseFloat(document.querySelector('#stage').style.getPropertyValue('--u'));return [b.x+(x+.92)*u,b.y+(y+.92)*u,u]}",[x,y])
def press(g,kind,*points):
    if finger:g.cdp.send('Input.dispatchTouchEvent',dict(type={'down':'touchStart','move':'touchMove','up':'touchEnd'}[kind],touchPoints=[dict(x=x,y=y,id=i) for i,(x,y) in enumerate(points)]))
    elif kind=='move':g.mouse.move(*points[0])
    elif kind=='down':g.mouse.move(*points[0]);g.mouse.down()
    else:g.mouse.up()
def tap(g,p):press(g,'down',p);g.wait_for_timeout(30);press(g,'up')
def head(shape,flip,r):
    'The squares of a cat like squares() in fill.js.'
    out=[]
    for x,y in kit['shapes'][shape]:
        x=-x if flip else x
        for _ in range(r%4):x,y=-y,x
        out.append((x,y))
    a,b=min(p[0] for p in out),min(p[1] for p in out);return [(x-a,y-b) for x,y in out]
def drag(g,i,to,let=True):
    'Take cat i by its head and bring that to a point. A finger covers the cat, so it floats a bit higher.'
    a=heads(g)[i];x,y,u=to;y+=min(52,u*.95) if finger else 0
    press(g,'down',a)
    for k in range(1,7):press(g,'move',(a[0]+(x-a[0])*k/6,a[1]+(y-a[1])*k/6));g.wait_for_timeout(16)
    if let:press(g,'up')
def put(g,n,i,let=True):
    'Lay a cat where it belongs, turned the right way.'
    shape,flip,r,x,y,first=answers[n][i];now=saved(g)['game']['cats'][i][0]
    # Quick taps at one spot, although the head swings away after the first.
    spot=heads(g)[i]
    for _ in range((r-now)%4 if shape!='o1' else 0):tap(g,spot);g.wait_for_timeout(60)
    settle(g)
    a,b=head(shape,flip,r)[0];drag(g,i,square(g,x+a,y+b),let)
saved=lambda g:json.loads(g.evaluate("localStorage['pawstuff.v1']"))
inbox=lambda g:g.locator('.body.in').count()
def finish(g,n,watch=None):
    for i in range(len(answers[n])):
        if len(saved(g)['game']['cats'][i])>1:continue
        put(g,n,i);g.wait_for_timeout(60);s=saved(g)['game'];assert s is None or len(s['cats'][i])==3,('did not land',n+1,i,s)
        if watch:watch(i)
        settle(g)
    g.wait_for_selector('body.over',timeout=12000);assert saved(g)['done'][str(n)] and saved(g)['game'] is None
with sync_playwright() as w:
    if part=='first':
        g=start(w,None);assert g.locator('#hand').is_visible() and '拖进箱子' in g.inner_text('#note') and '第 1 关'==g.inner_text('#level');shot(g,'first')
        a=heads(g)[0];tap(g,a);settle(g);assert heads(g)[0]!=a and g.locator('#hand').is_visible() and '拖进箱子' in g.inner_text('#note'),'turned in the first box';shot(g,'first-turned')
        put(g,0,0,False);g.wait_for_timeout(250);assert g.locator('#ghost i').count()==len(kit['shapes'][answers[0][0][0]]) and g.locator('.cat.wide').count()==1;shot(g,'first-held')
        press(g,'up');g.wait_for_timeout(90);shot(g,'first-drop');settle(g);assert inbox(g)==1 and '刚好塞满' in g.inner_text('#note')
        finish(g,0);g.wait_for_timeout(600);shot(g,'first-over');s=saved(g);assert s['taught']
        tap(g,heads(g)[1]);g.wait_for_timeout(250);assert g.locator('.cat.glad').count()==1;shot(g,'first-pet')
        g.click('#card .go');settle(g);assert '第 2 关'==g.inner_text('#level') and not g.locator('body.over').count() and inbox(g)==0;shot(g,'second')
        tap(g,heads(g)[0]);settle(g);r=saved(g)['game']['cats'][0][0];assert saved(g)['turned'] and r==(answers[1][0][2]+1)%4;g.reload();settle(g);assert saved(g)['game']['cats'][0][0]==r,'a turn is kept';finish(g,1)
    if part=='turn':
        g=start(w,dict(level=10,taught=True));assert '转个身' in g.inner_text('#note') and g.locator('#hand').is_visible();shot(g,'turn')
        i=next(k for k,c in enumerate(answers[10]) if c[0]!='o1');a=saved(g)['game']['cats'][i][0];tap(g,heads(g)[i]);g.wait_for_timeout(100);assert not g.locator('#hand').is_visible();settle(g);assert saved(g)['turned']
        drag(g,i,(200,300,40),False);g.wait_for_timeout(200);before=g.evaluate("i=>document.querySelectorAll('.body')[i].style.transform",i)
        if finger:press(g,'down',(200,340),(320,600));press(g,'up')
        else:g.mouse.wheel(0,100);g.wait_for_timeout(50);press(g,'up')
        settle(g);b=saved(g)['game']['cats'][i][0];assert b==(a+2)%4,('turned while held',a,b)
        if inbox(g):g.click('#redo');settle(g)
        finish(g,10);g.wait_for_timeout(500);shot(g,'turn-over')
    if part=='long':
        for n in (int(os.environ['BOX'])-1,) if 'BOX' in os.environ else (19,34,46,58,69):g=start(w,dict(level=n,taught=True,turned=True));finish(g,n);g.wait_for_timeout(700);shot(g,f'long-over{n+1}');assert not g.errors,g.errors;print('box',n+1,'filled')
    if part=='travel':
        land=lambda:g.evaluate("getComputedStyle([...document.querySelectorAll('.land')].at(-1)).getPropertyValue('--tall')+document.documentElement.dataset.size")
        g=start(w,dict(level=9,taught=True));assert '/5-' in land();finish(g,9);g.wait_for_timeout(600);assert '樱花小径' in g.inner_text('#card .go');shot(g,'travel-card');g.click('#card .go');g.wait_for_timeout(700)
        assert '第 11 关'==g.inner_text('#level') and '/6-' in land();settle(g);shot(g,'travel-there')
        g=start(w,dict(level=69,taught=True,turned=True,done={str(k):True for k in range(69)}));finish(g,69);g.wait_for_timeout(600);assert '七个地方' in g.inner_text('#card h2');shot(g,'travel-end')
    if part=='tools':
        g=start(w,dict(level=4,taught=True,turned=True));assert g.is_disabled('#redo');total=len(answers[4])
        put(g,4,0);settle(g);assert inbox(g)==1;tap(g,heads(g)[0]);settle(g);assert inbox(g)==0,'a tap takes a cat out'
        put(g,4,0);settle(g);drag(g,0,(200,700,40));settle(g);assert inbox(g)==0,'dropped outside'
        for k in range(total):
            g.click('#hint');settle(g);assert inbox(g)==k+1
            if k==1:
                now=saved(g)['game'];g.reload();settle(g);assert saved(g)['game']==now and inbox(g)==2,'resume';shot(g,'resume')
                g.click('#redo');settle(g);assert inbox(g)==0;g.click('#hint');settle(g);g.click('#hint');settle(g)
        g.wait_for_selector('body.over');g.click('#card .go');settle(g);assert '第 6 关'==g.inner_text('#level')
        g.click('#mixer');g.wait_for_timeout(500);shot(g,'panel');g.click('#lang');assert g.inner_text('#hint')=='Fit one for me';shot(g,'english');g.click('#motion');g.click('#help');g.wait_for_timeout(300);shot(g,'help');g.click('article .go')
        g.click('#levels');g.wait_for_timeout(500);shot(g,'levels');g.locator('.list button').nth(7).click();g.wait_for_timeout(500);assert 'Level 8'==g.inner_text('#level')
        g.click('#levels');g.locator('.spots button').nth(2).click();assert 'Blue Lagoon' in g.inner_text('dialog h2') and g.locator('.list button').count()==10;shot(g,'levels-lagoon');g.locator('.list button').first.click();settle(g);assert 'Level 21'==g.inner_text('#level')
        # Keys: enter picks up, arrows move, r turns, enter drops.
        g.locator('.body').first.focus();g.keyboard.press('Enter');assert g.locator('.cat.wide').count()==1;g.keyboard.press('r');g.keyboard.press('ArrowLeft');g.keyboard.press('Escape');assert not g.locator('.cat.wide').count();settle(g);assert inbox(g)==0
        # One cat on top of another pushes it out.
        g=start(w,dict(level=1,taught=True));put(g,1,1);settle(g);a=answers[1][1];spots=[(x+a[3],y+a[4]) for x,y in head(*a[:3])]
        def makes_way():
            for i in (3,2,0):
                for x,y in spots:
                    drag(g,i,square(g,x,y));settle(g);s=saved(g)['game']['cats']
                    if len(s[i])==3 and len(s[1])==1:return True
                    if len(s[i])==3:tap(g,heads(g)[i]);settle(g)
        assert makes_way(),'no cat made way'
    if part=='speed':
        # Frames per second and share of one core, on a processor slowed down four times.
        g=start(w,dict(level=69,taught=True,turned=True));d=g.context.new_cdp_session(g);d.send('Performance.enable');d.send('Emulation.setCPUThrottlingRate',dict(rate=4))
        busy=lambda:{m['name']:m['value'] for m in d.send('Performance.getMetrics')['metrics']}['TaskDuration']
        count="ms=>new Promise(r=>{let n=0,at=performance.now(),last=at,worst=0;const f=t=>{n++;worst=Math.max(worst,t-last);last=t;t-at<ms?requestAnimationFrame(f):r([Math.round(n*1000/(t-at)),Math.round(worst)])};requestAnimationFrame(f)})"
        a=busy();f=g.evaluate(count,4000);print('idle fps, longest frame ms',f,'busy',round((busy()-a)/4,2));fps=[]
        for i in range(4):put(g,69,i);fps.append(g.evaluate(count,900))
        print('dropping',fps)
    if part=='sizes':
        spots=[int(os.environ['PLACE'])] if 'PLACE' in os.environ else range(5,12)
        for n in (p*10-50+k for p in spots for k in range(10)):
            g=start(w,dict(level=n,taught=True,turned=True,zh=False,still=True)) if n==spots[0]*10-50 else g
            if n!=spots[0]*10-50:g.click('#levels');g.locator('.spots button').nth(n//10).click();g.locator('.list button').nth(n%10).click();settle(g)
            for vw,vh in((320,568),(360,640),(390,664),(430,932),(768,1024),(1024,600),(1920,1080),(667,375),(932,430)):
                g.set_viewport_size(dict(width=vw,height=vh));g.wait_for_timeout(110)
                bad=g.evaluate('''()=>{const q=s=>document.querySelector(s).getBoundingClientRect(),hit=(a,b,m=1)=>a.left<b.right-m&&b.left<a.right-m&&a.top<b.bottom-m&&b.top<a.bottom-m,bad=[],bars=['#levels','#gaps','#mixer','nav'],box=q('#box'),cats=[...document.querySelectorAll('.body')].map(e=>e.getBoundingClientRect()),u=parseFloat(document.querySelector('#stage').style.getPropertyValue('--u'));
                for(const [name,r] of [['box',box],...cats.map(r=>['cat',r])]){if(r.left<-4||r.right>innerWidth+4||r.top<-4||r.bottom>innerHeight+4)bad.push(name+' off');for(const s of bars)if(hit(r,q(s),7))bad.push(name+s)}
                cats.forEach(r=>hit(r,box,u*.4)&&bad.push('cat on box'));bars.forEach((a,i)=>bars.slice(i+1).forEach(b=>hit(q(a),q(b))&&bad.push(a+b)));if(document.documentElement.scrollWidth>innerWidth)bad.push('wide');
                const small=[...document.querySelectorAll('.cat')].map(e=>e.getBoundingClientRect().width/1.42);return [[...new Set(bad)],u,Math.min(...small)]}''')
                if bad[0] or n%10==9 or bad[1]<30 or bad[2]<15:print(n+1,vw,vh,'square',round(bad[1]),'waiting',round(bad[2]),bad[0])
                if bad[0]:shot(g,f'bad-{n+1}-{vw}')
    assert not g.errors,g.errors
    print(part,'ok')
