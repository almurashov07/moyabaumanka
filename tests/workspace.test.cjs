const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../app.js'),'utf8');
const seedContext={window:{}};vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../seed.js'),'utf8'),seedContext);
const seed=seedContext.window.BAUMAN_SEED, now=new Date(2026,10,30,12,0), dateISO=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`,add=(d,n)=>{const v=new Date(d);v.setDate(v.getDate()+n);return v},parity=d=>((Math.floor((new Date(d.getFullYear(),d.getMonth(),d.getDate(),12)-new Date(2026,10,9,12))/604800000)%2)+2)%2;
const data={tasks:[{id:1,title:'Активная работа',sub:'aip',status:'Не начато'},{id:2,title:'Сданная работа',sub:'aip',status:'Готово'},{id:3,title:'Другой предмет',sub:'math',status:'Не начато'}],scores:[{sub:'aip',name:'Модуль 1',value:23}],exams:[{id:'e1',subject:seed.subjects.aip,type:'Экзамен',date:'2027-01-20'}],changes:[]};
const store={'bm41_folders':{aip:{'Лекции':['b1']}}};
const c={ui:{date:now,subject:'aip',week:null,page:'subjectDetail'},S:seed.subjects,data,seed,dateISO,add,parity,today:()=>now,parityName:()=> 'Знаменатель · ЗН',lessons:d=>(seed.schedule[d.getDay()]||{})[parity(d)]||[],minutes:t=>{const [h,m]=t.split(':').map(Number);return h*60+m},weekday:d=>d.toLocaleDateString('ru-RU'),dmy:String,e:v=>String(v??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;'),I:()=>'',btn:(l,a)=>`<button data-action="${a}">${l}</button>`,subColor:()=> '#91afff',customLessons:[],done:t=>t.status==='Готово',total:k=>data.scores.filter(x=>x.sub===k).reduce((n,x)=>n+x.value,0),subjectBooks:[{id:'b1',subject:'aip',name:'Конспект.pdf',size:1000}],notes:[{id:'n',sub:'aip',title:'Заметка АИП',body:'Текст'}],examQuestions:[{id:'q',sub:'aip',text:'Деревья',answer:'Ответ'}],taskRow:t=>`<div>${t.title}</div>`,examsPage:()=>'<div>Экзамены</div>',read:(k,d)=>store[k]??d};
vm.createContext(c);
vm.runInContext(source.slice(source.indexOf("let scheduleView="),source.indexOf('function taskRow(')),c);
vm.runInContext(source.slice(source.indexOf('let subjectTab='),source.indexOf('function calendarPage(')),c);
let render=()=>vm.runInContext('schedulePage()',c);
assert(render().includes('ws-schedule-layout'));assert(render().includes('live-clock-line'));assert(render().includes('sheet:lesson'));
vm.runInContext("scheduleView='week'",c);assert.equal((render().match(/class="ws-week-column /g)||[]).length,7);assert(!render().includes('live-clock-line'));
vm.runInContext("scheduleView='session'",c);assert(render().includes('Экзамены'));
render=()=>vm.runInContext('subjectDetailPage()',c);
assert(render().includes('23'));assert(render().includes('Ближайшая пара'));assert(render().includes('1 активных'));assert(render().includes('hub-summary'));assert(!render().includes('Активная работа'));assert(!render().includes('Другой предмет'));
for(const [tab,label] of [['grades','Модуль 1'],['tasks','Сданная работа'],['controls','Деревья'],['files','Конспект.pdf'],['notes','Заметка АИП'],['teachers','Преподаватели']]){vm.runInContext(`subjectTab='${tab}'`,c);assert(render().includes(label),tab);assert(!render().includes('Другой предмет'));}
assert(source.includes("'bm41_folders'"));console.log('OK: Workspace day/week/session, six subject views, filtered records, materials and folders');
