import { useEffect, useRef, useState } from "react";
import { previewLimits } from "./preview-data";

export function previewDocument(
  body: string,
  storage: { enabled: boolean; entries: [string, string][]; session: string },
) {
  return (
    `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; form-action 'none'; base-uri 'none'; frame-src 'none'; connect-src 'none'"><script>(()=>{
const {enabled,entries,session}=${JSON.stringify(storage).replace(/</g, "\\u003c")};
const limits=${JSON.stringify(previewLimits)};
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
 parent.postMessage({kind:"visual-v1",tag:el.tagName.slice(0,40),outer:el.outerHTML.slice(0,1200),width:Math.round(rect.width),height:Math.round(rect.height),style:style.slice(0,350)},'*')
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
    const el=document.querySelector(t.selector);
    if(!el){reportCheck(t.id,false,"Kontrolovaný prvek chybí.");return}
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
 const button=event.target.closest("button,input");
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
HTMLAnchorElement.prototype.click=function(){requestExport(this)};
const emitDesk=(...a)=>parent.postMessage({log:a.map(String).join(' ').slice(0,800)},'*');
console.log=emitDesk;console.warn=console.error=(...a)=>emitDesk('Chyba:',...a);
onerror=(message,source,line,column)=>{
 const marker="vibedesk-inline:/";
 const path=typeof source==="string"&&source.startsWith(marker)?source.slice(marker.length):"";
 runtimeIssue=("Chyba: "+message+" · řádek "+line+":"+column).slice(0,800);runtimePath=path;
 parent.postMessage({log:runtimeIssue,path},'*')
};
onunhandledrejection=e=>{runtimeIssue=('Chyba Promise: '+String(e.reason)).slice(0,800);runtimePath='';emitDesk(runtimeIssue)};addEventListener('click',e=>{const a=e.target.closest('a');if(!a)return;e.preventDefault();requestExport(a)},true)})();</script>` +
    body
  );
}
export function preview(
  files: Record<string, string>,
  compiled?: { css: string; js: string },
) {
  const entry =
    Object.keys(files).find((k) => /(^|\/)index.html$/.test(k)) ||
    Object.keys(files).find((k) => k.endsWith(".html")) ||
    "";
  const base = entry.slice(0, entry.lastIndexOf("/") + 1);
  let page =
    files[entry] ||
    "<p>Náhled vyžaduje HTML. Backend a kompilace nejsou podporovány.</p>";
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
  const styles = (source: string) =>
    "<style>" + source.replace(/<\/style/gi, "<\\/style") + "</style>";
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
    return styles(files[path]);
  });
  if (!styleUsed && Object.hasOwn(files, base + "style.css"))
    page = styles(files[base + "style.css"]) + page;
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
}: {
  frame: React.RefObject<HTMLIFrameElement | null>;
  width: string;
  source: string;
  visual: boolean;
}) {
  const [ready, setReady] = useState<string>();
  const timer = useRef<number>(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const loading = ready !== source;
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
