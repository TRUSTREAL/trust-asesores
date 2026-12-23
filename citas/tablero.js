/* tablero.js · desempeño en citas por asesor (Nuevo sistema de Lead Management)
   Lo usan Admin → Citas (una tarjeta por asesor) y Mis citas (la tarjeta del propio asesor), para que los dos vean los mismos números.
   - La cita sale de lo que el asesor registra en Mis citas (tabla citas): realizada y no anulada.
   - Cuenta la primera cita con cada cliente; las repetidas con el mismo cliente no suman.
   - Leads recibidos = asignaciones de la fila que no van "fuera de la fila".
   - Leads reasignados = los que se le quitaron por no contactarlos a tiempo (misma cuenta que Admin → Asesores).
   - Horas en oficina = solo el tiempo entre entrada y salida, con las reglas de cierre de horas.js; sin las horas que dan las citas.
   Parámetros al inicio. Necesita citas.js (CITAS); para las horas, horas.js (HORAS); y toma el orden de la fila de fila.js si está cargado. */
(function(){
  "use strict";
  const INI="2026-11-30";                    /* arranque del nuevo sistema: desde aquí cuenta el acumulado */
  const PISO=5;                              /* % de conversión debajo del cual se marca en rojo (piso del nivel C) */
  const ALERTA=7;                            /* días sin cita para marcarlo en rojo */
  const MOT_PLAZO="Sin contacto en plazo";   /* motivo con el que se registra el lead que se le quita al asesor por no contactarlo a tiempo */

  const MES=["ene","feb","mar","abr","may","jun","jul","ago","sep","oct","nov","dic"];
  const pad=n=>String(n).padStart(2,"0");
  const iso=d=>d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());
  const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const soloDig=t=>String(t||"").replace(/\D/g,"");
  const fechaC=f=>{const d=new Date(String(f).slice(0,10)+"T12:00:00");return d.getDate()+" "+MES[d.getMonth()]};
  /* nombre para saludar: sin la inicial que solo distingue a dos tocayos ("Paola M" → "Paola"; "Ana Lu" va completo) */
  const deTu=n=>String(n||"").trim().replace(/\s+[A-ZÁÉÍÓÚÑ]\.?$/,"");
  /* mismo cliente = mismo lead; si es cliente propio, mismo teléfono (solo los dígitos, sin espacios ni lada) */
  const cliente=c=>c.lead_id!=null?"L"+c.lead_id:(soloDig(c.cliente_telefono).length>=7?"T"+soloDig(c.cliente_telefono).slice(-10):"C"+c.id);

  /* lee una tabla completa, de 1000 en 1000. filtro (opcional) recibe la consulta y la regresa acotada */
  async function todo(tabla,cols,desde,filtro){
    let out=[],i=0;
    for(;;){let q=CITAS.sb().from(tabla).select(cols).order("created_at",{ascending:true}).range(i,i+999);if(desde)q=q.gte("created_at",desde);if(filtro)q=filtro(q);
      const r=await q;if(r.error)throw r.error;out=out.concat(r.data||[]);if(!r.data||r.data.length<1000)break;i+=1000}
    return out;
  }

  /* D = {cit, asg, est, rea, tur, rango}
     cit: citas (id, asesor, origen, estatus, anulada, fecha, hora, lead_id, cliente_telefono, created_at) · asg: fila_asignaciones (asesor, fuera, created_at)
     est: fila_estado · rea: lead_reasignaciones o null · tur: turnos de horas_oficina o null · rango: {ini, fin} para sumar las horas */
  function calc(D){
    const h0=iso(new Date()),f=c=>String(c.fecha).slice(0,10);
    const val=D.cit.filter(CITAS.valida).sort((a,b)=>CITAS.cuando(a)-CITAS.cuando(b)||String(a.created_at||"").localeCompare(String(b.created_at||"")));
    const visto={},prim=new Set();val.forEach(c=>{const k=cliente(c);if(!visto[k]){visto[k]=1;prim.add(c)}});   /* primera cita con cada cliente */
    const rec=D.asg.filter(x=>!x.fuera).map(x=>({a:x.asesor,d:iso(new Date(x.created_at))})).filter(x=>x.d>=INI);
    const est={};(D.est||[]).forEach(e=>est[e.asesor]=e);
    const nombres=[...new Set(((window.FILA&&FILA.ORDEN)||[]).concat(rec.map(x=>x.a)))];
    const per=a=>{   /* el periodo actual: desde INI hasta hoy */
      const cs=val.filter(c=>c.asesor===a&&f(c)>=INI),pr=cs.filter(c=>prim.has(c));
      const lt=pr.filter(c=>c.origen!=="propio").length,re=rec.filter(x=>x.a===a).length;
      return {rec:re,lt,pp:pr.length-lt,tot:pr.length,rep:cs.length-pr.length,conv:re?lt/re*100:null};
    };
    /* leads que se le quitaron por no contactarlos a tiempo y horas en oficina, sin las que dan las citas */
    const quit=D.rea?D.rea.filter(x=>x.de_asesor&&x.de_asesor!==x.a_asesor&&x.motivo===MOT_PLAZO&&iso(new Date(x.created_at))>=INI):null;
    const R=nombres.map(a=>{
      const ult=val.filter(c=>c.asesor===a).map(f).sort().pop()||null;
      return {a,A:per(a),rea:quit?quit.filter(x=>x.de_asesor===a).length:null,ofi:D.tur&&window.HORAS?HORAS.resumen(D.tur.filter(t=>t.asesor===a),[],D.rango,Date.now()).oficinaMin:null,ult,dias:ult?Math.max(0,Math.round((new Date(h0+"T12:00:00")-new Date(ult+"T12:00:00"))/864e5)):null,nd:!!(est[a]&&est[a].estado&&est[a].estado!=="disponible")};
    });
    /* lugar por conversión; nivel si se calculara hoy: A los 2 mejores, en rojo debajo del piso */
    [...R].sort((x,y)=>((y.A.conv==null?-1:y.A.conv)-(x.A.conv==null?-1:x.A.conv))||y.A.lt-x.A.lt||x.A.rec-y.A.rec||x.a.localeCompare(y.a,"es")).forEach((r,i)=>{r.pos=i+1});
    R.filter(r=>r.A.lt>0).sort((x,y)=>x.pos-y.pos).slice(0,2).forEach(r=>{r.top=true});
    R.forEach(r=>{r.low=r.A.rec>0&&r.A.conv<PISO});
    const A={rec:0,lt:0,pp:0,tot:0,rep:0};R.forEach(r=>{for(const j in A)A[j]+=r.A[j]});A.conv=A.rec?A.lt/A.rec*100:null;
    const otros={};val.filter(c=>prim.has(c)&&f(c)>=INI&&!nombres.includes(c.asesor)).forEach(c=>{otros[c.asesor]=(otros[c.asesor]||0)+1});
    return {R,A,h0,otros,prim,f};
  }

  /* La tarjeta de un asesor. o = {num, sel, equipo, wa, liga, propia, de}
     num: número que va a la izquierda (su lugar en la lista) · sel: tiene sus citas abiertas · equipo: TRUST_EQUIPO (foto y celular)
     wa: pone la liga para mandarle su resumen por WhatsApp · liga: página del portal donde el asesor ve su tarjeta (va en ese mensaje)
     propia: es la tarjeta que ve el propio asesor (no se pica ni lleva WhatsApp; dice su lugar de cuántos, o.de) */
  function tarjeta(r,o){
    o=o||{};
    const pc=v=>v==null?"—":Math.round(v)+"%",pl=(n,a,b)=>n+" "+(n===1?a:b);
    const a=r.a,A=r.A,e=(o.equipo||[]).find(x=>x.nombre===a)||{},m=/#o=([vhs])&p=(\d+)/.exec(e.foto_url||""),fo=m?m[1]:"s",p=m?+m[2]:50;
    const av=e.foto_url?`<div class="tb-av" style="background-image:url('${esc(e.foto_url.split("#")[0])}');background-position:${fo==="v"?"50% "+p+"%":fo==="h"?p+"% 50%":"50% 50%"}"></div>`:`<div class="tb-av">${esc(a.charAt(0))}</div>`;
    const al=r.dias==null||r.dias>=ALERTA,ult=r.dias==null?"Sin citas registradas":r.dias>=ALERTA?r.dias+" días sin cita":"Última cita: "+(r.dias===0?"hoy":r.dias===1?"ayer":"hace "+r.dias+" días");
    const niv=r.top?'<span class="pill ok">Nivel A hoy</span>':r.low?`<span class="pill bad">Bajo ${PISO}%</span>`:'<span class="pill n">Nivel B hoy</span>';
    const n=A.rec,k=Math.min(A.lt,n);
    const vis=!n?`<div class="tb-cap">Sin leads recibidos por la fila</div>`:
      (n>120?`<div class="tb-bar"><i style="width:${Math.round(k/n*100)}%"></i></div>`:`<div class="tb-dots ${n>42?"s":""}">${'<i class="on"></i>'.repeat(k)}${"<i></i>".repeat(n-k)}</div>`)+
      `<div class="tb-cap"><b>${A.lt}</b> ${A.lt===1?"cita":"citas"} de <b>${n}</b> ${n===1?"lead recibido":"leads recibidos"}</div>`;
    const row=(l,x,c)=>`<tr class="${c||""}"><td>${l}</td><td>${x}</td></tr>`;
    const rp=A.rep?`<div class="tb-rep">${pl(A.rep,"cita repetida con el mismo cliente no suma","citas repetidas con el mismo cliente no suman")}</div>`:"";
    let wa="";
    if(o.wa&&!o.propia){
      const cel=soloDig(e.celular).slice(-10);
      const msg=`Hola ${deTu(a)}, así vas en citas desde el ${fechaC(INI)}: ${pl(A.rec,"lead recibido","leads recibidos")}, ${pl(A.lt,"cita","citas")} con leads de TRUST (${pc(A.conv)}) y ${pl(A.pp,"cita propia","citas propias")}.`+(o.liga?`\n\nTu tarjeta completa está en Mis citas: ${o.liga}`:"");
      if(cel.length===10)wa=`<a class="tb-wa" href="https://wa.me/52${cel}?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener" title="Abre WhatsApp con su resumen ya escrito; tú decides si lo mandas"><span>Mandarle su resumen por WhatsApp</span><span aria-hidden="true">→</span></a>`;
    }
    const abre=o.propia?`<article class="tb tb-mia ${r.top?"tb-a":""} ${r.low?"tb-c":""}" aria-label="Tu desempeño en citas">`
      :`<article class="tb ${r.top?"tb-a":""} ${r.low?"tb-c":""} ${o.sel?"tb-sel":""}" data-tb="${esc(a)}" tabindex="0" role="button" aria-expanded="${!!o.sel}" aria-label="Ver las citas de ${esc(a)}">`;
    return `${abre}
      <div class="tb-who">${o.propia?"":`<span class="tb-rk">${o.num==null?"":o.num}</span>`}${av}<div class="tb-nm"><div class="tb-n1"><b>${esc(a)}</b>${niv}</div><span class="tb-u ${al?"al":""}">${ult}${r.nd?" <em>· No disponible</em>":""}</span></div></div>
      <div class="tb-main"><div><div class="tb-pct">${A.conv==null?"—":Math.round(A.conv)+"<small>%</small>"}</div><div class="tb-pl">conversión${o.propia&&o.de?` · lugar ${r.pos} de ${o.de}`:""}</div></div><div>${vis}</div></div>
      <table class="tb-t"><tbody>
        ${row("Leads recibidos",A.rec)}${row("Citas con lead TRUST",A.lt)}${row("Citas propias",A.pp)}${row("Total de citas",A.tot,"tot")}
        ${row("Leads reasignados",r.rea==null?"—":r.rea,r.rea?"mal":"")}${row("Horas en oficina",r.ofi==null?"—":r.ofi<1?"0 h":HORAS._fmt(r.ofi))}
      </tbody></table>
      ${rp||wa?`<div class="tb-ft">${rp}${wa}</div>`:""}</article>`;
  }

  /* estilo de la tarjeta (usa los colores de la página: --card, --line, --green, --ok, --bad, --dim, --ink, --ok-bg, --serif) */
  let cssOk=false;
  function css(){
    if(cssOk)return;cssOk=true;const st=document.createElement("style");st.id="tb-css";
    st.textContent=
    ".tb{background:var(--card);border:1px solid var(--line);border-top:4px solid var(--line-2);border-radius:16px;box-shadow:0 1px 2px rgba(23,63,53,.05),0 8px 22px rgba(23,63,53,.05);padding:16px 18px 14px;display:flex;flex-direction:column;gap:14px;min-width:0;cursor:pointer;transition:box-shadow .15s}"+
    ".tb:hover{box-shadow:0 2px 4px rgba(23,63,53,.08),0 12px 28px rgba(23,63,53,.11)}"+
    ".tb:focus-visible{outline:2px solid var(--green);outline-offset:2px}"+
    ".tb.tb-a{border-top-color:var(--ok)}.tb.tb-c{border-top-color:var(--bad)}.tb.tb-sel{outline:2px solid var(--green);outline-offset:2px}"+
    ".tb.tb-mia,.tb.tb-mia:hover{cursor:default;box-shadow:0 1px 2px rgba(23,63,53,.05),0 8px 22px rgba(23,63,53,.05)}"+
    ".tb-who{display:flex;align-items:flex-start;gap:11px;min-width:0;min-height:58px}"+
    ".tb-rk{font-family:var(--serif);font-size:15px;color:var(--dim);min-width:14px;text-align:center;flex:none;line-height:44px}"+
    ".tb-av{width:44px;height:44px;border-radius:50%;background:var(--green) center/cover no-repeat;color:#fff;display:grid;place-items:center;font-family:var(--serif);font-size:18px;flex:none}"+
    ".tb-nm{min-width:0;flex:1;padding-top:3px}"+
    ".tb-n1{display:flex;align-items:center;gap:8px;min-width:0}"+
    ".tb-nm b{flex:1;min-width:0;font-family:var(--serif);font-weight:500;font-size:19px;color:var(--green);line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}"+
    ".tb-u{display:block;font-size:12px;color:var(--dim);line-height:1.3;margin-top:2px}"+
    ".tb-u.al{color:var(--bad);font-weight:600}.tb-u em{font-style:normal;font-weight:400;color:var(--dim)}"+
    ".pill.n{color:var(--dim)}"+
    ".tb-main{display:grid;grid-template-columns:auto minmax(0,1fr);gap:16px;align-items:center;min-height:68px}"+
    ".tb-pct{font-family:var(--serif);font-size:46px;line-height:.95;color:var(--green);white-space:nowrap}"+
    ".tb-pct small{font-size:22px;margin-left:1px}"+
    ".tb.tb-c .tb-pct{color:var(--bad)}"+
    ".tb-pl{font-size:11px;color:var(--dim);margin-top:5px}"+
    ".tb-dots{display:flex;flex-wrap:wrap;gap:3px}"+
    ".tb-dots i{width:11px;height:11px;border-radius:3px;background:#E3DDCE}"+
    ".tb-dots i.on{background:var(--green)}"+
    ".tb-dots.s i{width:8px;height:8px;border-radius:2px}"+
    ".tb-bar{height:11px;border-radius:6px;background:#E3DDCE;overflow:hidden}.tb-bar i{display:block;height:100%;background:var(--green);border-radius:6px}"+
    ".tb-cap{font-size:11.5px;color:var(--dim);margin-top:6px;line-height:1.3}"+
    ".tb-cap b{color:var(--ink);font-weight:600}"+
    /* la tabla va 8 px más ancha por lado: así la franja del total respira sin mover los textos */
    ".tb-t{font-size:13px;border-top:1px solid var(--line-2);width:calc(100% + 16px);margin:0 -8px}"+
    ".tb-t td{padding:6px 0;border-bottom:1px solid var(--line);vertical-align:baseline;white-space:nowrap}"+
    ".tb-t td:first-child{padding-left:8px}.tb-t td:last-child{padding-right:8px}"+
    ".tb-t td+td{text-align:right;font-variant-numeric:tabular-nums;font-weight:500}"+
    /* total de citas: franja en el verde bajito del portal */
    ".tb-t tr.tot td{font-weight:600;color:var(--green);background:var(--ok-bg);border-bottom-color:transparent}"+
    ".tb-t tr.tot td:first-child{border-radius:8px 0 0 8px}.tb-t tr.tot td:last-child{border-radius:0 8px 8px 0}"+
    ".tb-t tr:has(+tr.tot) td{border-bottom-color:transparent}"+
    ".tb-t tr.mal td+td{color:var(--bad);font-weight:600}"+
    ".tb-t tr:last-child td{border-bottom:0}"+
    ".tb-ft{margin-top:auto;display:flex;flex-direction:column;gap:7px}"+
    ".tb-rep{font-size:11.5px;color:var(--dim);line-height:1.35}"+
    ".tb-wa{font-size:12px;font-weight:500;color:var(--green);text-decoration:none;border-top:1px solid var(--line);padding-top:9px;display:flex;justify-content:space-between;gap:8px}"+
    ".tb-wa:hover{text-decoration:underline}"+
    "@media print{.tb-wa{display:none!important}.tb{break-inside:avoid;box-shadow:none}}";
    (document.head||document.documentElement).appendChild(st);
  }
  css();

  window.TABLERO={INI:INI,PISO:PISO,ALERTA:ALERTA,MOT_PLAZO:MOT_PLAZO,todo:todo,calc:calc,tarjeta:tarjeta,css:css,fechaC:fechaC,deTu:deTu,cliente:cliente};
})();
