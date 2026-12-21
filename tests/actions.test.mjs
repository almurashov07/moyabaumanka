import test from 'node:test';
import assert from 'node:assert/strict';
import {command} from '../src/actions.js';
const app={clock:()=>new Date('2026-12-21T18:00:00Z'),dateISO:()=> '2026-12-21',subjects:{math:'Математический анализ',ang:'Аналитическая геометрия',aip:'Алгоритмизация и программирование'}};
const c=s=>command(s,app);
test('Локальные записи: точное число, падежи, отдельная строка или конкретный модуль',()=>{
  assert.deepEqual(c('Добавь в матан 5 баллов'),{op:'score',sub:'math',module:null,value:5,mode:'add'});
  assert.deepEqual(c('Поставь 18,5 баллов по ангему в модуль 2'),{op:'score',sub:'ang',module:2,value:18.5,mode:'set'});
  for(const s of ['Добавь 1000 баллов по матану','Добавь 5–7 баллов по матану','Добавь 5 баллов по матану и 6 баллов по ангему','Сними 5 баллов по матану','Добавь 5 баллов по матану и убери пару завтра']) assert.ok(c(s)?.message,s);
});
test('Разовое расписание, дата в МСК, перенос с интервалом и отказ от массового удаления',()=>{
  assert.deepEqual(c('Добавь пару по матану завтра с 12:00 до 13:30'),{op:'lessonAdd',sub:'math',date:'2026-12-22',start:'12:00',end:'13:30',room:'',kind:'Семинар'});
  assert.deepEqual(c('Убери пару по матану завтра'),{op:'lessonRemove',sub:'math',date:'2026-12-22',at:''});
  assert.deepEqual(c('Перенеси пару по матану с завтра на пятницу с 18:00 до 19:30'),{op:'lessonMove',sub:'math',date:'2026-12-22',to:'2026-12-25',at:'',start:'18:00',end:'19:30'});
  assert.deepEqual(c('Перенеси пару по матану завтра с 12:00 на 18:00'),{op:'lessonMove',sub:'math',date:'2026-12-22',to:'2026-12-22',at:'12:00',start:'18:00',end:''});
  for(const s of ['Удали все пары по матану','Убери пару по АИП 30.02','Добавь пару по матану завтра в 12:00','Убери пару по матану вчера'])assert.ok(c(s)?.message,s);
});
test('Задания, отмена и отбрасывание примеров',()=>{
  assert.equal(c('Добавь ДЗ по матану на завтра: решить №7').task.title,'решить №7');
  assert.equal(c('Отметь задание «решить №7» готовым').op,'taskDone');
  assert.equal(c('Перенеси дедлайн задания «решить №7» на пятницу').date,'2026-12-25');
  assert.equal(c('Отмени последнюю правку').op,'undo');
  assert.equal(c('Объясни команду «Добавь 5 баллов по матану»'),null);
  assert.ok(c('Добавь 5 баллов по матану, если я сдал РК')?.message);
  assert.equal(c('«Добавь 5 баллов по матану»'),null);
});
