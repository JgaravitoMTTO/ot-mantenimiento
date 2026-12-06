// ARMA PDF VIEWER V1.2: resident markup; one active document, no PDF persistence.
const VERSION='6.5.438';
const base=new URL('../../vendor/pdfjs/6.5.438/',import.meta.url);
let engine;
function getEngine(){if(!engine)engine=import(new URL('build/pdf.mjs',base).href).then(lib=>{if(lib.version!==VERSION)throw Error('VERSION PDF.JS NO COINCIDE');lib.GlobalWorkerOptions.workerSrc=new URL('build/pdf.worker.mjs',base).href;return lib;}).catch(e=>{engine=null;throw e;});return engine;}
export function warmup(){return getEngine().then(()=>true);}
export function attach(host,{onClear=()=>{}}={}){
  const root=host.querySelector('[data-apv-root]');if(!root)throw Error('ESTRUCTURA RESIDENTE AUSENTE');
  const q=k=>root.querySelector('[data-apv="'+k+'"]');
  const header=q('header'),status=q('status'),metrics=q('metrics'),paper=q('paper'),number=q('number');
  const prev=q('prev'),next=q('next'),minus=q('minus'),plus=q('plus'),fit=q('fit'),download=q('download'),clearButton=q('clear');
  const controls=[prev,next,minus,plus,fit,download];let active=null,disposed=false;
  function valid(s){return !disposed&&active===s&&!s.closed&&s.isCurrent();}
  function emptyCanvas(){paper.querySelectorAll('canvas').forEach(c=>{c.width=0;c.height=0;});paper.replaceChildren();}
  function release(s){if(!s)return;s.closed=true;s.serial++;if(s.render)try{s.render.cancel();}catch(_){}if(s.task)Promise.resolve(s.task.destroy()).catch(()=>{});if(s.url)URL.revokeObjectURL(s.url);s.url='';}
  function clear(message='SELECCIONE UNA RT PARA VISUALIZAR SU PDF.'){
    const old=active;active=null;release(old);emptyCanvas();controls.forEach(b=>b.disabled=true);header.textContent='ARMA PDF VIEWER // V1.2';number.textContent='-- / --';status.textContent=message;metrics.textContent='';clearButton.disabled=true;
  }
  function fail(s,message){if(!valid(s))return;clear(message);}
  function requestRender(s){if(!valid(s)||!s.doc)return;const seq=++s.serial,p=s.page,z=s.zoom;if(s.render)try{s.render.cancel();}catch(_){}s.chain=s.chain.catch(()=>{}).then(async()=>{
    if(!valid(s)||seq!==s.serial)return;let pg=null,canvas=null;
    try{status.textContent='Renderizando pagina '+p+'...';pg=await s.doc.getPage(p);if(!valid(s)||seq!==s.serial)return;
      const unit=pg.getViewport({scale:1}),width=Math.max(200,paper.clientWidth-20),viewport=pg.getViewport({scale:Math.min(4,width/unit.width*z)});
      const dpr=Math.min(2,window.devicePixelRatio||1,4096/Math.max(viewport.width,viewport.height),Math.sqrt(8000000/(viewport.width*viewport.height)));
      canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.floor(viewport.width*dpr));canvas.height=Math.max(1,Math.floor(viewport.height*dpr));canvas.style.width=viewport.width+'px';canvas.style.height=viewport.height+'px';
      s.render=pg.render({canvasContext:canvas.getContext('2d',{alpha:false}),canvas,viewport,transform:[dpr,0,0,dpr,0,0]});await s.render.promise;
      if(!valid(s)||seq!==s.serial)return;emptyCanvas();paper.append(canvas);canvas=null;number.textContent=p+' / '+s.doc.numPages;prev.disabled=p<=1;next.disabled=p>=s.doc.numPages;status.textContent='PAGINA '+p+' DE '+s.doc.numPages+' // '+Math.round(z*100)+'% DEL ANCHO';
      if(s.first===null){s.first=performance.now()-s.started;metrics.textContent='Consulta '+(s.queryMs/1000).toFixed(1)+' s | Motor '+(s.motorMs/1000).toFixed(1)+' s | Preparacion '+(s.prepareMs/1000).toFixed(1)+' s | Primera pagina total '+(s.first/1000).toFixed(1)+' s';}
    }catch(e){if(valid(s)&&seq===s.serial)fail(s,'ERROR DE RENDER: '+String(e.message||e).slice(0,150));}
    finally{s.render=null;if(canvas){canvas.width=0;canvas.height=0;}if(pg)try{pg.cleanup();}catch(_){};}
  });}
  function open({id,loadBytes,isCurrent,selectionStart=performance.now()}){
    clear('CONSULTANDO PDF AUTORIZADO...');const s={id,isCurrent,started:selectionStart,closed:false,serial:0,chain:Promise.resolve(),page:1,zoom:1,doc:null,task:null,render:null,url:'',first:null};active=s;header.textContent='ARMA PDF VIEWER // '+id;clearButton.disabled=false;
    (async()=>{try{const [lib,bytes]=await Promise.all([getEngine().then(x=>{s.motorMs=performance.now()-s.started;return x;}),Promise.resolve().then(loadBytes).then(x=>{s.queryMs=performance.now()-s.started;return x;})]);if(!valid(s))return;if(!(bytes instanceof Uint8Array)||bytes.length<5)throw Error('PDF INVALIDO');
      status.textContent='PREPARANDO DOCUMENTO...';s.url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));const t=performance.now();s.task=lib.getDocument({data:bytes,isEvalSupported:false,enableXfa:false,disableWorkerRendering:true,enableWebGPU:false,cMapUrl:new URL('web/cmaps/',base).href,cMapPacked:true,standardFontDataUrl:new URL('web/standard_fonts/',base).href,wasmUrl:new URL('web/wasm/',base).href,iccUrl:new URL('web/iccs/',base).href});s.doc=await s.task.promise;if(!valid(s))return;s.prepareMs=performance.now()-t;controls.forEach(b=>b.disabled=false);requestRender(s);
    }catch(e){if(valid(s))fail(s,'PDF NO DISPONIBLE: '+String(e.message||e).slice(0,180));}})();
  }
  const withDoc=fn=>()=>{const s=active;if(s&&valid(s)&&s.doc)fn(s);};
  prev.onclick=withDoc(s=>{if(s.page>1){s.page--;requestRender(s);}});next.onclick=withDoc(s=>{if(s.page<s.doc.numPages){s.page++;requestRender(s);}});minus.onclick=withDoc(s=>{s.zoom=Math.max(.5,s.zoom/1.25);requestRender(s);});plus.onclick=withDoc(s=>{s.zoom=Math.min(3,s.zoom*1.25);requestRender(s);});fit.onclick=withDoc(s=>{s.zoom=1;requestRender(s);});download.onclick=withDoc(s=>{if(!s.url)return;const a=document.createElement('a');a.href=s.url;a.download=s.id+'.pdf';document.body.append(a);a.click();a.remove();});clearButton.onclick=()=>{clear();onClear();};
  let lastWidth=0;const observer=typeof ResizeObserver==='function'?new ResizeObserver(()=>{const w=paper.clientWidth;if(w>0&&Math.abs(w-lastWidth)>8){lastWidth=w;if(active&&active.doc)requestRender(active);}}):null;if(observer)observer.observe(paper);
  const watch=setInterval(()=>{if(active&&!valid(active))clear();},500);
  clear();return {open,clear,dispose(){clear();disposed=true;clearInterval(watch);if(observer)observer.disconnect();}};
}
