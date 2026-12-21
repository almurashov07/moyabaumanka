"""Isolated loopback test. Optional OLD_APP points to the unpacked 7.2 frontend."""
from playwright.sync_api import sync_playwright
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from tempfile import TemporaryDirectory
import os,json,time,secrets,statistics
root=Path(__file__).resolve().parents[1]
old=os.getenv('OLD_APP')
key=secrets.token_hex(32)
requests=[]
class Local(SimpleHTTPRequestHandler):
    def __init__(self,*args,**kw):
        super().__init__(*args,directory=str(folder),**kw)
    def log_message(self,*a):
        if self.path.startswith("/sw") or a[2]!="200":print(self.path,a[2],flush=True)
    def do_GET(self):
        if getattr(self.server,'down',False): self.close_connection=True;return
        if self.path in ('/config.js?v=8000','/config.js?v=8100') and network:
            self.send_response(200);self.send_header('Content-Type','text/javascript');self.end_headers()
            self.wfile.write(b'window.AURA_ENDPOINT=location.origin;');return
        if self.path!='/status':return super().do_GET()
        self.send_response(200 if self.headers.get('Authorization')=='Bearer '+key else 401)
        self.send_header('Content-Type','application/json');self.end_headers()
        self.wfile.write(b'{"models":["qwen","coder","own"],"own":"https://model.invalid"}')
    def do_POST(self):
        assert self.path=='/chat'
        x=json.loads(self.rfile.read(int(self.headers['content-length'])))
        requests.append(x)
        if x['text']=='limit':
            self.send_error(429);return
        if x['text']=='draft':self.send_error(503);return
        self.send_response(200)
        if x['intent']=='draft':
            self.send_header('Content-Type','application/json');self.end_headers()
            self.wfile.write(json.dumps({'task':{'sub':'math','title':'Example','note':'','date':'','category':'ДЗ'}}).encode());return
        self.send_header('Content-Type','text/event-stream');self.end_headers()
        def send(s):
            self.wfile.write(('data: '+s+'\n\n').encode());self.wfile.flush()
        try:
            if x['text']=='bad':return send('{malformed')
            send(json.dumps({'response':'Начало '}))
            time.sleep(2.2 if x['text']=='slow' else .18)
            send(json.dumps({'response':'конец <img src=x onerror=alert(1)> [клик](javascript:alert(1)) **тест**'}))
            send('[DONE]')
        except (BrokenPipeError,ConnectionResetError):pass
