/* horas.js · Nuevo sistema de Lead Management · Fase 4: las 12 horas a la semana
   - Cada hora en oficina vale 1 hora (botón de entrada / salida). La primera cita realizada con un cliente vale 3 horas; la segunda o más con ese mismo cliente, 1 hora (una sola por cliente y día).
   - La semana va de lunes a domingo. La meta es de 12 horas.
   - Un turno sin salida: si es de hoy sigue corriendo; si quedó abierto de un día anterior se cierra solo a las 18:00 de ese día.
     Ningún turno cuenta más de 12 horas. Administración puede corregir la salida o quitar un turno.
   - En "Ver como" (administrador viendo el portal del asesor) no se registra entrada ni salida.
   Lo usan Mis leads y Mis citas (tarjeta del asesor) y Admin → Citas (vista de todos). */
(function(){
  "use strict";
  var META=12, H_CITA=3, H_REPETIDA=1, MAX_TURNO_H=12, CIERRE_AUTO_H=18;          /* parámetros fáciles de cambiar */
  var NO_ENTRAN=["Álvaro","Rodrigo","Berna"];                          /* no están en la fila de reparto */
  var T="horas_oficina";
  var SB_URL="https://xshhjvdmkuqesdlvczbb.supabase.co",SB_KEY="sb_publishable_5erZfpELyuncW1nrReTaZw_BQj0bc-P",_sb=null;
  function sb(){if(!_sb)_sb=(window.CITAS&&CITAS.sb&&(typeof CITAS.sb==="function"?CITAS.sb():CITAS.sb))||window.SBC||window.supabase.createClient(SB_URL,SB_KEY);return _sb}
  var esc=function(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})};
  var pad=function(n){return String(n).padStart(2,"0")};
  var iso=function(d){return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())};
  var hm=function(ms){var d=new Date(ms);return pad(d.getHours())+":"+pad(d.getMinutes())};
  var DIA=["dom","lun","mar","mié","jue","vie","sáb"],MES=["ene","feb","mar","abr","may","jun","jul","ago","sep","oct","nov","dic"];
  var diaTxt=function(ms){var d=new Date(ms);return DIA[d.getDay()]+" "+d.getDate()+" "+MES[d.getMonth()]};
  function fmt(min){min=Math.max(0,Math.round(min));var h=Math.floor(min/60),m=min%60;return h?(h+" h"+(m?" "+m+" min":"")):(m+" min")}
  function fmtH(min){var h=min/60;return (Math.round(h*10)/10).toString().replace(/\.0$/,"")}

  /* ---------- cálculo ---------- */
  function semana(ref){var ini=new Date((ref||new Date()).getFullYear(),(ref||new Date()).getMonth(),(ref||new Date()).getDate());ini.setDate(ini.getDate()-((ini.getDay()+6)%7));var fin=new Date(ini);fin.setDate(fin.getDate()+7);return{ini:ini,fin:fin}}
  /* hasta cuándo cuenta un turno */
  function cierre(t,ahora){
    var e=new Date(t.entrada).getTime(),tope=e+MAX_TURNO_H*36e5;
    if(t.salida)return{s:Math.min(new Date(t.salida).getTime(),tope),auto:false,abierto:false};
    var h0=new Date();h0.setHours(0,0,0,0);
    if(e>=h0.getTime())return{s:Math.min(ahora,tope),auto:false,abierto:true};
    var d=new Date(e);d.setHours(CIERRE_AUTO_H,0,0,0);
    return{s:Math.min(Math.max(e,d.getTime()),tope),auto:true,abierto:false};
  }
  function minTurno(t,r,ahora){var e=new Date(t.entrada).getTime(),f=cierre(t,ahora),a=Math.max(e,r.ini.getTime()),b=Math.min(f.s,r.fin.getTime());return b>a?(b-a)/60000:0}
  /* citas que cuentan: realizadas, no anuladas, y una sola por cliente y día (si se movió de hora no se cuenta dos veces) */
  function llaveCita(c){var x=String(c.cliente_telefono||"").replace(/\D/g,"").slice(-10);return(c.lead_id!=null?"L"+c.lead_id:x?"T"+x:"I"+c.id)+"|"+String(c.fecha).slice(0,10)}
  function citasUnicas(citas,d0,d1){
    var vistos={};return(citas||[]).filter(function(c){return window.CITAS&&CITAS.valida(c)&&String(c.fecha).slice(0,10)>=d0&&String(c.fecha).slice(0,10)<=d1}).sort(function(a,b){return (a.es_primera===false?1:0)-(b.es_primera===false?1:0)||String(a.created_at||"").localeCompare(String(b.created_at||""))}).filter(function(c){var k=llaveCita(c);if(vistos[k])return false;vistos[k]=1;return true});
  }
  function resumen(turnos,citas,r,ahora){
    ahora=ahora||Date.now();
    var of=0;(turnos||[]).forEach(function(t){of+=minTurno(t,r,ahora)});
    var d0=iso(r.ini),d1=iso(new Date(r.fin.getTime()-864e5));
    var cu=citasUnicas(citas,d0,d1),nC=cu.length,n1=cu.filter(function(c){return c.es_primera===false}).length,hC=(nC-n1)*H_CITA+n1*H_REPETIDA;
    var total=of+hC*60;
    return{oficinaMin:of,citas:nC,citasRep:n1,citasH:hC,citasMin:hC*60,totalMin:total,metaMin:META*60,faltaMin:Math.max(0,META*60-Math.round(total)),cumple:Math.round(total)>=META*60};   /* se compara en minutos completos, como se muestra en pantalla (no en segundos) */
  }
  function abierto(turnos,ahora){return (turnos||[]).filter(function(t){return !t.salida&&cierre(t,ahora||Date.now()).abierto})[0]||null}

  /* ---------- datos ---------- */
  async function turnos(r,asesor){
    var out=[],i=0;
    for(;;){
      var q=sb().from(T).select("*").gte("entrada",new Date(r.ini.getTime()-864e5).toISOString()).lt("entrada",r.fin.toISOString()).order("entrada",{ascending:true}).range(i,i+999);
      if(asesor)q=q.eq("asesor",asesor);
      var x=await q;if(x.error)throw x.error;out=out.concat(x.data||[]);if(!x.data||x.data.length<1000)break;i+=1000;
    }
    return out;
  }
  async function entrar(asesor){
    var ab=await sb().from(T).select("*").eq("asesor",asesor).is("salida",null);if(ab.error)throw ab.error;
    var ahora=Date.now(),vivo=null;
    for(var k=0;k<(ab.data||[]).length;k++){var t=ab.data[k],c=cierre(t,ahora);
      if(c.abierto)vivo=t;                                      /* ya hay un turno de hoy abierto (otro dispositivo) */
      else{var u=await sb().from(T).update({salida:new Date(c.s).toISOString()}).eq("id",t.id);if(u.error)throw u.error}   /* turno olvidado de otro día: se cierra solo */
    }
    if(vivo)return vivo;
    var r=await sb().from(T).insert({asesor:asesor,entrada:new Date().toISOString()}).select().single();if(r.error)throw r.error;return r.data;
  }
  async function salir(t){var r=await sb().from(T).update({salida:new Date().toISOString()}).eq("id",t.id).is("salida",null);if(r.error)throw r.error}

  /* ---------- estilo ---------- */
  var cssOk=false;
  function css(){
    if(cssOk)return;cssOk=true;var st=document.createElement("style");
    st.textContent=
    ".hrs{background:#fff;border:1px solid #E6E0D2;border-left:6px solid #173F35;border-radius:12px;padding:12px 16px;margin-bottom:12px;font-family:Poppins,system-ui,sans-serif;color:#1F2A26}"+
    ".hrs.ok{border-left-color:#2E7D5B}.hrs.out{border-left-color:#B8956A}"+
    ".hrs-top{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}"+
    ".hrs-t{font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:#6B706D;font-weight:600}"+
    ".hrs-n{font-size:15px;margin-top:2px}.hrs-n b{font-family:Lora,Georgia,serif;font-size:24px;color:#173F35;font-weight:600}"+
    ".hrs-b{border:0;border-radius:999px;padding:11px 20px;font:600 14px Poppins,system-ui,sans-serif;cursor:pointer;color:#fff;min-width:150px}"+
    ".hrs-b.in{background:#173F35}.hrs-b.out{background:#A8342A}.hrs-b:disabled{opacity:.5;cursor:default}"+
    ".hrs-bar{height:8px;border-radius:5px;background:#EFE9DB;overflow:hidden;margin:10px 0 6px}.hrs-bar i{display:block;height:100%;background:#B8956A;border-radius:5px}.hrs.ok .hrs-bar i{background:#2E7D5B}"+
    ".hrs-s{font-size:12.5px;color:#6B706D}.hrs-s b{color:#1F2A26}.hrs-on{font-size:12.5px;color:#2E7D5B;font-weight:600;margin-top:2px}"+
    ".hrs.v{background:linear-gradient(135deg,rgba(23,63,53,.55),rgba(23,63,53,.38));border:1px solid rgba(255,255,255,.28);border-left:6px solid #B8956A;border-radius:18px;margin-bottom:16px;color:#fff;backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px)}"+
    ".hrs.v.ok{border-left-color:#5BC08E}.hrs.v .hrs-t,.hrs.v .hrs-s{color:rgba(255,255,255,.75)}.hrs.v .hrs-s b,.hrs.v .hrs-n b{color:#fff}.hrs.v .hrs-bar{background:rgba(255,255,255,.2)}.hrs.v .hrs-on{color:#9FE0BE}.hrs.v .hrs-b.in{background:#B8956A}"+
    "@media(max-width:600px){.hrs-b{width:100%}}"+
    ".hra-dot{display:inline-block;width:9px;height:9px;border-radius:50%;background:#2E7D5B;margin-right:6px}"+
    ".hra-bar{height:7px;border-radius:4px;background:#EFE9DB;overflow:hidden;min-width:90px}.hra-bar i{display:block;height:100%;background:#B8956A}.hra-bar.ok i{background:#2E7D5B}";
    (document.head||document.documentElement).appendChild(st);
  }
  function puede(){try{var A=window.AUTH;return !!(A&&A.nombre&&!A.viendoComo&&!localStorage.getItem("trust_sin_ping")&&!localStorage.getItem("trust_ver_como"))}catch(e){return false}}

  /* ---------- tarjeta del asesor ---------- */
  var W={el:null,vidrio:false,asesor:null,turnos:[],citas:[],timer:null,busy:false,tabla:true};
  async function cargar(){
    var r=semana(),a=W.asesor;
    var res=await Promise.all([turnos(r,a),(window.CITAS?CITAS.listar({asesor:a,desde:iso(r.ini),hasta:iso(new Date(r.fin.getTime()-864e5))}):Promise.resolve([]))]);
    W.turnos=res[0];W.citas=res[1];
  }
  function pintar(){
    var el=W.el;if(!el)return;
    if(!W.tabla||NO_ENTRAN.indexOf(W.asesor)>=0){el.hidden=true;return}
    var r=semana(),ahora=Date.now(),s=resumen(W.turnos,W.citas,r,ahora),ab=abierto(W.turnos,ahora),pct=Math.min(100,Math.round(s.totalMin/s.metaMin*100));
    var ro=!puede();
    el.hidden=false;
    el.innerHTML='<div class="hrs '+(s.cumple?"ok":ab?"":"out")+(W.vidrio?" v":"")+'"><div class="hrs-top"><div><div class="hrs-t">Mis horas de la semana · meta '+META+' h</div>'+
      '<div class="hrs-n"><b>'+fmtH(s.totalMin)+' h</b> de '+META+' h</div>'+
      (ab?'<div class="hrs-on">● En oficina desde las '+hm(new Date(ab.entrada).getTime())+' · '+fmt((ahora-new Date(ab.entrada).getTime())/60000)+'</div>':"")+'</div>'+
      '<button type="button" class="hrs-b '+(ab?"out":"in")+'" id="hrsGo"'+(ro?' disabled title="En \'Ver como\' no se registran entradas ni salidas"':"")+'>'+(ab?"Registrar salida":"Registrar entrada")+'</button></div>'+
      '<div class="hrs-bar"><i style="width:'+pct+'%"></i></div>'+
      '<div class="hrs-s">Oficina <b>'+fmt(s.oficinaMin)+'</b> · Citas <b>'+s.citas+(s.citas===1?' cita':' citas')+' = '+fmtH(s.citasMin)+' h</b> · '+(s.cumple?'<b style="color:#2E7D5B">Meta de la semana cumplida</b>':'Te faltan <b>'+fmt(s.faltaMin)+'</b>')+' · lunes a domingo</div></div>';
    var b=document.getElementById("hrsGo");if(b&&!ro)b.onclick=toggle;
  }
  async function toggle(){
    if(W.busy)return;W.busy=true;var b=document.getElementById("hrsGo");if(b){b.disabled=true;b.textContent="Guardando…"}
    try{
      var ab=abierto(W.turnos);
      if(ab)await salir(ab);else await entrar(W.asesor);
      await cargar();pintar();
      if(window.CITAS&&CITAS.toast)CITAS.toast(ab?"Salida registrada":"Entrada registrada");
    }catch(e){if(window.CITAS&&CITAS.toast)CITAS.toast("No se guardó: "+(e.message||e),true);pintar()}
    W.busy=false;
  }
  async function montar(id,asesor,opt){
    css();W.vidrio=!!(opt&&opt.vidrio);W.el=typeof id==="string"?document.getElementById(id):id;if(!W.el||!asesor)return;
    var cambio=W.asesor!==asesor;W.asesor=asesor;
    try{await cargar();W.tabla=true}catch(e){W.tabla=false;W.el.hidden=true;return}   /* aún no se corre sql/horas_oficina.sql */
    pintar();
    if(!W.timer){
      W.timer=setInterval(function(){if(document.hidden)return;pintar()},30000);
      setInterval(function(){if(document.hidden||W.busy)return;cargar().then(pintar).catch(function(){})},120000);
      document.addEventListener("visibilitychange",function(){if(!document.hidden&&W.asesor)cargar().then(pintar).catch(function(){})});
    }
  }

  /* ---------- vista de administración ---------- */
  var A={key:"",turnos:[],ok:true,sel:""};
  async function admin(id,o){
    css();var el=typeof id==="string"?document.getElementById(id):id;if(!el)return;
    var r=semana(o.ref),key=iso(r.ini);
    if(A.key!==key||o.recargar){
      try{A.turnos=await turnos(r);A.ok=true;A.key=key}catch(e){A.ok=false}
    }
    if(!A.ok){el.innerHTML='<section class="card"><div class="chead"><h2>Horas de la semana</h2></div><div class="empty">Todavía no está activo: falta correr <b>sql/horas_oficina.sql</b> en Supabase.</div></section>';return}
    var ahora=Date.now(),esActual=iso(r.ini)===iso(semana().ini);
    var base=(o.asesores||[]).filter(function(a){return NO_ENTRAN.indexOf(a)<0});
    var ases=base.slice();A.turnos.forEach(function(t){if(ases.indexOf(t.asesor)<0&&NO_ENTRAN.indexOf(t.asesor)<0)ases.push(t.asesor)});
    ases.sort(function(a,b){return a.localeCompare(b,"es")});
    var filas=ases.map(function(a){
      var tu=A.turnos.filter(function(t){return t.asesor===a&&(new Date(t.entrada)>=r.ini||minTurno(t,r,ahora)>0)}),ci=(o.citas||[]).filter(function(c){return c.asesor===a});
      return{a:a,tu:tu,s:resumen(tu,ci,r,ahora),ab:abierto(tu,ahora)};
    });
    var cumplen=filas.filter(function(f){return f.s.cumple}).length,dentro=filas.filter(function(f){return f.ab}).length,sumaH=filas.reduce(function(n,f){return n+f.s.totalMin},0)/60;
    var estado=function(f){return f.s.cumple?'<span class="pill ok">Cumple</span>':esActual?'<span class="pill w">Faltan '+esc(fmt(f.s.faltaMin))+'</span>':'<span class="pill bad">No llegó · se salta la fila</span>'};
    el.innerHTML='<section class="card"><div class="chead"><h2>Horas de la semana</h2><span class="note">meta '+META+' h · 1 h en oficina = 1 h · 1ª cita con un cliente = '+H_CITA+' h · 2ª o más = '+H_REPETIDA+' h</span></div>'+
      '<p class="note" style="margin:0 0 10px"><b>'+dentro+'</b> en oficina ahora · <b>'+cumplen+'</b> de '+filas.length+' con la meta cumplida · '+(Math.round(sumaH*10)/10)+' h en total</p>'+
      '<div class="twrap"><table><thead><tr><th>Asesor</th><th>Ahora</th><th class="num">Oficina</th><th class="num">Citas</th><th class="num">Total</th><th>Avance</th><th>Estado</th></tr></thead><tbody>'+
      filas.map(function(f){var pct=Math.min(100,Math.round(f.s.totalMin/f.s.metaMin*100));
        return '<tr style="cursor:pointer" data-h="'+esc(f.a)+'" class="'+(A.sel===f.a?"hl":"")+'"><td><b>'+esc(f.a)+'</b></td><td>'+(f.ab?'<span class="hra-dot"></span>Desde '+hm(new Date(f.ab.entrada).getTime()):'<span class="dim">—</span>')+'</td>'+
          '<td class="num">'+esc(fmt(f.s.oficinaMin))+'</td><td class="num">'+f.s.citas+(f.s.citas?' = '+fmtH(f.s.citasMin)+' h':'')+'</td><td class="num"><b>'+fmtH(f.s.totalMin)+' h</b></td>'+
          '<td><div class="hra-bar '+(f.s.cumple?"ok":"")+'"><i style="width:'+pct+'%"></i></div></td><td>'+estado(f)+'</td></tr>'}).join("")+
      '</tbody></table></div><p class="note">Un turno que se quedó abierto de un día anterior se cierra solo a las '+CIERRE_AUTO_H+':00; ningún turno cuenta más de '+MAX_TURNO_H+' h. Toca un asesor para ver y corregir sus turnos.</p>'+
      (A.sel?detalle(A.sel,filas,ahora,o,r):"")+'</section>';
    el.querySelectorAll("tr[data-h]").forEach(function(t){t.onclick=function(){A.sel=A.sel===t.dataset.h?"":t.dataset.h;admin(id,o)}});
    el.querySelectorAll("[data-fix]").forEach(function(b){b.onclick=function(){corregir(b.dataset.fix,o,id)}});
    el.querySelectorAll("[data-del]").forEach(function(b){b.onclick=function(){quitar(b.dataset.del,o,id)}});
  }
  function detalle(a,filas,ahora,o,r){
    var f=filas.filter(function(x){return x.a===a})[0];if(!f)return"";
    var tu=f.tu.slice().sort(function(x,y){return new Date(y.entrada)-new Date(x.entrada)});
    return '<div style="margin-top:14px"><div class="hrs-t" style="margin-bottom:6px">Turnos de '+esc(a)+'</div>'+(tu.length?'<div class="twrap"><table><thead><tr><th>Día</th><th>Entrada</th><th>Salida</th><th class="num">Duración</th><th></th></tr></thead><tbody>'+
      tu.map(function(t){var c=cierre(t,ahora),e=new Date(t.entrada).getTime();
        return '<tr><td>'+diaTxt(e)+'</td><td>'+hm(e)+'</td><td>'+(c.abierto?'<span class="pill ok">en curso</span>':hm(c.s)+(c.auto?' <span class="pill w">cierre automático</span>':"")+(t.corregido_por?' <span class="dim">· corregido por '+esc(t.corregido_por)+'</span>':""))+'</td>'+
          '<td class="num">'+esc(fmt((c.s-e)/60000))+'</td><td style="white-space:nowrap"><button class="btn sm" data-fix="'+t.id+'">Corregir salida</button> <button class="btn sm d" data-del="'+t.id+'">Quitar</button></td></tr>'}).join("")+'</tbody></table></div>':'<div class="empty">Sin turnos esta semana.</div>')+citasDe(a,o,r)+'</div>';
  }
  /* las citas que se están contando en la semana (para detectar duplicadas) */
  function citasDe(a,o,r){
    var d0=iso(r.ini),d1=iso(new Date(r.fin.getTime()-864e5));
    var propias=((o&&o.citas)||[]).filter(function(c){return c.asesor===a}),cuentan=citasUnicas(propias,d0,d1),ids={};cuentan.forEach(function(c){ids[c.id]=1});
    var cs=propias.filter(function(c){return window.CITAS&&CITAS.valida(c)&&String(c.fecha).slice(0,10)>=d0&&String(c.fecha).slice(0,10)<=d1}).sort(function(x,y){return String(x.fecha+(x.hora||"")).localeCompare(String(y.fecha+(y.hora||"")))});
    if(!cs.length)return'';
    return '<div class="hrs-t" style="margin:14px 0 6px">Citas de la semana ('+cuentan.length+' cuentan = '+fmtH(resumen([],propias,r,Date.now()).citasMin)+' h)</div><div class="twrap"><table><thead><tr><th>Fecha</th><th>Hora</th><th>Cliente</th><th>Origen</th><th>Registrada</th><th></th></tr></thead><tbody>'+
      cs.map(function(c){var no=!ids[c.id];
        return '<tr'+(no?' style="opacity:.55"':"")+'><td>'+diaTxt(new Date(String(c.fecha).slice(0,10)+"T12:00:00").getTime())+'</td><td>'+esc(String(c.hora||"").slice(0,5))+'</td><td>'+esc(c.cliente_nombre||"—")+'<div class="dim">'+esc(c.cliente_telefono||"")+'</div></td><td>'+esc(c.origen==="propio"?"Cliente propio":"Lead TRUST")+'</td><td class="dim">'+(c.created_at?diaTxt(new Date(c.created_at).getTime())+" "+hm(new Date(c.created_at).getTime()):"")+'</td><td>'+(no?'<span class="pill w">repetida · no cuenta</span>':c.es_primera===false?'<span class="pill">2ª o más · 1 h</span>':'<span class="pill ok">1ª · '+H_CITA+' h</span>')+'</td></tr>'}).join("")+'</tbody></table></div><p class="note">La primera cita con un cliente vale '+H_CITA+' h; la segunda o más, '+H_REPETIDA+' h. Un mismo cliente cuenta una sola cita por día. Si la repetida ya no existe, anúlala en Admin → Citas.</p>';
  }
  async function corregir(id,o,el){
    var t=A.turnos.filter(function(x){return x.id===id})[0];if(!t)return;var e=new Date(t.entrada);
    var v=prompt("Hora de salida del "+diaTxt(e.getTime())+" (formato 24 h, por ejemplo 18:30).\nEntrada: "+hm(e.getTime()));if(v===null)return;
    var m=String(v).trim().match(/^(\d{1,2}):(\d{2})$/);if(!m||+m[1]>23||+m[2]>59){alert("Escribe la hora como HH:MM, por ejemplo 18:30");return}
    var s=new Date(e);s.setHours(+m[1],+m[2],0,0);if(s<=e){alert("La salida debe ser después de la entrada ("+hm(e.getTime())+")");return}
    var r=await sb().from(T).update({salida:s.toISOString(),corregido_por:(window.AUTH&&(AUTH.real||AUTH.nombre))||"Admin"}).eq("id",id);
    if(r.error){alert("No se guardó: "+r.error.message);return}
    if(window.CITAS&&CITAS.toast)CITAS.toast("Salida corregida");admin(el,Object.assign({},o,{recargar:true}));
  }
  async function quitar(id,o,el){
    var t=A.turnos.filter(function(x){return x.id===id})[0];if(!t)return;
    if(!confirm("¿Quitar este turno de "+t.asesor+" ("+diaTxt(new Date(t.entrada).getTime())+", entrada "+hm(new Date(t.entrada).getTime())+")? Dejará de contar y no se puede deshacer."))return;
    var r=await sb().from(T).delete().eq("id",id);if(r.error){alert("No se guardó: "+r.error.message);return}
    if(window.CITAS&&CITAS.toast)CITAS.toast("Turno quitado");admin(el,Object.assign({},o,{recargar:true}));
  }

  window.HORAS={META:META,H_CITA:H_CITA,H_REPETIDA:H_REPETIDA,turnos:turnos,montar:montar,admin:admin,semana:semana,resumen:resumen,_cierre:cierre,_fmt:fmt};
})();
