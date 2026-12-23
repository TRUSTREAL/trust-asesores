const SB="https://xshhjvdmkuqesdlvczbb.supabase.co/rest/v1/",KEY="sb_publishable_5erZfpELyuncW1nrReTaZw_BQj0bc-P";
const q=new URLSearchParams(location.search),PID=(window.TRUST_PROYECTO||q.get("p")||"").trim(),ASE=(q.get("a")||"").trim();
const OFICINA="523333765616";
/* Datos que aún no se capturan en Admin: van aquí por proyecto. Lo demás se lee en vivo del portal. */
const EXTRA={
  lazaro:{
    frase:"Dos torres de departamentos con terraza, a un paso de los Arcos del Milenio.",
    ciudad:"Guadalajara",
    direccion:"Calz. Lázaro Cárdenas 2718, Jardines del Bosque, 44520 Guadalajara, Jal.",
    maps:"https://maps.app.goo.gl/Wc4aFGC4EadmAAyT8",
    poi:[["Parque Arboledas",1],["Arcos del Milenio",2],["Expo Guadalajara",5],["Mercado de Abastos",5]],
    orden:["Luna","Día","Eclipse","La Paz"],
    plantas:{"Luna":"pl-luna.jpg","Día":"pl-dia.jpg","Eclipse":"pl-eclipse.jpg","La Paz":"pl-lapaz.jpg"},
    /* copias ligeras de los renders para que cargue rápido en celular */
    local:{portada:"portada.jpg",p2_cover:"fachada.jpg",p2_6:"aerea.jpg",p2_7:"noche.jpg",p2_1:"int-terraza.jpg",p2_2:"estancia.jpg",p2_3:"recamara.jpg",p2_5:"loft.jpg",p4_hero:"am-hero.jpg",p4_1:"am-terraza.jpg",p4_2:"am-gym.jpg",p4_4:"am-lobby.jpg"},
    exteriores:["p2_cover","p2_6","p2_7"],
    etiquetas:{p2_cover:"Fachada",p2_6:"Vista aérea",p2_7:"Al atardecer",p2_1:"Estancia con terraza",p2_2:"Estancia y cocina",p2_3:"Recámara",p2_5:"Loft",p4_1:"Terraza con comedor"},
    amenidades:["p4_hero","p4_2","p4_4","p4_1"]
  }
};
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const $=s=>document.querySelector(s);
const get=async p=>{const r=await fetch(SB+p,{headers:{apikey:KEY,Authorization:"Bearer "+KEY}});if(!r.ok)throw new Error("HTTP "+r.status);return r.json()};
const mxn=n=>"$"+Math.round(n).toLocaleString("es-MX");
const m2=n=>(Math.round(n*10)/10).toString();
const MES=["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"];
const rgb=h=>{const m=/^#?([0-9a-f]{6})$/i.exec(h||"");if(!m)return null;const n=parseInt(m[1],16);return[n>>16,n>>8&255,n&255]};
const lum=c=>{const f=v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)};return .2126*f(c[0])+.7152*f(c[1])+.0722*f(c[2])};
const mezcla=(c,k)=>"rgb("+c.map(v=>Math.round(v*k)).join(",")+")";
const ytId=u=>{const m=/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/.exec(u||"");return m?m[1]:""};
const PLAY='<svg aria-hidden="true" width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>';
const WA='<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.5 8.5 0 0 1-12.6 7.4L3 20l1.2-5.1A8.5 8.5 0 1 1 21 11.5z"/></svg>';

