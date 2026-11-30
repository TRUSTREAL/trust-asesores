/* actualizar.js · recarga el portal cuando sale una versión nueva.
   Al abrir guarda una "huella" de la página y de sus scripts; cada 3 min y al volver a la pestaña la compara.
   Si cambió: recarga sola cuando no estás escribiendo ni con una ventana abierta; si no, avisa con una barrita. */
(function(){
  "use strict";
  if(window.__trustAct)return;window.__trustAct=1;
  var base=null,busy=false,avisado=false;
  function urls(){
    var u=[location.pathname];
    Array.prototype.forEach.call(document.scripts,function(s){
      if(!s.src)return;try{var a=new URL(s.src,location.href);if(a.origin===location.origin&&u.indexOf(a.pathname)<0)u.push(a.pathname)}catch(e){}
    });
    return u;
  }
  function h(t){var x=5381,i=t.length;while(i)x=(x*33)^t.charCodeAt(--i);return (x>>>0).toString(36)+":"+t.length}
  function huella(){
    return Promise.all(urls().map(function(p){
      return fetch(p+(p.indexOf("?")<0?"?":"&")+"_v="+Date.now(),{cache:"no-store"}).then(function(r){
        if(!r.ok)return "x";var e=r.headers.get("etag");return e?e:r.text().then(h);
      }).catch(function(){return "x"});
    })).then(function(a){return a.join("|")});
  }
  function ocupado(){
    var el=document.activeElement,t=el&&el.tagName;
    if(t==="INPUT"||t==="TEXTAREA"||t==="SELECT"||(el&&el.isContentEditable))return true;
    return !!document.querySelector(".modal.on,.ctm-scrim,.scrim.on,.overlay.on,dialog[open]");
  }
  function barra(){
    if(avisado)return;avisado=true;
    var b=document.createElement("div");
    b.style.cssText="position:fixed;left:50%;transform:translateX(-50%);bottom:calc(16px + env(safe-area-inset-bottom));z-index:99999;background:#173F35;color:#fff;font:600 13px Poppins,system-ui,sans-serif;padding:10px 14px;border-radius:999px;box-shadow:0 6px 20px rgba(0,0,0,.25);display:flex;gap:10px;align-items:center;max-width:92vw";
    b.innerHTML='<span>Hay una versión nueva del portal</span><button style="background:#B8956A;color:#fff;border:0;border-radius:999px;padding:6px 12px;font:inherit;cursor:pointer">Actualizar</button>';
    b.querySelector("button").onclick=function(){location.reload()};
    document.body.appendChild(b);
  }
  function revisar(){
    if(busy||base===null||document.hidden)return;busy=true;
    huella().then(function(n){
      busy=false;if(n===base||n.split("|").indexOf("x")>=0)return;
      if(!ocupado())location.reload();else barra();
    }).catch(function(){busy=false});
  }
  function iniciar(){
    huella().then(function(h0){base=h0});
    setInterval(revisar,180000);
    document.addEventListener("visibilitychange",function(){if(!document.hidden)setTimeout(revisar,800)});
    window.addEventListener("focus",function(){setTimeout(revisar,800)});
  }
  if(document.readyState==="complete")iniciar();else window.addEventListener("load",iniciar);
})();
