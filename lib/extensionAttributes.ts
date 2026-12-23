/**
 * Development only. Bitdefender's browser extension writes `bis_skin_checked="1"` on every <div> before
 * React starts, and React's development build then reports a hydration mismatch on every page. This
 * small script (in <head>, app/layout.tsx) takes those attributes off again until the page has started.
 * Real shops never load it: the production build doesn't report extension attributes.
 */
export const STRIP_EXTENSION_ATTRIBUTES = `(()=>{const A=['bis_skin_checked','bis_register'];const off=e=>A.forEach(a=>e.removeAttribute&&e.hasAttribute(a)&&e.removeAttribute(a));
const all=()=>document.querySelectorAll('[bis_skin_checked],[bis_register]').forEach(off);
const o=new MutationObserver(m=>m.forEach(x=>off(x.target)));o.observe(document.documentElement,{subtree:true,attributes:true,attributeFilter:A});all();
document.addEventListener('DOMContentLoaded',all);addEventListener('load',()=>setTimeout(()=>o.disconnect(),5000))})()`;
