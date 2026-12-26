/**
 * The page's only Trusted Types policy. The CSP makes the browser refuse plain strings wherever
 * they could become code (innerHTML, script and worker URLs, eval); strings go through this
 * "default" policy first, and null means refuse.
 *
 * - Script URLs: this site only. The bundler's chunk loader, the Monte Carlo worker and the
 *   service worker all pass plain URLs.
 * - HTML: text without "<", which can't create an element (Radix and the charts fill <style>
 *   tags this way), and the one literal React uses to create script elements.
 * - No createScript, so strings are never run as code.
 *
 * It must run before any other script. worker/index.ts puts it first in <head>, next to the CSP
 * that needs it: `next dev` has neither.
 */
export const TRUSTED_TYPES_SCRIPT = `window.trustedTypes&&trustedTypes.createPolicy("default",{
createHTML:function(s){return s.indexOf("<")<0||s==="<script><\\/script>"?s:null},
createScriptURL:function(s){try{var u=new URL(s,location.origin);return u.origin===location.origin&&u.protocol===location.protocol?s:null}catch(e){return null}}
})`
