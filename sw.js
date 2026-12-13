const FILES={
  "app.js?v=7100": "39eabe571d875e27fb04e6f9f80f6885188828ab94277e5d36dd0c9721344487",
  "aura.css?v=7100": "7a4be08a9a5d9f27bb94c708b885aefa5f0d589fb000e3709810b241083876ed",
  "basmach.jpeg": "953b9819c281c31880fdfd7b8c3e965d6c51b11327a6b520f5d8ccddd5eac7a8",
  "boot.js?v=7100": "6aa1868cc4733bfed238aa7c414e91298ace7912affe54e8d593510ebb352860",
  "campus-art.jpg": "fcb8f108b18bd32876e9928027bd93b09725a15766eef566df68764824fee249",
  "chibis.jpeg": "f838ab61742d41622050d81f6a33eb0eda152bad4ff4a446b2032a66fa844839",
  "cloud.js?v=7100": "2a053eb8e562d16e2d559910455eb02c3a8fef99d5ec60c6e8737fc6626c6c18",
  "features.css?v=7100": "6a792783da90be63afccc637732c2323f6167c3c9f60b27da4eaf85b6371205c",
  "horoscope.js?v=7100": "53ae654cc800c00b8c96a36460d7fb8656bf49d8ae541cf6f6f95dcf13fd1086",
  "icon-192.png": "305fb5ddc8f7d6002feb81c27f0d521bbc11da6d86f20cf957ccb53726081d3e",
  "icon-512.png": "dfdd3dcf40ef3ef452bb385e7a4d48587cceb7dc2ac1d279051f7554767f13da",
  "index.html": "6dcf40e6cc9a2206323b53564d8474d046e929193f72a5e0ae54c3d0a0a2e8ff",
  "lens.png": "bf58995c82a684bc576219662c55ec067772678b81bd62166c4a41d4290f2092",
  "manifest.webmanifest": "848ae304f28713a64f322b0e391af8170c429c31de37612a12e6d75267f32376",
  "manrope-cyrillic-wght-normal.woff2": "447c49583b1b735cc6f566151db1d24354cec41076c55dd98455cfbde9e806c1",
  "manrope-latin-wght-normal.woff2": "8c2def024c1bf31aacf3624ae3c4d701269b4ec3dc765c04830839f0d36b2d9e",
  "pass.js?v=7100": "155c8235feb17dc60640c764845ef2b3ebdec1bd981b55ff03a7a2ebf90abe87",
  "preview.html": "6dcf40e6cc9a2206323b53564d8474d046e929193f72a5e0ae54c3d0a0a2e8ff",
  "schedule.js?v=7100": "91089eb322492a1751ea2a07b31c175c863422862fd344fd2636f5e25e2a787d",
  "seed.js?v=7100": "7d43c3bcbc3582886d543ec59d5483956bf10f6ee3726608b7b11d0e940c10a8",
  "shershavy.jpeg": "74479f4b8f895aca77825f15c7380cfbbecf1d45aba6f9c1cceb6509e40430fd",
  "siply.jpeg": "abb615174597f0e6becd34a315daa27aa4d4d8d53690f797591071869e59ffbf",
  "storage.js?v=7100": "bf3784a4821c983db72c9af4f5dab964445fab07c3401e41e510c5105d34bdb9",
  "styles.css?v=7100": "130c8fa111f6757525aa46ea0af5cbe726fbf0d96af857b68bb480e139d14eaf",
  "sych.jpeg": "310634f4a1c9d0c0695e2a28e786f05d6e2dbebd6c0626926b794c9f00ddec6c",
  "system.css?v=7100": "34787906c3239bc4d47cdc4a519ee1ff35a7ce30c96a8542639b4e4011895ae8",
  "update.js?v=7100": "38dcef9d7b2f4402ee903f7b46bfb6ef0a695e9efb3ebbe5960ad2d0b65e27af"
};
const PREFIX='bm-pwa:'+self.registration.scope+':',CACHE=PREFIX+'7.1-86c0ebf744f874';
const local=path=>new URL(path,self.registration.scope).href;
const urls=new Map(Object.keys(FILES).map(f=>[local(f),f]));
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const responses=await Promise.all(Object.entries(FILES).map(async([path,hash])=>{
  const response=await fetch(local(path),{cache:'reload',redirect:'error'});
  if(!response.ok)throw Error('Missing '+path);
  const buf=await response.clone().arrayBuffer();
  const actual=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buf)),v=>v.toString(16).padStart(2,'0')).join('');
  if(actual!==hash)throw Error('Incomplete deployment '+path);
  return [local(path),response];
 }));
 const cache=await caches.open(CACHE);
 await Promise.all(responses.map(([url,r])=>cache.put(url,r)));
})()));
self.addEventListener('message',ev=>{if(ev.data?.type==='ACTIVATE')ev.waitUntil(self.skipWaiting())});
self.addEventListener('activate',ev=>ev.waitUntil((async()=>{
 const names=(await caches.keys()).filter(k=>k.startsWith(PREFIX)&&k!==CACHE);
 await Promise.all(names.slice(0,-1).map(k=>caches.delete(k)));
 await self.clients.claim();
})()));
self.addEventListener('fetch',ev=>{
 const req=ev.request;
 if(req.method!=='GET'||!req.url.startsWith(self.registration.scope))return;
 let url=req.url;
 if(req.mode==='navigate'){
  const clean=new URL(req.url);clean.search='';clean.hash='';
  if(![local('./'),local('index.html'),local('preview.html')].includes(clean.href))return;
  url=local('index.html');
 }
 if(!urls.has(url)&&!(/\.(js|css)\?v=\d+$/.test(url)))return;
 ev.respondWith((async()=>{
  const cache=await caches.open(CACHE);
  const hit=await cache.match(url);
  if(hit)return hit;
  if(!urls.has(url)){
   for(const name of (await caches.keys()).filter(k=>k.startsWith(PREFIX)&&k!==CACHE)){
    const old=await (await caches.open(name)).match(url);if(old)return old;
   }
  }
  return fetch(req);
 })())
});
