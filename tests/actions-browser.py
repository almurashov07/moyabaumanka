from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright
import os,json
root=Path(__file__).resolve().parents[1]
class Static(SimpleHTTPRequestHandler):
 def __init__(self,*args,**kwargs):super().__init__(*args,directory=str(root/'docs'),**kwargs)
 def log_message(self,*a):pass
server=ThreadingHTTPServer(('127.0.0.1',0),Static)
Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as pw:
 br=pw.chromium.launch(executable_path=os.environ.get('CHROME'))
 ctx=br.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
 pg=ctx.new_page();pg.set_default_timeout(6500)
 errors=[]; foreign=[]; dialogs=[]
 pg.on('pageerror',lambda e: errors.append(str(e)))
 pg.on('dialog',lambda d:(dialogs.append(d.message),d.dismiss()))
 pg.route('https://**',lambda route:(foreign.append(route.request.url),route.abort()))
 pg.goto(f'http://127.0.0.1:{server.server_port}/')
 L=pg.locator
 def go(a):pg.evaluate("a=>{const b=document.createElement('button');b.dataset.action=a;document.body.appendChild(b);b.click();b.remove()}",a)
 def data(k):return pg.evaluate('k=>JSON.parse(localStorage.getItem(k))',k)
 def send(t,reply):
  L('#ai-input').fill(t); L('#ai-send').tap()
  L('.ai-response:last-child .ai-body').get_by_text(reply,exact=False).wait_for()
  assert not L('#ai-dialog[open]').count(),t
 L('[data-action="dock:intelligence"]').wait_for()
 go('dock:intelligence')
 send('Добавь в матан 5 баллов','Итого 33')
 assert [x['value'] for x in data('bscores') if x['sub']=='math']==[28,5]
 go('study:scores')
 L('#score-list [data-sub=math]').get_by_text('33 б.',exact=True).wait_for()
 go('dock:intelligence')
 L('[data-ai^="undo-action"]:visible').last.tap()
 L('.ai-response:last-child .ai-body').get_by_text('правка AURA отменена',exact=False).wait_for()
 assert [x['value'] for x in data('bscores') if x['sub']=='math']==[28]
 send('Добавь пару по матану 2031-02-02 с 12:00 до 13:30','Добавлена пара')
 send('Добавь пару по матану 2031-02-02 с 12:15 до 14:30','накладывается')
 send('Добавь пару по матану 2031-02-02 с 15:00 до 16:30','Добавлена пара')
 assert len(data('bm52_rules'))==2
 go('page:schedule');go('date:2031-02-02')
 L('[data-schedule-date="2031-02-02"]').get_by_text('12:00',exact=False).first.wait_for()
 go('dock:intelligence')
 send('Убери пару по матану 2031-02-02','Есть несколько пар')
 assert len(data('bm52_rules'))==2
 send('Убери пару по матану 2031-02-02 в 15:00','Убрана одна пара')
 send('Перенеси пару по матану с 2031-02-02 на 2031-02-09 в 12:00','Перенесена пара')
 assert [r['kind'] for r in data('bm52_rules')]==['add','add','delete','move']
 go('page:schedule');go('date:2031-02-09')
 L('[data-schedule-date="2031-02-09"]').get_by_text('Математический анализ',exact=False).first.wait_for()
 go('dock:intelligence')
 send('Добавь ДЗ по матану на 2031-02-02: решить №7','Добавлено')
 send('Добавь ДЗ по матану на 2031-02-02: решить №7','Дубликат не добавлен')
 send('Перенеси дедлайн задания «решить №7» на 2031-02-09','Новый срок')
 go('page:tasks');L('#task-results').get_by_text('решить №7',exact=False).first.wait_for();go('dock:intelligence')
 send('Отметь задание «решить №7» готовым','отмечено готовым')
 assert [t['status'] for t in data('btasks') if t['title']=='решить №7']==['Готово']
 pg.reload();go('dock:intelligence');L('#ai-send').wait_for()
 send('Отмени последнюю правку','отменена')
 assert [t['status'] for t in data('btasks') if t['title']=='решить №7']==['Не начато']
 assert not any('/chat' in u for u in foreign),foreign
 assert not dialogs and not errors,(dialogs,errors)
 print('Mobile UI: +5 personal total, scoped undo after reload, schedule with collision/ambiguity, tasks, no external calls or dialogs.')
 br.close()
server.shutdown()
