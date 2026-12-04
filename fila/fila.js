/* fila.js · Nuevo sistema de Lead Management · Fase 3: la fila
   Reparte los leads por rondas y le sugiere a Berna a quién le toca el siguiente.
   - Diciembre: reparto parejo (cada asesor disponible recibe uno por ronda, en el orden de ORDEN).
   - Desde el 4 de enero: ronda ponderada por nivel (A = 3 turnos, B = 2, C = 1, intercalados). Todos son B hasta que la Fase 5 calcule niveles.
   - Se salta (sin penalización y sin recuperar el turno): "no disponible" y quien no juntó la meta de horas la semana anterior.
   - Fuera de la fila (no gasta turno ni cuenta como recibido): rentas, cliente que pide asesor por nombre y teléfonos duplicados.
   - Si Berna asigna a otro asesor distinto al sugerido, queda como "manual" con su motivo y la fila no se mueve.
   Parámetros al inicio: orden, siguiente de arranque, pesos y fechas. */
(function(){
  "use strict";
  var ORDEN=["Paola","Fanny","Ramsés","Paola M","Ana Lu","Majo","María","Carlos"];   /* Paola Almaguer, Fanny de la Cuesta, Ramsés Mazariegos, Paola Medina, Ana Lu Moreno, Majo Puerto, María Tirado */
  var ARRANQUE="Majo";                                   /* el primero que recibe cuando la fila empieza vacía */
  var PESO={A:3,B:2,C:1};
  var PONDERADA_DESDE=new Date(2027,0,4,0,0,0).getTime();   /* 4 de enero de 2027 en adelante: fila ponderada */
  var INICIO=new Date(2026,10,30,0,0,0).getTime();         /* arranque del nuevo sistema */
  var MOTIVOS_FUERA=["Renta (va al opcionador)","Pidió asesor por nombre","Teléfono duplicado","Corretaje con Inmobiliaria","Nueva Opción","Otro"];
  var SB_URL="https://xshhjvdmkuqesdlvczbb.supabase.co",SB_KEY="sb_publishable_5erZfpELyuncW1nrReTaZw_BQj0bc-P",_db=null;
  var ESTADOS={disponible:"Disponible",no_disponible:"No disponible"};
  var S={det:false,ok:false,fallo:false,estados:{},asign:[],hrs:null,calc:null,cargando:null};
  var esc=function(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})};
  var pad=function(n){return String(n).padStart(2,"0")};
  var iso=function(d){return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())};
  function db(){
    if(_db)return _db;
    try{if(typeof sb!=="undefined"&&sb)return(_db=sb)}catch(e){}
    if(window.CITAS&&CITAS.sb)return(_db=typeof CITAS.sb==="function"?CITAS.sb():CITAS.sb);
    return(_db=window.SBC||window.supabase.createClient(SB_URL,SB_KEY));
  }
  var quien=function(){return(window.AUTH&&(window.AUTH.real||window.AUTH.nombre))||"Admin"};
  function puede(){try{var A=window.AUTH;return !!(A&&A.nombre&&!A.viendoComo&&!localStorage.getItem("trust_sin_ping")&&!localStorage.getItem("trust_ver_como"))}catch(e){return false}}

  /* ---------- la secuencia de una ronda ---------- */
  function regimen(ahora){return (ahora||Date.now())>=PONDERADA_DESDE?"ponderada":"pareja"}
  function nivel(a){return(S.estados[a]&&S.estados[a].nivel)||"B"}
  function secuencia(reg){
    var maxP=reg==="pareja"?1:3,out=[];
    for(var k=1;k<=maxP;k++)ORDEN.forEach(function(a){var p=reg==="pareja"?1:PESO[nivel(a)];if(p>=k)out.push(a)});
    return out;
  }
  function lunesActual(){var d=new Date();d=new Date(d.getFullYear(),d.getMonth(),d.getDate());d.setDate(d.getDate()-((d.getDay()+6)%7));return d}

  /* ---------- por qué se salta a alguien ---------- */
  function omitido(a){
    var e=S.estados[a]||{};
    if(e.estado==="no_disponible"||e.estado==="en_pausa")return"No disponible";   /* en_pausa ya no existe: los que lo tenían guardado cuentan como no disponibles */
    var h=S.hrs&&S.hrs[a];
    if(h&&!h.cumple&&e.perdon_semana!==iso(lunesActual()))return"No juntó las "+(window.HORAS?HORAS.META:12)+" h de la semana pasada";
    return"";
  }
  /* ---------- a quién le toca ---------- */
  function calcular(){
    var reg=regimen(),seq=secuencia(reg),last=null;
    for(var i=0;i<S.asign.length;i++){var x=S.asign[i];if(!x.fuera&&x.ronda!=null&&x.pos!=null&&x.origen!=="manual"){last=x;break}}
    var R,pos;
    if(!last){R=1;var ix=seq.indexOf(ARRANQUE);pos=ix<0?-1:ix-1}
    else if(last.regimen!==reg){R=last.ronda+1;pos=-1}
    else{R=last.ronda;pos=last.pos}
    var r=R,p=pos,sig=null,saltos=[],prox=[],g=0;
    while(prox.length<10&&g++<seq.length*4+6){
      p++;if(p>=seq.length){r++;p=0}
      var a=seq[p],m=omitido(a);
      if(m){saltos.push({asesor:a,motivo:m});prox.push({asesor:a,salta:m,ronda:r,pos:p});continue}
      var it={asesor:a,ronda:r,pos:p,regimen:reg};prox.push(it);if(!sig)sig=it;
    }
    return{siguiente:sig,proximos:prox,regimen:reg,ronda:R};
  }

  /* ---------- datos ---------- */
  async function cargar(){
    if(S.cargando)return S.cargando;
    S.cargando=(async function(){
      try{
        var a=await db().from("fila_estado").select("*");if(a.error)throw a.error;
        var b=await db().from("fila_asignaciones").select("*").gte("created_at",new Date(INICIO).toISOString()).order("created_at",{ascending:false}).limit(1000);if(b.error)throw b.error;
        S.estados={Carlos:{asesor:"Carlos",estado:"no_disponible"}};(a.data||[]).forEach(function(r){S.estados[r.asesor]=r});S.asign=b.data||[];S.ok=true;S.fallo=false;
      }catch(e){S.ok=false;S.fallo=true;S.cargando=null;return S}
      S.hrs=null;
      try{                                                       /* quien no juntó la meta la semana pasada se salta esta semana */
        var lun=lunesActual(),ant={ini:new Date(lun.getTime()-7*864e5),fin:lun};
        if(window.HORAS&&window.CITAS&&ant.ini.getTime()>=INICIO){
          var tu=await HORAS.turnos(ant),ci=await CITAS.listar({desde:iso(ant.ini),hasta:iso(new Date(lun.getTime()-864e5))});
          S.hrs={};ORDEN.forEach(function(n){var r=HORAS.resumen(tu.filter(function(t){return t.asesor===n}),ci.filter(function(c){return c.asesor===n}),ant,Date.now());S.hrs[n]=r});
        }
      }catch(e){S.hrs=null}
      S.calc=calcular();S.cargando=null;return S;
    })();
    return S.cargando;
  }
  async function setEstado(asesor,estado){
    var cur=S.estados[asesor]||{};
    var row={asesor:asesor,estado:estado,nivel:cur.nivel||"B",perdon_semana:cur.perdon_semana||null,actualizado_por:quien(),actualizado_en:new Date().toISOString()};
    var r=await db().from("fila_estado").upsert(row,{onConflict:"asesor"});if(r.error)throw r.error;
    S.estados[asesor]=Object.assign({},cur,row);S.calc=calcular();
  }
  async function perdonar(asesor){
    var cur=S.estados[asesor]||{};
    var row={asesor:asesor,estado:cur.estado||"disponible",nivel:cur.nivel||"B",perdon_semana:iso(lunesActual()),actualizado_por:quien(),actualizado_en:new Date().toISOString()};
    var r=await db().from("fila_estado").upsert(row,{onConflict:"asesor"});if(r.error)throw r.error;
    S.estados[asesor]=Object.assign({},cur,row);S.calc=calcular();
  }
  /* ---------- registrar una asignación ---------- */
  async function registrar(o){
    /* o: {lead_id, asesor, fuera, motivoFuera, motivoManual, reasignacion} */
    await cargar();var c=S.calc,sug=c&&c.siguiente;
    var row={lead_id:o.lead_id||null,asesor:o.asesor,sugerido:sug?sug.asesor:null,por:quien()};
    if(o.fuera){row.origen="fuera";row.fuera=true;row.motivo=o.motivoFuera||null}
    else if(sug&&o.asesor===sug.asesor){row.origen=o.reasignacion?"reasignacion":"sugerida";row.ronda=sug.ronda;row.pos=sug.pos;row.regimen=sug.regimen;row.motivo=o.motivoManual||null}
    else{row.origen=o.reasignacion?"reasignacion":"manual";row.motivo=o.motivoManual||null}
    var r=await db().from("fila_asignaciones").insert(row).select().single();if(r.error)throw r.error;
    S.asign.unshift(r.data);S.calc=calcular();return r.data;
  }

  /* ---------- estilo ---------- */
  var cssOk=false;
  function css(){
    if(cssOk)return;cssOk=true;var st=document.createElement("style");
    st.textContent=
    ".fl-card{background:#fff;border:1px solid #E6E0D2;border-radius:16px;padding:16px 18px;margin-bottom:18px}"+
    ".fl-top{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}"+
    ".fl-t{font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:#6B706D;font-weight:600}"+
    ".fl-sig{font-family:Lora,Georgia,serif;font-size:30px;color:#173F35;line-height:1.1}.fl-sig small{font-family:Poppins,system-ui,sans-serif;font-size:12px;color:#6B706D;margin-left:8px}"+
    ".fl-prox{display:flex;gap:6px;flex-wrap:wrap;margin:10px 0 4px}.fl-p{border:1px solid #D9D2C3;border-radius:999px;padding:4px 11px;font-size:12.5px;background:#FAF8F2}.fl-p.n{background:#173F35;color:#fff;border-color:#173F35;font-weight:600}.fl-p.s{opacity:.55;text-decoration:line-through}"+
    ".fl-tb{width:100%;border-collapse:collapse;font-size:13px;margin-top:8px}.fl-tb th{text-align:left;font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:#6B706D;font-weight:500;padding:6px 8px;border-bottom:1px solid #E6E0D2}.fl-tb td{padding:7px 8px;border-bottom:1px solid #F0EBDD;vertical-align:middle}.fl-tb tr:last-child td{border-bottom:0}"+
    ".fl-pill{display:inline-block;border-radius:999px;padding:2px 9px;font-size:11.5px;font-weight:600}.fl-pill.ok{background:#E3F1EA;color:#1F6B49}.fl-pill.w{background:#FBF0D6;color:#8A5D05}.fl-pill.bad{background:#FCE6E2;color:#A8342A}"+
    ".fl-sel{border:1px solid #D9D2C3;border-radius:999px;padding:5px 10px;font:inherit;font-size:12.5px;background:#fff}"+
    ".fl-btn{border:1px solid #D9D2C3;background:#fff;border-radius:999px;padding:5px 12px;font:600 12px Poppins,system-ui,sans-serif;cursor:pointer}.fl-btn:hover{border-color:#173F35}"+
    ".fl-hint{display:flex;align-items:center;gap:10px;flex-wrap:wrap;background:#F3F7F5;border:1px solid #CFE0D8;border-radius:12px;padding:9px 12px;margin:0 0 10px;font-size:13px}.fl-hint b{color:#173F35}"+
    ".fl-fuera{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:8px;font-size:12.5px}"+
    ".fl-est{display:inline-flex;align-items:center;gap:8px;background:linear-gradient(135deg,rgba(23,63,53,.55),rgba(23,63,53,.38));border:1px solid rgba(255,255,255,.28);border-radius:999px;padding:7px 14px;color:#fff;font:500 13px Poppins,system-ui,sans-serif;margin-bottom:16px;backdrop-filter:blur(14px)}.fl-est select{border:0;border-radius:999px;padding:5px 10px;font:600 12.5px Poppins,system-ui,sans-serif;color:#173F35;background:#fff}";
    (document.head||document.documentElement).appendChild(st);
  }

  /* ---------- panel de la fila (Lead Management) ---------- */
  function panel(id){
    css();var el=typeof id==="string"?document.getElementById(id):id;if(!el)return;
    if(!S.ok){el.innerHTML=S.fallo?'<div class="fl-card"><div class="fl-t">La fila</div><p style="margin:6px 0 0;font-size:13px">Todavía no está activa: falta correr <b>sql/fila.sql</b> en Supabase.</p></div>':"";return}
    var c=S.calc||calcular(),sig=c.siguiente;
    var mes=iso(new Date()).slice(0,7),sem0=lunesActual().getTime();
    var cuenta=function(a,desde){return S.asign.filter(function(x){return x.asesor===a&&!x.fuera&&new Date(x.created_at).getTime()>=desde}).length};
    var mes0=new Date(new Date().getFullYear(),new Date().getMonth(),1).getTime();
    var fuera=S.asign.filter(function(x){return x.fuera&&new Date(x.created_at).getTime()>=mes0}).length,manual=S.asign.filter(function(x){return x.origen==="manual"&&new Date(x.created_at).getTime()>=mes0}).length;
    el.innerHTML='<div class="fl-card"><div class="fl-top"><div><div class="fl-t">La fila · '+(c.regimen==="pareja"?"reparto parejo":"ronda ponderada")+' · ronda '+c.ronda+'</div>'+
      '<div class="fl-sig">'+(sig?'Sigue: <b>'+esc(sig.asesor)+'</b>':'Nadie disponible')+(sig?'<small>indícale a Berna que se lo asigne</small>':"")+'</div></div>'+
      '<div style="text-align:right"><div class="hint" style="margin:0 0 6px;font-size:12px;color:#6B706D">Este mes: '+fuera+' fuera de la fila · '+manual+' manual'+(manual===1?"":"es")+'</div><button type="button" class="fl-btn" id="flDet">'+(S.det?'Ocultar detalle ▴':'Detalle ▾')+'</button></div></div>'+
      '<div class="fl-prox">'+c.proximos.map(function(p,i){return '<span class="fl-p '+(p.salta?"s":(p===c.proximos.filter(function(q){return !q.salta})[0]?"n":""))+'" title="'+(p.salta?esc(p.salta):"Ronda "+p.ronda)+'">'+esc(p.asesor)+'</span>'}).join("")+'</div>'+
      '<div class="fl-det" style="display:'+(S.det?'block':'none')+'"><div style="overflow-x:auto"><table class="fl-tb"><thead><tr><th>Asesor</th><th>Estado</th><th>En la fila</th><th style="text-align:right">Esta semana</th><th style="text-align:right">Este mes</th><th></th></tr></thead><tbody>'+
      ORDEN.map(function(a){var e=S.estados[a]||{},om=omitido(a),h=S.hrs&&S.hrs[a];
        return '<tr><td><b>'+esc(a)+'</b></td><td><select class="fl-sel" data-fe="'+esc(a)+'">'+Object.keys(ESTADOS).map(function(k){return '<option value="'+k+'"'+((e.estado||"disponible")===k?" selected":"")+'>'+ESTADOS[k]+'</option>'}).join("")+'</select></td>'+
          '<td>'+(om?'<span class="fl-pill '+(/hora|h de/.test(om)?"bad":"w")+'">Se salta · '+esc(om)+'</span>':'<span class="fl-pill ok">Entra</span>')+(h&&!h.cumple&&e.perdon_semana!==iso(lunesActual())?' <button class="fl-btn" data-fp="'+esc(a)+'" title="Que esta semana sí entre aunque no juntó las horas">Perdonar</button>':"")+(e.perdon_semana===iso(lunesActual())?' <span class="fl-pill ok">perdonado esta semana</span>':"")+'</td>'+
          '<td style="text-align:right">'+cuenta(a,sem0)+'</td><td style="text-align:right">'+cuenta(a,mes0)+'</td><td style="color:#6B706D;font-size:11.5px">nivel '+nivel(a)+'</td></tr>'}).join("")+'</tbody></table></div>'+
      '<p class="hint" style="margin:10px 0 0;font-size:12px;color:#6B706D">Quien se salta no pierde nada en su nivel, pero tampoco recupera el turno. Fuera de la fila: rentas, cliente que pide asesor por nombre y teléfonos duplicados.</p></div></div>';
    var bd=el.querySelector("#flDet");if(bd)bd.onclick=function(){S.det=!S.det;el.querySelector(".fl-det").style.display=S.det?"block":"none";bd.textContent=S.det?"Ocultar detalle ▴":"Detalle ▾"};
    el.querySelectorAll("[data-fe]").forEach(function(s){s.onchange=async function(){try{await setEstado(s.dataset.fe,s.value);if(window.toast)toast(s.dataset.fe+": "+ESTADOS[s.value]);panel(el);refrescarHint()}catch(e){if(window.toast)toast("No se guardó: "+(e.message||e),true)}}});
    el.querySelectorAll("[data-fp]").forEach(function(b){b.onclick=async function(){try{await perdonar(b.dataset.fp);if(window.toast)toast("Perdonado: "+b.dataset.fp+" entra esta semana");panel(el);refrescarHint()}catch(e){if(window.toast)toast("No se guardó: "+(e.message||e),true)}}});
  }

  /* ---------- sugerencia dentro del formulario de nuevo lead ---------- */
  var HINT=null;
  function hint(id,elegir){
    css();HINT={el:typeof id==="string"?document.getElementById(id):id,elegir:elegir};refrescarHint();
  }
  function refrescarHint(){
    if(!HINT||!HINT.el)return;
    var el=HINT.el;if(!S.ok){el.innerHTML="";return}
    var sig=(S.calc||calcular()).siguiente,prevF=document.getElementById("flFuera"),fuera=!!(prevF&&prevF.checked),prevM=(document.getElementById("flFueraMot")||{}).value;
    el.innerHTML='<div class="fl-hint">'+(sig?'<span>La fila sugiere: <b>'+esc(sig.asesor)+'</b></span> <button type="button" class="fl-btn" id="flUsar">Asignar a '+esc(sig.asesor)+'</button>':'<span><b>Nadie disponible en la fila</b>. Elige a quién asignarlo.</span>')+'</div>'+
      '<label class="fl-fuera"><input type="checkbox" id="flFuera"'+(fuera?" checked":"")+'> Fuera de la fila <span style="color:#6B706D">(no gasta turno ni cuenta como recibido)</span> '+
      '<select class="fl-sel" id="flFueraMot"'+(fuera?"":" disabled")+'>'+MOTIVOS_FUERA.map(function(m){return '<option'+(m===prevM?" selected":"")+'>'+esc(m)+'</option>'}).join("")+'</select></label>';
    var u=document.getElementById("flUsar");if(u)u.onclick=function(){HINT.elegir(sig.asesor)};
    var f=document.getElementById("flFuera");f.onchange=function(){document.getElementById("flFueraMot").disabled=!f.checked};
  }
  function sugerirFuera(motivo){var f=document.getElementById("flFuera");if(!f)return;f.checked=true;var m=document.getElementById("flFueraMot");if(m){m.disabled=false;m.value=motivo}}
  function limpiarFuera(){var f=document.getElementById("flFuera");if(f){f.checked=false;var m=document.getElementById("flFueraMot");if(m)m.disabled=true}}
  function sugerido(){var c=S.calc;return c&&c.siguiente?c.siguiente.asesor:null}
  /* el siguiente en la fila que no sea 'excepto' (para reasignar un lead vencido a quien sigue) */
  function sugeridoDistinto(excepto){var c=S.calc;if(!c)return null;for(var i=0;i<c.proximos.length;i++){var p=c.proximos[i];if(!p.salta&&p.asesor!==excepto)return p.asesor}return null}

  /* ---------- al guardar un lead nuevo ---------- */
  /* devuelve null si se cancela; si la fila no está activa devuelve {sinFila:true} */
  async function antes(asesor){
    await cargar();if(!S.ok)return{sinFila:true};
    var f=document.getElementById("flFuera"),sug=sugerido();
    if(f&&f.checked)return{fuera:true,motivoFuera:(document.getElementById("flFueraMot")||{}).value||MOTIVOS_FUERA[0],asesor:asesor};
    if(sug&&asesor===sug)return{asesor:asesor};
    var m=window.prompt("Estás asignando a "+asesor+" y la fila sugiere a "+(sug||"nadie")+".\nEscribe el motivo (obligatorio, queda registrado):");
    if(m===null)return null;if(!m.trim()){alert("Escribe el motivo para asignarlo fuera de la fila");return null}
    return{asesor:asesor,motivoManual:m.trim()};
  }
  async function despues(info,leadId){
    if(!info||info.sinFila)return;
    try{await registrar({lead_id:leadId,asesor:info.asesor,fuera:info.fuera,motivoFuera:info.motivoFuera,motivoManual:info.motivoManual})}
    catch(e){if(window.toast)toast("El lead se guardó, pero no se registró en la fila: "+(e.message||e),true)}
  }

  /* ---------- disponibilidad del asesor, en su menú ---------- */
  async function montarEstado(id,asesor){
    css();var el=typeof id==="string"?document.getElementById(id):id;if(!el||!asesor||ORDEN.indexOf(asesor)<0){if(el)el.hidden=true;return}
    await cargar();if(!S.ok){el.hidden=true;return}
    var e=S.estados[asesor]||{},ro=!puede();
    el.hidden=false;
    el.innerHTML='<span class="fl-est">Mi disponibilidad para recibir leads <select id="flMiEst"'+(ro?' disabled':'')+'>'+Object.keys(ESTADOS).map(function(k){return '<option value="'+k+'"'+((e.estado||"disponible")===k?" selected":"")+'>'+ESTADOS[k]+'</option>'}).join("")+'</select></span>';
    var s=document.getElementById("flMiEst");
    if(s&&!ro)s.onchange=async function(){try{await setEstado(asesor,s.value);if(window.CITAS&&CITAS.toast)CITAS.toast("Listo: "+ESTADOS[s.value])}catch(er){if(window.CITAS&&CITAS.toast)CITAS.toast("No se guardó: "+(er.message||er),true)}};
  }

  window.FILA={ORDEN:ORDEN,cargar:cargar,panel:panel,hint:hint,sugerido:sugerido,sugeridoDistinto:sugeridoDistinto,sugerirFuera:sugerirFuera,limpiarFuera:limpiarFuera,antes:antes,despues:despues,registrar:registrar,montarEstado:montarEstado,ok:function(){return S.ok},_S:S,_calc:calcular};
})();
