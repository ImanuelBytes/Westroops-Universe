import { writeFile, mkdir } from 'node:fs/promises';

const [url, kind] = process.argv.slice(2);
const reference = kind === 'gms';
const pause = (ms) => new Promise(resolve => setTimeout(resolve, ms));
const [target] = await (await fetch('http://127.0.0.1:9318/json/list')).json();
const ws = new WebSocket(target.webSocketDebuggerUrl);
const pending = new Map();
let id = 0;
const consoleErrors = [];
ws.addEventListener('message', ({data}) => {
  const message = JSON.parse(data);
  if (message.method === 'Runtime.exceptionThrown') consoleErrors.push(message.params.exceptionDetails.text);
  const callback = pending.get(message.id);
  if (callback) {
    pending.delete(message.id);
    callback(message.error ? Promise.reject(message.error) : message.result);
  }
});
await new Promise((resolve, reject) => {
  ws.addEventListener('open', resolve, {once:true});
  ws.addEventListener('error', reject, {once:true});
});
const call = (method, params = {}) => new Promise(resolve => {
  pending.set(++id, resolve);
  ws.send(JSON.stringify({id, method, params}));
});
const js = async (expression) => {
  const result = await call('Runtime.evaluate', {expression, returnByValue:true, awaitPromise:true});
  if (result.exceptionDetails) throw Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
  return result.result.value;
};
const click = async (x,y) => {
  await call('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,x,y});
  await call('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,x,y});
};
const capture = async (file) => {
  const {data} = await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
  await writeFile(file,Buffer.from(data,'base64'));
};
try {
  await call('Page.enable');
  await call('Runtime.enable');
  const captures = reference ? 'work/reference' : 'outputs';
  await mkdir(captures,{recursive:true});
  for (const [label,width,height,mobile] of [['desktop',1440,900,false],['mobile',390,844,true]]) {
    await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile});
    await call('Emulation.setTouchEmulationEnabled',{enabled:mobile,maxTouchPoints:1});
    const result = await call('Page.navigate',{url});
    if (result.errorText) throw Error(result.errorText);
    let ready;
    for (let i=0;i<20;i++) {
      await pause(500);
      ready = await js('document.body?.innerText.toLowerCase().includes('+JSON.stringify(reference?'acara kita':'memori westroops')+')').catch(()=>false);
      if (ready) break;
    }
    if (!ready) throw Error(await js('document.title + ": " + document.body?.innerText.slice(0,300)'));
    await pause(reference?2200:350);
    if (!reference) {
      await js(`new Promise(resolve => {
        const interval = setInterval(() => {
          if (document.querySelector('.hero-media.has-video') || !document.querySelector('.hero-watch').hidden) {
            clearInterval(interval);
            resolve();
          }
        }, 200);
        setTimeout(() => {clearInterval(interval); resolve()}, 13500);
      })`);
      console.log('hero',label,await js(`(() => {
        const media = document.querySelector('.hero-media');
        const frame = media.querySelector('iframe');
        const title = document.querySelector('.hero-title').getBoundingClientRect();
        const player = frame && window.YT?.get?.(frame.id);
        const initial = media.getBoundingClientRect();
        scrollTo({top:Math.round(innerHeight / 2),behavior:'instant'});
        const after = media.getBoundingClientRect();
        if (getComputedStyle(media).position !== 'fixed' || initial.y !== after.y) throw Error('Fixed hero backgrounds');
        if (Math.abs(initial.height-innerHeight)>1) throw Error('Full viewport height');
        if (Math.abs(title.x+title.width/2-document.documentElement.clientWidth/2)>2) throw Error('Centered title');
        if (document.elementFromPoint(innerWidth/2,innerHeight-10).closest('.hero')) throw Error('Content covers hero');
        scrollTo({top:0,behavior:'instant'});
        return {video: frame?.src, visible: media.classList.contains('has-video'), state: player?.getPlayerState?.(), time: player?.getCurrentTime?.(), fallback: !document.querySelector('.hero-watch').hidden};
      })()`));
      await pause(3800);
    }
    await capture(captures+'/'+kind+'-'+label+'.png');
    if (!reference) {
      const heroChecks = await js(`(() => {
        if (document.querySelector('.hero-playback')) throw Error('Remove pause control');
        const image=document.querySelector('.hero-media img');
        if (getComputedStyle(image).filter!=='grayscale(1)') throw Error('Grayscale fallback');
        const frame=document.querySelector('.hero-video');
        if (!frame || !document.querySelector('.hero-media.has-video')) return 'grayscale fallback';
        if(getComputedStyle(frame).filter!=='grayscale(1)') throw Error('Grayscale video');
        if(!YT.get(frame.id).isMuted()) throw Error('Hero should start muted');
        return 'grayscale video playing muted';
      })()`);
      console.log(label,heroChecks);
    }
    const geometry = await js(`(() => {
      const rect = e => {const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(Math.round)};
      const exact = s => [...document.querySelectorAll('*')].find(e=>e.childElementCount===0 && e.textContent.trim().toLowerCase()===s.toLowerCase() && e.offsetWidth);
      const header=document.querySelector('header') || [...document.querySelectorAll('nav')][0]?.parentElement;
      const hero=document.querySelector('.hero') || [...document.querySelectorAll('iframe')].find(e=>e.offsetWidth>200)?.parentElement;
      const events=document.querySelector('#judul-kegiatan') || exact(${JSON.stringify(reference?'Acara Kita':'Kegiatan')});
      return {innerWidth,innerHeight,width:document.documentElement.scrollWidth,header:header&&rect(header),hero:hero&&rect(hero),events:events&&rect(events)};
    })()`);
    console.log(label,JSON.stringify(geometry));
    await js(`const heading=document.querySelector('#judul-kegiatan') || [...document.querySelectorAll('h1,h2,h3,h4,div,p,span')].find(e=>e.childElementCount===0 && e.textContent.trim().toLowerCase()===${JSON.stringify(reference?'acara kita':'kegiatan')} && e.offsetWidth); if(heading) scrollTo({top:scrollY+heading.getBoundingClientRect().top-125,behavior:'instant'})`);
    await pause(450);
    await capture(captures+'/'+kind+'-'+label+'-kegiatan.png');
    if (reference) {
      const details = await js(`[...document.querySelectorAll('a,button')].filter(e=>e.getBoundingClientRect().top<innerHeight && e.getBoundingClientRect().bottom>0).map(e=>e.textContent.trim()||e.getAttribute('aria-label')).filter(Boolean).slice(0,20)`);
      console.log('controls',label,details);
      for (const [part, fraction] of [['profile',.38],['highlights',.76],['footer',1]]) {
        await js(`scrollTo({top:document.documentElement.scrollHeight*${fraction},behavior:'instant'})`);
        await pause(350);
        await capture(captures+'/'+kind+'-'+label+'-'+part+'.png');
      }
      if(mobile) {
        await js("scrollTo({top:0,behavior:'instant'})");
        await pause(350);
        await click(358,30);
        await pause(350);
        await capture(captures+'/'+kind+'-'+label+'-menu.png');
      }
    } else {
      console.log('checks',label,await js(`(async () => {
        const require = (condition, label) => { if(!condition) throw Error(label); };
        require(document.querySelector('.site-header').classList.contains('is-scrolled'),'Sticky header');
        for(const link of document.querySelectorAll('.main-nav a')) {
          require(document.querySelector('main '+link.hash),'Navigation target: '+link.hash);
        }
        const groups=[...document.querySelectorAll('#daftar-kegiatan .activity-group')];
        require(groups.length===3,'Worship, Annual Event, and Sports groups');
        require(!document.querySelector('#kegiatan [aria-pressed], [data-event-next], [data-event-prev]'),'Activities has no tabs or carousel controls');
        const sports=[...groups[2].querySelectorAll('.event')];
        const columns=innerWidth<600 ? 1 : 3;
        require(sports[columns-1].offsetTop===sports[0].offsetTop && sports[columns].offsetTop>sports[0].offsetTop,'Sports wrap onto another row');
        const events=[...document.querySelectorAll('#daftar-kegiatan .event-open')];
        const details=document.querySelector('.event-dialog');
        for (const [index,title] of [[0,'Ibadah Pemuda'],[2,'AWAKEN'],[3,'MISSIO DEI'],[4,'Ibadah Menyambut Natal']]){
          events[index].click();
          require(details.open && details.querySelector('h2').textContent===title,'Event detail: '+title);
          const schedule=details.querySelector('.schedule');
          require(index===0 ? !schedule.hidden && schedule.textContent.includes('12.30 WIB') : schedule.hidden,'Confirmed schedule only');
          if(index===2) {
            const years=[...details.querySelectorAll('.archive-years button')];
            require(years.length>=5,'Five AWAKEN editions');
            require(details.querySelector('.archive-edition h4').textContent==='Release','Latest AWAKEN theme');
            require(details.querySelector('.archive-song a').href.includes('zJUvkh6JsuE'),'AWAKEN 5.0 song link');
            years.find(button => button.textContent==='2023').click();
            require(details.querySelector('.archive-edition h4').textContent==='Stay With ME','Theme changes with archive year');
            details.querySelector('.event-documentation button').click();
            const viewer=document.querySelector('.lightbox');
            await viewer.querySelector('img').decode();
            require(viewer.open && viewer.querySelector('figcaption').textContent.includes('AWAKEN 2.0'),'History photo viewer');
            viewer.close();
            require(details.open,'Return to event detail from viewer');
          }
          details.querySelector('[data-event-close]').click();
          require(!details.open,'Close event detail');
        }
        document.querySelectorAll('.memory-item')[1].click();
        const dialog=document.querySelector('.lightbox');
        const photo=dialog.querySelector('img');
        await photo.decode();
        require(dialog.open && photo.naturalHeight>photo.naturalWidth && getComputedStyle(photo).objectFit==='contain','Open portrait');
        dialog.querySelector('[data-photo-next]').click();
        require(dialog.querySelector('figcaption').textContent.includes('AWAKEN 3.0'),'Next edition in gallery');
        dialog.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowLeft',bubbles:true}));
        require(dialog.querySelector('figcaption').textContent.includes('AWAKEN 2.0'),'Previous edition in gallery');
        dialog.querySelector('[data-close]').click();
        require(!dialog.open,'Close gallery');
        require(document.documentElement.scrollWidth===document.documentElement.clientWidth,'No horizontal overflow');
        require([...document.images].filter(i=>i.complete).every(i=>i.naturalWidth>0),'Loaded images resolve');
        const tables=[...document.querySelectorAll('.board table')];
        require(tables.map(t=>t.caption.textContent).join('/')==='Komisi Pemuda/Komisi Remaja','Board commissions');
        require(tables.every(t=>t.tBodies[0].rows.length===2),'Two example rows each');
        return 'passed';
      })()`));
      if (mobile) {
        const touch = (type,x,y) => call('Input.dispatchTouchEvent',{
          type,touchPoints:x===undefined?[]:[{x,y}],
        });
        const tap = async (selector) => {
          const [x,y] = await js(`(() => {const r=document.querySelector('${selector}').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()`);
          await touch('touchStart',x,y);
          await touch('touchEnd');
        };
        await tap('.menu-toggle');
        if (!await js("document.body.classList.contains('menu-open')")) throw Error('Mobile tap opens menu');
        await tap('.main-nav a[href="#tentang"]');
        await pause(800);
        if (!await js("location.hash==='#tentang' && document.querySelector('#tentang').getBoundingClientRect().top<90")) throw Error('Mobile about link leads to board');
        await tap('.menu-toggle');
        await tap('.main-nav a[href="#kegiatan"]');
        await pause(800);
        if (!await js("location.hash==='#kegiatan' && !document.body.classList.contains('menu-open')")) throw Error('Follow mobile link and close menu');
        console.log('mobile activity navigation passed');
      }
      await js("document.querySelectorAll('.event-open')[2].click()");
      await pause(400);
      await capture('work/qa-detail-'+label+'.png');
      await js("document.querySelector('.event-dialog').close(); document.querySelector('.board').scrollIntoView({block:'start',behavior:'instant'})");
      await pause(400);
      await capture('work/qa-board-'+label+'.png');
    }
  }
  if (!reference && consoleErrors.length) throw Error(consoleErrors.join(', '));
} finally {
  ws.close();
}
