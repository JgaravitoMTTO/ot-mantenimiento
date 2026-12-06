// ARMA PDF VIEWER V1.1 — render-only, one page in memory. PDF.js 6.5.438 Legacy.
const VERSION='6.5.438';
const base=new URL('../../vendor/pdfjs/6.5.438/',import.meta.url);
let engine;
async function getEngine(){
  if(!engine)engine=import(new URL('build/pdf.mjs',base).href).then(lib=>{
    if(lib.version!==VERSION)throw Error('VERSION PDF.JS NO COINCIDE');
    lib.GlobalWorkerOptions.workerSrc=new URL('build/pdf.worker.mjs',base).href;
    return lib;
  }).catch(e=>{engine=null;throw e;});
  return engine;
}
export function warmup(){return getEngine().then(()=>true);}
export function mount(host,{id,loadBytes,isCurrent,onClose=()=>{},selectionStart=performance.now(),detailMs=null}){
  let closed=false,task=null,doc=null,render=null,blobUrl='',page=1,zoom=1,serial=0,chain=Promise.resolve();
  const started=performance.now(), timing={motor:null,lectura:null,documento:null,primera:null};
  const seconds=n=>n===null?'--':(n/1000).toFixed(1)+' s';
  const timingText=()=> 'Detalle '+seconds(detailMs)+' | Motor '+seconds(timing.motor)+' | Lectura '+seconds(timing.lectura)+' | Preparacion '+seconds(timing.documento)+' | Primera pagina '+seconds(timing.primera);
  const root=document.createElement('section');root.className='apv';
  const header=document.createElement('header');header.textContent='ARMA PDF VIEWER // '+id;
  const bar=document.createElement('div');bar.className='apv-bar';
  const status=document.createElement('div');status.className='apv-status';status.setAttribute('role','status');
  const metrics=document.createElement('div');metrics.className='apv-status';metrics.textContent=timingText();
  const paper=document.createElement('div');paper.className='apv-paper';paper.tabIndex=0;
  const number=document.createElement('span');number.textContent='-- / --';
  const button=(name,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=name;b.addEventListener('click',()=>{if(valid())fn();});return b;};
  const prev=button('Anterior',()=>{if(page>1){page--;requestRender();}});
  const next=button('Siguiente',()=>{if(doc&&page<doc.numPages){page++;requestRender();}});
  const minus=button('−',()=>{zoom=Math.max(.5,zoom/1.25);requestRender();});
  const plus=button('+',()=>{zoom=Math.min(3,zoom*1.25);requestRender();});
  const fit=button('Ancho',()=>{zoom=1;requestRender();});
  const download=button('Descargar',()=>{if(!blobUrl)return;const a=document.createElement('a');a.href=blobUrl;a.download=id+'.pdf';document.body.append(a);a.click();a.remove();});
  const inspect=button('Diagnostico',async()=>{if(!doc)return;const p=page;try{const pg=await doc.getPage(p), ops=await pg.getOperatorList(),lib=await getEngine();if(!valid()||p!==page)return;const imageOps=new Set(Object.entries(lib.OPS).filter(([k])=>/^paint.*image/i.test(k)).map(([,n])=>n));const count=ops.fnArray.filter(n=>imageOps.has(n)).length;status.textContent='Pagina '+p+' // operaciones de imagen: '+count+' (no equivale a numero de fotos)';}catch(e){if(valid())status.textContent='Diagnostico no disponible: '+String(e.message||e).slice(0,100);}});
  const closeButton=button('Cerrar',()=>{close();onClose();});
  const controls=[prev,next,minus,plus,fit,download,inspect];controls.forEach(b=>b.disabled=true);
  bar.append(prev,number,next,minus,plus,fit,download,inspect,closeButton);root.append(header,bar,status,metrics,paper);host.replaceChildren(root);
  function valid(){if(closed)return false;if(!isCurrent()){close();return false;}return true;}
  function close(){if(closed)return;closed=true;serial++;clearInterval(watch);if(observer)observer.disconnect();if(render)try{render.cancel();}catch(_){};if(task)Promise.resolve(task.destroy()).catch(()=>{});if(blobUrl)URL.revokeObjectURL(blobUrl);blobUrl='';paper.querySelectorAll('canvas').forEach(c=>{c.width=0;c.height=0;});root.remove();}
  function requestRender(){if(!valid()||!doc)return;const seq=++serial,p=page,z=zoom;if(render)try{render.cancel();}catch(_){};chain=chain.catch(()=>{}).then(async()=>{
    if(!valid()||seq!==serial)return;
    let pdfPage=null,canvas=null;
    try{status.textContent='Renderizando página '+p+'...';pdfPage=await doc.getPage(p);if(!valid()||seq!==serial)return;
      const unit=pdfPage.getViewport({scale:1});const width=Math.max(200,paper.clientWidth-20);const scale=Math.min(4,width/unit.width*z);const viewport=pdfPage.getViewport({scale});
      const dpr=Math.min(2,window.devicePixelRatio||1,4096/Math.max(viewport.width,viewport.height),Math.sqrt(8000000/(viewport.width*viewport.height)));
      canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.floor(viewport.width*dpr));canvas.height=Math.max(1,Math.floor(viewport.height*dpr));canvas.style.width=viewport.width+'px';canvas.style.height=viewport.height+'px';
      render=pdfPage.render({canvasContext:canvas.getContext('2d',{alpha:false}),canvas,viewport,transform:[dpr,0,0,dpr,0,0]});await render.promise;
      if(!valid()||seq!==serial)return;
      paper.querySelectorAll('canvas').forEach(c=>{c.width=0;c.height=0;});paper.replaceChildren(canvas);canvas=null;number.textContent=p+' / '+doc.numPages;prev.disabled=p<=1;next.disabled=p>=doc.numPages;status.textContent='Página '+p+' de '+doc.numPages+' // '+Math.round(z*100)+'% del ancho';if(timing.primera===null){timing.primera=performance.now()-selectionStart;metrics.textContent=timingText();}
    }catch(e){if(valid()&&seq===serial)status.textContent='ERROR DE RENDER: '+String(e.message||e).slice(0,150);}
    finally{render=null;if(canvas){canvas.width=0;canvas.height=0;}if(pdfPage)try{pdfPage.cleanup();}catch(_){};}
  });}
  let lastWidth=0;const observer=typeof ResizeObserver==='function'?new ResizeObserver(()=>{const w=paper.clientWidth;if(w>0&&Math.abs(w-lastWidth)>8){lastWidth=w;if(doc)requestRender();}}):null;
  if(observer)observer.observe(paper);const watch=setInterval(valid,1000);
  (async()=>{try{status.textContent='Preparando motor y consultando PDF autorizado...';const [lib,bytes]=await Promise.all([getEngine().then(lib=>{timing.motor=performance.now()-started;if(valid())metrics.textContent=timingText();return lib;}),Promise.resolve().then(loadBytes).then(bytes=>{timing.lectura=performance.now()-started;if(valid())metrics.textContent=timingText();return bytes;})]);if(!valid())return;if(!(bytes instanceof Uint8Array)||bytes.length<5)throw Error('PDF INVALIDO');
    blobUrl=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));
    const docStart=performance.now();task=lib.getDocument({data:bytes,isEvalSupported:false,enableXfa:false,disableWorkerRendering:true,enableWebGPU:false,cMapUrl:new URL('web/cmaps/',base).href,cMapPacked:true,standardFontDataUrl:new URL('web/standard_fonts/',base).href,wasmUrl:new URL('web/wasm/',base).href,iccUrl:new URL('web/iccs/',base).href});
    doc=await task.promise;if(!valid())return;timing.documento=performance.now()-docStart;metrics.textContent=timingText();controls.forEach(b=>b.disabled=false);requestRender();
  }catch(e){if(valid()){status.textContent='PDF NO DISPONIBLE: '+String(e.message||e).slice(0,180);if(task)Promise.resolve(task.destroy()).catch(()=>{});if(blobUrl)URL.revokeObjectURL(blobUrl);blobUrl='';}}})();
  return {close};
}
