const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..'),read=n=>fs.readFileSync(path.join(root,n),'utf8'),app=read('app.js'),css=read('styles.css');
const source=app.slice(app.indexOf('function pureNavPage()'),app.indexOf('function nav()'));
const ctx={ui:{page:'home'}};vm.createContext(ctx);vm.runInContext(source,ctx);
for(const [page,expected] of Object.entries({home:'home',schedule:'schedule',calendar:'schedule',tasks:'tasks',study:'study',subjectDetail:'study',controls:'study',pe:'study',nachert:'study',profile:'profile',settings:'profile',fun:'profile',ben:'profile'})){ctx.ui.page=page;assert.equal(vm.runInContext('pureNavPage()',ctx),expected)}
assert(css.includes('height:var(--pure-vh)')&&css.includes('var(--pure-vh) - max(5px,env(safe-area-inset-bottom)) - 58px'));
assert(css.includes('transition:padding-left .36s')&&css.includes('pure-menu-open #bm-desktop'));
assert(app.includes('visualViewport')&&app.includes('pure-keyboard')&&app.includes('pureMenuSync'));
assert(read('sw.js').includes('5120')&&read('manifest.webmanifest').includes('5.1'));
console.log('OK: Pure Glass route mapping, viewport, menu, sidebar motion and release cache invariants');
