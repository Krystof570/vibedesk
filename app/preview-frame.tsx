import { useEffect, useRef, useState } from "react";
import { previewLimits } from "./preview-data";
import { previewAssets } from "./preview-assets";
import type { WebAssets } from "../web-assets";

export function previewPage(files: Record<string, string>, selected?: string) {
  const valid = (path: string) =>
    /\.html$/i.test(path) && Object.hasOwn(files, path);
  if (selected && valid(selected)) return selected;
  if (valid("index.html")) return "index.html";
  const paths = Object.keys(files);
  return (
    paths.find((path) => /(?:^|\/)index\.html$/i.test(path)) ??
    paths.find(valid) ??
    ""
  );
}

export function previewLink(
  files: Record<string, string>,
  from: string,
  value: string,
) {
  if (
    !from ||
    !value ||
    value.length > 500 ||
    /^\s*(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(value)
  )
    return;
  try {
    const domain = "https://preview.invalid/";
    const url = new URL(value, new URL(from, domain));
    if (url.origin !== new URL(domain).origin) return;
    const pathname = decodeURIComponent(url.pathname.slice(1));
    const candidate =
      pathname.endsWith("/") || !pathname ? pathname + "index.html" : pathname;
    if (/\.html$/i.test(candidate) && Object.hasOwn(files, candidate))
      return { path: candidate, fragment: url.hash.slice(1, 200) };
  } catch {
    // Invalid local targets remain inside the sandbox.
  }
}

export function previewDocument(
  body: string,
  storage: {
    enabled: boolean;
    entries: [string, string][];
    session: string;
    fragment?: string;
  },
) {
  return (
    `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; form-action 'none'; base-uri 'none'; frame-src 'none'; connect-src 'none'"><script>(()=>{
const {enabled,entries,session,fragment}=${JSON.stringify(storage).replace(/</g, "\\u003c")};
const limits=${JSON.stringify(previewLimits)};
const scrollToId=value=>{try{document.getElementById(decodeURIComponent(value))?.scrollIntoView()}catch{}};
if(fragment)addEventListener('DOMContentLoaded',()=>scrollToId(fragment),{once:true});
const color=value=>{
 const numbers=value.match(/\\d+(?:\\.\\d+)?/g)?.map(Number);
 if(!numbers||!value.startsWith('rgb')||numbers.length<3||numbers.length>4)return;
 return numbers
};
const luminance=rgb=>rgb.slice(0,3).map(v=>{v/=255;return v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4}).reduce((n,v,i)=>n+v*[0.2126,0.7152,0.0722][i],0);
const textContrast=el=>{
 const style=getComputedStyle(el), ink=color(style.color);
 if(!ink||(ink[3]??1)!==1||!el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}))return;
 let background=[255,255,255];
 for(let parent=el;parent;parent=parent.parentElement){
  const skin=getComputedStyle(parent);
  if(skin.backgroundImage!=='none'||Number(skin.opacity)!==1)return;
  const shade=color(skin.backgroundColor);
  if(!shade)return;
  const alpha=shade[3]??1;
  if(alpha===1){background=shade;break}
  if(alpha!==0)return
 }
 const a=luminance(ink),b=luminance(background);
 const large=parseFloat(style.fontSize)>=24||parseFloat(style.fontSize)>=18.66&&Number(style.fontWeight)>=700;
 return (Math.max(a,b)+0.05)/(Math.min(a,b)+0.05)<(large?3:4.5)
};
const missingAnchorTargets=()=>[...document.querySelectorAll('a[href^="#"]')].map(a=>a.getAttribute('href').slice(1)).filter(h=>{
 if(!h)return false;
 try{return !document.getElementById(decodeURIComponent(h))&&!document.getElementsByName(decodeURIComponent(h)).length}catch{return true}
});
addEventListener('message',e=>{
 const t=e.data;
 if(e.source!==parent||t?.kind!=='preview-layout'||t.session!==session||typeof t.id!=='string')return;
 const root=document.documentElement;
 const headings=document.querySelectorAll('h1').length;
 const unlabelled=[...document.querySelectorAll('input:not([type=hidden]):not([type=submit]):not([type=button]),select,textarea')].slice(0,500)
   .filter(el=>!el.labels?.length&&!el.getAttribute('aria-label')?.trim()&&!el.getAttribute('aria-labelledby')?.trim()).length;
 const missingAlt=document.querySelectorAll('img:not([alt])').length;
 const contrasts=[...document.querySelectorAll('h1,h2,h3,p,a,label,button')].slice(0,180)
   .filter(el=>el.childElementCount===0&&el.textContent.trim()).map(textContrast);
 const contrastSamples=contrasts.filter(v=>typeof v==='boolean').length;
 const lowContrast=contrasts.filter(v=>v===true).length;
 const shown=el=>el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true});
 const brokenImages=[...document.images].filter(el=>el.complete&&!el.naturalWidth).length;
 const deadAnchors=missingAnchorTargets().length;
 const smallTargets=root.clientWidth<=480?[...document.querySelectorAll('button,input:not([type=hidden]),select,nav a')].slice(0,500).filter(el=>{const r=el.getBoundingClientRect();return shown(el)&&r.width>0&&(r.height<32||r.width<32)&&el.type!=='checkbox'&&el.type!=='radio'}).length:0;
 parent.postMessage({kind:'preview-layout',session,id:t.id,brokenImages,deadAnchors,smallTargets,overflow:Math.max(0,root.scrollWidth-root.clientWidth),headings,unlabelled,missingAlt,contrastSamples,lowContrast,viewport:root.clientWidth},'*')
});
let picking=false, hover;
const clearHover=()=>{if(hover){hover[0].style.outline=hover[1];hover=null}};
addEventListener('message',e=>{if(e.source===parent&&typeof e.data?.pickElement==="boolean"){picking=e.data.pickElement;if(!picking)clearHover()}});
addEventListener("pointerover",e=>{
 if(!picking||!(e.target instanceof HTMLElement))return;
 clearHover();
 hover=[e.target,e.target.style.outline];e.target.style.outline="2px solid #7357ff"
},true);
addEventListener("pointerout",clearHover,true);
addEventListener("click",e=>{
 if(!picking||!(e.target instanceof Element))return;
 e.preventDefault();e.stopImmediatePropagation();picking=false;clearHover();
 const el=e.target;
 const rect=el.getBoundingClientRect();
 const styles=getComputedStyle(el);
 const style=["color","background-color","font-size","display","padding","text-align"].map(k=>k+": "+styles.getPropertyValue(k)).join(", ");
 const outer=el.outerHTML.replace(/data:image\\/[a-z+.-]+;base64,[A-Za-z0-9+/=]+/gi,'[obrázek]');
 parent.postMessage({kind:"visual-v1",tag:el.tagName.slice(0,40),outer:outer.slice(0,1200),width:Math.round(rect.width),height:Math.round(rect.height),style:style.slice(0,350)},'*')
},true)
addEventListener('error',e=>{if(e.target instanceof HTMLElement)parent.postMessage({log:"Chyba zdroje "+e.target.tagName},'*')},true)
// Isolated, volatile content only. Never read or proxy parent storage.
let memory=new Map(entries);
const emitData=()=>{if(enabled)parent.postMessage({kind:"preview-data",session,entries:[...memory]},'*')};
function setData(key,value){
 const k=String(key), v=String(value);
 if(k.length>limits.key||v.length>limits.bytes)throw new DOMException("Limit úložiště náhledu","QuotaExceededError");
 const next=new Map(memory);next.set(k,v);
 if(next.size>limits.entries||new TextEncoder().encode(JSON.stringify([...next])).length>limits.bytes)throw new DOMException("Limit úložiště náhledu","QuotaExceededError");
 memory=next;emitData()
}
let runtimeIssue="",runtimePath="";
const reportCheck=(id,ok,actual,path)=>parent.postMessage({kind:"preview-check",session,id,ok,actual:String(actual).slice(0,200),path},'*');
addEventListener('message',e=>{
 const t=e.data;
 if(e.source!==parent||t?.kind!=="preview-check"||t.session!==session)return;
 try {
  if(t.fill){
   const el=document.querySelector(t.fill);
   if(!(el instanceof HTMLInputElement||el instanceof HTMLTextAreaElement||el instanceof HTMLSelectElement)||el.disabled||el.type==="file"||el.type==="password"){
    reportCheck(t.id,false,"Upravitelné testovací pole chybí.");return
   }
   const prototype=el instanceof HTMLInputElement?HTMLInputElement.prototype:el instanceof HTMLTextAreaElement?HTMLTextAreaElement.prototype:HTMLSelectElement.prototype;
   Object.getOwnPropertyDescriptor(prototype,"value").set.call(el,t.value);
   el.dispatchEvent(new Event("input",{bubbles:true}));el.dispatchEvent(new Event("change",{bubbles:true}))
  }
  if(t.click){const el=document.querySelector(t.click);if(!(el instanceof HTMLElement)||el.matches(":disabled")){reportCheck(t.id,false,"Prvek pro kliknutí chybí nebo je zakázaný.");return}el.click()}
  setTimeout(()=>{
   try{
    if(t.checkRuntime&&runtimeIssue){reportCheck(t.id,false,runtimeIssue,runtimePath);return}
    if(t.checkRuntime&&[...document.images].some(img=>img.complete&&!img.naturalWidth)){
     reportCheck(t.id,false,"Některý obrázek se nepodařilo načíst.");return
    }
    const el=document.querySelector(t.selector);
    if(!el){reportCheck(t.id,false,"Kontrolovaný prvek chybí.");return}
    if(t.css){
     const value=getComputedStyle(el).getPropertyValue(t.css.property).trim();
     reportCheck(t.id,value===t.css.value,value);return
    }
    if(t.anchors){
     const missing=missingAnchorTargets();
     reportCheck(t.id,!missing.length,missing.length?"Chybí kotva #"+missing.slice(0,5).join(", #"):"Cíle místních kotev existují");
     return
    }
    if(Number.isInteger(t.maxOverflow)){
     const root=document.documentElement;
     const extra=Math.max(0,root.scrollWidth-root.clientWidth);
     reportCheck(t.id,extra<=t.maxOverflow,extra+" px");return
    }
    if(t.visible){const visible=el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true});reportCheck(t.id,visible,visible?"viditelný":"skrytý");return}
    const value=("value" in el && /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName)?el.value:el.textContent)||"";
    reportCheck(t.id,String(value).trim()===t.expected,String(value).trim())
   }catch{reportCheck(t.id,false,"Neplatný selektor nebo kontrola.")}
  },150)
 } catch { reportCheck(t.id,false,"Neplatný selektor nebo kontrola.") }
});
Object.defineProperty(window,"localStorage",{value:Object.freeze({
 get length(){return memory.size},key(i){return [...memory.keys()][i]??null},
 getItem(k){return memory.get(String(k))??null},setItem(k,v){setData(k,v)},
 removeItem(k){memory.delete(String(k));emitData()},clear(){memory.clear();emitData()}
})});
// Deliver a DOM event only. Native form navigation stays disallowed.
addEventListener("click",event=>{
 const button=event.target instanceof Element?event.target.closest("button,input"):null;
 if(!button?.form||button.type!=="submit"||event.defaultPrevented)return;
 event.preventDefault();
 if(button.form.reportValidity())button.form.dispatchEvent(new SubmitEvent("submit",{bubbles:true,cancelable:true,submitter:button}))
});
const deskUrls=new Map();
const makeURL=URL.createObjectURL.bind(URL);
URL.createObjectURL=b=>{
 const url=makeURL(b);
 if(b instanceof Blob&&b.size<=1000000){
 if(deskUrls.size>=4)deskUrls.delete(deskUrls.keys().next().value);
 deskUrls.set(url,b)}
 return url
};
const requestExport=a=>{
 const b=deskUrls.get(a.href);
 if(b&&/\\.(csv|json)$/i.test(a.download))b.text().then(text=>parent.postMessage({exportText:text,ext:a.download.split('.').pop().toLowerCase()},'*'))
};
const navigate=a=>{
 if(a.hasAttribute('download')){requestExport(a);return}
 const href=a.getAttribute('href')||'';
 if(href.startsWith('#')){scrollToId(href.slice(1));return}
 if(href&&href.length<=500)parent.postMessage({kind:'preview-nav',session,href},'*')
};
HTMLAnchorElement.prototype.click=function(){navigate(this)};
const emitDesk=(...a)=>parent.postMessage({log:a.map(String).join(' ').slice(0,800)},'*');
console.log=emitDesk;console.warn=console.error=(...a)=>emitDesk('Chyba:',...a);
onerror=(message,source,line,column)=>{
 const marker="vibedesk-inline:/";
 const path=typeof source==="string"&&source.startsWith(marker)?source.slice(marker.length):"";
 runtimeIssue=("Chyba: "+message+" · řádek "+line+":"+column).slice(0,800);runtimePath=path;
 parent.postMessage({log:runtimeIssue,path},'*')
};
onunhandledrejection=e=>{runtimeIssue=('Chyba Promise: '+String(e.reason)).slice(0,800);runtimePath='';emitDesk(runtimeIssue)};addEventListener('click',e=>{const a=e.target instanceof Element?e.target.closest('a'):null;if(!a||e.defaultPrevented)return;e.preventDefault();navigate(a)},true)})();</script>` +
    body
  );
}
export function preview(
  files: Record<string, string>,
  compiled?: { css: string; js: string },
  pathname?: string,
  images?: WebAssets,
) {
  const entry = previewPage(files, pathname);
  const base = entry.slice(0, entry.lastIndexOf("/") + 1);
  let page =
    files[entry] ||
    "<p>Náhled vyžaduje HTML. Backend a kompilace nejsou podporovány.</p>";
  const assets = images && Object.keys(images).length ? previewAssets(images) : undefined;
  if (assets) page = assets.markup(page, entry);
  const asset = (mark: string, name: string) => {
    const match = new RegExp(
      "\\b" + name + "\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)'|([^\\s>]+))",
      "i",
    ).exec(mark);
    const value = match?.[1] ?? match?.[2] ?? match?.[3];
    if (!value) return;
    try {
      const url = new URL(value, new URL(entry, "https://preview.invalid/"));
      if (url.origin === "https://preview.invalid")
        return decodeURIComponent(url.pathname.slice(1));
    } catch {
      return;
    }
  };
  let styleUsed = false;
  let scriptUsed = false;
  const styles = (path: string) =>
    "<style>" + (assets?.css(files[path], path) ?? files[path])
      .replace(/<\/style/gi, "<\\/style") + "</style>";
  const script = (path: string) =>
    "<script>" +
    files[path].replace(/<\/script/gi, "<\\/script") +
    "\n//# sourceURL=vibedesk-inline:/" +
    encodeURIComponent(path) +
    "\n</script>";
  page = page.replace(/<link\b[^>]+>/gi, (node) => {
    const path = asset(node, "href");
    if (!path || !path.endsWith(".css") || !Object.hasOwn(files, path))
      return node;
    if (path === base + "style.css") styleUsed = true;
    return styles(path);
  });
  if (!styleUsed && Object.hasOwn(files, base + "style.css"))
    page = styles(base + "style.css") + page;
  if (compiled) {
    // The output belongs only to the opaque preview frame.
    const style = compiled.css.replace(/<\/style/gi, "<\\/style");
    const js = compiled.js.replace(/<\/script/gi, "<\\/script");
    const template = files[entry]
      ? page.replace(/<script\b[^>]*>[^]*?<\/script>/gi, "")
      : '<main id="root"></main>';
    return (
      "<style>" + style + "</style>" + template + "<script>" + js + "</script>"
    );
  }
  const deferred: string[] = [];
  page = page.replace(/<script\b[^>]*>\s*<\/script>/gi, (node) => {
    const path = asset(node, "src");
    if (!path || !path.endsWith(".js") || !Object.hasOwn(files, path))
      return node;
    if (path === base + "script.js") scriptUsed = true;
    const source = script(path);
    if (!/\sdefer(?:[\s=>]|$)/i.test(node)) return source;
    deferred.push(source);
    return "";
  });
  if (!scriptUsed && Object.hasOwn(files, base + "script.js"))
    deferred.push(script(base + "script.js"));
  if (deferred.length) {
    const close = /<\/body\s*>/i.exec(page);
    const at = close?.index ?? page.length;
    page = page.slice(0, at) + deferred.join("\n") + page.slice(at);
  }
  return page;
}

// A cross-origin frame may finish loading before the compositor routes input
// to it. Keep the surface mounted and painted while showing a short input guard.
export function Sandbox({
  frame,
  width,
  source,
  visual,
  layout,
}: {
  frame: React.RefObject<HTMLIFrameElement | null>;
  width: string;
  source: string;
  visual: boolean;
  layout?: string;
}) {
  const [ready, setReady] = useState<string>();
  const timer = useRef<number>(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const [laidOut, setLaidOut] = useState(layout);
  useEffect(() => {
    if (laidOut === layout) return;
    let second = 0;
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => setLaidOut(layout));
    });
    return () => {
      cancelAnimationFrame(first);
      cancelAnimationFrame(second);
    };
  }, [layout, laidOut]);
  const loading = ready !== source || laidOut !== layout;
  return (
    <div className="frameStage">
      <iframe
        onLoad={(e) => {
          const mounted = e.currentTarget;
          mounted.contentWindow?.postMessage({ pickElement: visual }, "*");
          window.clearTimeout(timer.current);
          timer.current = window.setTimeout(() => {
            requestAnimationFrame(() => {
              if (frame.current === mounted && mounted.srcdoc === source)
                setReady(source);
            });
          }, 250);
        }}
        title="Živý náhled"
        aria-busy={loading}
        ref={frame}
        style={{ width }}
        sandbox="allow-scripts"
        srcDoc={source}
      />
      {loading && (
        <div className="frameLoading" role="status">
          Načítám náhled…
        </div>
      )}
    </div>
  );
}
