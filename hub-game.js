'use strict';
// Small same-origin bridge. It does not alter a canvas, game state or controls.
(() => {
  const game=document.documentElement.dataset.game;
  const post=type=>{if(parent!==window)parent.postMessage({type,game},location.origin);};
  let reported=false;
  function failure(){if(!reported){reported=true;post('gamehub:error');}}
  // File/module loading failures are fatal; audio playback rejection isn't.
  window.addEventListener('error',e=>{
    if(e.target?.tagName==='SCRIPT'||(e.error&& !document.querySelector('canvas')))failure();
  },true);
  window.addEventListener('DOMContentLoaded',()=>post('gamehub:ready'),{once:true});
  document.addEventListener('contextmenu',e=>e.preventDefault());
})();
