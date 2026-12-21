"""MONO upgrade and UI matrix; run CHROME=/tmp/chromium python3 tests/mono-browser.py.
Set BROWSERS='chromium webkit' to run WebKit too when its binary is installed.
Optional BASE_REF (defaults to pinned production 8.0), MONO_DOCS, MATRIX=0.
Only loopback is ever contacted; all data and gateway responses are synthetic.
"""
import base64, io, json, os, secrets, subprocess, tarfile
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect

ROOT=Path(__file__).resolve().parents[1]
DOCS=Path(os.getenv("MONO_DOCS",ROOT/"docs")).resolve()
BASE=os.getenv("BASE_REF","0fa950f03e28cca32beeee0296b4f338f17b0dc2")
THEMES="dark light alt custom system ocean rose forest sand ember mono gta6 winter spring summer autumn aura-violet aura-solar aura-ocean aura-lime mono-dark mono-light".split()
PAGES="home schedule tasks profile settings calendar study controls pe fun hamster wardrobe horoscope nachert intelligence".split()
STUDY="scores exams subjects questions notes focus prep".split()
NAV=["home","schedule","intelligence","tasks","profile"]
CODE=secrets.token_hex(32)
PIX="iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGOs1HJiYGBgYmBgYGBgAAALHQDpXZ5llgAAAABJRU5ErkJggg=="
PIC="data:image/png;base64,"+PIX
SEED={
    "btasks":[dict(id=901,sub="math",title="MONO QA task",status="Не начато",date="2031-02-02",note="",photos=[PIC])],
    "bscores":[dict(id=902,sub="math",name="Модуль 1",value=28)],
    "bauman_exams_v4":[dict(id=903,subject="Матанализ",type="Экзамен",date="2031-02-02",time="12:00",status="")],
    "bm52_rules":[dict(id="mono-qa",kind="add",from_="2031-02-02",to="2031-02-02",
                      lesson=dict(sub="math",start="12:00",end="13:30",room="301х",kind="Лекция"))],
    "bauman_profile_name_v1":"MONO QA",
    "bauman_avatar_v1":PIC,
    "nova_custom_theme_v18":dict(accent="#647df1",opacity=82,wallpaper=PIC),
    "baumanka_notes_v19":[dict(id="mononote",title="Заметка MONO",body="Не потерять")],
    "baumanka_bento_layout_v223":["schedule","weather","live","stats","tasks","shortcuts"],
    "bm80-pref:/":dict(history=True,thread=False,study=False,grants=[],goal=77,motion=False,eco=True,model="auto"),
}
SEED["bm52_rules"][0]["from"]=SEED["bm52_rules"][0].pop("from_")
RAW={"nova_theme":"aura-ocean","baumanka_fun_hamster_taps":"274","baumanka_auto_season_v32":"0"}
for k,v in SEED.items(): RAW[k]=json.dumps(v,ensure_ascii=False,separators=(",",":"))

class Server(ThreadingHTTPServer):
    daemon_threads=True
    folder=DOCS
    requests=[]
    down=False

class Handler(SimpleHTTPRequestHandler):
    def __init__(self,*args,**kwargs):
        super().__init__(*args,directory=str(args[2].folder),**kwargs)
    def log_message(self,*args): pass
    def send_bytes(self,status,kind,payload):
        self.send_response(status)
        self.send_header("Content-Type",kind)
        self.send_header("Cache-Control","no-store")
        self.send_header("Content-Length",str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)
    def do_GET(self):
        if self.server.down: self.close_connection=True;return
        if urlsplit(self.path).path=="/status":
            ok=self.headers.get("Authorization")=="Bearer "+CODE
            return self.send_bytes(200 if ok else 401,"application/json",b'{"models":["qwen","coder"],"own":""}')
        return super().do_GET()
    def do_POST(self):
        assert self.path=="/chat"
        raw=self.rfile.read(int(self.headers["Content-Length"]))
        assert self.headers.get("Authorization")=="Bearer "+CODE
        value=json.loads(raw)
        assert CODE not in raw.decode()
        self.server.requests.append(value)
        data="data: "+json.dumps({"response":"**Ответ MONO QA**"},ensure_ascii=False)+"\n\ndata: [DONE]\n\n"
        self.send_bytes(200,"text/event-stream; charset=utf-8",data.encode())

def click_ai(page,name):
    page.locator(f'[data-ai="{name}"]:visible').first.click()

def action(page,a):
    page.evaluate("""a=>{const b=document.createElement('button');
        b.dataset.action=a; document.body.append(b); b.click(); b.remove()}""",a)

def check_nav(page):
    assert page.locator("#nova-nav .nav button[data-action^=dock]").evaluate_all(
        "xs=>xs.map(x=>x.dataset.action.split(':')[1])")==NAV