async function iniciar(){
  if(!PID){$("#pg").innerHTML='<div class="msg">Falta el proyecto en la liga.</div>';return}
  let p,U,cz,ob,as=null,ms=null;
  try{
    const e=encodeURIComponent(PID);
    const R=await Promise.all([get("proyectos?select=*&id=eq."+e),get("unidades?select=estatus,tipo,torre,nivel,m2int,m2terr,parking,precio,recamaras,banos&proyecto_id=eq."+e),
      get("proyecto_cotizacion?select=colores,slots,textos&proyecto_id=eq."+e).catch(()=>[]),get("obra_avance?select=*&proyecto_id=eq."+e).catch(()=>[]),
      ASE?get("asesores?select=nombre,nombre_completo,celular,foto_url,activo&nombre=eq."+encodeURIComponent(ASE)).catch(()=>[]):Promise.resolve([]),
      get("proyecto_micrositio?select=activo,datos&proyecto_id=eq."+e).catch(()=>[])]);
    p=R[0][0];U=R[1]||[];cz=R[2][0]||{};ob=R[3][0]||null;as=(R[4]||[]).find(a=>a.activo!==false)||null;ms=(R[5]||[])[0]||null;
  }catch(err){$("#pg").innerHTML='<div class="msg">No se pudo cargar el proyecto. Intenta de nuevo en un momento.</div>';return}
  if(!p){$("#pg").innerHTML='<div class="msg">Este proyecto no está disponible.</div>';return}
  /* Configuración del micrositio: lo capturado en Admin (tabla proyecto_micrositio) manda; EXTRA es el respaldo fijo. */
  const E=EXTRA[p.id]||{},M=ms&&ms.datos&&typeof ms.datos==="object"?ms.datos:null,S=cz.slots||{},T=cz.textos||{};
  const previa=q.get("v")==="0";
  if(!previa&&((ms&&ms.activo===false)||(!ms&&!EXTRA[p.id]))){$("#pg").innerHTML='<div class="msg">Este proyecto no está disponible.</div>';return}
  const KG=["p2_cover"].concat(Array.from({length:8},(_,i)=>"p2_"+(i+1))),KA=["p4_hero"].concat(Array.from({length:8},(_,i)=>"p4_"+(i+1)));
  const X={ciudad:M?M.ciudad:E.ciudad,direccion:M?M.direccion:E.direccion,maps:M?M.maps:E.maps,producto:(M&&M.producto)||E.producto,
    poi:M?(M.poi||[]).filter(x=>x&&x[0]):E.poi,orden:(M&&M.orden&&M.orden.length?M.orden:E.orden)||[],portada:(M&&M.portada)||"portada"};
  /* color del proyecto: el principal de la cotización, oscurecido hasta que el texto blanco se lea */
  const c=rgb((cz.colores||{}).principal);
  if(c){let k=1;while(lum(c.map(v=>v*k))>.13&&k>.3)k-=.05;document.documentElement.style.setProperty("--t",mezcla(c,k))}
  const lig=k=>{const l=M&&M.local&&M.local[k];return l&&l.url&&S[k]&&l.src===S[k].url?l.url:(E.local&&E.local[k]?"/proyecto/img/"+p.id+"/"+E.local[k]:"")};
  const img=k=>{const s=S[k];if(!s||!s.url)return"";return lig(k)||s.url};
  const pos=k=>"object-position:center "+((S[k]&&S[k].pos!=null)?S[k].pos:50)+"%";
  const et=k=>{const g=M&&((M.gal&&M.gal[k])||(M.am&&M.am[k]));return (g&&g.t!=null?g.t:(E.etiquetas&&E.etiquetas[k])||(S[k]&&S[k].nombre))||""};
  const planta=t=>{const x=M&&M.plantas&&M.plantas[t];return x&&x.url?x.url:(E.plantas&&E.plantas[t]?"/proyecto/img/"+p.id+"/"+E.plantas[t]:"")};
  document.title=p.nombre+" · TRUST realtor®";
  /* registra que se abrió la liga: una vez por dispositivo y por día; con ?v=0 (vista previa interna) no cuenta */
  try{const k="trust_liga_"+p.id+"_"+ASE,h=new Date().toISOString().slice(0,10);
    if(q.get("v")!=="0"&&localStorage.getItem(k)!==h){localStorage.setItem(k,h);
      fetch(SB+"proyecto_ligas",{method:"POST",keepalive:true,headers:{apikey:KEY,Authorization:"Bearer "+KEY,"Content-Type":"application/json",Prefer:"return=minimal"},body:JSON.stringify({proyecto_id:p.id,asesor:as?as.nombre:ASE,tipo:"abierta"})}).catch(()=>{})}}catch(e){}
  /* tipologías: se agrupan por el nombre después de "|" */
  const G={};U.forEach(u=>{const t=(String(u.tipo||"").split("|")[1]||u.tipo||"").trim()||"Departamento";(G[t]=G[t]||[]).push(u)});
  const disp=U.filter(u=>u.estatus==="Disponible");
  let tipos=Object.keys(G).map(t=>{const a=G[t],d=a.filter(u=>u.estatus==="Disponible"),r=d[0]||a[0];
    return{t,n:d.length,desde:d.length?Math.min(...d.map(u=>+u.precio||Infinity)):null,rec:r.recamaras,ban:r.banos,int:+r.m2int||0,terr:+r.m2terr||0,park:Math.max(...a.map(u=>+u.parking||0)),torres:[...new Set(a.map(u=>u.torre).filter(Boolean))]}}).filter(x=>x.n>0);
  /* en Admin se puede apagar toda la sección de unidades, o solo algunas tipologías */
  if(M&&M.sinTipos)tipos=[];else if(M&&Array.isArray(M.tiposOff)&&M.tiposOff.length)tipos=tipos.filter(x=>M.tiposOff.indexOf(x.t)<0);
  const ord=X.orden||[];tipos.sort((a,b)=>{const i=ord.indexOf(a.t),j=ord.indexOf(b.t);return (i<0?99:i)-(j<0?99:j)||a.desde-b.desde});
  const desde=disp.length?Math.min(...disp.map(u=>+u.precio||Infinity)):null;
  const recs=[...new Set(disp.map(u=>String(u.recamaras||"").trim()).filter(Boolean))].sort();
  const esRenta=/renta/i.test(p.giro||""),sinObra=esRenta||!/pre-?venta/i.test(p.giro||"");
  const vid=ytId(((p.videos||[])[0]||{}).url);
  /* asesor */
  const nomAs=as?(as.nombre_completo||as.nombre):"",tel=as&&as.celular?"52"+String(as.celular).replace(/\D/g,"").slice(-10):OFICINA;
  const wa=t=>"https://wa.me/"+tel+"?text="+encodeURIComponent(t);
  const foto=as&&as.foto_url?(()=>{const m=/#o=([vhs])&p=(\d+)/.exec(as.foto_url),o=m?m[1]:"s",pp=m?+m[2]:50;return{src:as.foto_url.split("#")[0],pos:o==="v"?"50% "+pp+"%":o==="h"?pp+"% 50%":"50% 50%"}})():null;
  const hola="Hola"+(as?" "+as.nombre:"")+", vi la página de "+p.nombre+" y ";
  /* galería */
  /* cada imagen es {src,t,pos}: las de Cotización (por llave) y las subidas en la pestaña Micrositio (extra) */
  const XT=(M&&Array.isArray(M.extra)?M.extra:[]).filter(x=>x&&x.url);
  const it=k=>({src:img(k),t:et(k),pos:pos(k)}),itx=x=>({src:x.url,t:x.t||"",pos:"object-position:center"});
  let ext,inte,am;
  if(M&&M.gal){const g=k=>(M.gal[k]&&M.gal[k].g)||(k==="p2_cover"?"ext":"int");ext=KG.filter(k=>img(k)&&g(k)==="ext").map(it);inte=KG.filter(k=>img(k)&&g(k)==="int").map(it)}
  else{const e0=(E.exteriores||["p2_cover"]).filter(k=>img(k));ext=e0.map(it);inte=KG.filter(k=>img(k)&&e0.indexOf(k)<0&&(!E.local||E.local[k])).map(it)}
  if(M&&M.am)am=KA.filter(k=>img(k)&&!(M.am[k]&&M.am[k].on===false)).map(it);else am=(E.amenidades||KA).filter(k=>img(k)).map(it);
  ext=ext.concat(XT.filter(x=>x.g==="ext").map(itx));inte=inte.concat(XT.filter(x=>x.g==="int").map(itx));am=am.concat(XT.filter(x=>x.g==="am").map(itx));
  const GAL=[["Exteriores",ext],["Interiores",inte]].filter(g=>g[1].length);
  /* portada: la que se eligió en Admin (un render, una imagen subida o una propia); si no, el fondo de portada de Cotización */
  const hero=(()=>{const k=X.portada;if(k==="propia"&&M&&M.portadaImg&&M.portadaImg.url)return{src:M.portadaImg.url,pos:"object-position:center"};
    if(/^x:/.test(k)){const x=XT.find(y=>"x:"+y.id===k);if(x)return{src:x.url,pos:"object-position:center"}}
    const kk=img(k)?k:"portada";return{src:img(kk),pos:kk==="portada"&&!(M&&M.local&&M.local.portada)&&E.local&&E.local.portada?"object-position:20% 50%":pos(kk)}})();
  const fig=(x,cls)=>`<figure class="${cls||""}"><img loading="lazy" src="${esc(x.src)}" alt="${esc(x.t)}" style="${x.pos}">${x.t?`<figcaption>${esc(x.t)}</figcaption>`:""}</figure>`;
  const zona=p.zona||p.ubicacion||"";
  const prod=X.producto||(/oficina/i.test(p.giro||"")||esRenta?"Oficinas":/local/i.test(p.giro||"")?"Locales":/casa/i.test(p.giro||"")?"Casas":"Departamentos");
  const pol=(p.politicas||[]).filter(x=>x&&x.nombre&&(x.eng_tipo||"pct")==="pct"&&(x.men_tipo||"pct")==="pct");
  const OB=[["Excavación","excavacion"],["Sótanos","sotanos"],["Estructura","estructura"],["Acabados","acabados"],["Escrituración","escrituracion"]];
  const fo=ob&&ob.updated_at?new Date(ob.updated_at):null;

  $("#pg").innerHTML=`
  <header class="hero">${hero.src?`<img class="bg" src="${esc(hero.src)}" alt="${esc(p.nombre)}" style="${hero.pos}">`:""}<div class="gr"></div>
    <div class="top"><img src="/proyecto/img/logo.png" alt="TRUST realtor"><span class="tags"><span class="tag">${esc(prod)}</span><span class="tag">${esRenta?"En renta":sinObra?"Entrega inmediata":"Preventa"}</span></span></div>
    <div class="bt">
      <h1 class="${p.nombre.length>16?"s":p.nombre.length>8?"m":""}">${esc(p.nombre)}</h1>
      ${vid?`<button class="play" data-video><i style="color:#fff">${PLAY}</i>Ver video</button>`:""}
      <div class="stats">${desde?`<div><b>$${(desde/1e6).toFixed(2)} M</b>desde</div>`:""}${recs.length&&!esRenta?`<div><b>${esc(recs.length>1?recs[0]+" y "+recs[recs.length-1]:recs[0])}</b>${recs.length===1&&recs[0]==="1"?"recámara":"recámaras"}</div>`:""}<div><b>${disp.length}</b>disponibles</div></div>
    </div></header>
  <section style="padding:18px 20px 6px"><div class="ase">
    <div class="ft" style="${foto?`background-image:url('${esc(foto.src)}');background-position:${foto.pos}`:""}">${foto?"":(as?esc(as.nombre[0]):"T")}</div>
    <div style="flex:1;min-width:0"><div class="ey" style="font-size:10px;letter-spacing:.14em">${as?"Te lo comparte":"Te atiende"}</div><div class="nm">${esc(nomAs||"TRUST realtor®")}</div><div class="note" style="font-size:11.5px">${as?"Asesor TRUST realtor®":"Comercializadora del proyecto"}</div></div>
    <a class="wa" href="${wa(hola+"me gustaría más información.")}" target="_blank" rel="noopener" aria-label="Escribir por WhatsApp">${WA}</a></div></section>
  <nav class="hs" aria-label="Secciones">${GAL.length?'<a href="#galeria">Galería</a>':""}${vid?`<button data-video><span style="color:var(--t);display:flex">${PLAY}</span>Video</button>`:""}${tipos.length?`<a href="#deptos">${esRenta?"Oficinas":"Departamentos"}</a>`:""}${am.length?'<a href="#amenidades">Amenidades</a>':""}${X.direccion?'<a href="#ubicacion">Ubicación</a>':""}${pol.length&&!esRenta?'<a href="#pago">Forma de pago</a>':""}${ob&&!sinObra?'<a href="#obra">Avance de obra</a>':""}</nav>
  ${GAL.length?`<section id="galeria" class="full" style="padding-top:30px"><div class="in"><div class="ey">Galería</div><h2>Así se ve ${esc(p.nombre)}.</h2></div>
    ${GAL.length>1?`<div class="hs tabs" style="padding-bottom:14px">${GAL.map((g,i)=>`<button data-gal="${i}" class="${i?"":"on"}">${g[0]}</button>`).join("")}</div>`:""}
    ${GAL.map((g,i)=>`<div class="hs gal" data-galp="${i}" ${i?"hidden":""}>${g[1].map(k=>fig(k)).join("")}</div>`).join("")}
    <div class="in note desl" style="padding-top:10px">Desliza para ver más <svg aria-hidden="true" width="26" height="12" viewBox="0 0 26 12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M1 6h23M19 1l5 5-5 5"/></svg></div></section>`:""}
  ${tipos.length?`<section id="deptos" class="full" style="padding-top:30px"><div class="in"><div class="ey">${esRenta?"Oficinas":"Departamentos"}</div><h2>${disp.length} ${esRenta?"oficinas":"departamentos"} disponibles.</h2></div>
    <div class="hs">${tipos.map(t=>{const pl=planta(t.t);return `<article class="dep">${pl?`<img loading="lazy" src="${esc(pl)}" alt="Planta ${esc(t.t)}">`:""}
      <div class="b"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px"><h3>${esc(t.t)}</h3><span class="pill">${t.n===1?"Única":t.n+" disponibles"}</span></div>
      ${esRenta?"":`<div style="font-size:13px;font-weight:500">${esc(t.rec)} ${String(t.rec)==="1"?"recámara":"recámaras"} · ${esc(t.ban)} ${+t.ban===1?"baño":"baños"}</div>`}
      <div class="note" style="font-size:12.5px">${m2(t.int)} m² interiores${t.terr?" + "+m2(t.terr)+" m² de terraza":""}${t.park>1?" · "+t.park+" cajones":""}</div>
      ${t.torres.length?`<div class="note">${t.torres.length>1?"Torres ":"Torre "}${esc(t.torres.join(" y "))}</div>`:""}
      <div class="pr">Desde<b>${mxn(t.desde)}</b></div></div></article>`}).join("")}</div>
    <p class="in note" style="margin:12px 0 0">El nivel, la vista y el precio de cada unidad te los confirma ${as?"tu asesor":"TRUST"}.</p></section>`:""}
  ${am.length?`<section id="amenidades" class="am"><div class="ey">Amenidades</div><h2 style="margin-bottom:16px">${esc(T.p4_titulo||"Más allá de tu puerta.")}</h2>
    ${fig(am[0],"h")}${(()=>{const r=am.slice(1);let h="";for(let i=0;i<r.length;i+=2)h+=r[i+1]?`<div class="g2">${fig(r[i])}${fig(r[i+1])}</div>`:fig(r[i],"w");return h})()}</section>`:""}
  ${X.direccion?`<section id="ubicacion"><div class="ey">Ubicación</div><h2 style="margin-bottom:6px">${esc(zona||"Ubicación")}.</h2><p class="note" style="margin:0 0 14px;font-size:13.5px">${esc(X.direccion)}</p>
    <iframe class="map" loading="lazy" title="Mapa" src="https://www.google.com/maps?q=${encodeURIComponent(X.direccion)}&z=16&t=h&output=embed"></iframe>
    <div style="margin-top:12px">${(X.poi||[]).map(x=>`<div class="poi"><span>${esc(x[0])}</span><b>${x[1]} min</b></div>`).join("")}</div>
    ${X.maps?`<a class="btn" style="margin-top:14px" href="${esc(X.maps)}" target="_blank" rel="noopener">Abrir en Google Maps</a>`:""}</section>`:""}
  ${pol.length&&!esRenta?`<section id="pago"><div class="ey">Forma de pago</div><h2 style="margin-bottom:6px">Aparta con $5,000 reembolsables.</h2><p class="note" style="margin:0 0 14px;font-size:13px">Elige el plan que te acomode. Entre más enganche, mayor descuento.</p>
    <div style="display:flex;flex-direction:column;gap:10px">${pol.map(x=>{const e=+x.eng||0,m=+x.men||0,r=Math.max(0,100-e-m);return `<div class="plan"><div class="h"><h3>${esc(x.nombre)}</h3>${+x.desc?`<span class="ds">${+x.desc}% de descuento</span>`:'<span class="note">Precio de lista</span>'}</div>
      <div class="br"><div style="width:${e}%;background:var(--d)"></div><div style="width:${m}%;background:var(--t)"></div><div style="width:${r}%;background:#C9B7AE"></div></div>
      <div class="lg"><span><b>${e}%</b> enganche</span>${m?`<span><b>${m}%</b> en ${+x.meses||0} meses</span>`:""}${r?`<span><b>${r}%</b> a la entrega</span>`:""}</div></div>`}).join("")}</div></section>`:""}
  ${ob&&!sinObra?`<section id="obra"><div class="ey">Avance de obra</div><h2 style="margin-bottom:4px">Ya está en construcción.</h2>${fo?`<p class="note" style="margin:0 0 16px;font-size:12.5px">Actualizado el ${fo.getDate()} de ${MES[fo.getMonth()]} de ${fo.getFullYear()}</p>`:""}
    ${OB.map(o=>{const v=Math.max(0,Math.min(100,+ob[o[1]]||0));return `<div class="ob"><div><span>${o[0]}</span><b>${v}%</b></div><div class="tr"><i style="width:${v}%"></i></div></div>`}).join("")}
    ${p.desarrollador?`<p class="note" style="margin:0">Desarrolla ${esc(p.desarrollador)}.</p>`:""}</section>`:""}
  <div class="fin" id="contacto"><h2>¿Te lo enseño en persona?</h2><p>Agenda una visita o una videollamada${as?" con "+esc(nomAs):""}.</p>
    <a class="btn" href="${wa(hola+"me gustaría agendar una visita.")}" target="_blank" rel="noopener">Agendar visita por WhatsApp</a>
    <img src="/proyecto/img/logo.png" alt="TRUST realtor"><small>Precios y disponibilidad sujetos a cambio sin previo aviso y a confirmación. Las imágenes son ilustrativas. Comercializa TRUST realtor® · Promotora de Inmuebles TRUST, S.A. de C.V.</small></div>
  <div class="bar"><a class="btn pri" href="${wa(hola+"quiero una cotización.")}" target="_blank" rel="noopener">Cotización</a></div>`;

  document.addEventListener("click",e=>{
    const g=e.target.closest("[data-gal]");
    if(g){document.querySelectorAll("[data-gal]").forEach(b=>b.classList.toggle("on",b===g));document.querySelectorAll("[data-galp]").forEach(d=>d.hidden=d.dataset.galp!==g.dataset.gal);return}
    if(e.target.closest("[data-video]")&&vid){$("#vfr").innerHTML=`<iframe src="https://www.youtube-nocookie.com/embed/${vid}?autoplay=1&rel=0&playsinline=1" title="Video de ${esc(p.nombre)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`;$("#vid").hidden=false;return}
    if(e.target.closest("#vx")||e.target===$("#vid")){$("#vid").hidden=true;$("#vfr").innerHTML=""}
  });
  document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!$("#vid").hidden){$("#vid").hidden=true;$("#vfr").innerHTML=""}});
}
iniciar();
