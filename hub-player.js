'use strict';
(() => {
  const stage=document.getElementById('player');
  const frame=document.getElementById('game');
  const loading=document.getElementById('loading');
  const message=document.getElementById('game-status');
  const retry=document.getElementById('retry');
  const params=new URLSearchParams(location.search);
  const portrait=stage.dataset.orientation==='portrait';
  const game=stage.dataset.game;
  const allowRotate=params.get('rotate')!=='off';
  const contain=params.get('fit')==='contain';
  // The engine always sees its authored aspect ratio. Only the entire iframe is
  // transformed, so the browser maps pointer positions into engine coordinates.
  function geometry(w,h){
    const mismatch=portrait?w>h:h>w;
    const rotate=allowRotate&&mismatch;
    const aw=rotate?h:w,ah=rotate?w:h;
    const rw=portrait?9:16,rh=portrait?16:9;
    const unit=Math.max(1,Math.round(Math.min(aw/rw,ah/rh)));
    const fw=rw*unit,fh=rh*unit;
    const uniform=Math.min(aw/fw,ah/fh);
    const useContain=contain||(!allowRotate&&mismatch);
    return {fw,fh,sx:useContain?uniform:aw/fw,sy:useContain?uniform:ah/fh,angle:rotate?90:0};
  }
  let pending=false;
  function fit(){
    pending=false;
    if(!stage.clientWidth||!stage.clientHeight)return;
    const g=geometry(stage.clientWidth,stage.clientHeight);
    for(const [key,value] of Object.entries({'--game-width':g.fw+'px','--game-height':g.fh+'px','--sx':g.sx,'--sy':g.sy,'--rotation':g.angle+'deg'}))stage.style.setProperty(key,String(value));
  }
  function schedule(){if(!pending){pending=true;requestAnimationFrame(fit);}}
  if('ResizeObserver' in window)new ResizeObserver(schedule).observe(stage);
  window.addEventListener('resize',schedule,{passive:true});
  window.addEventListener('orientationchange',schedule,{passive:true});
  window.visualViewport?.addEventListener('resize',schedule,{passive:true});
  document.addEventListener('contextmenu',e=>e.preventDefault());
  fit();
  let timer;
  function showError(text){
    loading.hidden=false;message.textContent=text;retry.hidden=false;
  }
  function start(){
    loading.hidden=false;retry.hidden=true;message.textContent='Loading game…';
    clearTimeout(timer);
    timer=setTimeout(()=>showError('Game is taking longer than expected.'),30000);
    frame.src='game.html';
  }
  function loaded(){clearTimeout(timer);loading.hidden=true;}
  frame.addEventListener('load',()=>{
    // A loaded iframe is not proof the game engine finished. Leave the engine's
    // native loading screen visible and let it report a fatal startup error.
    loaded();schedule();
  });
  window.addEventListener('message',e=>{
    if(e.origin!==location.origin||e.source!==frame.contentWindow||!e.data||e.data.game!==game)return;
    if(e.data.type==='gamehub:error')showError('Game could not start. Please retry.');
    if(e.data.type==='gamehub:ready'){loaded();window.dispatchEvent(new CustomEvent('gamehub:ready',{detail:{game}}));}
  });
  retry.addEventListener('click',start);
  if('serviceWorker' in navigator){
    navigator.serviceWorker.register('sw.js',{scope:'./',updateViaCache:'none'}).then(r=>r.update()).catch(()=>{});
  }
  start();
})();