def seed_local(page):
    page.evaluate("""async ([entries,pic])=>{
      for(const [k,v] of Object.entries(entries)) localStorage.setItem(k,v);
      const write=async(name,store,key,value,book=false)=>{
        const db=await new Promise((ok,fail)=>{
          const r=indexedDB.open(name,1);
          r.onupgradeneeded=()=>{
            const s=book?r.result.createObjectStore(store,{keyPath:'id'}):r.result.createObjectStore(store);
            if(book)s.createIndex('subject','subject',{unique:false});
          };r.onsuccess=()=>ok(r.result);r.onerror=()=>fail(r.error);
        });
        await new Promise((ok,fail)=>{const tx=db.transaction(store,'readwrite');
          const s=tx.objectStore(store);book?s.put(value):s.put(value,key);
          tx.oncomplete=ok;tx.onerror=e=>fail(Error(name+': '+e.target?.error?.message));
          tx.onabort=()=>fail(Error(name+' aborted: '+(tx.error?.message||'')));
        });db.close();
      };
      const blob=new Blob([Uint8Array.from(atob(pic.split(',')[1]),x=>x.charCodeAt(0))],{type:'image/png'});
      await write('bm62_private_pass','images','qr',blob);
      await write('baumanka_subject_books_v206','books',null,{id:'qa-book',subject:'math',
        name:'qa.pdf',blob:new Blob(['QA handbook'],{type:'application/pdf'}),size:11},true);
      await write('bm80-aura:/','chats','qa-chat',{id:'qa-chat',title:'Старый диалог MONO',
        time:1,rev:1,messages:[{role:'user',content:'Хранимый вопрос'},{role:'assistant',content:'Хранимый ответ'}]});
    }""",[RAW,PIC])

def verify_records(page):
    assert page.evaluate("keys=>Object.fromEntries(keys.map(k=>[k,localStorage.getItem(k)]))",list(RAW))==RAW
    records=page.evaluate("""async()=>{
      const read=async (dbName,store,key)=>{
        const db=await new Promise((ok,fail)=>{const r=indexedDB.open(dbName,1);r.onsuccess=()=>ok(r.result);r.onerror=()=>fail(r.error)});
        try{return await new Promise((ok,fail)=>{const r=db.transaction(store).objectStore(store).get(key);
          r.onsuccess=()=>ok(r.result);r.onerror=()=>fail(r.error)})}finally{db.close()}
      };
      const pass=await read('bm62_private_pass','images','qr');
      const book=await read('baumanka_subject_books_v206','books','qa-book');
      const chat=await read('bm80-aura:/','chats','qa-chat');
      return [pass.size,book.name,await book.blob.text(),chat.rev,chat.messages[1].content];
    }""")
    assert records==[len(base64.b64decode(PIX)),"qa.pdf","QA handbook",1,"Хранимый ответ"],records

def matrix(page):
    failures=[]; count=0
    layout="""()=>{
      const r=document.documentElement,m=document.querySelector('#nova-content');
      return {viewport:innerWidth, root:r.scrollWidth, page:m?.scrollWidth,
              pageWidth:m?.clientWidth, id:m?.dataset.page,
              token:getComputedStyle(r).getPropertyValue('--mono-text').trim(),
              theme:r.dataset.theme, text:m?.innerText?.trim().length||0};
    }"""
    routes=[('page:'+p,p) for p in PAGES]+[('study:'+t,'study') for t in STUDY]+[('subjectpage:math','subjectDetail')]
    for width in (320,390,1280):
        page.set_viewport_size({"width":width,"height":850 if width!=320 else 620})
        for theme in THEMES:
            action(page,"theme:"+theme)
            for route,which in routes:
                action(page,route)
                data=page.evaluate(layout); count+=1
                if (data["id"]!=which or data["text"]<4 or data["root"]>width+2
                    or data["page"]>data["pageWidth"]+3
                    or not data["token"] or data["theme"]!=(theme if theme!="system" else "dark")):
                    failures.append((width,theme,route,data))
    print(f"MONO matrix: {count} theme/route/width checks, {len(failures)} anomalies",flush=True)
    assert not failures,failures[:16]

def geometry(page):
    for width,height in ((320,560),(375,620),(390,844),(430,932),(768,900),(1280,800),(390,510)):
        page.set_viewport_size(dict(width=width,height=height))
        page.locator("#ai-input").fill("Строка\nпосле переноса")
        page.locator("#ai-input").focus()
        page.wait_for_timeout(100)
        r=page.evaluate("""()=>{
          const i=document.querySelector('#ai-input'),b=document.querySelector('#ai-send'),
            bi=b.getBoundingClientRect(), ri=i.getBoundingClientRect(), vv=window.visualViewport;
          const hits=(el,box)=>el.contains(document.elementFromPoint(box.left+box.width/2,box.top+box.height/2));
          return [bi.bottom,ri.bottom,vv?.height||innerHeight,hits(i,ri),hits(b,bi)];
        }""")
        assert max(r[:2])<=r[2]+2 and all(r[3:]), (width,height,r)
    page.locator("#ai-input").fill("")

