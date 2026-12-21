import { isDate, taskOK } from '../shared/policy.mjs';

const aliases = {
  math:'матан\\p{L}*|математическ\\p{L}* анализ\\p{L}*',
  ang:'ангем\\p{L}*|аналитическ\\p{L}* геометри\\p{L}*',
  draw:'начерт\\p{L}*', aip:'аип|программировани\\p{L}*|c\\+\\+',
  theory:'теоринф\\p{L}*|теоретическ\\p{L}* информатик\\p{L}*',
  eng:'англ\\p{L}*|иностранн\\p{L}* язык\\p{L}*',
  pe:'физкультур\\p{L}*|физр\\p{L}*', hist:'истори\\p{L}*',
  intro:'введени\\p{L}* в спец\\p{L}*', utt:'утп',
};
const clean = (x) => String(x).normalize('NFC').toLowerCase().replace(/ё/g,'е').replace(/\s+/g,' ').trim();
const quoted = /«([^»]+)»|"([^"]+)"|“([^”]+)”/gu;
const unquote = (x) => x.replace(quoted,' ');
const boundary = (x) => new RegExp('(?:^|[^\\p{L}\\p{N}])(?:'+x+')(?![\\p{L}\\p{N}])','iu');
const literal = (x) => x.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
function subject(t,S){
  const found = Object.entries(S).filter(([id,label])=>boundary([aliases[id],literal(clean(label))].filter(Boolean).join('|')).test(clean(unquote(t))));
  return found.length === 1 ? found[0][0] : null;
}
const weekday = [/воскресень[ея]/u,/понедельник[ау]?/u,/вторник[ау]?/u,/сред[уыа]/u,/четверг[ау]?/u,/пятниц[уыа]/u,/суббот[уыа]/u];
const isoShift = (day,n) => new Date(Date.parse(day)+n*86400000).toISOString().slice(0,10);
function dates(t,day){
  const out=[];
  const expr=/(?<![\p{L}\p{N}])(?:(20\d\d-\d\d-\d\d)|(\d{1,2})[./](\d{1,2})(?:[./](20\d\d))?|послезавтра|завтра|сегодня|вчера|воскресень[ея]|понедельник[ау]?|вторник[ау]?|сред[уыа]|четверг[ау]?|пятниц[уыа]|суббот[уыа])(?![\p{L}\p{N}])/giu;
  for(const m of clean(unquote(t)).matchAll(expr)){
    let d;
    if(m[1]) d=m[1];
    else if(m[2]){
      d=[m[4]||day.slice(0,4),m[3].padStart(2,'0'),m[2].padStart(2,'0')].join('-');
      if(!m[4]&&d<day) d=(+day.slice(0,4)+1)+d.slice(4);
    }else{
      const k={'сегодня':0,'завтра':1,'послезавтра':2,'вчера':-1}[m[0]];
      const wd=weekday.findIndex(r=>r.test(m[0]));
      d=isoShift(day,k ?? ((wd-new Date(day).getUTCDay()+7)%7));
    }
    out.push(isDate(d)?d:null);
  }
  return out;
}
const times=(t)=>Array.from(unquote(t).matchAll(/(?<![\d:])(\d{1,2}):([0-5]\d)(?![\d:])/g),m=>+m[1]<24?m[1].padStart(2,'0')+':'+m[2]:null);
const help = 'Могу прибавить баллы, добавить, убрать или перенести одну пару, добавить задание, отметить его готовым или изменить срок. Например: «Добавь 5 баллов по матану» или «Добавь пару по матану завтра с 12:00 до 13:30».';
const ask=(message)=>({message});
const plan=(op,args)=>({op,...args});
const noun=(re,t)=>boundary(re).test(t);
const top=/^(?:aura[,!: ]+|аура[,!: ]+)?(?:пожалуйста[, ]+)?(?:можешь\s+|можно\s+)?(добавь|запиши|зачисли|прибавь|начисли|создай|поставь|поставить|добавить|прибавить|сними|вычти|убавь|убери|убрать|удали|отмени|отменить|перенеси|перенести|передвинь|сдвинь|отметь|отметить|закрой|измени|поменяй|обнови|сделай)(?:\s+|$)/iu;
export function command(text,app){
  const day=app.dateISO(app.clock());
  if(!isDate(day)||text.length>900||/[\r\n]/u.test(text))return null;
  if(/^(?:аура[, ]+)?(?:отмени|отменить|откати|откатить) (?:мою |свою )?последн(?:юю|ее) (?:правку|изменение|действие|команду)[.! ]*$/iu.test(text))return plan('undo',{});
  if(/^(?:что ты (?:можешь|умеешь) менять|команды ауры|помощь по командам|какие (?:есть |доступны )?команды)[?!. ]*$/iu.test(text))return ask(help);
  const match=top.exec(text);
  if(!match)return null;
  const verb=clean(match[1]), raw=text.slice(match[0].length).trim(), t=clean(unquote(raw));
  // Do not execute quoted examples, hypothetical instructions or chained edits.
  if((/\?/.test(unquote(raw))&&!/(?:можешь|можно)/iu.test(match[0]))||/(?:^|\s)(?:если|допустим|например|якобы|не надо|пока не|не отменяя|кроме)(?:\s|$)/iu.test(t)) return ask('Это похоже на пример или условие. Ничего не меняю. Для правки напиши отдельную прямую команду.');
  if(/(?:[;]|\b)(?:\s*(?:и потом|и еще|а еще|и)\s+(?:добавь|удали|убери|перенеси|прибавь|отметь|поставь)\s)/iu.test(t)||/(?:и|затем|потом)\s+(?:добавь|удали|убери|перенеси|прибавь|отметь)\s/iu.test(t))return ask('Одна команда за раз. Ни одна запись не изменена.');
  const add=/^(?:добав|запиш|зачисл|прибав|начисл|созда|постав)/.test(verb),
    remove=/^(?:сними|вычти|убав|убер|удал|отмен)/.test(verb),
    move=/^(?:перенес|передвин|сдвин|измен|помен|обнов)/.test(verb);
  const sub=subject(raw, app.subjects);
  const ds=dates(raw,day), ts=times(raw);
  if(noun('балл\\p{L}*|очк\\p{L}*',t)){
    if(!sub)return ask('Укажи один предмет. Например: «Добавь 5 баллов по матану».');
    const ns=[...t.matchAll(/(?<![\d.,+-])([+-]?\d{1,3}(?:[.,]\d{1,2})?)\s*(?:балл\p{L}*|очк\p{L}*)(?!\p{L})/gu)];
    const modules=[...t.matchAll(/модул\p{L}*\s*(?:№\s*)?([1-9]\d?)(?!\d)/gu)];
    if(ns.length!==1||modules.length>1||ds.length||ts.length||/\b\d+\s*(?:–|—|-)\s*\d/u.test(t))return ask('Укажи одно точное число и один предмет.');
    const amount=Number(ns[0][1].replace(',','.')), module=modules[0]?+modules[0][1]:null;
    const set=/^(?:постав|измен|помен|обнов)/.test(verb);
    if(!Number.isFinite(amount)||amount<0||amount>100||(!set&&!add&&!remove)||(!module&&(set||remove))||(!set&&amount===0))
      return ask('Без номера модуля можно только прибавить баллы отдельной строкой. Для изменения существующей оценки укажи модуль.');
    return plan('score',{sub,module,value:amount,mode:set?'set':remove?'subtract':'add'});
  }
  if(noun('пар(?:а|у|е|ой|ы|ам)?|заняти\\p{L}*|семинар\\p{L}*|лекци\\p{L}*',t)){
    if(noun('все|кажд\\p{L}*|регулярно|навсегда',t)||/(?:по (?:понедельникам|вторникам|средам|четвергам|пятницам|субботам)|целый день)/u.test(t))return ask('Из чата меняю только одну конкретную пару, не шаблон расписания. Укажи предмет и дату.');
    if(!sub||!ds.length||ds.includes(null)||ts.includes(null))return ask('Укажи один предмет, точную дату и, если нужно, время по Москве.');
    if(ds.some(d=>d<day))return ask('Прошедшие пары из чата не меняю.');
    if(add){
      if(ds.length!==1||ts.length!==2||ts[1]<=ts[0])return ask('Напиши дату и время начала и конца. Например: «Добавь пару по матану завтра с 12:00 до 13:30».');
      const room=raw.match(/(?:в\s+)?ауд(?:итори\p{L}*)?\.?\s+([\p{L}\p{N}-]{1,14})(?:[.!]|$)/iu)?.[1]||'';
      const kind=noun('лекци\\p{L}*',t)?'Лекция':noun('лаб\\p{L}*',t)?'Лабораторная':'Семинар';
      return plan('lessonAdd',{sub,date:ds[0],start:ts[0],end:ts[1],room,kind});
    }
    if(remove&&ds.length===1&&ts.length<=1)return plan('lessonRemove',{sub,date:ds[0],at:ts[0]||''});
    if(move&&ds.length===2&&ts.length<=3){
      const before=t.split(/ на (?=сегодня|завтра|послезавтра|понедельник|вторник|сред|четверг|пятниц|суббот|воскресень|\d{1,4}[-./]\d)/u)[0];
      const hasFrom=before!==t&&times(before).length===1;
      const old=ts.length===3||(ts.length===2&&hasFrom);
      return plan('lessonMove',{sub,date:ds[0],to:ds[1],at:old?ts[0]:'',start:ts[old?1:0]||'',end:ts[old?2:1]||''});
    }
    if(move&&ds.length===1&&ts.length>=1&&ts.length<=3){
      const source=ts.length===3||ts.length===2&&/с\s+\d{1,2}:\d{2}\s+на\s+\d{1,2}:\d{2}/u.test(t);
      return plan('lessonMove',{sub,date:ds[0],to:ds[0],at:source?ts[0]:'',start:ts[source?1:0],end:ts.length>(source?2:1)?ts.at(-1):''});
    }
    return ask('Уточни даты. Например: «Перенеси пару по матану с завтра на пятницу в 12:00».');
  }
  const taskWord=noun('задани\\p{L}*|дз|домашк\\p{L}*|лабораторн\\p{L}*|лаб\\p{L}*|дедлайн\\p{L}*',t);
  const quotes=[...raw.matchAll(quoted)].map(m=>m[1]||m[2]||m[3]);
  if(taskWord||quotes.length&&(/^(?:отмет|закро)/.test(verb)||move)){
    if(quotes.length>1||ds.length>1||ds.includes(null))return ask('Укажи одно задание и один срок.');
    if(add){
      const colon=raw.search(/:(?!\d)/);
      const title=(quotes[0]||(colon>=0?raw.slice(colon+1):'')).trim().replace(/[.!]+$/u,'');
      const task={sub,title,date:ds[0]||'',category:noun('лабораторн\\p{L}*|лаб\\p{L}*',t)?'Лабораторная':noun('проект\\p{L}*',t)?'Проект':'ДЗ',note:''};
      if(!taskOK(task)||(task.date&&task.date<day))return ask('Укажи предмет и название в кавычках. Например: «Добавь ДЗ по матану на завтра: решить №7».');
      return plan('taskAdd',{task});
    }
    const title=quotes[0]?.trim();
    if(!title||title.length>140)return ask('Укажи точное название задания в кавычках.');
    if(/^(?:отмет|закро)/.test(verb))return plan('taskDone',{sub,title});
    if(move&&ds[0]&&ds[0]>=day)return plan('taskDate',{sub,title,date:ds[0]});
    return ask('Могу отметить задание готовым или изменить его срок. Например: «Перенеси дедлайн задания “Лаба 4” на завтра».');
  }
  return null;
}
