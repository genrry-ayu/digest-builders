(() => {
  const issue = JSON.parse(document.getElementById("listen-data").textContent);
  const $ = query => document.querySelector('#listen ' + query);
  const slot = document.getElementById('listen');
  const pod = $('.pod'), audio = $('audio'), panel = $('#pod-panel');
  const start = $('.listen-trigger'), chapterBox = $('.chapter'), chapterMenu = $('#chapter-menu');
  const rateMenu = $('#speed-menu'), warning = $('.pod-error');
  const pickers = [...pod.querySelectorAll('.pod-picker')];
  const track = issue.variants['story-sohee'];
  const currentKey = issue.date + ':story:sohee:' + (track.resumeId ?? track.revision);
  const prefix = 'digest:audio:';
  const read = (key, fallback) => { try { return localStorage.getItem(prefix + key) ?? fallback } catch { return fallback } };
  const write = (key, value) => { try { localStorage.setItem(prefix + key, value) } catch {} };
  const speeds = [0.75,1,1.25,1.5,1.75,2];
  let rate=Number(read('speed','1'));
  if(!speeds.includes(rate)) rate=1;
  let opened=false, serial=0, lastSaved=-1, pending=null, currentChapter=-1;
  const format = sec => {
    const n=Math.max(0,Math.floor(sec));
    return [Math.floor(n/60),n%60].map(x=>String(x).padStart(2,'0')).join(':');
  };
  const {chapters} = track;
  const findChapter = t => Math.max(0,chapters.filter(c=>c.time<=t+.02).length-1);
  const clamp = (n,a,b) => Math.min(b,Math.max(a,n));
  const session = 'mediaSession' in navigator ? navigator.mediaSession : null;
  const closedTime = () => clamp(Number(read(currentKey,0))||0,0,track.duration);
  const time = () => pending ?? audio.currentTime;
  function save(force=false) {
    if(!opened || pending!==null || !audio.readyState || audio.error) return;
    const position=audio.ended || time()>=track.duration-.65 ? 0 : time();
    if(force || Math.floor(position)!==lastSaved){
      lastSaved=Math.floor(position); write(currentKey,String(position));
    }
  }
  function closeMenus(focus=false){
    for(const picker of pickers){
      const trigger=picker.querySelector('.pod-select');
      if(focus && trigger.getAttribute('aria-expanded')==='true') trigger.focus({preventScroll:true});
      trigger.setAttribute('aria-expanded','false');
      picker.querySelector('.pod-menu').hidden=true;
    }
  }
  function toggleMenu(picker,byKey){
    const trigger=picker.querySelector('.pod-select'), menu=picker.querySelector('.pod-menu');
    const wasOpen=!menu.hidden;
    closeMenus();
    if(wasOpen) return;
    menu.hidden=false;
    trigger.setAttribute('aria-expanded','true');
    const selected=menu.querySelector('[aria-pressed=true]') || menu.querySelector('button');
    if(selected){
      menu.scrollTop=Math.max(0,selected.offsetTop-60);
      if(byKey) selected.focus({preventScroll:true});
    }
  }
  for(const picker of pickers){
    picker.querySelector('.pod-select').addEventListener('click',e=>toggleMenu(picker,e.detail===0));
    picker.addEventListener('keydown',e=>{
      if(!['ArrowDown','ArrowUp','Home','End'].includes(e.key)) return;
      e.preventDefault();
      if(picker.querySelector('.pod-menu').hidden){toggleMenu(picker,true);return;}
      const all=[...picker.querySelectorAll('.pod-menu button')], i=all.indexOf(document.activeElement);
      const next=e.key==='Home'?0:e.key==='End'?all.length-1:(i+(e.key==='ArrowDown'?1:-1)+all.length)%all.length;
      all[next]?.focus();
    });
  }
  for(const name of ['pointerdown','focusin']) document.addEventListener(name,e=>{
    if(!pickers.some(p=>p.contains(e.target))) closeMenus();
  });
  const pressed=(button,selected)=>button.setAttribute('aria-pressed',String(selected));
  function refreshTitle(){
    const t=closedTime();
    $('.listen-label').textContent = t>1?'继续收听':'听音频';
  }
  function rateUpdate(){
    try {audio.defaultPlaybackRate=rate; audio.playbackRate=rate}
    catch {rate=audio.playbackRate || 1}
    $('.speed .pod-select').textContent=rate+'×';
    for(const b of rateMenu.querySelectorAll('button'))pressed(b,Number(b.dataset.rate)===rate);
  }
  function refreshTime(){
    const t=audio.ended?track.duration:time();
    $('.elapsed').textContent=format(t);
    const i=findChapter(t);
    if(currentChapter===i) return;
    currentChapter=i;
    $('.chapter-name').textContent=chapters[i].title;
    chapterBox.querySelector('.pod-select').setAttribute('aria-label','选择章节，当前为'+chapters[i].title);
    for(const b of chapterMenu.children)pressed(b,Number(b.dataset.index)===i);
  }
  function bind(){
    $('.duration').textContent=format(track.duration);
    chapterMenu.replaceChildren(...chapters.map((ch,i)=>{
      const b=document.createElement('button'),stamp=document.createElement('span');
      b.type='button'; b.dataset.index=i;b.append(ch.title);stamp.textContent=format(ch.time);b.append(stamp);
      return b;
    }));
    lastSaved=-1;
    refreshTitle();
    rateUpdate();
  }
  function active(on){
    pod.classList.toggle('is-playing',on);
    if(session && opened) try {session.playbackState=on?'playing':'paused'} catch {}
  }
  function fail(){
    if(opened){ warning.hidden=false;active(false) }
  }
  function play(){
    const token=serial;
    const result=audio.play();
    result?.catch(error=>{if(token===serial && error.name!=='AbortError')fail()});
  }
  function seek(t){
    if(!opened)return;
    const aim=clamp(t,0,track.duration);
    if(audio.readyState<1) pending=aim;
    else {pending=null;audio.currentTime=aim;}
    refreshTime(); save(true);
  }
  function load(){
    ++serial;
    pending=closedTime();
    warning.hidden=true;
    audio.pause();
    audio.src=start.href;
    audio.load();
    rateUpdate();
    refreshTime();
    if(session && 'MediaMetadata' in window){
      try {session.metadata=new MediaMetadata({title:'Digest · '+issue.date.slice(5).replace('-','.'),artist:'Sohee',album:'AI Builders Digest'})} catch {}
    }
    play();
  }
  function open(){
    if(opened)return;
    opened=true;
    pod.dataset.state='open';
    start.setAttribute('aria-expanded','true');
    start.hidden=true;
    panel.hidden=false;
    closeMenus();
    load();
    $('.pod-play').focus({preventScroll:true});
  }
  function close(){
    if(!opened)return;
    save(true);opened=false;++serial;pending=null;currentChapter=-1;
    closeMenus();active(false);audio.pause();audio.removeAttribute('src');audio.load();
    if(session) try {session.metadata=null;session.playbackState='none'} catch {}
    const restoreFocus=pod.contains(document.activeElement);
    pod.dataset.state='closed';
    panel.hidden=true;
    start.hidden=false;
    start.setAttribute('aria-expanded','false');
    refreshTitle();
    if(restoreFocus)start.focus({preventScroll:true});
  }
  // Keep the direct audio link usable until all custom controls are available.
  start.addEventListener('click',e=>{
    const controls=['media-controller','media-play-button','media-seek-backward-button','media-seek-forward-button','media-time-range'];
    if(!controls.every(tag=>window.customElements?.get(tag)))return;
    e.preventDefault();
    open();
  });
  start.addEventListener('keydown',e=>{
    if(e.key===' '){e.preventDefault();start.click()}
  });
  $('.pod-close').addEventListener('click',close);
  $('.pod-error button').addEventListener('click',()=>load());
  pod.addEventListener('keydown',e=>{
    if(e.key==='Escape' && !e.defaultPrevented && opened){
      if(pod.querySelector('.pod-menu:not([hidden])')) closeMenus(true);
      else close();
      e.preventDefault();
    }
  });
  for(const speed of speeds){
    const button=document.createElement('button');
    button.type='button';button.textContent=speed+'×';button.dataset.rate=String(speed);
    button.addEventListener('click',()=>{rate=speed;write('speed',rate);rateUpdate();closeMenus(true)});
    rateMenu.append(button);
  }
  chapterMenu.addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b)return;
    seek(chapters[Number(b.dataset.index)].time);
    closeMenus(true); play();
  });
  audio.addEventListener('loadedmetadata',()=>{
    if(!opened)return;
    rateUpdate();if(pending!==null)seek(pending);
  });
  audio.addEventListener('timeupdate',()=>{if(opened){refreshTime();save()}});
  audio.addEventListener('pause',()=>{active(false);save(true)});
  audio.addEventListener('playing',()=>{warning.hidden=true;active(true)});
  audio.addEventListener('error',()=>{if(audio.getAttribute('src'))fail()});
  audio.addEventListener('ended',()=>{write(currentKey,0);active(false);refreshTime()});
  window.addEventListener('pagehide',()=>save(true));
  document.addEventListener('visibilitychange',()=>{if(document.hidden)save(true)});
  if(session){
    const actions={play:()=>{if(opened)play()},pause:()=>audio.pause(),seekbackward:e=>seek(time()-(e.seekOffset||15)),seekforward:e=>seek(time()+(e.seekOffset||15)),seekto:e=>seek(e.seekTime)};
    for(const [action,fn] of Object.entries(actions)){try {session.setActionHandler(action,fn)} catch {}}
  }
  bind();
  document.addEventListener('digest:date',()=>{if(slot.hidden)close()});
})();