def run(pw,engine,server,old,url):
    exe=os.getenv("CHROME") or ("/tmp/chromium" if Path("/tmp/chromium").exists() else None)
    browser=pw.chromium.launch(**({"executable_path":exe} if exe else {})) if engine=="chromium" else None
    profiles=[]
    errors=[]
    def context(**kw):
        params=dict(viewport=dict(width=390,height=844),color_scheme="dark",has_touch=True,is_mobile=True,**kw)
        if browser: c=browser.new_context(**params)
        else:
            profile=TemporaryDirectory(prefix="mono-webkit-profile-");profiles.append(profile)
            c=pw.webkit.launch_persistent_context(user_data_dir=profile.name,**params)
        c.route("https://**",lambda r:r.abort())
        p=c.new_page();p.set_default_timeout(9000);p.on("pageerror",lambda e:errors.append(str(e)))
        return c,p

    server.folder=old
    ctx,page=context()
    page.goto(url);page.wait_for_function("()=>!!navigator.serviceWorker.controller")
    assert "8.0" in page.title(),page.title()
    seed_local(page)
    page.reload();expect(page.locator("#nova-nav .nav")).to_be_visible()
    verify_records(page)
    server.folder=DOCS
    page.evaluate("async()=>{const r=await navigator.serviceWorker.ready;await r.update()}")
    banner=page.locator("#update-banner")
    expect(banner).to_be_visible()
    banner.get_by_role("button",name="Обновить").click()
    page.wait_for_function("()=>document.title.includes('8.1') && !!navigator.serviceWorker.controller")
    page.wait_for_function("()=>caches.keys().then(xs=>xs.some(n=>n.includes('8.1-')))")
    verify_records(page);check_nav(page)
    action(page,"dockmode:study");check_nav(page)
    action(page,"dockmode:today");check_nav(page)
    assert page.evaluate("document.documentElement.dataset.theme")==RAW["nova_theme"]

    # History and offline are verified after installing, not simulated from a cold cache.
    action(page,"dock:intelligence");click_ai(page,"history");click_ai(page,"open:0")
    expect(page.get_by_text("Хранимый ответ",exact=True)).to_be_visible()
    geometry(page)
    server.down=True
    if engine=="chromium":ctx.set_offline(True)
    page.reload(wait_until="domcontentloaded");action(page,"dock:intelligence")
    click_ai(page,"history");click_ai(page,"open:0")
    expect(page.get_by_text("Хранимый ответ",exact=True)).to_be_visible()
    if engine=="webkit":ctx.set_offline(True)
    page.wait_for_function("()=>!navigator.onLine")
    server.down=False;ctx.set_offline(False)
    action(page,"page:profile");action(page,"passopen")
    expect(page.locator("#tg-pass img")).to_be_visible()
    page.wait_for_function("()=>document.querySelector('#tg-pass img')?.naturalWidth===2")
    page.locator("#tg-pass .tg-pass-close").click()
    print(engine,"8.0→8.1 activation, storage/books/pass/chats, fixed dock and offline OK",flush=True)
    if os.getenv("MATRIX","1")=="1": matrix(page)
    ctx.close()

    # A known loopback model endpoint; consent and local commands must stay separate.
    ctx,page=context(service_workers="block")
    ctx.route("**/config.js?*",lambda r:r.fulfill(status=200,content_type="application/javascript",body="window.AURA_ENDPOINT=location.origin;"))
    server.requests.clear()
    page.goto(url);action(page,"dock:intelligence");click_ai(page,"settings")
    page.locator("#ai-access").fill(CODE);click_ai(page,"login")
    expect(page.get_by_text("Сервер подключён",exact=False)).to_be_visible()
    click_ai(page,"close")
    page.locator("#ai-input").fill("Проверка модели")
    click_ai(page,"send");expect(page.locator("#ai-dialog[open]")).to_be_visible()
    assert not server.requests
    click_ai(page,"confirm");expect(page.get_by_text("Ответ MONO QA",exact=True)).to_be_visible()
    assert len(server.requests)==1 and server.requests[0]["text"]=="Проверка модели"
    page.locator("#ai-input").fill("Добавь в матан 5 баллов");click_ai(page,"send")
    expect(page.get_by_text("Итого 33",exact=False)).to_be_visible()
    assert len(server.requests)==1
    page.get_by_role("button",name="Отменить правку").click()
    expect(page.get_by_text("Последняя правка AURA отменена.",exact=False)).to_be_visible()
    assert not errors,errors
    print(engine,"gateway auth/consent/stream and local action/undo separation OK",flush=True)
    ctx.close()
    if browser:browser.close()
    for profile in profiles:profile.cleanup()

if __name__=="__main__":
    with TemporaryDirectory(prefix="mono-baseline-") as tmp:
        baseline=Path(tmp)
        old=subprocess.check_output(["git","archive",BASE,"docs"],cwd=ROOT)
        with tarfile.open(fileobj=io.BytesIO(old)) as tar:tar.extractall(baseline,filter="data")
        server=Server(("127.0.0.1",0),Handler)
        thread=Thread(target=server.serve_forever,daemon=True);thread.start()
        try:
            url=f"http://127.0.0.1:{server.server_port}/"
            with sync_playwright() as pw:
                for engine in os.getenv("BROWSERS","chromium").split():run(pw,engine,server,baseline/"docs",url)
        finally:
            server.shutdown();server.server_close()