def run(pw,engine):
    global folder,network
    network=False;folder=Path(old).resolve() if old else root/'docs'
    executable=os.getenv('CHROME') if engine=='chromium' else pw.webkit.executable_path
    opts=dict(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
    profile=None
    if engine=='webkit':
        br=None;profile=TemporaryDirectory(prefix='mono-legacy-webkit-')
        ctx=pw.webkit.launch_persistent_context(profile.name,executable_path=executable,**opts)
    else:
        br=pw.chromium.launch(executable_path=executable);ctx=br.new_context(**opts)
    print(engine,(br or ctx.browser).version if br or ctx.browser else "persistent profile",flush=True)
    pg=ctx.new_page();pg.set_default_timeout(10000)
    errors=[]
    pg.on('pageerror',lambda e: errors.append(str(e)))
    pg.on('dialog',lambda d:d.accept('Первый курс' if d.type=='prompt' else None))
    pg.route('https://**',lambda route:route.abort())
    L=pg.locator
    def poll(expr):
        for _ in range(120):
            try:
                if pg.evaluate(expr):return
            except Exception:pass
            pg.wait_for_timeout(90)
        raise AssertionError(expr+' '+pg.title())
    def click(a):L('[data-ai="'+a+'"]:visible').first.click()
    def dock(a):L('[data-action="dock:'+a+'"]').tap()
    def go(a):
        pg.evaluate("""a=>{const b=document.createElement('button');b.dataset.action=a;document.body.appendChild(b);b.click();b.remove()}""",a)
    def send(text):
        L('#ai-input').fill(text);click('send')
    def wait(s):pg.get_by_text(s,exact=False).last.wait_for()
    def visible(sel):L(sel).first.wait_for()
    def store():return pg.evaluate('Object.fromEntries(Object.entries(localStorage).filter(([k])=>!k.includes("weather")))')
    pg.goto(url);visible('#nova-nav');poll('!!navigator.serviceWorker.controller')
    pg.evaluate("""async()=>{
    for(const [k,v] of Object.entries({bscores:[{id:2,sub:'math',name:'M1',value:42.5}],btasks:[{id:1,title:'Проверка',sub:'ang',note:'PRIVATE',status:'Не начато',date:'2027-01-10'}],bauman_profile_name_v1:'Тест',bauman_exams_v4:[{id:1,subject:'Матан',type:'РК',date:'2027-01-15'}],bm52_rules:[],baumanka_notes_v19:[{id:'a',title:'заметка',body:'набросок'}]}))localStorage.setItem(k,JSON.stringify(v))
    localStorage.setItem('nova_theme','aura-ocean')
    await BMStore.checkpoint({btasks:localStorage.btasks},'test')
    }""")
    pg.reload();visible('#nova-nav')
    before=store()
    poll('!!navigator.serviceWorker.controller')
    if old:
        assert '7.2' in pg.title()
        folder=root/'docs'
        pg.evaluate("async()=>{let r=await navigator.serviceWorker.ready;await r.update()}")
        L('#update-banner button').first.click()
        poll("document.title.includes('8.1')")
    visible("#nova-nav")
    assert store()==before,(before,store())
    assert pg.evaluate("async()=>(await BMStore.checkpoint(null,'test')).storage.btasks===localStorage.btasks")
    assert pg.evaluate("async()=>{const keys=await caches.keys();return keys.some(k=>k.includes('8.1-'))}")
    print('PWA / data OK',flush=True)
    dock('intelligence');visible('#ai-root');wait('Тест')
    pg.wait_for_timeout(450)
    perf=pg.evaluate("""()=>new Promise(ok=>{let ts=[];function f(t){ts.push(t);if(ts.length===61)ok(ts.slice(1).map((t,i)=>t-ts[i]));else requestAnimationFrame(f)}requestAnimationFrame(f)})""")
    print('rAF median/p95 ms',round(statistics.median(perf),1),round(sorted(perf)[56],1),flush=True)
    for w,h in [(320,568),(375,667),(390,844),(430,932),(768,1024),(1280,800),(390,844)]:
        pg.set_viewport_size(dict(width=w,height=h));pg.wait_for_timeout(160)
        assert pg.evaluate('document.body.scrollWidth <= innerWidth+1 && document.querySelector("#ai-send").getBoundingClientRect().bottom<=innerHeight+1'),(w,h)
    pg.set_viewport_size(dict(width=1280,height=800))
    L('#ai-rail button').click()
    assert pg.evaluate("document.documentElement.classList.contains('bm34-sidebar')")
    L('#ai-rail button').click()
    pg.set_viewport_size(dict(width=390,height=844))
    for mode in ['dark','light','alt','custom','system','ocean','rose','forest','sand','ember','mono','gta6','winter','spring','summer','autumn']:
        go('theme:'+mode)
        assert L('#ai-root').is_visible()
    click('settings')
    for theme in ['solar','lime','ocean','violet']:
        click('theme:'+theme)
        assert pg.evaluate('document.documentElement.dataset.theme')=='aura-'+theme
    click('close')
    click('quick:2');wait('42.5');visible('#ai-log article')
    assert 'осталось 42.5' in L('#ai-log').inner_text()
    click('new');send('Напомни про ДЗ по матану на понедельник: выучить формулу Тейлора и решить пять задач')
    visible('.ai-draft')
    assert store()['btasks']==before['btasks']
    click('draft:1')
    assert L('#ai-sub').input_value()=='math' and L('#ai-date').input_value()
    click('commit:1')
    assert len(json.loads(store()['btasks']))==2
    dock('tasks');wait('выучить формулу')
    dock('intelligence');click('new');send('Формула Тейлора')
    visible('.katex');send('пример кода C++');visible('#ai-log table');visible('.hljs-keyword')
    click('edit:0');assert L('#ai-input').input_value()=='Формула Тейлора'
    L('#ai-input').fill('');click('retry:1');L('#ai-log article').nth(5).wait_for()
    click('history');click('rename:0');wait('Первый курс');L('#ai-search').fill('Первый курс')
    assert L('#ai-list .ai-row').count()==1
    click('close')
    click('attach');L('#ai-upload').set_input_files({'name':'test.txt','mimeType':'text/plain','buffer':b'study file'})
    poll("document.querySelector('#ai-excerpt').value==='study file'")
    click('use');visible('#ai-file');click('attach');click('remove')
    pg.wait_for_timeout(260)
    click('attach');L('#ai-upload').set_input_files(str(root/'tests/sample.pdf'))
    poll('document.querySelector("#ai-excerpt").value.includes("Linear Algebra")')
    click('remove')
    pg.unroute('https://**')
    server.down=True
    if engine=='chromium':ctx.set_offline(True)
    pg.reload(wait_until='domcontentloaded')
    dock('intelligence');click('history');click('open:0')
    try:visible('.katex')
    except Exception:
        print('OFFLINE DIAGNOSTICS',L('#ai-log').inner_text()[:250],errors,flush=True)
        raise
    if engine=='webkit':ctx.set_offline(True)
    poll('!navigator.onLine')
    assert L('#ai-send').is_disabled() and L('#ai-input').is_disabled()
    server.down=False;ctx.set_offline(False);poll('navigator.onLine')
    click('history');click('delete:0');poll("document.querySelectorAll('#ai-list .ai-row').length===2")
    click('close')
    print('history, math, code, task, offline, themes OK',flush=True)
    dock('home')
    nav=L('#nova-nav .nav').bounding_box()
    x,y=nav['x']+nav['width']*.1,nav['y']+24
    pg.mouse.move(x,y);pg.mouse.down();pg.mouse.move(x+.4*nav['width'],y,steps=9);pg.mouse.up()
    visible('#ai-root')
    go('dockmode:study')
    dock('intelligence');go('study:questions');visible('[data-study=questions]')
    for page in ['home','schedule','tasks','profile','settings','calendar','study','controls','pe','fun','hamster','wardrobe','horoscope','nachert','intelligence']:
        go('page:'+page)
        assert L('#nova-content').get_attribute('data-page')==page and len(L('#nova-content').text_content())>10,page
    for tab in ['scores','exams','subjects','questions','notes','focus','prep']:
        go('study:'+tab)
        visible('[data-study='+tab+']')
    go('subjectpage:math');visible('[data-page=subjectDetail]')
    go('page:settings')
    with pg.expect_download() as dl:go('backup')
    saved=json.loads(dl.value.path().read_text())
    assert saved['storage']['bscores']==before['bscores'] and 'bm80' not in str(saved)
    print('routes / backup / dock OK',errors,flush=True)
    go('flowsettings:data')
    orig=json.loads(dl.value.path().read_text())
    orig['storage']['bauman_profile_name_v1']=json.dumps('Проверка импорта')
    L('#backup-file').set_input_files({'name':'test.json','mimeType':'application/json','buffer':json.dumps(orig).encode()})
    poll('JSON.parse(localStorage.bauman_profile_name_v1)==="Проверка импорта"')
    pg.wait_for_timeout(500)
    go('page:intelligence');visible('#ai-root');wait('Проверка импорта')
    click('history');assert L('#ai-list .ai-row').count()==2
    click('close');click('settings');click('clear');poll("!document.querySelector('#ai-dialog').open")
    click('history');wait('Здесь пока пусто')
    print('restore, clear and history isolation OK',flush=True)
    assert not errors,errors
    ctx.close()
    if engine=='chromium':
        network=True
        ctx=br.new_context(service_workers='block',viewport={'width':400,'height':850})
        pg=ctx.new_page();L=pg.locator;pg.set_default_timeout(4500)
        pg.on('pageerror',lambda e:errors.append(str(e)))
        pg.route('https://**',lambda route:route.abort())
        pg.goto(url)
        L('[data-action="dock:intelligence"]').click()
        click('settings');L('#ai-access').fill(key);click('login')
        wait('Сервер подключён')
        L('#ai-select').select_option('coder');click('close')
        send('сводка');visible('#ai-dialog[open]');assert not requests
        click('confirm');wait('конец');visible('#ai-log strong')
        assert not L('#ai-log img,#ai-log a').count()
        assert requests[-1]['model']=='coder' and requests[-1]['context']=={}
        send('slow');click('confirm');poll("document.querySelector('.ai-response:last-child .ai-body')?.textContent.trim()==='Начало'")
        click('send');wait('Остановлено')
        for q,a in [('limit','Достигнут лимит'),('bad','Ошибка связи')]:
            send(q);click('confirm');wait(a)
        click('settings');L('#ai-select').select_option('own');click('close')
        click('attach');L('#ai-excerpt').fill('Untrusted sample');click('use')
        send('объясни');wait('model.invalid');click('confirm')
        poll("document.querySelector('#ai-send').dataset.busy==='false'")
        assert requests[-1]['model']=='own' and requests[-1]['context']=={'material':['Untrusted sample']}
        send('Напомни про задание');click('confirm');visible('.ai-draft')
        assert not requests[-1]['context'] and requests[-1]['intent']=='draft'
        click('context')
        L('[data-pref="grant:week"]').check()
        click('close');send('slow')
        L('[data-pref="thread"]').check()
        click('confirm')
        poll("document.querySelector('.ai-response:last-child .ai-body')?.textContent.trim()==='Начало'")
        assert list(requests[-1]['context'])==['week'] and 0<len(requests[-1]['history'])<=6
        pg.evaluate("document.querySelector('#ai-feed').scrollTop=0")
        poll("document.querySelector('#ai-send').dataset.busy==='false'")
        assert pg.evaluate("document.querySelector('#ai-feed').scrollTop")==0
        pg.emulate_media(reduced_motion='reduce')
        pg.wait_for_timeout(260)
        frame=L('#ai-root canvas').evaluate('c=>c.toDataURL()')
        pg.wait_for_timeout(200)
        assert frame==L('#ai-root canvas').evaluate('c=>c.toDataURL()')
        assert key not in str(store()) and not errors
        print('mock /stream, stop, 429, malformed, draft, consent, model, HTML OK',flush=True)
    if br:br.close()
    if profile:profile.cleanup()
if __name__=='__main__':
    folder=root/'docs';network=False
    server=ThreadingHTTPServer(('127.0.0.1',0),Local)
    url='http://127.0.0.1:'+str(server.server_port)+'/'
    Thread(target=server.serve_forever,daemon=True).start()
    with sync_playwright() as pw:
        for engine in os.getenv('ENGINES','chromium webkit').split():run(pw,engine)
    server.shutdown()
