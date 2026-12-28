/* trabajo.js · Mis leads como espacio de trabajo: Hoy · CRM (tablero por etapas) · Ficha del lead · ¿Qué pasó?
   - Se monta sobre Mis leads (leads/asesores.html) y usa sus datos y sus reglas: leads, patch(), toggleFlag(), RELOJ, CITAS, SCORE.
   - Se activa solo si ya se corrió sql/leads_seguimiento.sql (próximo paso, cita agendada y bitácora de seguimiento).
     Mientras no, la página se queda con la vista anterior, sin ningún cambio.
   - Con SOLO_ADMIN=true es una vista previa: solo la ven los administradores; el resto del equipo sigue con la vista anterior.
   - No borra ni cambia datos existentes de leads: solo agrega próximo paso, cita agendada y renglones de seguimiento.
   - Encendido, Mis leads lee todos los leads y notas; apagado, igual que siempre (los 1,000 más recientes).
   - En "Ver como" o con código maestro nada cuenta como actividad del asesor (igual que el reloj y el score). */
(function(){
"use strict";
if(window.TRABAJO)return;

/* ====== parámetros: cambia aquí ====== */
var SOLO_ADMIN=true;       /* true: vista previa, solo la ven los administradores (con su usuario, en "Ver como" o con código maestro). false: todo el equipo */
var LIM=5;                 /* tarjetas por grupo en Hoy antes del botón "Ver los N" */
var LIM_CARTERA=60;        /* renglones de las listas de CRM (búsqueda, perdidos, más adelante) antes de "Ver más" */
var CAP_COL=8;             /* tarjetas por etapa en el tablero de CRM antes de "Ver los N" */
var QP_HORAS=12;           /* horas que se conserva un "¿Qué pasó?" sin contestar */
var MOTIVOS=["No contesta","Fuera de presupuesto","Busca otra zona","Ya compró","Solo curioseaba"];
var ETAPAS=[["nc","Sin respuesta"],["seguimiento","En conversación"],["cita","Cita agendada"],["visita","Visitó"],["hot","Hot"],["apartado","Apartado"],["venta","Venta"]];
/* ===================================== */

var NOMBRE={nc:"Sin respuesta",sin:"Sin respuesta",seguimiento:"En conversación",cita:"Cita agendada",visita:"Visitó",hot:"Hot",apartado:"Apartado",venta:"Venta",futuro:"Más adelante",perdido:"Perdido"};
var RANGO={perdido:-1,futuro:0,nc:1,sin:1,seguimiento:2,cita:3,visita:4,hot:5,apartado:6,venta:7};
var EST=["nc","hot","cita","visita","apartado","venta","seguimiento","perdido","futuro"];
var CIERRES=["hot","apartado","venta","perdido","futuro"],EMBUDO=["cita","visita","hot","apartado","venta"];
var QP_KEY="trust_wk_qp";
var DS=["dom","lun","mar","mié","jue","vie","sáb"],DL=["Domingo","Lunes","Martes","Miércoles","Jueves","Viernes","Sábado"];
var MS=["ene","feb","mar","abr","may","jun","jul","ago","sep","oct","nov","dic"],ML=["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"];

var ON=false,vista="hoy",filtro="activos",buscar="",abierto=null,ctx=[],ctxNombre="hoy",hoja=null;
var HIST={},HECHOS={},verMas={},verCol={},limCartera=LIM_CARTERA,REGN=null,tHechos=0,tReg=0,_go=null,_render=null,pushOk=false;
var PC=window.matchMedia?window.matchMedia("(min-width:1000px)"):{matches:false};
var $=function(id){return document.getElementById(id)};

/* ---------- iconos (trazo) ---------- */
var ICO={
  chat:'<path d="M21 11.5a8.4 8.4 0 0 1-12.5 7.3L3 20.5l1.7-5.3A8.4 8.4 0 1 1 21 11.5z"/>',
  phone:'<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/>',
  missed:'<path d="M23 1l-6 6"/><path d="M17 1l6 6"/><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  flame:'<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5s3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
  check:'<path d="M20 6L9 17l-5-5"/>',right:'<path d="M9 18l6-6-6-6"/>',left:'<path d="M15 18l-6-6 6-6"/>',
  cal:'<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/>',
  search:'<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',plus:'<path d="M12 5v14"/><path d="M5 12h14"/>',
  next:'<path d="M15 10l5 5-5 5"/><path d="M4 4v7a4 4 0 0 0 4 4h12"/>',x:'<path d="M18 6L6 18"/><path d="M6 6l12 12"/>',
  send:'<path d="M22 2L11 13"/><path d="M22 2l-7 20-4-9-9-4 20-7z"/>',edit:'<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>'
};
function ic(n,s,sw){return '<svg aria-hidden="true" width="'+(s||18)+'" height="'+(s||18)+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+(sw||2)+'" stroke-linecap="round" stroke-linejoin="round">'+ICO[n]+'</svg>'}
function flama(s){return '<span class="wk-fl" role="img" aria-label="Importante">'+ic("flame",s||15)+'</span>'}

/* ---------- fechas ---------- */
function D(i){var p=String(i).slice(0,10).split("-");return new Date(+p[0],+p[1]-1,+p[2],12)}
function isoDe(d){return d.getFullYear()+"-"+("0"+(d.getMonth()+1)).slice(-2)+"-"+("0"+d.getDate()).slice(-2)}
function hoy(){return todayISO()}
function mas(n,base){var d=D(base||hoy());d.setDate(d.getDate()+n);return isoDe(d)}
function dif(i){return Math.round((D(i)-D(hoy()))/864e5)}
function fDia(i){var d=D(i),h=D(hoy());return DS[d.getDay()]+" "+d.getDate()+(d.getMonth()!==h.getMonth()||d.getFullYear()!==h.getFullYear()?" "+MS[d.getMonth()]:"")}
function fCorta(i){var d=D(i);return DS[d.getDay()]+" "+d.getDate()+" "+MS[d.getMonth()]}
function fLarga(i){var d=D(i),t=DL[d.getDay()]+" "+d.getDate()+" de "+ML[d.getMonth()];return d.getFullYear()!==D(hoy()).getFullYear()?t+" de "+d.getFullYear():t}
function rel(i){var n=dif(i),d=D(i);return n===0?"hoy":n===1?"mañana":n===-1?"ayer":n<0&&n>=-60?"hace "+(-n)+" días":n>1&&n<7?DS[d.getDay()]+" "+d.getDate():d.getDate()+" "+MS[d.getMonth()]}
function diaTs(t){return t?diaLocal(t):""}
function hora12(t){var d=new Date(t),h=d.getHours(),m=d.getMinutes();return {h:(h%12||12)+":"+("0"+m).slice(-2),ap:h>=12?"pm":"am"}}
function hora(t){var x=hora12(t);return x.h+" "+x.ap}
function hora24(t){var d=new Date(t);return ("0"+d.getHours()).slice(-2)+":"+("0"+d.getMinutes()).slice(-2)}
function cuando(t,soloDia){var d=diaTs(t),n=dif(d),dia=n===0?"Hoy":n===-1?"Ayer":D(d).getDate()+" "+MS[D(d).getMonth()]+(D(d).getFullYear()!==D(hoy()).getFullYear()?" "+D(d).getFullYear():"");return soloDia?dia:dia+" · "+hora24(t)}

/* ---------- datos ---------- */
function yo(){return (typeof LOCK_ASE!=="undefined"&&LOCK_ASE)||null}
function lead(id){for(var i=0;i<leads.length;i++)if(String(leads[i].id)===String(id))return leads[i];return null}
function vencido(l){return !!(window.RELOJ&&RELOJ.vencido(l))}
function mios(){var a=yo();return leads.filter(function(l){return l.asesor===a&&!vencido(l)})}
function est(l){return estatusDe(l)}
function activo(l){var e=est(l);return e!=="perdido"&&e!=="futuro"&&e!=="venta"}
function pendReloj(l){return !!(window.RELOJ&&RELOJ.pendiente(l))}
function citaPend(l){return !!l.cita_en&&est(l)==="cita"}
function citaPaso(l){return new Date(l.cita_en).getTime()+60*60000<Date.now()}   /* ya pasó (una hora después de la hora) */
function prox(l){return l.proximo_en?String(l.proximo_en).slice(0,10):null}
function nombreDe(l){return l.nombre||"Sin nombre"}
function sinPing(){try{return !!localStorage.getItem("trust_sin_ping")}catch(e){return false}}
/* ¿la acción cuenta como del asesor? No en "Ver como" ni con código maestro. */
function cuenta(l){var A=window.AUTH;return !!(A&&A.nombre&&!A.viendoComo&&!sinPing()&&l&&l.asesor===A.nombre)}
function quien(){var A=window.AUTH||{};return A.viendoComo?(A.real||"Administración"):sinPing()?"Administración":(A.nombre||yo()||"")}
function ultimoContacto(l){var m=0;[l.atendido_en,l.ultimo_intento,l.primer_contacto_en].forEach(function(t){var x=t?new Date(t).getTime():0;if(x>m)m=x});return m||null}
function intentos(l){return (l.intentos_llamada||0)+(l.intentos_mensaje||0)}
/* a qué canal le toca el siguiente intento: 3 llamadas y 7 mensajes, empezando por llamada */
function toca(l){var a=l.intentos_llamada||0,b=l.intentos_mensaje||0;if(a<CAD.intentos_llamada&&a*CAD.intentos_mensaje<=b*CAD.intentos_llamada)return "llamada";if(b<CAD.intentos_mensaje)return "whatsapp";return a<CAD.intentos_llamada?"llamada":"whatsapp"}
function totalCad(){return CAD.intentos_llamada+CAD.intentos_mensaje}
function pasoTxt(l){
  if(l.proximo_nota)return l.proximo_nota;
  var e=est(l);
  if(e==="nc"&&!cadAgotada(l))return "Intento "+Math.min(totalCad(),intentos(l)+1)+" de "+totalCad()+" · toca "+(toca(l)==="llamada"?"llamada":"WhatsApp");
  if(e==="nc")return "Ya agotó los "+totalCad()+" intentos";
  return e==="futuro"?"Retomar":"Dar seguimiento";
}
function ultimoTxt(l){var u=ultimoContacto(l);if(!u)return "Sin contacto registrado";return "Último contacto: "+rel(isoDe(new Date(u)))}
function llego(l){var t=l.asignado_en||l.created_at;if(!t)return l.fecha?rel(l.fecha):"";var d=diaTs(t);return d===hoy()?hora24(t):rel(d)}

/* etapa nueva con las mismas reglas de siempre (toggleFlag con "force"), sin ventanas */
function flagsPara(l,k){
  var f={};EST.forEach(function(e){f[e]=false});f[k]=true;
  if(CIERRES.indexOf(k)>=0&&l.cita)f.cita=true;
  if(k==="cita")CIERRES.forEach(function(e){if(l[e])f[e]=true});
  if(EMBUDO.indexOf(k)>=0)EMBUDO.forEach(function(e){if(e!==k&&l[e])f[e]=true});
  if(k==="perdido"||k==="futuro")EMBUDO.forEach(function(e){if(e!=="cita"&&e!=="visita")f[e]=false});
  if(CIERRES.indexOf(k)>=0&&l.visita)f.visita=true;
  if(l.visita&&!f.visita){f.visita_fecha=null;f.visita_lugar=null}
  if(l.perdido&&!f.perdido)f.razon_perdido=null;
  return f;
}
/* quita Perdido / Más adelante y deja la etapa que el lead ya traía */
function reactivar(l){
  var f={futuro:false,perdido:false};if(l.perdido)f.razon_perdido=null;
  if(!["hot","cita","visita","apartado","venta","seguimiento","nc"].some(function(e){return l[e]}))f.seguimiento=true;
  if(l.cita_en&&citaPaso(l)){f.cita_en=null;f.cita_lugar=null}   /* una cita agendada que ya pasó no revive con el lead */
  return f;
}
/* cadencia al registrar "No contestó": solo cuenta mientras el lead está en Sin respuesta */
function cadencia(l,canal){
  if(est(l)!=="nc")return {k:null};
  var c=canal||toca(l),k=c==="llamada"?"intentos_llamada":"intentos_mensaje",n=Math.min(CAD[k],(l[k]||0)+1);
  var a=k==="intentos_llamada"?n:(l.intentos_llamada||0),b=k==="intentos_mensaje"?n:(l.intentos_mensaje||0);
  return {k:k,n:n,intento:a+b,agotada:a>=CAD.intentos_llamada&&b>=CAD.intentos_mensaje};
}

/* grupos de la lista de hoy: cada lead sale una sola vez, en este orden */
function grupos(){
  var h=hoy(),g={nuevos:[],citas:[],atras:[],hoy:[],sin:[],manana:0,semana:0};
  function fut(d){var n=dif(d);if(n===1)g.manana++;if(n>=1&&n<=7)g.semana++}
  mios().forEach(function(l){
    var e=est(l);if(e==="perdido"||e==="venta")return;
    if(pendReloj(l)){g.nuevos.push(l);return}
    if(citaPend(l)){var d=diaTs(l.cita_en);if(d<=h){g.citas.push(l);return}if(!prox(l)){fut(d);return}}
    var p=prox(l);
    if(!p){if(e!=="futuro")g.sin.push(l);return}
    if(p<h)g.atras.push(l);else if(p===h)g.hoy.push(l);else fut(p);
  });
  var cre=function(l){return String(l.asignado_en||l.created_at||l.fecha||"")};
  g.nuevos.sort(function(a,b){return (RELOJ.estado(a)||{}).restan-(RELOJ.estado(b)||{}).restan});
  g.citas.sort(function(a,b){return String(a.cita_en).localeCompare(String(b.cita_en))});
  g.atras.sort(function(a,b){return prox(a).localeCompare(prox(b))||(b.prioritario?1:0)-(a.prioritario?1:0)});
  g.hoy.sort(function(a,b){return (b.prioritario?1:0)-(a.prioritario?1:0)||RANGO[est(b)]-RANGO[est(a)]||nombreDe(a).localeCompare(nombreDe(b),"es")});
  g.sin.sort(function(a,b){return cre(b).localeCompare(cre(a))});
  return g;
}
function idsHoy(g){return g.nuevos.concat(g.citas,g.atras,g.hoy).map(function(l){return l.id})}

/* ---------- lecturas propias ---------- */
function cargarHechos(){
  if(!ON||!yo())return;tHechos=Date.now();
  var ini=new Date();ini.setHours(0,0,0,0);
  Promise.resolve(sb.from("lead_seguimientos").select("lead_id").eq("asesor",yo()).gte("creado_en",ini.toISOString()).limit(1000)).then(function(r){
    if(!r||r.error)return;var n={};(r.data||[]).forEach(function(x){n[String(x.lead_id)]=1});
    Object.keys(HECHOS).forEach(function(k){if(HECHOS[k]===2)n[k]=2});   /* los que acabo de registrar y aún no regresan de la base */
    HECHOS=n;pintarLista();
  }).catch(function(){});
}
function cargarReg(){
  if(!ON||!yo())return;tReg=Date.now();
  var desde=(typeof REG_DESDE!=="undefined"?REG_DESDE:new Date(2026,10,30)).toISOString();
  Promise.resolve(sb.from("lead_reasignaciones").select("created_at").eq("de_asesor",yo()).eq("motivo","Sin contacto en plazo").gte("created_at",desde)).then(function(r){
    if(!r||r.error){REGN=null;return}var mes=hoy().slice(0,7);
    REGN={tot:(r.data||[]).length,mes:(r.data||[]).filter(function(x){return diaTs(x.created_at).slice(0,7)===mes}).length};pintarLista();
  }).catch(function(){});
}
function cargarHist(id,forzar){
  var H=HIST[id];if(H&&!forzar&&Date.now()-H.t<60000)return;
  if(!H)H=HIST[id]={seg:null,notas:null,acc:null,t:0};H.t=Date.now();
  var fin=function(){pintarHist(id)};
  Promise.resolve(sb.from("lead_seguimientos").select("*").eq("lead_id",id).order("creado_en",{ascending:false}).limit(300)).then(function(r){H.seg=r&&!r.error?(r.data||[]):[];fin()}).catch(function(){H.seg=[];fin()});
  Promise.resolve(sb.from("lead_notas").select("*").eq("lead_id",id).order("fecha",{ascending:false}).limit(300)).then(function(r){H.notas=r&&!r.error?(r.data||[]):[];fin()}).catch(function(){H.notas=[];fin()});
  Promise.resolve(sb.from("lead_acciones").select("creado_en,tipo,asesor").eq("lead_id",id).order("creado_en",{ascending:false}).limit(300)).then(function(r){H.acc=r&&!r.error?(r.data||[]):[];fin()}).catch(function(){H.acc=[];fin()});
}

/* ---------- piezas ---------- */
function waHref(l){return (typeof waUrl==="function"?waUrl(l):"")||""}
function telHref(l){var d=String(l.telefono||"").replace(/[^\d+]/g,"");return d?"tel:"+d:""}
function btnWA(l,g){var u=waHref(l);if(!u)return "";return '<a class="wk-rb wk-wa'+(g?" g":"")+'" href="'+esc(u)+'" target="_blank" rel="noopener" data-wk="wa" data-id="'+l.id+'" aria-label="Escribirle a '+esc(nombreDe(l))+' por WhatsApp">'+ic("chat",20)+(g?"<span>WhatsApp</span>":"")+'</a>'}
function btnTel(l,g){var u=telHref(l);if(!u)return "";return '<a class="wk-rb wk-tel'+(g?" g":"")+'" href="'+esc(u)+'" data-wk="tel" data-id="'+l.id+'" aria-label="Llamar a '+esc(nombreDe(l))+'">'+ic("phone",20)+(g?"<span>Llamar</span>":"")+'</a>'}
function subDe(l){var sn=!l.nombre||l.nombre==="Sin nombre";return (sn&&l.telefono?esc(l.telefono)+" · ":"")+esc(l.proyecto||"")+" · "+NOMBRE[est(l)]}
function quienHTML(l,sub,lista,extra){
  return '<button type="button" class="wk-quien" data-wk="abrir" data-id="'+l.id+'" data-l="'+lista+'"><span class="wk-nm">'+(l.prioritario?flama():"")+esc(nombreDe(l))+(tipoDe(l)==="Broker"?'<i class="wk-tag">broker</i>':"")+'</span><span class="wk-sub">'+sub+'</span>'+(extra||"")+'</button>';
}
function relojHTML(l,corto){var e=(window.RELOJ&&RELOJ.estado(l))||{restan:0};return '<span class="wk-reloj'+(e.restan<=10?" u":"")+'">'+ic("clock",14)+(corto?"":"Quedan ")+e.restan+' min</span>'}
function tNuevo(l){
  return '<article class="wk-card"><div class="wk-top">'+quienHTML(l,((!l.nombre||l.nombre==="Sin nombre")&&l.telefono?esc(l.telefono)+" · ":"")+esc(l.proyecto||"")+" · "+esc(canalTxt(l))+" · llegó "+llego(l),"hoy")+relojHTML(l)+'</div><div class="wk-2">'+btnWA(l,true)+btnTel(l,true)+'</div></article>';
}
function bloqueHora(l){var d=diaTs(l.cita_en),n=dif(d),x=hora12(l.cita_en);return '<div class="wk-hr"><span>'+(n===0?"Hoy":n===-1?"Ayer":fDia(d))+'</span><b>'+x.h+'</b><span>'+x.ap+'</span></div>'}
function tCita(l){
  var sub=esc(l.proyecto||"")+(l.cita_lugar?" · "+esc(l.cita_lugar):"");
  if(!citaPaso(l))return '<article class="wk-card"><div class="wk-top c">'+bloqueHora(l)+quienHTML(l,sub,"hoy")+btnWA(l)+'</div></article>';
  return '<article class="wk-card"><div class="wk-top c">'+bloqueHora(l)+quienHTML(l,sub,"hoy",'<span class="wk-preg">¿Se hizo la cita?</span>')+'</div><div class="wk-2"><button type="button" class="wk-btn v" data-wk="citasi" data-id="'+l.id+'">'+ic("check",17)+'Sí, registrarla</button><button type="button" class="wk-btn" data-wk="citano" data-id="'+l.id+'">No se hizo</button></div></article>';
}
function tSeg(l,lista){
  var p=prox(l),pie;
  if(!p)pie='<span class="wk-late">Sin fecha</span><span>'+ultimoTxt(l)+'</span>';
  else if(p<hoy())pie='<span class="wk-late">Tocaba el '+fDia(p)+' · '+rel(p)+'</span>';
  else if(est(l)==="futuro"&&l.atendido_en)pie='<span>Lo guardaste el '+fDia(diaTs(l.atendido_en))+'</span>';
  else pie='<span>'+ultimoTxt(l)+'</span>';
  return '<article class="wk-card"><div class="wk-top">'+quienHTML(l,subDe(l),lista)+btnWA(l)+btnTel(l)+'</div><div class="wk-paso">'+ic("next",15)+'<span>'+esc(pasoTxt(l))+'</span></div><div class="wk-pie2">'+pie+'</div></article>';
}
function grupoHTML(k,titulo,n,tono,nota,cuerpo){
  return '<section class="wk-g" id="wk-g-'+k+'"><div class="wk-gh"><div><h2>'+titulo+'</h2><span class="wk-chip '+tono+'">'+n+'</span></div>'+(nota?'<span class="wk-gn">'+nota+'</span>':"")+'</div>'+cuerpo+'</section>';
}
function limitado(k,lista,fn,txt){
  var corta=lista.length>LIM&&!verMas[k],ver=corta?lista.slice(0,LIM):lista;
  return ver.map(fn).join("")+(corta?'<button type="button" class="wk-mas" data-wk="mas" data-v="'+k+'">'+txt+'</button>':"");
}
function st(n,uno,varios){return '<div><b>'+n+'</b><span>'+(n===1?uno:varios)+'</span></div>'}

/* ---------- Hoy ---------- */
function hoyHTML(){
  var g=grupos(),n=g.nuevos.length+g.citas.length+g.atras.length+g.hoy.length,pend={},d=new Date(),a=yo(),h="";
  idsHoy(g).forEach(function(i){pend[String(i)]=1});
  var x=Object.keys(HECHOS).filter(function(k){return !pend[k]}).length,tot=n+x;   /* atendidos hoy que ya no están pendientes */
  var tit=n>1?"Te faltan "+n+" por atender":n===1?"Te falta 1 por atender":x?"Listo por hoy":"Hoy no tienes pendientes";
  h+='<section class="wk-res" aria-label="Resumen de hoy"><div class="wk-res-t"><span>'+DL[d.getDay()]+" "+d.getDate()+" de "+ML[d.getMonth()]+'</span><strong>'+tit+'</strong></div>'+
    '<div class="wk-res-p"><div class="wk-barra" role="img" aria-label="Llevas '+x+' de '+tot+'"><i style="width:'+(tot?Math.round(x/tot*100):0)+'%"></i></div><span>'+(tot?"Ya atendiste "+x+" de "+tot:"Sin seguimientos programados para hoy")+'</span></div>'+
    '<div class="wk-res-n">'+st(g.nuevos.length,"nuevo","nuevos")+st(g.citas.length,"cita","citas")+st(g.atras.length,"atrasado","atrasados")+st(g.hoy.length,"de hoy","de hoy")+'</div></section>';
  var dev=leads.filter(function(l){return l.asesor===a&&vencido(l)}).length,plazo=(window.RELOJ&&RELOJ.PLAZO)||30;
  if(dev)h+='<div class="wk-aviso"><strong>'+dev+(dev===1?" lead regresó":" leads regresaron")+' a administración</strong> porque no '+(dev===1?"lo":"los")+' contactaste en '+plazo+' minutos hábiles.</div>';
  if(REGN&&(REGN.tot+dev))h+='<div class="wk-aviso s"><strong>'+(REGN.tot+dev)+'</strong> '+((REGN.tot+dev)===1?"lead regresado":"leads regresados")+' por no contactar a tiempo desde el 30 nov · '+(REGN.mes+dev)+' este mes</div>';
  if(g.nuevos.length)h+=grupoHTML("nuevos","Nuevos",g.nuevos.length,"v","Tienes "+plazo+" min para contactarlos",g.nuevos.map(tNuevo).join(""));
  if(g.citas.length)h+=grupoHTML("citas","Citas",g.citas.length,"","",g.citas.map(tCita).join(""));
  if(g.atras.length)h+=grupoHTML("atras","Atrasados",g.atras.length,"r","",limitado("atras",g.atras,function(l){return tSeg(l,"hoy")},"Ver los "+g.atras.length+" atrasados"));
  if(g.hoy.length)h+=grupoHTML("hoy","Para hoy",g.hoy.length,"","",limitado("hoy",g.hoy,function(l){return tSeg(l,"hoy")},"Ver los "+g.hoy.length+" de hoy"));
  if(!n)h+='<div class="wk-vacio">'+ic("check",22)+'<span>'+(x?"Ya no tienes pendientes de hoy.":"No tienes seguimientos para hoy.")+'</span></div>';
  if(g.sin.length){
    h+=grupoHTML("sin","Sin próximo paso",g.sin.length,"r","",
      '<div class="wk-sin"><span><strong>'+g.sin.length+(g.sin.length===1?" lead no tiene":" leads no tienen")+' fecha de seguimiento.</strong> Uno por uno: ponle fecha o ciérralo.</span><button type="button" class="wk-btn v" data-wk="ordenar">Ordenar mi cartera</button></div>'+
      (verMas.sin?g.sin.map(function(l){return tSeg(l,"sin")}).join(""):'<button type="button" class="wk-mas" data-wk="mas" data-v="sin">Ver los '+g.sin.length+'</button>'));
  }
  h+='<p class="wk-pie">Mañana tienes '+g.manana+' · esta semana '+g.semana+'</p>';
  return h;
}

/* ---------- CRM: listas (búsqueda, Más adelante, Perdidos, Para cerrar) ---------- */
function fechaOrden(l){return citaPend(l)?diaTs(l.cita_en):prox(l)}
function filasCartera(){
  var M=mios(),q=buscar.trim().toLowerCase(),qd=q.replace(/\D/g,""),rows;
  if(q)rows=M.filter(function(l){return nombreDe(l).toLowerCase().indexOf(q)>=0||(qd.length>=3&&String(l.telefono||"").replace(/\D/g,"").indexOf(qd)>=0)});
  else if(filtro==="activos")rows=M.filter(activo);
  else if(filtro==="cerrar")rows=M.filter(function(l){return activo(l)&&cadAgotada(l)});
  else rows=M.filter(function(l){return est(l)===filtro});
  rows.sort(ordenPaso);
  return rows;
}
/* primero lo que tiene fecha (lo más viejo arriba) y después lo que no, del más reciente al más antiguo */
function ordenPaso(a,b){
  var cre=function(l){return String(l.asignado_en||l.created_at||l.fecha||"")},x=fechaOrden(a),y=fechaOrden(b);
  if(x&&y)return x.localeCompare(y)||cre(b).localeCompare(cre(a));if(x)return -1;if(y)return 1;return cre(b).localeCompare(cre(a));
}
/* ---------- CRM: tablero por etapas ---------- */
function colLeads(k){return mios().filter(function(l){return est(l)===k}).sort(ordenPaso)}
function iniciales(l){
  var n=String(l.nombre||"").trim();if(!n||n==="Sin nombre")return "";
  var p=n.split(/\s+/).filter(function(x){return /[0-9A-Za-zÀ-ÿ]/.test(x.charAt(0))});
  return ((p[0]||"").charAt(0)+(p[1]||"").charAt(0)).toUpperCase();
}
/* monto corto para las tarjetas: $5.2 M */
function dineroC(n){
  n=Number(n)||0;if(n<1e6)return money(n);
  var m=n/1e6,t=m>=100?m.toFixed(0):m.toFixed(2).replace(/0+$/,"").replace(/\.$/,"");
  return "$"+t+" M";
}
function sinFecha(l){return !prox(l)&&!citaPend(l)}
function chipK(l,k){
  if(k==="venta")return "";
  if(citaPend(l)){var d=diaTs(l.cita_en);return '<span class="wk-due'+(d<hoy()?" r":d===hoy()?" h":"")+'">'+rel(d)+" · "+hora(l.cita_en)+'</span>'}
  var p=prox(l);if(!p)return '<span class="wk-due s">sin fecha</span>';
  return '<span class="wk-due'+(p<hoy()?" r":p===hoy()?" h":"")+'">'+rel(p)+'</span>';
}
function extraK(l,k){
  if(k==="nc"){var n=Math.min(intentos(l),totalCad());return '<span class="wk-kx'+(n>=totalCad()?" r":"")+'">'+n+" de "+totalCad()+'</span>'}
  if((k==="hot"||k==="apartado"||k==="venta")&&Number(l.monto)>0)return '<span class="wk-kx m" title="'+money(l.monto)+'">'+dineroC(l.monto)+'</span>';
  return "";
}
function tarjetaK(l,k){
  var sn=!l.nombre||l.nombre==="Sin nombre",tit=sn&&l.telefono?l.telefono:nombreDe(l);
  return '<button type="button" class="wk-kc" data-wk="abrir" data-id="'+l.id+'" data-l="col:'+k+'"><span class="wk-ini" aria-hidden="true">'+(esc(iniciales(l))||ic("phone",15))+'</span>'+
    '<span class="wk-kt"><span class="wk-kn">'+(l.prioritario?flama(14):"")+'<span>'+esc(tit)+'</span>'+(tipoDe(l)==="Broker"?'<i class="wk-tag">broker</i>':"")+'</span><span class="wk-ks">'+esc(l.proyecto||"Sin proyecto")+'</span></span>'+
    '<span class="wk-kf">'+chipK(l,k)+extraK(l,k)+'</span></button>';
}
function columnaK(e,i){
  var k=e[0],L=colLeads(k),n=L.length,suma=0,tope=verCol[k]?n:CAP_COL,din=k==="hot"||k==="apartado"||k==="venta";
  if(din)L.forEach(function(l){suma+=Number(l.monto)||0});
  var qd=k==="venta"?"Vendido":"Venta esperada",sf=din?0:L.filter(sinFecha).length;
  var pie=suma?'<small title="'+qd+'">'+money(suma)+'</small>':sf?'<small>'+sf+' sin fecha</small>':'<small aria-hidden="true">&nbsp;</small>';
  return '<section class="wk-kcol e'+(i+1)+'" data-col="'+k+'" aria-label="'+e[1]+": "+n+(n===1?" lead":" leads")+(suma?". "+qd+" "+money(suma):sf?". "+sf+" sin fecha":"")+'">'+
    '<header class="wk-kh"><h3>'+e[1]+'</h3><b>'+n+'</b>'+pie+'</header>'+
    '<div class="wk-kl">'+(n?L.slice(0,tope).map(function(l){return tarjetaK(l,k)}).join(""):'<div class="wk-kvac">Sin leads</div>')+
    (n>tope?'<button type="button" class="wk-mas" data-wk="mascol" data-v="'+k+'">Ver los '+n+'</button>':"")+'</div></section>';
}
function otrosHTML(c,q){
  var t=function(k,i,tit,sub){return '<button type="button" class="wk-k2b'+(filtro===k&&!q?" on":"")+'" aria-pressed="'+(filtro===k&&!q)+'" data-wk="filtro" data-v="'+k+'">'+ic(i,20)+'<span>'+tit+'<small>'+sub+'</small></span><b>'+(c[k]||0)+'</b></button>'};
  return '<div class="wk-k2">'+t("futuro","clock","Más adelante","En pausa hasta su fecha")+t("perdido","x","Perdidos","Se pueden reactivar")+'</div>';
}
function tableroHTML(M,c,agot){
  var act=c.activos,h="";
  h+='<section class="wk-crm" aria-label="Etapas"><div class="wk-gh"><div><h2>Etapas</h2></div><span class="wk-gn">'+act+(act===1?" lead activo":" leads activos")+'</span></div>'+
    '<nav class="wk-knav" id="wk-knav" aria-label="Ir a una etapa">'+ETAPAS.map(function(e,i){return '<button type="button" class="wk-kp'+(i===colAct?" on":"")+'" data-wk="ircol" data-v="'+e[0]+'">'+e[1]+'<b>'+(c[e[0]]||0)+'</b></button>'}).join("")+'</nav>'+
    '<div class="wk-kb" id="wk-kb">'+ETAPAS.map(columnaK).join("")+'</div></section>';
  h+=otrosHTML(c,"");
  if(agot)h+='<section class="wk-cerrar"><span><strong>'+agot+(agot===1?" lead ya agotó":" leads ya agotaron")+' sus '+totalCad()+' intentos</strong> sin respuesta. Ciérralos para que tu lista sea la real.</span><button type="button" class="wk-btn r" data-wk="filtro" data-v="cerrar">Revisar y cerrar</button></section>';
  h+='<p class="wk-pie"><button type="button" class="wk-lnk" data-wk="vista" data-v="anterior">Etapas y números (vista anterior)</button></p>';
  return h;
}
/* el tablero se desliza de lado: marca en qué etapa va y permite brincar a otra */
var colAct=0,rafK=0,MOV=window.matchMedia?window.matchMedia("(max-width:699px)"):{matches:false};
/* en qué etapa va el tablero: 0 = la primera; 2.5 = a medio camino entre la tercera y la cuarta */
function posK(kb,cols){
  var n=cols.length,max=kb.scrollWidth-kb.clientWidth,x=kb.scrollLeft;
  if(n<2||max<=1)return 0;
  var paso=cols[1].offsetLeft-cols[0].offsetLeft,ult=(n-2)*paso;
  if(x>=ult||max<=ult)return Math.min(n-1,(n-2)+(max>ult?Math.min(1,(x-ult)/(max-ult)):1));   /* la última no alcanza a pegarse a la orilla izquierda */
  return x/paso;
}
function altoK(){
  var kb=$("wk-kb");if(!kb)return;
  if(!MOV.matches){if(kb.style.height)kb.style.height="";return}
  var cols=kb.querySelectorAll(".wk-kcol");if(!cols.length)return;
  var pos=posK(kb,cols),i=Math.floor(pos),t=pos-i,j=Math.min(cols.length-1,i+1);
  kb.style.height=Math.round(cols[i].offsetHeight+(cols[j].offsetHeight-cols[i].offsetHeight)*t+12)+"px";
}
function alDeslizar(){
  if(rafK)return;
  rafK=requestAnimationFrame(function(){
    rafK=0;var kb=$("wk-kb");if(!kb)return;
    var cols=kb.querySelectorAll(".wk-kcol");if(!cols.length)return;
    altoK();marcarCol(Math.round(posK(kb,cols)));
  });
}
function marcarCol(m){
  colAct=m;var nav=$("wk-knav");if(!nav)return;
  var ps=nav.querySelectorAll(".wk-kp");
  for(var i=0;i<ps.length;i++){var on=i===m;ps[i].classList.toggle("on",on);if(on)ps[i].setAttribute("aria-current","true");else ps[i].removeAttribute("aria-current")}
  var p=ps[m];if(!p)return;
  var izq=p.offsetLeft-12,der=p.offsetLeft+p.offsetWidth+12-nav.clientWidth;
  if(nav.scrollLeft>izq)nav.scrollLeft=Math.max(0,izq);else if(nav.scrollLeft<der)nav.scrollLeft=der;
}
function irCol(k){
  var kb=$("wk-kb"),c=kb&&kb.querySelector('.wk-kcol[data-col="'+k+'"]');if(!c)return;
  var pad=parseFloat(getComputedStyle(kb).paddingLeft)||0,suave=!(window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  try{kb.scrollTo({left:c.offsetLeft-pad,behavior:suave?"smooth":"auto"})}catch(e){kb.scrollLeft=c.offsetLeft-pad}
  for(var i=0;i<ETAPAS.length;i++)if(ETAPAS[i][0]===k)marcarCol(i);
}
function venceHTML(l){
  var e=est(l);
  if(e==="perdido")return '<span class="wk-due">perdido</span>';
  if(e==="venta")return '<span class="wk-due h">venta</span>';
  if(citaPend(l)){var d=diaTs(l.cita_en);return '<span class="wk-due'+(d<hoy()?" r":d===hoy()?" h":"")+'">'+rel(d)+" "+hora(l.cita_en)+'</span>'}
  var p=prox(l);if(!p)return '<span class="wk-due r">sin fecha</span>';
  return '<span class="wk-due'+(p<hoy()?" r":p===hoy()?" h":"")+'">'+rel(p)+'</span>';
}
function filaHTML(l){
  var cerrar=filtro==="cerrar"&&!buscar.trim();
  return '<div class="wk-fila"><button type="button" class="wk-fila-b" data-wk="abrir" data-id="'+l.id+'" data-l="cartera"><span class="wk-fila-t"><span class="wk-nm">'+(l.prioritario?flama():"")+esc(nombreDe(l))+'</span><span class="wk-sub">'+subDe(l)+'</span></span>'+venceHTML(l)+(cerrar?"":'<span class="wk-chev">'+ic("right",16)+'</span>')+'</button>'+(cerrar?'<button type="button" class="wk-btn r ch" data-wk="cerrarlead" data-id="'+l.id+'">Cerrar</button>':"")+'</div>';
}
function carteraHTML(){
  var M=mios(),c={activos:0},q=buscar.trim(),h="";
  M.forEach(function(l){var e=est(l);c[e]=(c[e]||0)+1;if(activo(l))c.activos++});
  var agot=M.filter(function(l){return activo(l)&&cadAgotada(l)}).length;
  if(!q&&filtro==="activos")return tableroHTML(M,c,agot);   /* la vista principal de CRM: el tablero por etapas */
  /* listas: resultados de búsqueda, Más adelante, Perdidos y Para cerrar */
  h+='<div class="wk-lh"><button type="button" class="wk-btn" data-wk="filtro" data-v="activos">'+ic("left",17)+'Etapas</button></div>'+otrosHTML(c,q);
  var rows=filasCartera(),tit=q?"Resultados":filtro==="cerrar"?"Para cerrar":filtro==="perdido"?"Perdidos":NOMBRE[filtro]||"Leads";
  h+='<section class="wk-g"><div class="wk-gh"><div><h2>'+tit+'</h2><span class="wk-chip">'+rows.length+'</span></div><span class="wk-gn">'+(q?"En todos tus leads":filtro==="perdido"?"Los más recientes primero":filtro==="futuro"?"Por fecha para retomar":filtro==="cerrar"?"Sin respuesta tras "+totalCad()+" intentos":"Ordenados por próximo paso")+'</span></div>';
  if(!rows.length)h+='<div class="wk-vacio"><span>'+(q?"Nada con ese nombre o teléfono.":"No hay leads aquí.")+'</span></div>';
  else h+='<div class="wk-filas">'+rows.slice(0,limCartera).map(filaHTML).join("")+'</div>'+(rows.length>limCartera?'<button type="button" class="wk-mas" data-wk="mascartera">Ver más ('+(rows.length-limCartera)+')</button>':"");
  h+='</section><p class="wk-pie"><button type="button" class="wk-lnk" data-wk="vista" data-v="anterior">Etapas y números (vista anterior)</button></p>';
  return h;
}

/* ---------- Ficha ---------- */
function titSeg(s){
  var C=s.canal==="llamada"?"Llamada":s.canal==="whatsapp"?"WhatsApp":"";
  switch(s.resultado){
    case "no_contesto":return (C||"Contacto")+" · No contestó";
    case "hablamos":return (C?C+" · ":"")+"Hablamos";
    case "cita":return (C?C+" · ":"")+"Cita agendada";
    case "no_interesa":return "Lead cerrado";
    case "mas_adelante":return "Más adelante";
    case "cita_hecha":return "Cita realizada";
    case "cita_no":return "La cita no se hizo";
    case "programado":return "Próximo paso";
    case "reactivado":return "Lead reactivado";
    case "etapa":return "Cambio de etapa";
  }
  return "Seguimiento";
}
function detSeg(s){
  var p=[];
  if(s.resultado==="programado"||s.resultado==="mas_adelante"){if(s.proximo_en)p.push((s.resultado==="mas_adelante"?"Retomar el ":"")+fCorta(s.proximo_en));if(s.nota)p.push(s.nota);return p.join(s.resultado==="programado"?": ":" · ")}
  if(s.nota)p.push(s.nota);
  if(s.proximo_en&&s.resultado!=="cita")p.push("Sigue el "+fCorta(s.proximo_en));
  return p.join(" · ");
}
function histHTML(l){
  var H=HIST[l.id];
  if(!H||H.seg===null||H.notas===null||H.acc===null)return '<p class="wk-dim">Cargando historia…</p>';
  var it=[],conSeg={},visto={},pc=l.primer_contacto_en?new Date(l.primer_contacto_en).getTime():0;
  H.seg.forEach(function(s){if(s.canal)conSeg[diaTs(s.creado_en)+"|"+s.canal]=1;it.push({t:s.creado_en,tit:titSeg(s)+(s.asesor&&s.asesor!==l.asesor?" · "+s.asesor:""),det:detSeg(s)})});
  H.notas.forEach(function(n){it.push({t:n.fecha,tit:"Nota"+(n.autor&&n.autor!==l.asesor?" de "+n.autor:""),det:n.texto})});
  H.acc.forEach(function(x){
    if(x.tipo!=="llamada"&&x.tipo!=="whatsapp")return;var k=diaTs(x.creado_en)+"|"+x.tipo;
    if(conSeg[k]||visto[k]||(pc&&Math.abs(new Date(x.creado_en).getTime()-pc)<120000))return;visto[k]=1;
    it.push({t:x.creado_en,tit:x.tipo==="llamada"?"Le llamaste":"Le escribiste por WhatsApp",det:diaTs(x.creado_en)===hoy()?"Falta registrar qué pasó":""});
  });
  if(l.visita&&l.visita_fecha)it.push({t:String(l.visita_fecha).slice(0,10)+"T12:00:00",tit:"Visitó",det:l.visita_lugar||"",dia:true});
  if(pc&&l.asignado_en)it.push({t:l.primer_contacto_en,tit:"Primer contacto por "+(l.primer_contacto_canal==="llamada"?"llamada":"WhatsApp"),det:window.RELOJ?"A los "+RELOJ.dur(RELOJ.minHabiles(l.asignado_en,l.primer_contacto_en))+" de recibirlo":""});
  var lle=l.asignado_en||l.created_at;
  if(lle)it.push({t:lle,tit:l.asignado_en?"Te llegó el lead":"Lead registrado",det:[canalTxt(l),l.proyecto].filter(Boolean).join(" · ")});
  it.sort(function(a,b){return new Date(b.t).getTime()-new Date(a.t).getTime()});
  return '<ol class="wk-tl">'+it.map(function(x,i){return '<li><span class="wk-tl-p" aria-hidden="true"><i'+(i===0?' class="on"':"")+'></i></span><div><span class="wk-tl-c">'+cuando(x.t,x.dia)+'</span><span class="wk-tl-t">'+esc(x.tit)+'</span>'+(x.det?'<span class="wk-tl-d">'+esc(x.det)+'</span>':"")+'</div></li>'}).join("")+'</ol>';
}
function rapidos(id){
  return '<div class="wk-rap" role="group" aria-label="Poner próximo paso">'+[["hoy","Hoy"],["man","Mañana"],["d3","3 días"],["sem","1 semana"]].map(function(x){return '<button type="button" class="wk-cu" data-wk="rapido" data-id="'+id+'" data-v="'+x[0]+'">'+x[1]+'</button>'}).join("")+'<button type="button" class="wk-cu" data-wk="paso" data-id="'+id+'">Fecha</button></div>';
}
function fichaHTML(l){
  var e=est(l),i=ctx.map(String).indexOf(String(l.id)),hay=i>=0&&ctx.length>1,sig=i>=0&&i<ctx.length-1,ant=i>0,p=prox(l),h="";
  var volver=enCRM()?"CRM":"Hoy";
  h+='<nav class="wk-fnav" aria-label="Lista"><button type="button" class="wk-btn wk-solo-cel" data-wk="cerrarficha">'+ic("left",17)+volver+'</button><span class="wk-pos">'+(hay?(i+1)+" de "+ctx.length:"")+'</span><span class="wk-fnav-b">'+
    (hay?'<button type="button" class="wk-btn wk-solo-pc" data-wk="anterior"'+(ant?"":" disabled")+'>'+ic("left",17)+'Anterior</button><button type="button" class="wk-btn" data-wk="siguiente"'+(sig?"":" disabled")+'>Siguiente'+ic("right",17)+'</button>':"")+'</span></nav>';
  h+='<header class="wk-fh"><div class="wk-fh-t"><h1>'+esc(nombreDe(l))+(tipoDe(l)==="Broker"?'<i class="wk-tag">broker</i>':"")+'</h1><span class="wk-fh-b"><button type="button" class="wk-ib'+(l.prioritario?" on":"")+'" data-wk="flama" data-id="'+l.id+'" aria-pressed="'+!!l.prioritario+'" aria-label="'+(l.prioritario?"Quitar marca de importante":"Marcar como importante")+'">'+ic("flame",19)+'</button><button type="button" class="wk-ib" data-wk="editar" data-id="'+l.id+'" aria-label="Editar datos del lead">'+ic("edit",18)+'</button></span></div>'+
    '<span class="wk-sub">'+esc(l.proyecto||"")+" · "+esc(canalTxt(l))+" · llegó "+llego(l)+'</span>'+(l.telefono?'<span class="wk-tel-n">'+esc(l.telefono)+'</span>':'<span class="wk-late">Sin teléfono</span>')+(pendReloj(l)?relojHTML(l):"")+'</header>';
  if(l.telefono)h+='<div class="wk-2">'+btnWA(l,true)+btnTel(l,true)+'</div><button type="button" class="wk-lnk wk-reg" data-wk="qp" data-id="'+l.id+'">Registrar qué pasó sin llamar ni escribir desde aquí</button>';
  else h+='<button type="button" class="wk-btn" data-wk="editar" data-id="'+l.id+'">Agregar teléfono</button>';
  h+='<div id="wk-qp"></div><div class="wk-cols"><div class="wk-lado">';
  /* cita agendada */
  if(e==="cita"){
    if(l.cita_en){var pas=citaPaso(l),dc=diaTs(l.cita_en);
      h+='<section class="wk-caja" aria-label="Cita agendada"><div class="wk-caja-h"><span class="wk-lab">Cita agendada</span><button type="button" class="wk-btn" data-wk="cita" data-id="'+l.id+'">Cambiar</button></div><strong>'+fLarga(dc)+" · "+hora(l.cita_en)+'</strong>'+(l.cita_lugar?'<span>'+esc(l.cita_lugar)+'</span>':"")+
        (pas?'<span class="wk-preg">¿Se hizo la cita?</span><div class="wk-2"><button type="button" class="wk-btn v" data-wk="citasi" data-id="'+l.id+'">'+ic("check",17)+'Sí, registrarla</button><button type="button" class="wk-btn" data-wk="citano" data-id="'+l.id+'">No se hizo</button></div>':"")+'</section>';
    }else h+='<section class="wk-caja" aria-label="Cita agendada"><div class="wk-caja-h"><span class="wk-lab">Cita agendada</span><button type="button" class="wk-btn" data-wk="cita" data-id="'+l.id+'">Poner fecha</button></div><strong class="wk-late">Sin fecha</strong></section>';
  }
  /* próximo paso (un lead nuevo con reloj primero se contacta) */
  if(pendReloj(l)){}
  else if(e==="perdido")h+='<section class="wk-caja g" aria-label="Lead cerrado"><div class="wk-caja-h"><span class="wk-lab">Perdido</span><button type="button" class="wk-btn" data-wk="reactivar" data-id="'+l.id+'">Reactivar</button></div><span>'+esc(l.razon_perdido&&l.razon_perdido!=="false"?l.razon_perdido:"Sin motivo registrado")+'</span></section>';
  else if(e==="venta")h+='<section class="wk-caja" aria-label="Venta"><span class="wk-lab">Venta</span><strong>Lead cerrado en venta</strong></section>';
  else if(p)h+='<section class="wk-caja" aria-label="Próximo paso"><div class="wk-caja-h"><span class="wk-lab">'+(e==="futuro"?"Más adelante · retomar":"Próximo paso")+'</span><button type="button" class="wk-btn" data-wk="paso" data-id="'+l.id+'">Cambiar</button></div><strong'+(p<hoy()?' class="wk-late"':"")+'>'+fLarga(p)+(p<hoy()?" · "+rel(p):"")+'</strong><span>'+esc(pasoTxt(l))+'</span>'+(e==="futuro"?'<button type="button" class="wk-btn wk-izq" data-wk="reactivar" data-id="'+l.id+'">Reactivar ahora</button>':"")+'</section>';
  else if(!(e==="cita"&&l.cita_en))h+='<section class="wk-caja a" aria-label="Próximo paso"><span class="wk-lab">'+(e==="futuro"?"Más adelante":"Próximo paso")+'</span><strong class="wk-late">'+(e==="futuro"?"Sin fecha para retomar":"Sin próximo paso")+'</strong><span>'+esc(pasoTxt(l))+'</span>'+rapidos(l.id)+(e==="futuro"?'<button type="button" class="wk-btn wk-izq" data-wk="reactivar" data-id="'+l.id+'">Reactivar ahora</button>':"")+'</section>';
  /* etapa */
  if(e!=="perdido"){
    var n=e==="futuro"?0:Math.max(1,RANGO[e]||1),tot=ETAPAS.length;
    h+='<section class="wk-blk" aria-label="Etapa"><div class="wk-caja-h"><span class="wk-lab d">Etapa</span><span class="wk-pos">'+(e==="futuro"?"en pausa":n+" de "+tot)+'</span></div><div class="wk-seg" role="img" aria-label="Etapa '+n+' de '+tot+'">'+ETAPAS.map(function(_,j){return '<i'+(j<n?' class="on"':"")+'></i>'}).join("")+'</div>'+
      '<div class="wk-caja-h"><strong class="wk-etn">'+NOMBRE[e]+'</strong>'+(e!=="venta"&&e!=="futuro"?'<button type="button" class="wk-btn" data-wk="etapas" data-id="'+l.id+'">Cambiar etapa</button>':"")+'</div>'+
      ((l.apartado||l.hot||l.venta)?'<div class="wk-mon"><span>Venta esperada <b>'+money(l.monto)+'</b> · Enganche <b>'+money(l.enganche)+'</b></span><button type="button" class="wk-lnk" data-wk="montos" data-id="'+l.id+'">Editar</button></div>':"")+
      (activo(l)?'<div class="wk-2 wk-sep"><button type="button" class="wk-btn" data-wk="qpres" data-id="'+l.id+'" data-v="fut">'+ic("clock",17)+'Más adelante</button><button type="button" class="wk-btn r" data-wk="qpres" data-id="'+l.id+'" data-v="no">'+ic("x",17)+'No le interesa</button></div>':"")+'</section>';
  }
  h+='</div><section class="wk-hist" aria-label="Historia"><h2>Historia</h2><div class="wk-nota"><label for="wk-nota">Agregar una nota</label><div><input type="text" class="wk-inp" id="wk-nota" placeholder="Lo que quedaron, lo que pidió…" autocomplete="off"><button type="button" class="wk-ib v" data-wk="nota" data-id="'+l.id+'" aria-label="Guardar nota">'+ic("send",18)+'</button></div></div><div id="wk-tl">'+histHTML(l)+'</div></section></div>';
  return h;
}

/* ---------- ventana de abajo: ¿Qué pasó?, próximo paso, cita, etapa ---------- */
function fechaDe(h){
  switch(h.cuando){case "hoy":return hoy();case "man":return mas(1);case "d3":return mas(3);case "sem":return mas(7);case "m1":return mas(30);case "m3":return mas(90);case "m6":return mas(180);case "fecha":return h.fecha&&/^\d{4}-\d{2}-\d{2}$/.test(h.fecha)?h.fecha:null}
  return null;
}
function chipsCuando(ops,h){
  var d=fechaDe(h);
  return '<div class="wk-cus" role="group" aria-label="Fecha">'+ops.map(function(x){return '<button type="button" class="wk-cu'+(h.cuando===x[0]?" on":"")+'" aria-pressed="'+(h.cuando===x[0])+'" data-wk="cuando" data-v="'+x[0]+'">'+x[1]+'</button>'}).join("")+'</div>'+
    (h.cuando==="fecha"?'<input type="date" class="wk-inp" data-h="fecha" aria-label="Fecha" min="'+hoy()+'" value="'+esc(h.fecha||"")+'">':"")+
    '<span class="wk-fsel" id="wk-fsel">'+(d?ic("cal",15)+fLarga(d):"")+'</span>';
}
var OPS_SEG=[["man","Mañana"],["d3","3 días"],["sem","1 semana"],["fecha","Fecha"]],OPS_PASO=[["hoy","Hoy"],["man","Mañana"],["d3","3 días"],["sem","1 semana"],["fecha","Fecha"]],OPS_FUT=[["m1","1 mes"],["m3","3 meses"],["m6","6 meses"],["fecha","Fecha"]];
function campoCita(h){
  return '<div class="wk-campo"><span class="wk-h3">¿Cuándo es la cita?</span><div class="wk-cf"><label><span>Día</span><input type="date" class="wk-inp" data-h="cf" value="'+esc(h.cf||"")+'"></label><label><span>Hora</span><input type="time" class="wk-inp" data-h="ch" value="'+esc(h.ch||"")+'"></label></div></div>'+
    '<div class="wk-campo"><label for="wk-cl" class="wk-h3">¿Dónde? <i>(opcional)</i></label><input type="text" class="wk-inp" id="wk-cl" data-h="cl" placeholder="Showroom, oficina, videollamada…" autocomplete="off" value="'+esc(h.cl||"")+'"></div>';
}
function campoNota(h,tit){return '<div class="wk-campo"><label for="wk-hn" class="wk-h3">'+tit+' <i>(opcional)</i></label><input type="text" class="wk-inp" id="wk-hn" data-h="nota" autocomplete="off" value="'+esc(h.nota||"")+'"></div>'}
function haySiguiente(id){var i=ctx.map(String).indexOf(String(id));return abierto!=null&&String(abierto)===String(id)&&i>=0&&i<ctx.length-1}
function hojaHTML(){
  var h=hoja,l=lead(h.id);if(!l)return "";
  var x='<div class="wk-asa" aria-hidden="true"></div>',cerrar='<button type="button" class="wk-ib wk-x" data-wk="cerrarhoja" aria-label="Cerrar">'+ic("x",18)+'</button>';
  var guardar=function(t){return '<div class="wk-acc"><button type="button" class="wk-btn v g" data-wk="guardar">'+t+'</button><button type="button" class="wk-btn f" data-wk="cerrarhoja">'+(h.tipo==="qp"&&h.canal?"Todavía no le "+(h.canal==="llamada"?"llamo":"escribo"):"Cancelar")+'</button></div>'};
  var txtG=haySiguiente(h.id)?"Guardar y pasar al siguiente":"Guardar";
  if(h.tipo==="etapas"){
    var e=est(l);
    return x+'<div class="wk-ht"><span>'+esc(nombreDe(l))+'</span><h2>Cambiar etapa</h2>'+cerrar+'</div><div class="wk-lst" role="group" aria-label="Etapa">'+ETAPAS.map(function(t){return '<button type="button" class="wk-op'+(e===t[0]?" on":"")+'" aria-pressed="'+(e===t[0])+'" data-wk="etapa" data-v="'+t[0]+'"><span>'+t[1]+'</span>'+(e===t[0]?ic("check",18):"")+'</button>'}).join("")+'</div><p class="wk-dim">Visitó registra la cita realizada con evidencia. Apartado pide los montos.</p>';
  }
  if(h.tipo==="paso"){
    return x+'<div class="wk-ht"><span>'+esc(nombreDe(l))+'</span><h2>'+(h.titulo||(est(l)==="futuro"?"¿Cuándo lo retomas?":"Próximo paso"))+'</h2>'+cerrar+'</div><div class="wk-campo"><span class="wk-h3">¿Cuándo le das seguimiento?</span>'+chipsCuando(est(l)==="futuro"?OPS_FUT:OPS_PASO,h)+'</div>'+campoNota(h,"¿Qué sigue?")+guardar(txtG);
  }
  if(h.tipo==="cita"){
    return x+'<div class="wk-ht"><span>'+esc(nombreDe(l))+'</span><h2>Cita agendada</h2>'+cerrar+'</div>'+campoCita(h)+guardar(txtG);
  }
  /* ¿Qué pasó? */
  var ctxo=h.noCita?'La cita no se hizo':h.canal==="llamada"?ic("phone",15)+'Le llamaste a '+esc(nombreDe(l)):h.canal==="whatsapp"?ic("chat",15)+'Le escribiste a '+esc(nombreDe(l)):esc(nombreDe(l));
  var c=cadencia(l,h.canal),op=function(k,t,i,nota,ancho){return '<button type="button" class="wk-op'+(h.res===k?" on":"")+(ancho?" w":"")+'" aria-pressed="'+(h.res===k)+'" data-wk="res" data-v="'+k+'">'+ic(i,18)+'<span>'+t+(nota?'<small>'+nota+'</small>':"")+'</span></button>'};
  x+='<div class="wk-ht"><span>'+ctxo+'</span><h2>'+(h.noCita?"¿Qué sigue?":"¿Qué pasó?")+'</h2>'+cerrar+'</div><div class="wk-ops" role="group" aria-label="Resultado">'+
    (h.noCita?op("cita","Reagendar","cal")+op("hab","Darle seguimiento","chat")+op("no","No le interesa","x")+op("fut","Más adelante","clock")
      :op("nc","No contestó","missed",c.k?"Intento "+c.intento+" de "+totalCad():"")+op("hab","Hablamos","chat")+op("cita","Agendó cita","cal")+op("no","No le interesa","x")+op("fut","Más adelante","clock","Se retoma en la fecha que elijas",true))+'</div>';
  if(h.res==="nc"){
    if(c.agotada)x+='<div class="wk-campo"><span class="wk-h3">Con este ya son los '+totalCad()+' intentos sin respuesta</span><div class="wk-cus"><button type="button" class="wk-cu'+(h.cerrar!==false?" on":"")+'" aria-pressed="'+(h.cerrar!==false)+'" data-wk="agotada" data-v="1">Cerrar el lead</button><button type="button" class="wk-cu'+(h.cerrar===false?" on":"")+'" aria-pressed="'+(h.cerrar===false)+'" data-wk="agotada" data-v="0">Seguir intentando</button></div></div>';
    if(!c.agotada||h.cerrar===false)x+='<div class="wk-campo"><span class="wk-h3">¿Cuándo lo intentas otra vez?</span>'+chipsCuando(OPS_SEG,h)+'</div>';
  }
  else if(h.res==="hab")x+='<div class="wk-campo"><span class="wk-h3">¿Cuándo le das seguimiento?</span>'+chipsCuando(OPS_SEG,h)+'</div>'+campoNota(h,"¿Qué sigue?");
  else if(h.res==="cita")x+=campoCita(h);
  else if(h.res==="no")x+='<div class="wk-campo"><span class="wk-h3">¿Por qué?</span><div class="wk-cus m">'+MOTIVOS.map(function(m){return '<button type="button" class="wk-cu'+(h.motivo===m?" on":"")+'" aria-pressed="'+(h.motivo===m)+'" data-wk="motivo" data-v="'+esc(m)+'">'+esc(m)+'</button>'}).join("")+'</div><label for="wk-ho" class="wk-vh">Otro motivo</label><input type="text" class="wk-inp" id="wk-ho" data-h="otro" placeholder="Otro motivo…" autocomplete="off" value="'+esc(h.otro||"")+'"></div>';
  else if(h.res==="fut")x+='<div class="wk-campo"><span class="wk-h3">¿Cuándo lo retomas?</span>'+chipsCuando(OPS_FUT,h)+'</div>'+campoNota(h,"¿Por qué o qué sigue?");
  if(h.res)x+=guardar(h.res==="no"||(h.res==="nc"&&c.agotada&&h.cerrar!==false)?(haySiguiente(h.id)?"Cerrar y pasar al siguiente":"Cerrar el lead"):txtG);
  else if(h.canal)x+='<div class="wk-acc"><button type="button" class="wk-btn f" data-wk="cerrarhoja">Todavía no le '+(h.canal==="llamada"?"llamo":"escribo")+'</button></div>';
  return x;
}
function abrirHoja(h){
  hoja=h;var l=lead(h.id);
  if(h.tipo==="paso"&&l&&!h.cuando){var p=prox(l);if(p&&p>=hoy()){h.cuando="fecha";h.fecha=p}else h.cuando=est(l)==="futuro"?"m1":"man";if(h.nota==null)h.nota=l.proximo_nota||""}
  if((h.tipo==="cita"||h.res==="cita")&&l)prepCita(h,l);
  pintarHoja();
}
function prepCita(h,l){
  if(h.cf)return;
  if(l.cita_en&&!citaPaso(l)){h.cf=diaTs(l.cita_en);h.ch=hora24(l.cita_en);h.cl=l.cita_lugar||""}
  else{h.cf=mas(1);h.ch="11:00";h.cl=h.cl||""}
}
function cerrarHoja(){
  if(hoja&&hoja.tipo==="qp"&&hoja.canal)try{localStorage.removeItem(QP_KEY)}catch(e){}
  hoja=null;pintarHoja();
}
function abrirQP(id,canal,res){
  var l=lead(id);if(!l)return;
  if(PC.matches&&String(abierto)!==String(id))abrir(id,vista==="cartera"?"cartera":"hoy");
  var h={tipo:"qp",id:l.id,canal:canal||null,res:null,cuando:null};
  if(canal)try{localStorage.setItem(QP_KEY,JSON.stringify({id:l.id,canal:canal,t:Date.now()}))}catch(e){}
  hoja=h;if(res)elegirRes(res,true);else pintarHoja();
}
function elegirRes(k,pintarYa){
  var h=hoja,l=lead(h.id);if(!h||!l)return;h.res=k;
  if(k==="nc"){h.cuando=intentos(l)<3?"man":"d3";h.cerrar=undefined}
  else if(k==="hab"){if(!h.cuando||h.cuando.charAt(0)==="m"&&h.cuando!=="man")h.cuando="d3"}
  else if(k==="fut")h.cuando="m1";
  else if(k==="cita")prepCita(h,l);
  pintarHoja();
}
function pintarHoja(){
  var el=$("wk-hoja"),velo=$("wk-velo"),inl=$("wk-qp");if(!el)return;
  var enFicha=!!hoja&&hoja.tipo==="qp"&&PC.matches&&abierto!=null&&String(abierto)===String(hoja.id)&&!!inl;
  if(inl)inl.innerHTML=enFicha?'<section class="wk-hoja-in" aria-label="¿Qué pasó?">'+hojaHTML()+'</section>':"";
  var flot=!!hoja&&!enFicha,estaba=el.classList.contains("on");
  el.innerHTML=flot?hojaHTML():"";el.classList.toggle("on",flot);
  velo.classList.toggle("on",!!hoja);velo.classList.toggle("wk-inl",!flot);
  bloqueo();
  if(flot&&!estaba){el.scrollTop=0;try{el.focus({preventScroll:true})}catch(e){}}   /* al abrirse, el foco entra a la ventana */
}
function bloqueo(){
  document.body.classList.toggle("wk-lock",!!(hoja&&$("wk-hoja").classList.contains("on"))||(!PC.matches&&abierto!=null&&vista!=="anterior"));
  var panel=ON&&PC.matches&&vista==="cartera"&&abierto!=null,fv=$("wk-fvelo");   /* en computadora, la ficha de CRM es un panel lateral */
  if(fv)fv.classList.toggle("on",panel);
}

/* ---------- guardar ---------- */
var ocupado=false;
/* un guardado a la vez: un doble toque no registra dos veces */
function unaVez(fn){
  if(ocupado)return;ocupado=true;
  Promise.resolve().then(fn).catch(function(e){try{toast("No se guardó: "+((e&&e.message)||e),true)}catch(_){}}).then(function(){ocupado=false});
}
function txt(v){v=String(v==null?"":v).trim();return v||null}
function falta(m){toast(m,true);return false}
function registrar(l,seg){
  var row={lead_id:l.id,asesor:quien(),canal:seg.canal||null,resultado:seg.resultado,nota:seg.nota||null,proximo_en:seg.proximo_en||null};
  if(cuenta(l))HECHOS[String(l.id)]=2;
  return Promise.resolve(sb.from("lead_seguimientos").insert(row).select().single()).then(function(r){
    if(!r||r.error){toast("No se guardó en la historia: "+((r&&r.error&&r.error.message)||"error"),true);return}
    if(HIST[l.id]&&HIST[l.id].seg){HIST[l.id].seg.unshift(r.data);pintarHist(l.id)}
  }).catch(function(){});
}
/* guarda el lead y después su renglón de historia ("antes" va primero: p. ej. "La cita no se hizo") */
async function guardar(l,f,seg,antes){
  try{await patch(l.id,f)}catch(e){toast(/proximo_|cita_|atendido_/.test(e.message||"")?"Falta correr sql/leads_seguimiento.sql en Supabase":"No se guardó: "+(e.message||e),true);return false}
  if(antes)registrar(l,antes).then(function(){if(seg)registrar(l,seg)});
  else if(seg)registrar(l,seg);
  return true;
}
/* cita agendada: si el lead ya visitó (o va más adelante) se queda en su etapa y la cita va como próximo paso */
function camposCita(l,h,f,seg){
  if(!h.cf||!h.ch)return falta("Pon el día y la hora de la cita");
  var ts=new Date(h.cf+"T"+h.ch+":00");if(isNaN(ts.getTime()))return falta("Revisa el día y la hora de la cita");
  var lugar=txt(h.cl),l2=Object.assign({},l,f);
  if(RANGO[est(l2)]>RANGO.cita){f.proximo_en=h.cf;f.proximo_nota="Cita "+hora(ts)+(lugar?" · "+lugar:"")}
  else{Object.assign(f,flagsPara(l2,"cita"));f.cita_en=ts.toISOString();f.cita_lugar=lugar;f.proximo_en=null;f.proximo_nota=null}
  seg.nota="Cita: "+fCorta(h.cf)+", "+hora(ts)+(lugar?" · "+lugar:"");seg.proximo_en=h.cf;
  return true;
}
async function guardarHoja(){
  var h=hoja,l=h&&lead(h.id);if(!l){cerrarHoja();return}
  var now=new Date().toISOString(),f={},seg={canal:h.canal||null,resultado:"",nota:null,proximo_en:null},msg="Guardado",contacto=false,d;
  var antes=h.noCita?{resultado:"cita_no"}:null;
  if(h.tipo==="paso"){
    d=fechaDe(h);if(!d)return falta("Elige la fecha");
    f.proximo_en=d;f.proximo_nota=txt(h.nota);seg.resultado="programado";seg.nota=f.proximo_nota;seg.proximo_en=d;
  }else if(h.tipo==="cita"){
    seg.resultado="cita";
    if(!camposCita(l,h,f,seg))return;
  }else{
    if(!h.res)return;contacto=true;
    if(h.res==="nc"){
      var c=cadencia(l,h.canal);seg.resultado="no_contesto";
      if(c.k){f[c.k]=c.n;f.ultimo_intento=now;seg.nota="Intento "+c.intento+" de "+totalCad()}
      if(c.agotada&&h.cerrar!==false){
        Object.assign(f,flagsPara(l,"perdido"));f.razon_perdido="No contestó tras "+CAD.intentos_llamada+" llamadas y "+CAD.intentos_mensaje+" mensajes";f.proximo_en=null;f.proximo_nota=null;
        seg.resultado="no_interesa";seg.nota=f.razon_perdido;msg="Lead cerrado";
      }else{d=fechaDe(h);if(!d)return falta("Elige cuándo lo intentas otra vez");f.proximo_en=d;if(c.k)f.proximo_nota=null;seg.proximo_en=d}
    }else if(h.res==="hab"){
      d=fechaDe(h);if(!d)return falta("Elige cuándo le das seguimiento");seg.resultado="hablamos";
      if(l.futuro||l.perdido)Object.assign(f,reactivar(l));
      var e2=est(Object.assign({},l,f));
      if(e2==="nc"){f.nc=false;f.seguimiento=true}
      else if(h.noCita&&e2==="cita"){Object.assign(f,flagsPara(Object.assign({},l,f),"seguimiento"));f.cita_en=null;f.cita_lugar=null}
      f.proximo_en=d;f.proximo_nota=txt(h.nota);seg.proximo_en=d;seg.nota=f.proximo_nota;
    }else if(h.res==="cita"){
      seg.resultado="cita";if(l.futuro||l.perdido)Object.assign(f,reactivar(l));
      if(!camposCita(l,h,f,seg))return;
    }else if(h.res==="no"){
      var r=txt(h.otro)||h.motivo;if(!r)return falta("Elige o escribe el motivo");
      seg.resultado="no_interesa";seg.nota=r;Object.assign(f,flagsPara(l,"perdido"));f.razon_perdido=r;f.proximo_en=null;f.proximo_nota=null;msg="Lead cerrado";
    }else if(h.res==="fut"){
      d=fechaDe(h);if(!d)return falta("Elige cuándo lo retomas");
      seg.resultado="mas_adelante";Object.assign(f,flagsPara(l,"futuro"));f.proximo_en=d;f.proximo_nota=txt(h.nota);seg.proximo_en=d;seg.nota=f.proximo_nota;msg="Guardado para más adelante";
    }
  }
  if(contacto&&cuenta(l))f.atendido_en=now;
  var b=document.querySelector("[data-wk=guardar]");if(b)b.disabled=true;
  if(!(await guardar(l,f,seg,antes))){if(b)b.disabled=false;return}
  var sig=haySiguiente(l.id);
  try{localStorage.removeItem(QP_KEY)}catch(e){}
  hoja=null;toast(msg);
  if(sig)mover(1);else{pintar();pintarHoja()}
}
async function pasoRapido(id,k){
  var l=lead(id);if(!l)return;var d=fechaDe({cuando:k});if(!d)return;
  if(!(await guardar(l,{proximo_en:d},{resultado:"programado",proximo_en:d,nota:l.proximo_nota||null})))return;
  toast("Próximo paso: "+fCorta(d));
  if(ctxNombre==="sin"&&haySiguiente(id))mover(1);else pintar();
}
async function cerrarLead(id){
  var l=lead(id);if(!l)return;
  if(!(await ask("¿Cerrar a "+nombreDe(l)+" como perdido por no contestar?","Cerrar lead")))return;
  var f=flagsPara(l,"perdido");f.razon_perdido="No contestó tras "+CAD.intentos_llamada+" llamadas y "+CAD.intentos_mensaje+" mensajes";f.proximo_en=null;f.proximo_nota=null;
  if(await guardar(l,f,{resultado:"no_interesa",nota:f.razon_perdido})){toast("Lead cerrado");pintar()}
}
async function reactivarLead(id){
  var l=lead(id);if(!l)return;var f=reactivar(l);
  if(!(await guardar(l,f,{resultado:"reactivado"})))return;
  pintar();abrirHoja({tipo:"paso",id:l.id,titulo:"¿Cuándo le das seguimiento?"});
}
async function ponerEtapa(k){
  var h=hoja,l=h&&lead(h.id);if(!l)return;var antes=est(l);hoja=null;pintarHoja();
  if(k===antes)return;
  if(k==="cita"){abrirHoja({tipo:"cita",id:l.id});return}
  await toggleFlag(l.id,k,true);   /* reglas de siempre: Visitó registra la cita con evidencia, Apartado pide montos */
  l=lead(l.id);if(l&&est(l)!==antes&&k!=="visita")registrar(l,{resultado:"etapa",nota:NOMBRE[est(l)]});
  pintar();
}
function citaSi(id){
  var l=lead(id);if(!l||!window.CITAS)return;
  CITAS.registrar({asesor:l.asesor,lead:l,visita:true,admin:false,onSaved:function(c,lp){
    var x=lead(id);if(!x)return;if(lp)Object.assign(x,lp);
    registrar(x,{resultado:"cita_hecha",nota:(c&&(c.lugar||c.proyecto))||null});
    if(cuenta(x))Promise.resolve(patch(x.id,{atendido_en:new Date().toISOString()})).catch(function(){});
    pintar();abrirHoja({tipo:"paso",id:x.id,titulo:"¿Qué sigue después de la cita?"});
  }});
}
async function agregarNota(id){
  var l=lead(id),ta=$("wk-nota"),t=txt(ta&&ta.value);if(!l||!t)return;
  var row={lead_id:l.id,autor:quien(),texto:t,fecha:new Date().toISOString()};
  var r=await sb.from("lead_notas").insert(row).select().single();
  if(r.error){toast("No se guardó: "+r.error.message,true);return}
  try{NOTAS.unshift(r.data)}catch(e){}
  if(window.SCORE)SCORE.log(l.id,"comentario",l.asesor);
  if(HIST[l.id]&&HIST[l.id].notas)HIST[l.id].notas.unshift(r.data);
  ta.value="";pintarFicha(true);toast("Nota guardada");
}
async function flamaClic(id){
  var l=lead(id);if(!l)return;
  try{await patch(l.id,{prioritario:!l.prioritario});pintar()}catch(e){toast("No se guardó: "+(e.message||e),true)}
}

/* ---------- navegación ---------- */
function enCRM(){var c=String(ctxNombre||"");return c==="cartera"||c.indexOf("col:")===0}
function listaIds(n){
  var g;
  if(n==="sin"){g=grupos();return g.sin.map(function(l){return l.id})}
  if(n==="cartera")return filasCartera().map(function(l){return l.id});
  if(String(n).indexOf("col:")===0)return colLeads(String(n).slice(4)).map(function(l){return l.id});   /* una etapa del tablero */
  g=grupos();return idsHoy(g);
}
function abrir(id,lista){
  var l=lead(id);if(!l)return;
  var ids=listaIds(lista||"hoy");if(ids.map(String).indexOf(String(id))<0)ids=[l.id];
  ctx=ids;ctxNombre=lista||"hoy";abierto=l.id;
  if(hoja&&String(hoja.id)!==String(id)&&!(hoja.tipo==="qp"&&hoja.canal))hoja=null;
  cargarHist(l.id);pintarFicha(true);pintarHoja();marcar();
  var f=$("wk-ficha");if(f&&!PC.matches)f.scrollTop=0;
}
function mover(d){
  var i=ctx.map(String).indexOf(String(abierto))+d;
  while(i>=0&&i<ctx.length&&!lead(ctx[i]))i+=d;
  if(i<0||i>=ctx.length){if(!PC.matches)cerrarFicha();else{pintar();pintarHoja()}return}
  var l=lead(ctx[i]);abierto=l.id;if(hoja&&String(hoja.id)!==String(abierto))hoja=null;
  cargarHist(l.id);pintarLista();pintarFicha(true);pintarHoja();marcar();visible();
  var f=$("wk-ficha");if(f)f.scrollTop=0;
}
/* el lead abierto se alcanza a ver en la lista: abre su grupo si estaba recortado y lo acerca */
function visible(){
  if(abierto==null||!PC.matches)return;
  var sel='#wk-lista [data-wk="abrir"][data-id="'+abierto+'"]',b=document.querySelector(sel);
  if(!b&&vista==="hoy"){
    var g=grupos(),en=function(a){return a.some(function(l){return String(l.id)===String(abierto)})},k=en(g.atras)?"atras":en(g.hoy)?"hoy":en(g.sin)?"sin":null;
    if(k&&!verMas[k]){verMas[k]=true;pintarLista();b=document.querySelector(sel)}
  }
  if(!b&&vista==="cartera"&&String(ctxNombre).indexOf("col:")===0){var kc=String(ctxNombre).slice(4);if(!verCol[kc]){verCol[kc]=true;pintarLista();b=document.querySelector(sel)}}
  var c=b&&(b.closest(".wk-card,.wk-fila")||b);
  if(c&&c.scrollIntoView)try{c.scrollIntoView({block:"nearest",inline:"nearest"})}catch(e){}
}
function cerrarFicha(){abierto=null;if(hoja&&!(hoja.tipo==="qp"&&hoja.canal))hoja=null;pintar();pintarHoja()}
function marcar(){
  var act=document.querySelectorAll("#wk-lista .wk-card.sel,#wk-lista .wk-fila.sel,#wk-lista .wk-kc.sel");for(var i=0;i<act.length;i++)act[i].classList.remove("sel");
  if(abierto==null)return;var b=document.querySelector('#wk-lista [data-wk="abrir"][data-id="'+abierto+'"]');
  if(b){var c=b.closest(".wk-card,.wk-fila")||b;c.classList.add("sel")}
}

/* ---------- pintar ---------- */
function tabs(){
  var g=grupos(),M=mios(),nh=$("wk-nh"),nc=$("wk-nc");
  if(nh)nh.textContent=g.nuevos.length+g.citas.length+g.atras.length+g.hoy.length;
  if(nc)nc.textContent=M.filter(activo).length;
  var t=document.querySelectorAll(".wk-tab");for(var i=0;i<t.length;i++){var on=t[i].getAttribute("data-v")===vista;t[i].classList.toggle("on",on);if(on)t[i].setAttribute("aria-current","page");else t[i].removeAttribute("aria-current")}
  var w=$("wk");if(w)w.setAttribute("data-vista",vista);
}
function pintarLista(){
  var el=$("wk-lista");if(!el||!ON||!yo()||vista==="anterior")return;
  var html=vista==="cartera"?carteraHTML():hoyHTML();
  if(el._wk!==html){   /* si nada cambió no se toca la pantalla: no se pierde el lugar ni lo que se está tocando */
    var kb=$("wk-kb"),sx=kb?kb.scrollLeft:0;
    el.innerHTML=html;el._wk=html;
    kb=$("wk-kb");
    if(kb){if(sx)kb.scrollLeft=sx;kb.addEventListener("scroll",alDeslizar,{passive:true});marcarCol(colAct);altoK()}
  }
  var sc=$("wk-score");if(sc){if(window.SCORE&&vista==="hoy")SCORE.pintar(sc,yo());else sc.hidden=true}
  var pu=$("wk-push");if(pu)pu.style.display=vista==="hoy"?"":"none";
  tabs();marcar();
}
/* ¿está escribiendo en la ficha o en la ventana? (un repintado le quitaría el teclado) */
function enCampo(){
  var a=document.activeElement,f=$("wk-ficha"),h=$("wk-hoja");
  return !!(a&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)&&((f&&f.contains(a))||(h&&h.contains(a))));
}
function pintarHist(id){
  var t=$("wk-tl"),l=lead(id);
  if(t&&l&&abierto!=null&&String(abierto)===String(id))t.innerHTML=histHTML(l);
}
function pintarFicha(forzar){
  var el=$("wk-ficha");if(!el)return;
  var l=abierto!=null?lead(abierto):null;
  if(!l){abierto=null;el.classList.remove("on");el.innerHTML=PC.matches?'<div class="wk-fvacia">Elige un lead de la lista para trabajarlo aquí.</div>':"";bloqueo();return}
  if(!forzar&&enCampo())return;   /* no interrumpir lo que se está escribiendo: se repinta con la siguiente acción */
  var nota=$("wk-nota"),borr=nota?nota.value:"";
  el.classList.add("on");el.innerHTML='<div class="wk-fin">'+fichaHTML(l)+'</div>';
  if(borr&&!forzar){var n2=$("wk-nota");if(n2)n2.value=borr}
  pintarHoja();
}
function pintar(){
  if(!ON||!yo()||vista==="anterior")return;
  barra();
  if(Date.now()-tHechos>120000)cargarHechos();
  if(Date.now()-tReg>300000)cargarReg();
  pintarLista();
  if(abierto!=null&&!lead(abierto))abierto=null;
  if(PC.matches&&abierto==null&&vista==="hoy"){var ids=listaIds("hoy");if(!ids.length)ids=listaIds("sin");if(ids.length){ctx=ids;ctxNombre=listaIds("hoy").length?"hoy":"sin";abierto=ids[0];cargarHist(abierto);marcar()}}
  pintarFicha();
}
function barra(){
  var tb=document.querySelector(".topbar");if(!tb)return;
  var hl=tb.querySelector(".home-link"),grp=tb.querySelector(".auth-grp"),br=tb.querySelector(".brand");
  if(!hl)return;
  if(ON&&yo()&&vista!=="anterior"){if(grp&&hl.parentNode!==grp)grp.appendChild(hl)}
  else if(br&&hl.parentNode!==br)br.appendChild(hl);
}
function aplicar(){
  var act=ON&&!!yo(),w=$("wk"),ase=$("ase"),ant=$("wk-ant"),nuevo=act&&vista!=="anterior";
  document.body.classList.toggle("wk-on",nuevo);
  document.body.classList.toggle("wk-vc",nuevo&&!!(window.AUTH&&window.AUTH.viendoComo));   /* "Ver como": deja libre la barra flotante de abajo */
  if(w)w.classList.toggle("on",nuevo);
  if(ant)ant.hidden=!(act&&vista==="anterior");
  if(act&&ase)ase.classList.toggle("on",vista==="anterior");
  barra();bloqueo();
  if(nuevo){
    if(!pushOk&&window.PUSH){pushOk=true;setTimeout(function(){try{PUSH.montar("wk-push")}catch(e){}},0)}
    pintar();
  }
}
function irVista(v){
  if(v===vista)return;
  if(v==="anterior"){vista=v;abierto=null;hoja=null;pintarHoja();aplicar();if(_render)_render();window.scrollTo(0,0);return}
  vista=v;buscar="";var q=$("wk-q");if(q)q.value="";
  abierto=null;limCartera=LIM_CARTERA;aplicar();window.scrollTo(0,0);
}

/* ---------- eventos ---------- */
function alClic(ev){
  var el=ev.target&&ev.target.closest?ev.target.closest("[data-wk]"):null;if(!el||!ON)return;
  var a=el.getAttribute("data-wk"),id=el.getAttribute("data-id"),v=el.getAttribute("data-v");
  if(id!=null&&!lead(id)){pintar();return}   /* el lead ya no está (se reasignó o se borró) */
  switch(a){
    case "vista":irVista(v);break;
    case "nuevo":editLead(null,true);break;
    case "abrir":abrir(id,el.getAttribute("data-l"));break;
    case "wa":case "tel":
      try{if(window.RELOJ)RELOJ.contacto(null,id,a==="wa"?"whatsapp":"llamada")}catch(e){}
      if(!(window.AUTH&&window.AUTH.viendoComo))abrirQP(id,a==="wa"?"whatsapp":"llamada");
      break;
    case "qp":abrirQP(id,null);break;
    case "qpres":abrirQP(id,null,v);break;
    case "res":elegirRes(v);break;
    case "cuando":if(hoja){hoja.cuando=v;if(v==="fecha"&&!hoja.fecha)hoja.fecha=mas(1);pintarHoja()}break;
    case "motivo":if(hoja){hoja.motivo=hoja.motivo===v?null:v;pintarHoja()}break;
    case "agotada":if(hoja){hoja.cerrar=v==="1";pintarHoja()}break;
    case "guardar":unaVez(guardarHoja);break;
    case "cerrarhoja":cerrarHoja();break;
    case "mas":verMas[v]=true;pintarLista();break;
    case "mascartera":limCartera+=LIM_CARTERA;pintarLista();break;
    case "mascol":verCol[v]=true;pintarLista();break;
    case "ircol":irCol(v);break;
    case "ordenar":var s=listaIds("sin");if(s.length)abrir(s[0],"sin");break;
    case "filtro":filtro=(filtro===v&&v!=="activos"&&!buscar.trim())?"activos":v;buscar="";var q=$("wk-q");if(q)q.value="";limCartera=LIM_CARTERA;if(PC.matches)abierto=null;pintar();window.scrollTo(0,0);break;
    case "cerrarlead":unaVez(function(){return cerrarLead(id)});break;
    case "cerrarficha":cerrarFicha();break;
    case "siguiente":mover(1);break;
    case "anterior":mover(-1);break;
    case "flama":unaVez(function(){return flamaClic(id)});break;
    case "editar":editLead(lead(id).id);break;
    case "montos":editMontos(lead(id).id);break;
    case "paso":abrirHoja({tipo:"paso",id:lead(id).id});break;
    case "rapido":unaVez(function(){return pasoRapido(id,v)});break;
    case "cita":abrirHoja({tipo:"cita",id:lead(id).id});break;
    case "citasi":citaSi(id);break;
    case "citano":hoja={tipo:"qp",id:lead(id).id,canal:null,res:null,cuando:null,noCita:true};if(PC.matches&&String(abierto)!==String(id))abrir(id,"hoy");else pintarHoja();break;
    case "etapas":abrirHoja({tipo:"etapas",id:lead(id).id});break;
    case "etapa":unaVez(function(){return ponerEtapa(v)});break;
    case "reactivar":unaVez(function(){return reactivarLead(id)});break;
    case "nota":unaVez(function(){return agregarNota(id)});break;
  }
}
function alEscribir(ev){
  var t=ev.target;if(!t||!ON)return;
  if(t.id==="wk-q"){buscar=t.value;vista="cartera";limCartera=LIM_CARTERA;if(PC.matches)abierto=null;pintar();return}
  var k=t.getAttribute&&t.getAttribute("data-h");if(!k||!hoja)return;
  hoja[k]=t.value;
  if(k==="fecha"){var s=$("wk-fsel"),d=fechaDe(hoja);if(s)s.innerHTML=d?ic("cal",15)+fLarga(d):""}
}
function alTecla(ev){
  if(!ON)return;
  var t=ev.target;
  if(ev.key==="Enter"&&t&&t.id==="wk-nota"){ev.preventDefault();if(abierto!=null)unaVez(function(){return agregarNota(abierto)});return}
  if(ev.key==="Enter"&&hoja&&t&&t.getAttribute&&t.getAttribute("data-h")&&t.type==="text"){ev.preventDefault();unaVez(guardarHoja);return}   /* Enter en la nota de la ventana = Guardar */
  if(ev.key!=="Escape"||document.querySelector(".modal.on,.ctm-scrim"))return;
  if(hoja)cerrarHoja();else if(abierto!=null&&(!PC.matches||vista==="cartera"))cerrarFicha();
}

/* ---------- montaje ---------- */
function montar(){
  if($("wk"))return;
  var w=document.querySelector(".wrap");if(!w)return;
  var s=document.createElement("section");s.className="view";s.id="wk";
  s.innerHTML='<div class="wk-in"><div class="wk-bar"><h1 class="wk-h1">Mis leads</h1>'+
    '<nav class="wk-tabs" aria-label="Vistas"><button type="button" class="wk-tab" data-wk="vista" data-v="hoy">Hoy<span id="wk-nh">0</span></button><button type="button" class="wk-tab" data-wk="vista" data-v="cartera">CRM<span id="wk-nc">0</span></button></nav>'+
    '<label class="wk-busca"><span class="wk-vh">Buscar nombre o teléfono</span>'+ic("search",18)+'<input type="search" id="wk-q" placeholder="Buscar nombre o teléfono" autocomplete="off"></label>'+
    '<button type="button" class="wk-btn wk-add" data-wk="nuevo">'+ic("plus",17)+'Lead propio</button></div>'+
    '<div class="wk-cuerpo"><div class="wk-col"><div id="wk-push" hidden></div><div id="wk-lista"></div><div id="wk-score" hidden></div></div><div class="wk-ficha" id="wk-ficha"></div></div></div>';
  w.appendChild(s);
  var ant=document.createElement("div");ant.id="wk-ant";ant.className="wk-ant";ant.hidden=true;
  ant.innerHTML='<button type="button" class="wk-btn" data-wk="vista" data-v="hoy">'+ic("left",17)+'Volver a mi espacio de trabajo</button>';
  w.insertBefore(ant,w.firstChild);
  var v=document.createElement("div");v.id="wk-velo";v.className="wk-velo scrim";document.body.appendChild(v);
  var h=document.createElement("div");h.id="wk-hoja";h.className="wk-hoja";h.setAttribute("role","dialog");h.setAttribute("aria-modal","true");h.setAttribute("tabindex","-1");h.setAttribute("aria-label","Registrar seguimiento");document.body.appendChild(h);
  v.addEventListener("click",function(){cerrarHoja()});
  var fv=document.createElement("div");fv.id="wk-fvelo";fv.className="wk-fvelo scrim";document.body.appendChild(fv);
  fv.addEventListener("click",function(){cerrarFicha()});
  document.addEventListener("click",alClic);
  document.addEventListener("input",alEscribir);
  document.addEventListener("change",alEscribir);
  document.addEventListener("keydown",alTecla);
  if(PC.addEventListener)PC.addEventListener("change",function(){if(ON){pintar();pintarHoja()}});
  if(MOV.addEventListener)MOV.addEventListener("change",function(){if(ON)pintarLista()});
  window.addEventListener("resize",function(){if(ON&&vista==="cartera")altoK()});
}
function pendienteQP(){
  try{
    var x=JSON.parse(localStorage.getItem(QP_KEY)||"null");if(!x)return;
    var l=lead(x.id);if(!l||l.asesor!==yo()||Date.now()-x.t>QP_HORAS*36e5||!activo(l)){localStorage.removeItem(QP_KEY);return}
    if(!hoja){hoja={tipo:"qp",id:l.id,canal:x.canal,res:null,cuando:null};if(PC.matches)abrir(l.id,"hoy");else pintarHoja()}
  }catch(e){}
}
/* Con el espacio de trabajo encendido se leen todos los leads y notas (no solo los 1,000 más recientes): la cartera de cada asesor tiene que salir completa. */
function leerTodo(){
  try{LEER_TODO=true}catch(e){return}
  if(leads.length<1000&&NOTAS.length<1000)return;   /* ya estaba completo, o la primera lectura sigue en camino y ya va a traer todo */
  var m=MUT;
  Promise.all([todas("leads",[["fecha",false],["created_at",false],["id",true]]),loadNotas()]).then(function(r){
    if(!r[0]||r[0].error||!r[0].data||m!==MUT)return;   /* si se guardó algo mientras tanto, el refresco de cada minuto trae lo demás */
    leads=r[0].data;if(typeof afterLoad==="function")afterLoad();render();
  }).catch(function(){});
}
/* ¿a esta sesión le toca la pantalla nueva? En vista previa, solo a administradores. */
function permitido(){
  if(!SOLO_ADMIN)return true;
  var A=window.AUTH;return !!(A&&(A.puedeVerComo||A.viendoComo))||sinPing();
}
async function probar(){
  ON=false;
  try{
    if(!permitido())return;
    if(typeof sb==="undefined"||!sb)return;
    var a=await sb.from("leads").select("proximo_en,proximo_nota,cita_en,cita_lugar,atendido_en").limit(1);if(a.error)return;
    var b=await sb.from("lead_seguimientos").select("id").limit(1);if(b.error)return;
    ON=true;
  }catch(e){ON=false}
}
function css(){
  if($("wk-css"))return;var st=document.createElement("style");st.id="wk-css";
  st.textContent=
  "body.wk-espera #ase{visibility:hidden}"+
  "body.wk-on .toast{z-index:99970}@media (max-width:699px){body.wk-on .toast{bottom:auto;top:calc(14px + env(safe-area-inset-top));transform:translate(-50%,-20px)}body.wk-on .toast.on,body.wk-on .toast.show{transform:translate(-50%,0)}}"+
  "body.wk-on{background:#F4F7F5}body.wk-on .wrap{padding:0;max-width:none}body.wk-on .topbar{background:#fff;border-bottom:1px solid #DCE4DF}body.wk-on .sync,body.wk-on .topbar .nav{display:none}"+
  "body.wk-on .auth-grp .home-link{margin-left:0;min-height:36px;padding:6px 14px;font-size:13px;color:#173F35;border-color:#CFDCD4}"+
  "body.wk-lock{overflow:hidden}"+
  ".wk-ant{margin-bottom:14px}"+
  "#wk,.wk-hoja,.wk-ant{--v:#173F35;--v2:#1F5446;--bg:#F4F7F5;--ln:#DCE4DF;--sa:#E8EFEA;--sl:#CFDCD4;--tx:#1B1F1E;--dim:#55605A;--okb:#E3F1EA;--r:#A8342A;--rb:#F7E4E1;--wa:#25D366;--wat:#0E2F25;--sh:0 1px 2px rgba(23,63,53,.06),0 8px 24px rgba(23,63,53,.06);font-family:Poppins,system-ui,-apple-system,'Segoe UI',sans-serif;font-size:14px;line-height:1.45;color:#1B1F1E}"+
  "#wk *,.wk-hoja *{box-sizing:border-box}"+
  "#wk h1,#wk h2,.wk-hoja h2{margin:0;font-family:Lora,Georgia,serif;font-weight:500;color:var(--v)}"+
  "#wk button,.wk-hoja button,.wk-ant button{font:inherit;color:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}.wk-ant svg{flex:none;display:block}"+
  "#wk button:focus-visible,#wk a:focus-visible,.wk-hoja button:focus-visible,#wk input:focus-visible,.wk-hoja input:focus-visible{outline:2px solid var(--v);outline-offset:2px}"+
  "#wk svg,.wk-hoja svg{flex:none;display:block}"+
  ".wk-vh{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}"+
  ".wk-in{--pad:16px;max-width:1480px;margin:0 auto;padding:16px var(--pad) 40px}"+
  /* barra */
  ".wk-bar{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:14px 12px;align-items:center;margin-bottom:18px}.wk-h1{grid-column:1;grid-row:1}.wk-add{grid-column:2;grid-row:1}"+
  "#wk .wk-h1{font-size:28px;line-height:1.15}"+
  ".wk-tabs{grid-column:1/-1;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px;background:var(--sa);border-radius:999px;padding:4px}"+
  "#wk .wk-tab{height:44px;border:0;border-radius:999px;background:transparent;color:var(--dim);font-size:14px;font-weight:500;display:flex;align-items:center;justify-content:center;gap:8px}"+
  "#wk .wk-tab span{font-size:11.5px;font-weight:600;border-radius:999px;padding:1px 8px;background:#fff;color:var(--dim)}"+
  "#wk .wk-tab.on{background:#fff;color:var(--v);font-weight:600;box-shadow:0 1px 2px rgba(23,63,53,.14)}#wk .wk-tab.on span{background:var(--v);color:#fff}"+
  ".wk-busca{grid-column:1/-1;position:relative;display:none;align-items:center;color:var(--dim)}.wk-busca svg{position:absolute;left:14px;pointer-events:none}"+
  "#wk[data-vista=cartera] .wk-busca{display:flex}"+
  "#wk .wk-busca input{width:100%;height:48px;border:1px solid var(--sl);border-radius:12px;padding:0 14px 0 42px;font:inherit;font-size:14.5px;color:var(--tx);background:#fff}"+
  /* botones */
  "#wk .wk-btn,.wk-hoja .wk-btn,.wk-ant .wk-btn{min-height:44px;padding:0 16px;border-radius:999px;border:1px solid var(--sl);background:#fff;color:var(--v);font-size:13.5px;font-weight:600;line-height:1.2;display:inline-flex;align-items:center;justify-content:center;gap:8px;white-space:nowrap;text-decoration:none}"+
  "#wk .wk-btn.v,.wk-hoja .wk-btn.v{background:var(--v);border-color:var(--v);color:#fff}#wk .wk-btn.r,.wk-hoja .wk-btn.r{color:var(--r);border-color:#E3BDB7}"+
  ".wk-hoja .wk-btn.f{border-color:transparent;background:transparent;color:var(--dim)}.wk-hoja .wk-btn.g{min-height:52px;font-size:15px}"+
  "#wk .wk-btn:disabled,.wk-hoja .wk-btn:disabled{opacity:.45;cursor:default}"+
  "#wk .wk-btn.ch{min-height:40px;padding:0 14px;margin-right:12px}#wk .wk-izq{align-self:flex-start;margin-top:6px}"+
  "#wk .wk-lnk,.wk-hoja .wk-lnk{border:0;background:none;color:var(--dim);font-size:13px;font-weight:600;min-height:44px;padding:0 4px;text-decoration:underline;text-underline-offset:3px}#wk .wk-lnk.on{color:var(--v)}"+
  "#wk .wk-rb{width:44px;height:44px;border-radius:50%;display:grid;place-items:center;flex:none;text-decoration:none;border:1px solid var(--sl);background:#fff;color:var(--v)}"+
  "#wk .wk-rb.wk-wa{background:var(--wa);border-color:var(--wa);color:var(--wat)}"+
  "#wk .wk-rb.g{width:auto;height:46px;border-radius:999px;display:flex;align-items:center;justify-content:center;gap:8px;font-size:14px;font-weight:600;padding:0 14px}"+
  "#wk .wk-ib,.wk-hoja .wk-ib{width:44px;height:44px;border-radius:50%;border:1px solid var(--sl);background:#fff;color:var(--dim);display:grid;place-items:center;flex:none;padding:0}"+
  "#wk .wk-ib.on{color:var(--r);border-color:#E3BDB7;background:var(--rb)}#wk .wk-ib.v{border-radius:12px;width:48px;height:48px;background:var(--v);border-color:var(--v);color:#fff}"+
  ".wk-2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}"+
  /* resumen */
  ".wk-cuerpo{display:grid;grid-template-columns:minmax(0,1fr);gap:24px;align-items:start}"+
  ".wk-col{display:flex;flex-direction:column;gap:20px;min-width:0}#wk-lista{display:flex;flex-direction:column;gap:20px}"+
  ".wk-res{background:var(--v);color:#fff;border-radius:18px;padding:18px;display:flex;flex-direction:column;gap:14px}"+
  ".wk-res-t{display:flex;flex-direction:column;gap:2px}.wk-res-t span,.wk-res-p span{font-size:12.5px;color:#CFE3D8}.wk-res-t strong{font-family:Lora,Georgia,serif;font-size:23px;font-weight:500;line-height:1.25}"+
  ".wk-res-p{display:flex;flex-direction:column;gap:6px}.wk-barra{height:8px;border-radius:999px;background:rgba(255,255,255,.22);overflow:hidden}.wk-barra i{display:block;height:100%;background:#fff;border-radius:999px}"+
  ".wk-res-n{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}.wk-res-n div{background:rgba(255,255,255,.1);border-radius:12px;padding:8px 4px;display:flex;flex-direction:column;align-items:center}"+
  ".wk-res-n b{font-family:Lora,Georgia,serif;font-size:22px;font-weight:500;line-height:1.2}.wk-res-n span{font-size:11px;color:#CFE3D8}"+
  ".wk-aviso{background:var(--rb);border:1px solid #E9C9C4;border-radius:14px;padding:12px 14px;font-size:13.5px;line-height:1.4}.wk-aviso.s{background:#fff;border-color:var(--ln);color:var(--dim);font-size:12.5px}.wk-aviso.s strong{color:var(--r)}"+
  /* grupos y tarjetas */
  ".wk-g{display:flex;flex-direction:column;gap:10px}.wk-gh{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:0 2px}.wk-gh>div{display:flex;align-items:center;gap:8px}"+
  "#wk .wk-gh h2{font-size:19px;line-height:1.3}.wk-gn{font-size:12px;color:var(--dim);text-align:right}"+
  ".wk-chip{font-size:12px;font-weight:600;border-radius:999px;padding:1px 9px;background:var(--sa);color:var(--v)}.wk-chip.v{background:var(--v);color:#fff}.wk-chip.r{background:var(--rb);color:var(--r)}"+
  ".wk-card{background:#fff;border:1px solid var(--ln);border-radius:16px;box-shadow:var(--sh);padding:14px;display:flex;flex-direction:column;gap:10px}"+
  ".wk-card.sel,.wk-fila.sel{background:var(--sa);border-color:var(--sl)}"+
  ".wk-top{display:flex;align-items:flex-start;gap:8px}.wk-top.c{align-items:center;gap:12px}"+
  "#wk .wk-quien{flex:1;min-width:0;min-height:44px;border:0;background:none;padding:0;text-align:left;display:flex;flex-direction:column;justify-content:center;gap:2px}"+
  ".wk-nm{display:flex;align-items:center;flex-wrap:wrap;gap:6px;font-size:15.5px;font-weight:600;line-height:1.3;color:var(--tx)}.wk-sub{font-size:12.5px;line-height:1.4;color:var(--dim)}"+
  ".wk-fl{color:var(--r);display:inline-flex}.wk-tag{font-style:normal;font-size:10.5px;font-weight:600;border-radius:999px;padding:1px 7px;background:var(--sa);color:var(--v2)}"+
  ".wk-reloj{display:inline-flex;align-items:center;gap:5px;font-size:12px;font-weight:600;border-radius:999px;padding:5px 10px;white-space:nowrap;flex:none;background:var(--okb);color:var(--v2);align-self:flex-start}.wk-reloj.u{background:var(--rb);color:var(--r)}"+
  ".wk-hr{flex:none;width:62px;display:flex;flex-direction:column;align-items:center;background:var(--sa);border-radius:12px;padding:8px 4px}.wk-hr span{font-size:11px;color:var(--dim)}.wk-hr span:first-child{font-weight:600;letter-spacing:.04em;text-transform:uppercase}.wk-hr b{font-family:Lora,Georgia,serif;font-size:21px;font-weight:500;line-height:1.15;color:var(--v)}"+
  ".wk-preg{font-size:13.5px;font-weight:600;color:var(--v)}"+
  ".wk-paso{display:flex;align-items:flex-start;gap:8px;background:var(--bg);border-radius:10px;padding:9px 10px;color:var(--v)}.wk-paso svg{margin-top:2px}.wk-paso span{font-size:13.5px;line-height:1.35;color:var(--tx);min-width:0;overflow-wrap:anywhere}"+
  ".wk-card.sel .wk-paso{background:#fff}"+
  ".wk-pie2{display:flex;justify-content:space-between;gap:10px;font-size:12px;line-height:1.35;color:var(--dim)}.wk-late{color:var(--r);font-weight:600}"+
  "#wk .wk-mas{min-height:44px;border:1px dashed var(--sl);border-radius:12px;background:transparent;color:var(--v);font-size:13.5px;font-weight:600}"+
  ".wk-sin{background:#fff;border:1px solid var(--ln);border-radius:16px;padding:14px;display:flex;flex-direction:column;gap:10px;font-size:14px;line-height:1.4}.wk-sin .wk-btn{align-self:flex-start}"+
  ".wk-vacio{display:flex;align-items:center;gap:10px;background:#fff;border:1px solid var(--ln);border-radius:16px;padding:18px;color:var(--v2);font-size:14px}"+
  ".wk-pie{text-align:center;font-size:12.5px;color:var(--dim);margin:0}"+
  /* cartera */
  /* CRM: tablero por etapas */
  ".wk-crm{display:flex;flex-direction:column;gap:12px;min-width:0}"+
  ".wk-knav{position:relative;display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;margin:0 calc(-1*var(--pad));padding:2px var(--pad)}.wk-knav::-webkit-scrollbar{display:none}"+
  "#wk .wk-kp{flex:none;min-height:44px;border-radius:999px;border:1px solid var(--sl);background:#fff;color:var(--dim);padding:0 14px;font-size:12.5px;font-weight:600;display:inline-flex;align-items:center;gap:7px;white-space:nowrap}"+
  "#wk .wk-kp b{font-weight:600;color:var(--v)}#wk .wk-kp.on{background:var(--v);border-color:var(--v);color:#fff}#wk .wk-kp.on b{color:#CFE3D8}"+
  ".wk-kb{position:relative;display:grid;grid-auto-flow:column;grid-auto-columns:min(82vw,320px);gap:10px;align-items:start;overflow-x:auto;overscroll-behavior-x:contain;scroll-snap-type:x mandatory;-webkit-overflow-scrolling:touch;margin:0 calc(-1*var(--pad));padding:0 var(--pad) 12px;scroll-padding-left:var(--pad);scrollbar-width:thin;scrollbar-color:var(--sl) transparent}"+
  ".wk-kcol{--kt:#DCE7E0;--kx:#173F35;scroll-snap-align:start;min-width:0;display:flex;flex-direction:column;gap:8px}"+
  ".wk-kcol.e2{--kt:#C2D6CB}.wk-kcol.e3{--kt:#A3C2B3}.wk-kcol.e4{--kt:#8DB5A2;--kx:#0F2C24}.wk-kcol.e5{--kt:#3E7C66;--kx:#fff}.wk-kcol.e6{--kt:#2A6652;--kx:#fff}.wk-kcol.e7{--kt:#173F35;--kx:#fff}"+
  /* encabezado de etapa: una flecha que empata con la siguiente (el embudo) */
  ".wk-kh{height:108px;margin-right:-22px;padding:10px 30px 10px 30px;background:var(--kt);color:var(--kx);display:flex;flex-direction:column;justify-content:center;clip-path:polygon(0 0,calc(100% - 18px) 0,100% 50%,calc(100% - 18px) 100%,0 100%,18px 50%)}"+
  ".wk-kcol.e1 .wk-kh{padding-left:18px;border-radius:16px 0 0 16px;clip-path:polygon(0 0,calc(100% - 18px) 0,100% 50%,calc(100% - 18px) 100%,0 100%)}"+
  ".wk-kcol.e7 .wk-kh{margin-right:0;padding-right:16px;border-radius:0 16px 16px 0;clip-path:polygon(0 0,100% 0,100% 100%,0 100%,18px 50%)}"+
  "#wk .wk-kh h3{margin:0;font-family:Poppins,system-ui,sans-serif;font-size:11px;font-weight:600;letter-spacing:.07em;text-transform:uppercase;line-height:1.3;color:inherit;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}"+
  ".wk-kh b{font-family:Lora,Georgia,serif;font-size:40px;font-weight:500;line-height:1.05}.wk-kh small{font-size:11.5px;font-weight:600;line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}"+
  ".wk-kl{display:flex;flex-direction:column;gap:8px;background:#E9EFEB;border-radius:16px;padding:8px}"+
  "#wk .wk-kc{width:100%;min-width:0;min-height:64px;border:1px solid var(--ln);background:#fff;border-radius:12px;box-shadow:0 1px 2px rgba(23,63,53,.06);padding:10px;display:grid;grid-template-columns:32px minmax(0,1fr);gap:8px 9px;align-items:center;text-align:left;transition:box-shadow .14s,transform .14s,border-color .14s}"+
  "#wk .wk-kc:hover{border-color:var(--sl);box-shadow:0 2px 4px rgba(23,63,53,.08),0 12px 24px rgba(23,63,53,.12);transform:translateY(-1px)}#wk .wk-kc.sel{border-color:var(--v);box-shadow:0 0 0 1px var(--v)}"+
  "#wk-qp:empty{display:none}.wk-ini{width:32px;height:32px;border-radius:50%;background:var(--kt);color:var(--kx);display:flex;align-items:center;justify-content:center;font-size:11.5px;font-weight:600;letter-spacing:.03em}"+
  ".wk-kt{min-width:0;display:flex;flex-direction:column}.wk-kn{display:flex;align-items:center;gap:5px;min-width:0;font-size:13.5px;font-weight:600;line-height:1.3;color:var(--tx)}.wk-kn>span:not(.wk-fl){min-width:0;overflow:hidden;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;line-clamp:2;overflow-wrap:anywhere}.wk-kn .wk-fl{align-self:flex-start;margin-top:2px}"+
  ".wk-ks{font-size:12px;line-height:1.35;color:var(--dim);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}"+
  ".wk-kf{grid-column:1/-1;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:4px 6px;min-width:0}.wk-kf:empty{display:none}.wk-kf .wk-due{font-size:11.5px;padding:2px 9px}.wk-due.s{background:transparent;color:var(--dim);box-shadow:inset 0 0 0 1px var(--sl);font-weight:500}"+
  ".wk-kx{font-size:11.5px;font-weight:500;color:var(--dim);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;margin-left:auto}.wk-kx.r{color:var(--r);font-weight:600}.wk-kx.m{color:var(--v);font-weight:600}"+
  ".wk-kvac{border:1px dashed var(--sl);border-radius:12px;padding:18px 8px;text-align:center;font-size:12.5px;color:var(--dim)}"+
  "#wk .wk-kl .wk-mas{background:rgba(255,255,255,.6)}"+
  ".wk-k2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}"+
  "#wk .wk-k2b{min-height:64px;min-width:0;border:1px solid var(--ln);background:#fff;border-radius:16px;box-shadow:var(--sh);padding:10px 14px;display:flex;align-items:center;gap:10px;text-align:left;color:var(--dim)}"+
  ".wk-k2b>span{flex:1;min-width:0;display:flex;flex-direction:column;line-height:1.3;font-size:13.5px;font-weight:600;color:var(--tx)}.wk-k2b small{font-size:12px;font-weight:400;color:var(--dim)}"+
  ".wk-k2b b{font-family:Lora,Georgia,serif;font-size:24px;font-weight:500;color:var(--v)}#wk .wk-k2b.on{border-color:var(--v);box-shadow:0 0 0 1px var(--v)}"+
  ".wk-lh{display:flex}"+
  ".wk-fvelo{display:none;position:fixed;inset:0;z-index:39;background:rgba(15,42,35,.32)}.wk-fvelo.on{display:block}"+
  "@media (max-width:699px){.wk-kb{overflow-y:hidden}.wk-k2b small{display:none}#wk .wk-k2b{padding:8px 12px}}"+
  "@media (prefers-reduced-motion:reduce){#wk .wk-kc{transition:none}#wk .wk-kc:hover{transform:none}}"+
  ".wk-cerrar{background:var(--rb);border:1px solid #E9C9C4;border-radius:16px;padding:14px;display:flex;flex-direction:column;gap:10px;font-size:14px;line-height:1.4}.wk-cerrar .wk-btn{align-self:flex-start}"+
  ".wk-filas{background:#fff;border:1px solid var(--ln);border-radius:16px;box-shadow:var(--sh);overflow:hidden;display:flex;flex-direction:column}"+
  ".wk-fila{display:flex;align-items:center;border-bottom:1px solid var(--ln)}.wk-fila:last-child{border-bottom:0}"+
  "#wk .wk-fila-b{flex:1;min-width:0;min-height:64px;border:0;background:none;padding:10px 14px;display:flex;align-items:center;gap:10px;text-align:left}"+
  ".wk-fila-t{flex:1;min-width:0;display:flex;flex-direction:column;gap:1px}.wk-fila .wk-nm{font-size:15px}.wk-chev{color:var(--dim);display:inline-flex}"+
  ".wk-due{font-size:12px;font-weight:600;border-radius:999px;padding:3px 10px;white-space:nowrap;flex:none;background:var(--sa);color:var(--v)}.wk-due.r{background:var(--rb);color:var(--r)}.wk-due.h{background:var(--v);color:#fff}"+
  /* ficha */
  ".wk-ficha{display:none}.wk-ficha.on{display:block;position:fixed;inset:0;z-index:40;background:var(--bg);overflow-y:auto;-webkit-overflow-scrolling:touch}"+
  ".wk-fin{display:flex;flex-direction:column;gap:16px;padding:12px 16px calc(28px + env(safe-area-inset-bottom));max-width:760px;margin:0 auto}"+
  ".wk-fnav{display:flex;align-items:center;justify-content:space-between;gap:8px}.wk-fnav-b{display:flex;gap:8px}.wk-pos{font-size:12.5px;color:var(--dim)}"+
  "#wk .wk-fnav .wk-btn{padding:0 12px}#wk .wk-solo-pc{display:none}"+
  ".wk-fh{display:flex;flex-direction:column;gap:4px;align-items:flex-start}.wk-fh-t{display:flex;justify-content:space-between;align-items:flex-start;gap:10px;width:100%}.wk-fh-b{display:flex;gap:8px;flex:none}"+
  "#wk .wk-fh h1{font-size:28px;line-height:1.15;overflow-wrap:anywhere}#wk .wk-fh h1 .wk-tag{margin-left:8px;vertical-align:middle;font-family:Poppins,system-ui,sans-serif}.wk-fh .wk-sub{font-size:13px}.wk-tel-n{font-size:14.5px;font-weight:500;letter-spacing:.02em}"+
  "#wk .wk-reg{align-self:flex-start;min-height:32px;margin-top:-8px;text-align:left;font-weight:500}"+
  ".wk-caja{background:var(--sa);border:1px solid var(--sl);border-radius:16px;padding:10px 14px 16px;display:flex;flex-direction:column;gap:3px}.wk-caja.a{padding-top:14px;gap:6px}.wk-caja.g{background:#fff}"+
  ".wk-caja>strong{font-family:Lora,Georgia,serif;font-size:21px;font-weight:500;line-height:1.25;color:var(--v)}.wk-caja>strong.wk-late{color:var(--r)}.wk-caja>span{font-size:14.5px;overflow-wrap:anywhere}"+
  ".wk-caja-h{display:flex;justify-content:space-between;align-items:center;gap:10px;min-height:44px}"+
  ".wk-lab{font-size:11px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:var(--v2)}.wk-lab.d{color:var(--dim)}"+
  ".wk-rap{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}#wk .wk-rap .wk-cu{flex:1 1 auto;padding:0 14px}"+
  ".wk-blk{background:#fff;border:1px solid var(--ln);border-radius:16px;box-shadow:var(--sh);padding:6px 14px 14px;display:flex;flex-direction:column;gap:6px}"+
  ".wk-seg{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px}.wk-seg i{height:6px;border-radius:999px;background:var(--sl)}.wk-seg i.on{background:var(--v)}"+
  ".wk-etn{font-size:15.5px;font-weight:600}.wk-mon{display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:13px;color:var(--dim);flex-wrap:wrap}.wk-mon b{color:var(--tx);font-weight:600}"+
  ".wk-sep{border-top:1px solid var(--ln);padding-top:10px;margin-top:4px}"+
  ".wk-cols,.wk-lado{display:flex;flex-direction:column;gap:16px;min-width:0}.wk-lado:empty{display:none}"+
  ".wk-hist{display:flex;flex-direction:column;gap:14px;min-width:0}#wk .wk-hist h2{font-size:19px}"+
  ".wk-nota{display:flex;flex-direction:column;gap:6px}.wk-nota label{font-size:13px;font-weight:600}.wk-nota>div{display:flex;gap:8px}#wk .wk-nota>div>input.wk-inp{flex:1;width:auto}"+
  "#wk input.wk-inp,.wk-hoja input.wk-inp{flex:none;min-width:0;width:100%;height:48px;border:1px solid var(--sl);border-radius:12px;padding:0 14px;font:inherit;font-size:14.5px;color:var(--tx);background:#fff}"+
  ".wk-tl{list-style:none;margin:0;padding:0;display:flex;flex-direction:column}.wk-tl li{display:grid;grid-template-columns:14px minmax(0,1fr);gap:10px}"+
  ".wk-tl-p{display:flex;flex-direction:column;align-items:center;padding-top:4px}.wk-tl-p i{width:12px;height:12px;border-radius:50%;border:2px solid var(--sl);background:#fff;flex:none}.wk-tl-p i.on{background:var(--v);border-color:var(--v)}"+
  ".wk-tl-p::after{content:'';flex:1;width:2px;background:var(--ln);margin-top:4px}.wk-tl li:last-child .wk-tl-p::after{display:none}"+
  ".wk-tl li>div{display:flex;flex-direction:column;gap:1px;padding-bottom:16px}.wk-tl li:last-child>div{padding-bottom:0}"+
  ".wk-tl-c{font-size:12px;color:var(--dim)}.wk-tl-t{font-size:14px;font-weight:600}.wk-tl-d{font-size:13.5px;line-height:1.45;overflow-wrap:anywhere}"+
  ".wk-dim{font-size:12.5px;color:var(--dim);margin:0}.wk-fvacia{border:1px dashed var(--sl);border-radius:16px;padding:40px 20px;text-align:center;color:var(--dim)}"+
  /* ventana de abajo */
  ".wk-velo{display:none;position:fixed;inset:0;background:rgba(15,42,35,.55);z-index:44}.wk-velo.on{display:block}.wk-velo.wk-inl{display:none}"+
  ".wk-hoja{display:none;position:fixed;left:0;right:0;bottom:0;z-index:45;background:#fff;border-radius:24px 24px 0 0;padding:10px 16px calc(14px + env(safe-area-inset-bottom));max-height:92vh;overflow-y:auto;box-shadow:0 -12px 40px rgba(15,42,35,.25);flex-direction:column;gap:16px}"+
  ".wk-hoja.on{display:flex}.wk-hoja:focus{outline:none}"+
  ".wk-asa{width:40px;height:4px;border-radius:999px;background:var(--sl);align-self:center;flex:none}"+
  ".wk-ht{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 10px;align-items:start}.wk-ht>span{font-size:13px;color:var(--dim);display:inline-flex;align-items:center;gap:6px;grid-column:1}.wk-hoja .wk-ht h2,.wk-hoja-in .wk-ht h2{font-size:27px;line-height:1.15;grid-column:1}.wk-ht .wk-x{grid-column:2;grid-row:1/3}"+
  ".wk-ops{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.wk-lst{display:flex;flex-direction:column;gap:8px}"+
  "#wk .wk-op,.wk-hoja .wk-op{min-height:52px;border-radius:14px;border:1px solid var(--sl);background:#fff;color:var(--tx);padding:6px 14px;display:flex;align-items:center;gap:10px;font-size:14.5px;font-weight:600;text-align:left}"+
  ".wk-op>span{display:flex;flex-direction:column;line-height:1.25;flex:1;min-width:0}.wk-op small{font-size:12px;font-weight:400;color:var(--dim)}.wk-op.w{grid-column:1/-1}"+
  "#wk .wk-op.on,.wk-hoja .wk-op.on{background:var(--v);border-color:var(--v);color:#fff}.wk-op.on small{color:#CFE3D8}"+
  ".wk-campo{display:flex;flex-direction:column;gap:8px}.wk-h3{font-size:14.5px;font-weight:600}.wk-h3 i{font-style:normal;font-weight:400;color:var(--dim)}"+
  ".wk-cus{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px}.wk-cus.m{display:flex;flex-wrap:wrap}"+
  "#wk .wk-cu,.wk-hoja .wk-cu{min-height:44px;border-radius:999px;border:1px solid var(--sl);background:#fff;color:var(--tx);padding:0 6px;font-size:13px;font-weight:600;white-space:nowrap}.wk-cus.m .wk-cu{padding:0 14px}"+
  "#wk .wk-cu.on,.wk-hoja .wk-cu.on{background:var(--v);border-color:var(--v);color:#fff}"+
  ".wk-fsel{display:inline-flex;align-items:center;gap:6px;font-size:13px;font-weight:500;color:var(--v2);min-height:20px}"+
  ".wk-cf{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.wk-cf label{display:flex;flex-direction:column;gap:4px;font-size:12px;color:var(--dim)}"+
  ".wk-acc{display:flex;flex-direction:column;gap:2px}.wk-acc .wk-btn{width:100%}"+
  ".wk-hoja-in{background:#fff;border:2px solid var(--v);border-radius:16px;box-shadow:var(--sh);padding:18px 22px 20px;display:flex;flex-direction:column;gap:16px}.wk-hoja-in .wk-asa{display:none}"+
  "#wk-score .scr{margin-bottom:0;border-left-width:1px;border-color:var(--ln);border-radius:16px}"+
  "body.wk-on .auth-ver-bar{width:max-content}"+   /* en celular la barra de "Ver como" se partía en seis renglones y tapaba los botones */
  "body.wk-vc .wk-hoja{padding-bottom:calc(76px + env(safe-area-inset-bottom))}body.wk-vc .wk-fin{padding-bottom:calc(96px + env(safe-area-inset-bottom))}body.wk-vc .wk-in{padding-bottom:100px}"+
  "@media (max-width:359px){#wk .wk-sep .wk-btn{padding:0 8px;font-size:12.5px;gap:5px}#wk .wk-rb.g{padding:0 8px;font-size:13.5px}.wk-in{--pad:12px}.wk-fin{padding-left:12px;padding-right:12px}}"+
  "@media (min-width:700px){"+
    ".wk-hoja{left:50%;right:auto;bottom:auto;top:50%;transform:translate(-50%,-50%);width:520px;max-width:calc(100vw - 32px);border-radius:20px;max-height:calc(100vh - 48px);padding:18px 22px 20px}.wk-hoja .wk-asa{display:none}"+
    "body.wk-vc .wk-hoja{top:calc(50% - 34px);max-height:calc(100vh - 150px);padding-bottom:20px}"+
    ".wk-in{--pad:28px;padding-top:20px;padding-bottom:44px}"+
    ".wk-kb{grid-auto-columns:248px;scroll-snap-type:x proximity}.wk-k2{max-width:640px}.wk-k2b small{font-size:12.5px}"+
  "}"+
  "@media (min-width:1000px){"+
    ".wk-bar{display:flex;flex-wrap:wrap;gap:12px 16px}#wk .wk-h1{display:none}.wk-tabs{width:300px;flex:none}.wk-busca,#wk[data-vista=hoy] .wk-busca{display:flex;flex:1 1 240px;max-width:360px}#wk .wk-busca input{height:44px;border-radius:999px}.wk-add{margin-left:auto}"+
    ".wk-cuerpo{grid-template-columns:minmax(0,440px) minmax(0,1fr)}"+
    ".wk-ficha,.wk-ficha.on{display:block;position:sticky;top:12px;inset:auto;z-index:auto;background:none;max-height:calc(100vh - 24px);overflow-y:auto;border-radius:16px}"+
    ".wk-fin{padding:0 2px 8px;max-width:none}#wk .wk-solo-cel{display:none}#wk .wk-solo-pc{display:inline-flex}"+
    ".wk-fh{background:#fff;border:1px solid var(--ln);border-radius:16px;box-shadow:var(--sh);padding:18px 22px}#wk .wk-fh h1{font-size:30px}"+
    ".wk-fin>.wk-2{display:flex}.wk-fin>.wk-2 .wk-rb.g{padding:0 26px}"+
    ".wk-hist{background:#fff;border:1px solid var(--ln);border-radius:16px;box-shadow:var(--sh);padding:18px 22px}"+
    ".wk-ops{grid-template-columns:repeat(auto-fit,minmax(150px,1fr))}.wk-op.w{grid-column:auto}.wk-hoja-in .wk-acc{flex-direction:row-reverse;justify-content:flex-start;gap:8px}.wk-hoja-in .wk-acc .wk-btn{width:auto;padding:0 24px}.wk-hoja-in .wk-cus{max-width:420px}"+
  "}"+
  /* CRM en computadora: el tablero ocupa todo el ancho y la ficha sale como panel a la derecha */
  "@media (min-width:1000px){"+
    "#wk[data-vista=cartera] .wk-cuerpo{grid-template-columns:minmax(0,1fr)}"+
    "#wk[data-vista=cartera] .wk-ficha{display:none}"+
    "#wk[data-vista=cartera] .wk-ficha.on{display:block;position:fixed;top:0;right:0;bottom:0;left:auto;width:560px;max-width:100vw;max-height:none;z-index:40;background:var(--bg);border-radius:0;box-shadow:-18px 0 50px rgba(15,42,35,.22);overflow-y:auto}"+
    "#wk[data-vista=cartera] .wk-fin{padding:18px 22px 28px}#wk[data-vista=cartera] .wk-solo-cel{display:inline-flex}"+
    "body.wk-vc #wk[data-vista=cartera] .wk-fin{padding-bottom:96px}"+
    ".wk-kb{grid-auto-columns:minmax(164px,1fr);margin:0;padding:0 0 12px;scroll-padding-left:0;scroll-snap-type:none}.wk-knav{margin:0;padding:2px 0}"+
    "#wk[data-vista=cartera] .wk-g,#wk[data-vista=cartera] .wk-cerrar{max-width:860px}"+
  "}"+
  "@media (min-width:1280px){.wk-cols{flex-direction:row;align-items:flex-start}.wk-hist{order:1;flex:1.15}.wk-lado{order:2;flex:1}.wk-knav{display:none}"+
    "#wk[data-vista=cartera] .wk-cols{flex-direction:column;align-items:stretch}#wk[data-vista=cartera] .wk-hist,#wk[data-vista=cartera] .wk-lado{order:0;flex:none}}"+
  "@media print{#wk,.wk-hoja,.wk-velo,.wk-ant{display:none!important}}";
  document.head.appendChild(st);
}

/* ---------- arranque ---------- */
css();
var YA="trust_wk_on",yaEstaba=false;try{yaEstaba=localStorage.getItem(YA)==="1"}catch(e){}
var finEspera=function(){document.body.classList.remove("wk-espera")};
if(yaEstaba){document.body.classList.add("wk-espera");setTimeout(finEspera,4000)}   /* evita ver un instante la pantalla anterior */
probar().then(function(){
  try{if(ON)localStorage.setItem(YA,"1");else localStorage.removeItem(YA)}catch(e){}
  if(ON){
    leerTodo();
    montar();
    _go=go;go=function(v){_go(v);aplicar()};
    _render=render;render=function(){if(ON&&yo()&&vista!=="anterior")pintar();else _render()};
    if(window.SCORE){SCORE.alCambiar(function(){var sc=$("wk-score");if(sc&&ON&&yo()&&vista==="hoy")SCORE.pintar(sc,yo())});SCORE.cargar()}
    aplicar();
    setTimeout(pendienteQP,600);
    setInterval(function(){
      if(!ON||!yo()||vista!=="hoy"||document.hidden)return;   /* los relojes solo se ven en Hoy */
      if(mios().some(pendReloj)||mios().some(function(l){return citaPend(l)&&diaTs(l.cita_en)===hoy()}))pintarLista();
    },30000);
  }
  finEspera();
});
document.addEventListener("DOMContentLoaded",function(){setTimeout(function(){if(ON)barra()},50)});
window.TRABAJO={activo:function(){return ON},soloAdmin:SOLO_ADMIN,flagsPara:flagsPara,reactivar:reactivar,cadencia:cadencia,grupos:grupos,toca:toca,estado:function(){return {vista:vista,abierto:abierto,hoja:hoja,ctx:ctx.slice(),filtro:filtro}},ir:irVista,abrir:abrir};
})();
