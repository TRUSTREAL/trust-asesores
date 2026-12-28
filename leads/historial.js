/* historial.js · Historial de un lead (solo lectura)
   Lo usa Lead Management (admin) cuando el teléfono de un lead nuevo ya está registrado: enseña en qué quedó
   el lead anterior para decidir si vale la pena volver a asignarlo o si ya está perdido.
   - Lee directo de la base por id del lead: comentarios, seguimientos, reasignaciones, citas y toques.
   - No modifica nada.
   Uso: HISTORIAL.abrir(lead, {tarjeta: function(){...}})   · HISTORIAL.resumen(lead) → {k, nombre, detalle, chip, texto}
*/
(function(){
"use strict";
if(window.HISTORIAL)return;

/* ====== parámetros: cambia aquí ====== */
var DESDE_TOQUES="2026-11-24";   /* desde este día quedan registradas llamadas, mensajes, reasignaciones y citas */
var DESDE_NOTAS="2026-10-06";    /* desde este día hay comentarios */
var CAD={llamadas:3,mensajes:7}; /* intentos de la cadencia de contacto */
/* ===================================== */

var ORDEN=["venta","apartado","perdido","futuro","hot","visita","cita","seguimiento","nc"];
var NOM={nc:"No contestó",seguimiento:"Seguimiento",cita:"Cita",visita:"Visita",hot:"Hot lead",apartado:"Apartado",venta:"Venta",futuro:"Futuro",perdido:"Perdido"};
var COLOR={nc:"#97999B",seguimiento:"#2F6FB5",cita:"#E07B2A",visita:"#A8471C",hot:"#B5406B",apartado:"#2A6652",venta:"#2E7D5B",futuro:"#5B7C99",perdido:"#B3423A"};
var MS=["ene","feb","mar","abr","may","jun","jul","ago","sep","oct","nov","dic"];
var scrim=null,caja=null,actual=null,previo=null;

function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function p2(n){return (n<10?"0":"")+n}
function soloDia(x){return /^\d{4}-\d{2}-\d{2}$/.test(String(x||""))}
function D(x){if(!x)return null;var s=String(x),d=soloDia(s)?new Date(+s.slice(0,4),+s.slice(5,7)-1,+s.slice(8,10),12):new Date(s);return isNaN(d)?null:d}
function iso(d){return d.getFullYear()+"-"+p2(d.getMonth()+1)+"-"+p2(d.getDate())}
function difDias(d){var n=new Date(),a=new Date(n.getFullYear(),n.getMonth(),n.getDate()),b=new Date(d.getFullYear(),d.getMonth(),d.getDate());return Math.round((a-b)/864e5)}
function hace(d){var n=difDias(d);return n<=0?"hoy":n===1?"ayer":n<60?"hace "+n+" días":n<730?"hace "+Math.round(n/30.4)+" meses":"hace "+Math.round(n/365)+" años"}
function fLarga(d){return d.getDate()+" "+MS[d.getMonth()]+" "+d.getFullYear()}
function cuando(x,dia){var d=D(x);if(!d)return "";return fLarga(d)+(dia||soloDia(x)?"":" · "+d.getHours()+":"+p2(d.getMinutes()))}
function est(l){for(var i=0;i<ORDEN.length;i++)if(l[ORDEN[i]])return ORDEN[i];return "nc"}
function razon(l){var r=l.razon_perdido;return r&&r!==true&&String(r)!=="false"?String(r):""}
function canalDe(l){return l.canal==="MarketPlace"&&l.marketplace?"MarketPlace · "+l.marketplace:(l.canal||"")}
function dinero(v){return "$"+Math.round(Number(v)||0).toLocaleString("es-MX")}
function chip(k){return '<span class="hi-st"><i style="background:'+COLOR[k]+'"></i>'+NOM[k]+'</span>'}

/* estatus de un lead en una línea (para el aviso de teléfono repetido) */
function resumen(l){
  var k=est(l),det="";
  if(k==="perdido")det=razon(l)?"Motivo: "+razon(l):"Sin motivo registrado";
  else if(k==="futuro")det=l.proximo_en&&D(l.proximo_en)?"Retomar el "+fLarga(D(l.proximo_en)):"";
  else if(k==="nc"){var a=l.intentos_llamada||0,b=l.intentos_mensaje||0;det=(a+b)?a+(a===1?" llamada":" llamadas")+" y "+b+(b===1?" mensaje":" mensajes")+" sin respuesta":"Sin intentos registrados"}
  return {k:k,nombre:NOM[k],detalle:det,chip:chip(k),texto:NOM[k]+(det?" ("+det.replace(/^Motivo: /,"")+")":"")};
}

/* ---------- lectura ---------- */
function cliente(){try{if(typeof sb!=="undefined"&&sb)return sb}catch(e){}return window.sb||null}
function cargar(l){
  var c=cliente();if(!c)return Promise.resolve({falla:true});
  var q=function(t,cols,orden){return Promise.resolve(c.from(t).select(cols).eq("lead_id",l.id).order(orden,{ascending:false}).limit(500)).then(function(r){return r&&!r.error?(r.data||[]):null}).catch(function(){return null})};
  return Promise.all([q("lead_notas","*","fecha"),q("lead_seguimientos","*","creado_en"),q("lead_reasignaciones","*","created_at"),q("citas","*","fecha"),q("lead_acciones","creado_en,tipo,asesor","creado_en")]).then(function(r){
    return {notas:r[0]||[],seg:r[1]||[],reas:r[2]||[],citas:r[3]||[],acc:r[4]||[],falla:r[0]===null||r[2]===null||r[3]===null||r[4]===null};
  });
}

/* ---------- línea de tiempo ---------- */
function titSeg(s){
  var C=s.canal==="llamada"?"Llamada":s.canal==="whatsapp"?"WhatsApp":"";
  switch(s.resultado){
    case "no_contesto":return (C||"Contacto")+" · No contestó";
    case "hablamos":return (C?C+" · ":"")+"Habló con el cliente";
    case "cita":return (C?C+" · ":"")+"Agendó cita";
    case "no_interesa":return "Cerró el lead";
    case "mas_adelante":return "Lo dejó para más adelante";
    case "cita_hecha":return "Cita realizada";
    case "cita_no":return "La cita no se hizo";
    case "programado":return "Programó el próximo paso";
    case "reactivado":return "Reactivó el lead";
    case "etapa":return "Cambió la etapa";
  }
  return "Seguimiento";
}
function detSeg(s){
  var p=[],d=s.proximo_en?D(s.proximo_en):null;
  if(s.nota)p.push(s.nota);
  if(d&&s.resultado!=="cita")p.push((s.resultado==="mas_adelante"?"Retomar el ":"Sigue el ")+fLarga(d));
  return p.join(" · ");
}
function eventos(l,dt){
  var it=[],conSeg={},visto={},pc=l.primer_contacto_en?new Date(l.primer_contacto_en).getTime():0;
  dt.seg.forEach(function(s){var d=D(s.creado_en);if(!d)return;if(s.canal)conSeg[iso(d)+"|"+s.canal]=1;conSeg[iso(d)+"|estatus"]=1;it.push({t:s.creado_en,tit:titSeg(s),det:detSeg(s),quien:s.asesor})});
  dt.notas.forEach(function(n){it.push({t:n.fecha,tit:"Comentario",det:n.texto,quien:n.autor,nota:true})});
  dt.reas.forEach(function(r){
    var det=[r.motivo||""];if(r.motivo==="Sin contacto en plazo"&&r.minutos_habiles!=null)det.push(r.minutos_habiles+" min hábiles sin contacto");
    it.push({t:r.created_at,tit:"Reasignado de "+(r.de_asesor||"—")+" a "+(r.a_asesor||"—"),det:det.filter(Boolean).join(" · "),quien:r.por});
  });
  var diasCita={};
  dt.citas.forEach(function(c){
    var f=String(c.fecha||"").slice(0,10);if(f)diasCita[f]=1;
    var t=c.fecha?(f+"T"+(c.hora?String(c.hora).slice(0,5):"12:00")+":00"):(c.realizada_en||c.created_at),mod=c.modalidad==="video"?"videollamada":(c.modalidad||"");
    it.push({t:t,tit:c.anulada?"Cita anulada":c.estatus==="realizada"?"Cita realizada":"Cita registrada",det:[mod,c.lugar,c.proyecto,c.nota].filter(Boolean).join(" · "),quien:c.asesor,dia:!c.hora});
  });
  dt.acc.forEach(function(x){
    var d=D(x.creado_en);if(!d)return;
    if(x.tipo!=="llamada"&&x.tipo!=="whatsapp"&&x.tipo!=="estatus")return;   /* comentarios y citas ya salen con su detalle */
    var k=iso(d)+"|"+x.tipo;
    if(conSeg[k]||visto[k+"|"+x.asesor]||(pc&&x.tipo!=="estatus"&&Math.abs(d.getTime()-pc)<120000))return;visto[k+"|"+x.asesor]=1;
    it.push({t:x.creado_en,tit:x.tipo==="llamada"?"Llamada":x.tipo==="whatsapp"?"Mensaje de WhatsApp":"Cambió el estatus",det:"",quien:x.asesor,menor:true});
  });
  if(l.visita&&l.visita_fecha&&!diasCita[String(l.visita_fecha).slice(0,10)])it.push({t:String(l.visita_fecha).slice(0,10),tit:"Visita",det:l.visita_lugar||"",dia:true});
  if(pc){var min=null;try{if(window.RELOJ&&l.asignado_en)min=RELOJ.dur(RELOJ.minHabiles(l.asignado_en,l.primer_contacto_en))}catch(e){}
    it.push({t:l.primer_contacto_en,tit:"Primer contacto por "+(l.primer_contacto_canal==="llamada"?"llamada":"WhatsApp"),det:min?"A los "+min+" de recibirlo":"",quien:null})}
  var primero=dt.reas.length?dt.reas[dt.reas.length-1].de_asesor:(l.asesor_original||l.asesor);
  it.push({t:l.created_at||l.fecha,tit:"Lead registrado",det:[canalDe(l),l.proyecto,primero?"asignado a "+primero:""].filter(Boolean).join(" · "),registro:true,dia:!l.created_at});
  it=it.filter(function(x){return D(x.t)});
  it.sort(function(a,b){return D(b.t).getTime()-D(a.t).getTime()});
  return it;
}

/* ---------- pantalla ---------- */
function fila(et,html){return html?'<div class="hi-f"><dt>'+et+'</dt><dd>'+html+'</dd></div>':""}
function cuerpo(){
  var l=actual.l,dt=actual.datos,r=resumen(l),h="",reg=D(l.fecha)||D(l.created_at);
  var sn=!l.nombre||l.nombre==="Sin nombre";
  h+='<header class="hi-h"><div><span class="hi-lab">Historial del lead</span><h2 id="hi-tit">'+esc(sn?"Sin nombre":l.nombre)+(l.tipo==="Broker"||l.broker?' <i class="hi-tag">broker</i>':"")+'</h2>'+
     '<p class="hi-sub">'+[l.telefono?esc(l.telefono):"Sin teléfono",esc(l.proyecto||""),esc(canalDe(l))].filter(Boolean).join(" · ")+'</p></div>'+
     '<button type="button" class="hi-x" data-hi="cerrar" aria-label="Cerrar">✕</button></header><div class="hi-b">';
  /* resumen */
  var a=l.intentos_llamada||0,b=l.intentos_mensaje||0,ui=D(l.ultimo_intento),antes=(l.asesor_original&&l.asesor_original!==l.asesor)?l.asesor_original:"";
  var contacto=(a+b)?a+" de "+CAD.llamadas+" llamadas y "+b+" de "+CAD.mensajes+" mensajes"+(a>=CAD.llamadas&&b>=CAD.mensajes?" (agotó los intentos)":"")+(ui?" · último intento "+fLarga(ui):""):"";
  var prox=D(l.proximo_en),cita=l.cita_en?D(l.cita_en):null,ev=dt?eventos(l,dt):null,ult=ev&&ev.length?ev.filter(function(x){return !x.registro})[0]:null;
  h+='<dl class="hi-res">'+
    fila("Estatus",r.chip+(r.k==="perdido"?' <span class="hi-mot">'+esc(r.detalle)+'</span>':r.k==="futuro"&&r.detalle?" "+esc(r.detalle):""))+
    fila("Asesor",esc(l.asesor||"Sin asignar")+(antes?' <span class="hi-dim">· antes '+esc(antes)+'</span>':""))+
    fila("Registrado",reg?fLarga(reg)+' <span class="hi-dim">· '+hace(reg)+'</span>':"")+
    fila("Intentos",contacto?esc(contacto):(r.k==="nc"?"Sin intentos registrados":""))+
    fila("Último movimiento",!dt?'<span class="hi-dim">Cargando…</span>':ult?esc(ult.tit)+' <span class="hi-dim">· '+fLarga(D(ult.t))+" · "+hace(D(ult.t))+'</span>':'<span class="hi-dim">Sin movimientos registrados desde que llegó</span>')+
    fila("Próximo paso",prox?fLarga(prox)+(l.proximo_nota?' <span class="hi-dim">· '+esc(l.proximo_nota)+'</span>':""):"")+
    fila("Cita agendada",cita&&r.k==="cita"?esc(cuando(l.cita_en))+(l.cita_lugar?' <span class="hi-dim">· '+esc(l.cita_lugar)+'</span>':""):"")+
    fila("Venta esperada",(Number(l.monto)>0||Number(l.enganche)>0)?dinero(l.monto)+(Number(l.enganche)>0?' <span class="hi-dim">· enganche '+dinero(l.enganche)+'</span>':""):"")+
    '</dl>';
  /* línea de tiempo */
  h+='<h3 class="hi-h3">Lo que ha pasado</h3>';
  if(!dt)h+='<p class="hi-dim hi-car">Cargando historial…</p>';
  else{
    if(dt.falla)h+='<p class="hi-av">No se pudo leer todo el historial. Cierra y vuelve a abrirlo.</p>';
    h+='<ol class="hi-tl">'+ev.map(function(x,i){
      return '<li class="'+(x.menor?"m":"")+(x.nota?" n":"")+'"><span class="hi-p" aria-hidden="true"><i'+(i===0?' class="on"':"")+'></i></span><div><span class="hi-c">'+cuando(x.t,x.dia)+(x.quien?" · "+esc(x.quien):"")+'</span><span class="hi-t">'+esc(x.tit)+'</span>'+(x.det?'<span class="hi-d">'+esc(x.det)+'</span>':"")+'</div></li>';
    }).join("")+'</ol>';
    var f=String(l.fecha||l.created_at||"").slice(0,10);
    if(f&&f<DESDE_TOQUES)h+='<p class="hi-nota">Este lead es anterior al '+fLarga(D(DESDE_TOQUES))+': desde ese día quedan registradas las llamadas, mensajes, reasignaciones y citas'+(f<DESDE_NOTAS?", y los comentarios desde el "+fLarga(D(DESDE_NOTAS)):"")+'. De antes solo se conserva el estatus.</p>';
  }
  h+='</div><footer class="hi-pie">'+(actual.o.tarjeta?'<button type="button" class="hi-btn" data-hi="tarjeta">Abrir tarjeta del lead</button>':"")+'<button type="button" class="hi-btn v" data-hi="cerrar">Cerrar</button></footer>';
  return h;
}
function pinta(){if(!actual||!caja)return;var y=caja.querySelector(".hi-b"),sy=y?y.scrollTop:0;caja.innerHTML=cuerpo();var y2=caja.querySelector(".hi-b");if(y2)y2.scrollTop=sy}
function cerrar(){
  if(!scrim)return;scrim.classList.remove("on");actual=null;document.removeEventListener("keydown",tecla,true);
  if(previo&&previo.focus&&document.contains(previo))try{previo.focus()}catch(e){}
  previo=null;
}
function tecla(ev){
  if(!actual)return;
  ev.stopPropagation();   /* con el historial abierto, los atajos de la página (Enter registra, Esc limpia el formulario) no deben actuar */
  if(ev.key==="Escape"){ev.preventDefault();cerrar();return}
  if(ev.key!=="Tab")return;
  var f=caja.querySelectorAll("button,a[href]");if(!f.length)return;
  var a=f[0],z=f[f.length-1];
  if(ev.shiftKey&&(document.activeElement===a||document.activeElement===caja)){ev.preventDefault();z.focus()}
  else if(!ev.shiftKey&&document.activeElement===z){ev.preventDefault();a.focus()}
}
function montar(){
  if(scrim)return;
  scrim=document.createElement("div");scrim.className="hi-scrim scrim";
  caja=document.createElement("div");caja.className="hi-caja";caja.setAttribute("role","dialog");caja.setAttribute("aria-modal","true");caja.setAttribute("aria-labelledby","hi-tit");caja.setAttribute("tabindex","-1");
  scrim.appendChild(caja);document.body.appendChild(scrim);
  scrim.addEventListener("click",function(ev){
    if(ev.target===scrim){cerrar();return}
    var b=ev.target.closest?ev.target.closest("[data-hi]"):null;if(!b)return;
    if(b.getAttribute("data-hi")==="tarjeta"){var fn=actual&&actual.o.tarjeta;cerrar();if(fn)try{fn()}catch(e){}}
    else cerrar();
  });
}
function abrir(l,o){
  if(!l||l.id==null)return;
  montar();previo=document.activeElement;actual={l:l,o:o||{},datos:null};
  pinta();scrim.classList.add("on");document.addEventListener("keydown",tecla,true);
  try{caja.focus({preventScroll:true})}catch(e){}
  var mio=actual;
  cargar(l).then(function(dt){if(actual===mio){actual.datos=dt;pinta()}});
}

/* ---------- estilos ---------- */
(function(){
  var st=document.createElement("style");st.id="hi-css";
  st.textContent=
  ".hi-st{display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:600;line-height:1.2;color:#1B1F1E;background:#fff;border:1px solid #DCE0DD;border-radius:999px;padding:3px 9px 3px 7px;white-space:nowrap;vertical-align:middle}.hi-st i{width:8px;height:8px;border-radius:50%;flex:none}"+
  ".hi-scrim{display:none;position:fixed;inset:0;z-index:60;background:rgba(14,42,35,.5);align-items:center;justify-content:center;padding:16px}.hi-scrim.on{display:flex}"+
  ".hi-caja{background:#fff;color:#1B1F1E;width:100%;max-width:620px;max-height:calc(100vh - 32px);display:flex;flex-direction:column;overflow:hidden;border:1px solid #E5E5E6;border-radius:var(--r,14px);box-shadow:0 24px 60px rgba(14,42,35,.3);font-size:14px;line-height:1.45}.hi-caja:focus{outline:none}"+
  ".hi-caja *{box-sizing:border-box}"+
  ".hi-h{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;padding:20px 24px 14px;border-bottom:1px solid #EFEEEA}"+
  ".hi-lab{display:block;font-size:11px;font-weight:600;letter-spacing:.12em;text-transform:uppercase;color:#6B6E70;margin-bottom:4px}"+
  ".hi-h h2{margin:0;font-size:21px;font-weight:600;line-height:1.25;color:#173F35;overflow-wrap:anywhere}.hi-sub{margin:4px 0 0;font-size:13px;color:#55605A;overflow-wrap:anywhere}"+
  ".hi-tag{font-style:normal;font-size:10px;font-weight:600;color:#173F35;border:1px solid #173F35;padding:1px 5px;vertical-align:middle}"+
  ".hi-x{flex:none;width:44px;height:44px;margin:-8px -10px 0 0;border:0;background:none;font-size:18px;color:#55605A;cursor:pointer}"+
  ".hi-b{padding:16px 24px 20px;overflow-y:auto;-webkit-overflow-scrolling:touch}"+
  ".hi-res{margin:0;display:flex;flex-direction:column;gap:8px;background:#F7F6F2;border-radius:12px;padding:14px 16px}.hi-f{display:grid;grid-template-columns:132px minmax(0,1fr);gap:10px;align-items:baseline}"+
  ".hi-f dt{font-size:12px;font-weight:600;color:#55605A}.hi-f dd{margin:0;font-size:13.5px;overflow-wrap:anywhere}.hi-dim{color:#55605A}.hi-mot{color:#8F2F28;font-weight:600}"+
  ".hi-h3{margin:20px 0 10px;font-size:11px;font-weight:600;letter-spacing:.12em;text-transform:uppercase;color:#6B6E70}.hi-car{margin:0}"+
  ".hi-av{margin:0 0 10px;padding:8px 12px;border-left:3px solid #B3423A;background:#FBEDEB;font-size:13px}"+
  ".hi-tl{list-style:none;margin:0;padding:0;display:flex;flex-direction:column}.hi-tl li{display:grid;grid-template-columns:14px minmax(0,1fr);gap:10px}"+
  ".hi-p{display:flex;flex-direction:column;align-items:center;padding-top:5px}.hi-p i{width:11px;height:11px;border-radius:50%;border:2px solid #C9CFCB;background:#fff;flex:none}.hi-p i.on{background:#173F35;border-color:#173F35}"+
  ".hi-p::after{content:'';flex:1;width:2px;background:#E6E9E6;margin-top:4px}.hi-tl li:last-child .hi-p::after{display:none}"+
  ".hi-tl li>div{display:flex;flex-direction:column;gap:1px;padding-bottom:14px;min-width:0}.hi-tl li:last-child>div{padding-bottom:0}"+
  ".hi-c{font-size:12px;color:#55605A}.hi-t{font-size:13.5px;font-weight:600}.hi-d{font-size:13.5px;overflow-wrap:anywhere;white-space:pre-wrap}"+
  ".hi-tl li.m .hi-t{font-weight:500;color:#55605A}.hi-tl li.n .hi-d{background:#F7F6F2;border-radius:10px;padding:8px 12px;margin-top:3px}"+
  ".hi-nota{margin:14px 0 0;font-size:12px;color:#55605A;border-top:1px solid #EFEEEA;padding-top:10px}"+
  ".hi-pie{display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap;padding:12px 24px 16px;border-top:1px solid #EFEEEA}"+
  ".hi-btn{min-height:44px;padding:0 18px;border:1px solid #C9CFCB;border-radius:var(--r-s,8px);background:#fff;color:#173F35;font:inherit;font-size:13.5px;font-weight:600;cursor:pointer}.hi-btn.v{background:#173F35;border-color:#173F35;color:#fff}"+
  ".hi-caja button:focus-visible{outline:2px solid #173F35;outline-offset:2px}"+
  "@media (max-width:560px){.hi-scrim{padding:0;align-items:flex-end}.hi-caja{max-height:92vh;border-radius:18px 18px 0 0;border-bottom:0}.hi-h{padding:16px 16px 12px}.hi-b{padding:14px 16px 18px}.hi-pie{padding:10px 16px calc(12px + env(safe-area-inset-bottom))}.hi-f{grid-template-columns:1fr;gap:1px}.hi-res{gap:10px}}"+
  "@media print{.hi-scrim{display:none!important}}";
  (document.head||document.documentElement).appendChild(st);
})();

window.HISTORIAL={abrir:abrir,cerrar:cerrar,resumen:resumen,estatus:est,_eventos:eventos};
})();
