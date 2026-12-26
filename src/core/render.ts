import exprSource from '../runtime/expr.js?raw'
import artSource from '../runtime/art.js?raw'
import runtimeSource from '../runtime/runtime.js?raw'
import { isContainer, type Site, type SiteNode, type Theme } from './schema'
import { FONT_STACKS, toCss } from './style'
import { fontCss, fontsOf } from './fonts'
import { subtree } from './site'

export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
export type AssetMap = Record<string, { type: string; data: string }>

const EMPTY_PICTURE = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="#c9ced6"/><stop offset="1" stop-color="#9aa3b0"/></linearGradient></defs><rect width="400" height="300" fill="url(#g)"/><circle cx="292" cy="92" r="26" fill="#fff" opacity=".65"/><path d="M0 300l128-150 86 96 58-62 128 116z" fill="#fff" opacity=".4"/></svg>')}`

export function themeCss(t: Theme): string {
  const vars = Object.entries(t.colors).map(([k, v]) => `--${k}:${v}`).join(';'); const size = (n: number) => (16 * t.scale ** n).toFixed(1)
  return `:root{${vars};--r:${t.radius}px;--s:${t.space};--head:${FONT_STACKS[t.heading]};--body:${FONT_STACKS[t.body]}}`
    + [1, 2, 3, 4].map((l) => `.h${l}{font-size:min(${size(5 - l)}px,${l === 1 ? 12 : 9}vw)}`).join('')
}

export const BASE_CSS = `*{box-sizing:border-box}html{scroll-behavior:smooth;-webkit-text-size-adjust:100%}body{margin:0;font:17px/1.55 var(--body);background:var(--bg);color:var(--text);overflow-wrap:break-word;-webkit-font-smoothing:antialiased}#site{overflow-x:clip}
[hidden]{display:none!important}h1,h2,h3,h4,p{margin:0}h1,h2,h3,h4{font-family:var(--head);line-height:1.04;font-weight:650;letter-spacing:-.022em;text-wrap:balance}p{text-wrap:pretty}
.section{position:relative;display:flex;flex-direction:column;align-items:center;gap:24px;padding:calc(72px*var(--s)) 32px}.section>*{position:relative;z-index:1;width:100%;max-width:1200px}
.header{padding-block:20px;z-index:20}.footer{padding-block:40px;color:var(--muted)}.header .lnk{text-decoration:none}.header .lnk[aria-current]{text-decoration:underline;text-decoration-thickness:1.5px}
.box{position:relative;display:flex;flex-direction:column;gap:14px;align-items:flex-start}.box>*{max-width:100%}.box>:not(.btn,.lnk,[data-free]){width:100%}
.row{position:relative;display:flex;flex-wrap:wrap;gap:16px;align-items:center}.row>*{min-width:0}.grid{position:relative;display:grid;gap:24px;grid-template-columns:repeat(2,minmax(0,1fr))}
.card{padding:24px;border-radius:var(--r);background:var(--surface)}
.btn{display:inline-block;font:600 16px/1.3 var(--body);padding:14px 24px;border-radius:var(--r);border:0;background:var(--accent);color:var(--onAccent);cursor:pointer;text-decoration:none;text-align:center;transition:scale .25s cubic-bezier(.2,.8,.2,1),filter .25s,background .25s,color .25s}.btn:hover{filter:brightness(1.12)}.btn:active{scale:.96}
.section>.btn{width:auto}.btn.secondary{background:color-mix(in srgb,var(--text) 10%,transparent);color:var(--text)}.lnk{color:inherit;text-underline-offset:4px;padding-block:4px}
.img{display:block;width:100%;height:auto;object-fit:cover;border-radius:var(--r);aspect-ratio:4/3}hr{border:0;border-top:1px solid var(--line);width:100%;margin:0}
.fld{display:flex;flex-direction:column;gap:8px;font-weight:550;font-size:15px}.fld input,.fld select,.fld textarea{font:400 17px/1.4 var(--body);padding:13px 14px;border:1px solid color-mix(in srgb,var(--text) 26%,transparent);border-radius:min(var(--r),18px);background:var(--bg);color:inherit;width:100%;outline-offset:3px}
.fld textarea{min-height:120px;resize:vertical}.err{color:#c4161c;font-weight:600;font-size:15px}.ok{font-weight:600;padding:16px 18px;border-radius:min(var(--r),18px);background:color-mix(in srgb,var(--accent) 16%,transparent)}
.form{position:relative;display:flex;flex-direction:column;gap:18px;align-items:flex-start}.form>:not(.btn){width:100%}:focus-visible{outline:3px solid var(--accent);outline-offset:3px}
.art{overflow:clip}.art:not([data-fill],[data-free]){min-height:40px}.art canvas{display:block}.art[data-art=story]{overflow:visible}.btn[aria-pressed=true]{background:color-mix(in srgb,currentColor 24%,transparent)}.btn.secondary[aria-pressed=true]{background:var(--text);color:var(--bg)}
[data-hover]{transition:translate .45s cubic-bezier(.2,.8,.2,1),scale .45s cubic-bezier(.2,.8,.2,1),rotate .45s cubic-bezier(.2,.8,.2,1),background .35s,color .35s,padding .45s cubic-bezier(.2,.8,.2,1)}[data-hover=lift]:hover{translate:0 -8px}[data-hover=grow]:hover{scale:1.035}[data-hover=tilt]:hover{rotate:-2deg;scale:1.02}[data-hover=slide]:hover{padding-inline-start:26px}[data-hover=invert]:hover{background:var(--text)!important;color:var(--bg)!important}
html:not(.calm) [data-motion=rise]{opacity:0;translate:0 38px;transition:opacity .9s ease,translate 1.1s cubic-bezier(.16,.9,.2,1)}html:not(.calm) [data-motion=rise].in{opacity:1;translate:none}
.wd{display:inline-block;overflow:clip;overflow-clip-margin:.18em;vertical-align:top}.wd>span{display:inline-block;translate:0 118%;rotate:5deg;transform-origin:0 100%;transition:translate 1s cubic-bezier(.16,.9,.2,1),rotate 1s cubic-bezier(.16,.9,.2,1);transition-delay:calc(var(--i)*55ms)}.in .wd>span,.calm .wd>span{translate:none;rotate:none}
html:not(.calm) [data-motion=float]{animation:bob 7s ease-in-out infinite alternate}html:not(.calm) [data-motion=spin]{animation:turn 26s linear infinite}@keyframes bob{from{translate:0 -9px}to{translate:0 11px}}@keyframes turn{to{rotate:360deg}}
[data-motion=marquee]{overflow:clip;white-space:nowrap;flex-wrap:nowrap}.mq{display:inline-flex;gap:inherit;align-items:center;padding-inline-end:.45em;flex:none}html:not(.calm) .mq{animation:run 34s linear infinite}@keyframes run{to{translate:-100% 0}}
[data-motion=loose]{cursor:grab;touch-action:none;user-select:none}[data-motion=loose]:active{cursor:grabbing}
.still *,.still *::before,.still *::after{animation:none!important;transition:none!important}.still [data-motion]{opacity:1!important;translate:none!important}.still .wd>span{translate:none;rotate:none}
@media(max-width:640px){.grid{grid-template-columns:minmax(0,1fr)}.section{padding-inline:20px}}@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}}`

/** How questions look. It follows the colour of whatever they sit on. */
const fieldCss = (f: Theme['fields']) => (f === 'line' ? '.fld input,.fld select,.fld textarea{border:0;border-bottom:1.5px solid currentColor;border-radius:0;background:none;padding:10px 0;font-size:21px}.fld select option{color:#111}' : f === 'soft' ? '.fld input,.fld select,.fld textarea{border:0;background:color-mix(in srgb,currentColor 9%,transparent);padding:15px 16px}.fld select option{color:#111}' : '')
export function siteCss(site: Site): string {
  const base: string[] = [], wide: string[] = [], phone: string[] = []
  for (const n of Object.values(site.nodes)) {
    const { columns, span, ...rest } = n.style; const sel = `#site [data-n="${n.id}"]`; const h = n.type === 'heading'
    // Form fields: text styles go on the wrapper, which the control inherits.
    const a = toCss(rest, h); if (a) base.push(`${sel}{${a}}`)
    if (columns || span) wide.push(`${sel}{${toCss({ ...(columns ? { columns } : {}), ...(span ? { span } : {}) })}}`)
    const p = toCss(n.phone, h); if (p) phone.push(`${sel}{${p}}`)
  }
  return themeCss(site.theme) + BASE_CSS + fieldCss(site.theme.fields) + base.join('') + `@media(min-width:641px){${wide.join('')}}@media(max-width:640px){${phone.join('')}}`
}

function nodeHtml(site: Site, id: string, assets: AssetMap | null): string {
  const n = site.nodes[id]; if (!n) return ''
  const kids = () => n.children.map((c) => nodeHtml(site, c, assets)).join('')
  const at = (cls = '') => ` data-n="${n.id}" data-t="${n.type}"${isContainer(n.type) ? ' data-c' : ''}${cls ? ` class="${cls}"` : ''}${n.hidden ? ' data-hidden' : ''}${n.style.place === 'fill' ? ' data-fill' : n.style.place === 'free' ? ' data-free' : ''}${n.style.motion && n.style.motion !== 'none' ? ` data-motion="${n.style.motion}"` : ''}${n.style.hover && n.style.hover !== 'none' ? ` data-hover="${n.style.hover}"` : ''}${n.role === 'deco' ? ' aria-hidden="true"' : ''}`
  const text = esc(n.text ?? ''); const role = n.role ? ` ${n.role}` : ''
  switch (n.type) {
    case 'page': return `<div${at()}>${kids()}</div>`
    case 'section': { const tag = n.role === 'header' ? 'header' : n.role === 'footer' ? 'footer' : 'section'; return `<${tag}${at(`section${role}`)}>${kids()}</${tag}>` }
    case 'box': case 'row': case 'grid': return `<div${at(n.type + role)}>${kids()}</div>`
    case 'form': return `<form${at(`form${role}`)} novalidate>${kids()}</form>`
    case 'heading': { const l = n.level ?? 2; return `<h${l}${at(`h${l}`)}>${text}</h${l}>` }
    case 'text': return `<p${at()}>${text}</p>`
    case 'button': return `<button${at(`btn${role}`)} type="${site.nodes[n.parent ?? '']?.type === 'form' && !n.action?.length ? 'submit' : 'button'}">${text}</button>`
    case 'link': { const h = n.href ?? ''; const ext = /^https?:/.test(h); return `<a${at(n.role === 'primary' || n.role === 'secondary' ? `btn${role}` : 'lnk')} href="${esc(h.startsWith('page:') ? `#/${h.slice(5)}` : h || '#')}"${ext ? ' target="_blank" rel="noopener noreferrer"' : ''}>${text}</a>` }
    // The preview gets each picture once and reuses it. Exported files carry their own.
    case 'image': { const pic = n.src?.slice(6); const a = pic && assets?.[pic]; return `<img${at('img')} alt="${esc(n.alt ?? '')}" draggable="false" ${pic && !assets ? `data-src="${pic}"` : `src="${a ? esc(a.data) : EMPTY_PICTURE}"`}>` }
    case 'art': return `<div${at('art')} data-art="${n.art ?? 'grain'}" data-tune="${esc(JSON.stringify(n.tune ?? {}))}"${n.alt ? ` role="${n.art === 'seats' ? 'group' : 'img'}" aria-label="${esc(n.alt)}"` : ' aria-hidden="true"'}></div>`
    case 'divider': return `<hr${at()}>`
    case 'input': {
      const k = n.kind ?? 'text'; const c = `name="${esc(n.field ?? n.bind ?? n.id)}"${n.required ? ' required aria-required="true"' : ''}${n.placeholder ? ` placeholder="${esc(n.placeholder)}"` : ''}`
      const ctl = k === 'long' ? `<textarea ${c} maxlength="2000"></textarea>` : k === 'choice' ? `<select ${c}><option value="">Choose</option>${(n.options ?? []).map((o) => `<option>${esc(o)}</option>`).join('')}</select>`
        : `<input ${c} type="${k}"${k === 'number' ? ' step="any"' : ' maxlength="300"'}${k === 'email' ? ' autocomplete="email"' : ''}>`
      return `<label${at('fld')}><span>${esc(n.label ?? n.name)}</span>${ctl}</label>`
    }
  }
}

const LOGIC = ['action', 'when', 'repeat', 'bind', 'field', 'kind', 'required', 'label', 'href', 'watch'] as const
function logicOf(site: Site): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const n of Object.values(site.nodes)) {
    const l: Record<string, unknown> = {}; for (const k of LOGIC) if (n[k] !== undefined && !(k === 'label' && n.type !== 'input')) l[k] = n[k]
    if (n.text?.includes('{{')) l.tpl = n.text
    if (Object.keys(l).length) out[n.id] = l
  }
  return out
}

export interface Payload { html: string; css: string; logic: Record<string, unknown>; pages: { id: string; title: string }[]; vars: Site['vars'] }
/** Pictures a site really uses, including the ones its artwork asks for by name. */
export const picturesOf = (site: Site) => [...new Set(Object.values(site.nodes).flatMap((n) => [n.src?.slice(6), ...(n.type === 'art' ? Object.entries(n.tune ?? {}).filter(([k]) => /^pic/.test(k)).flatMap(([, v]) => String(v).split(',')) : [])]))].filter((x): x is string => !!x)
export function render(site: Site, assets: AssetMap | null = null): Payload {
  const html = nodeHtml(site, site.frame.top, assets) + site.pages.map((p) => `<main data-page="${p.id}" hidden>${nodeHtml(site, p.root, assets)}</main>`).join('') + nodeHtml(site, site.frame.bottom, assets)
  return { html, css: siteCss(site), logic: logicOf(site), pages: site.pages.map((p) => ({ id: p.id, title: p.title })), vars: site.vars }
}

/** The script every site runs. The rule language is joined in front of it. */
export const RUNTIME = `(()=>{\n${exprSource.replace(/^export /gm, '')}\n${artSource}\n${runtimeSource}\n})()`
const safeScript = (s: string) => s.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--')
// The sandbox has to allow forms, or the browser drops them before our code sees them. form-action stops them leaving.
const csp = (nonce: string) => `default-src 'none'; img-src data: blob:; font-src data:; style-src 'unsafe-inline'; script-src 'nonce-${nonce}'; base-uri 'none'; form-action 'none'`

/** The sealed page the preview runs in. Only our script may run, and it can't call the network. */
export const shell = (token: string) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${csp(token)}"><meta name="viewport" content="width=device-width,initial-scale=1"><style id="fonts"></style><style id="css"></style></head><body><div id="site"></div><script nonce="${token}">window.__BLOOM__=${JSON.stringify({ token })};${safeScript(RUNTIME)}</script></body></html>`

/** Files a person can take anywhere. */
export function exportSite(site: Site, assets: AssetMap): Record<string, string> {
  const p = render(site); const tables = site.collections.map((c) => ({ id: c.id, access: c.access, fields: c.fields, seed: c.access === 'private' ? [] : c.seed }))
  const boot = JSON.stringify({ static: { ...p, name: site.name, tables, pics: Object.fromEntries(picturesOf(site).filter((id) => assets[id]).map((id) => [id, assets[id].data])) } }).replace(/</g, '\\u003c').replace(/\u2028|\u2029/g, '')
  return {
    'index.html': `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data: blob:; font-src data:; style-src 'self' 'unsafe-inline'; script-src 'self'; base-uri 'none'; form-action 'none'">\n<meta name="viewport" content="width=device-width,initial-scale=1">\n<title>${esc(site.name)}</title>\n<meta name="description" content="${esc(site.pages[0].description)}">\n<link rel="stylesheet" href="style.css">\n</head>\n<body>\n<div id="site">${p.html}</div>\n<script src="data.js"></script>\n<script src="app.js"></script>\n</body>\n</html>\n`,
    'style.css': fontCss(fontsOf(site)) + p.css, 'app.js': RUNTIME, 'data.js': `window.__BLOOM__=${boot}\n`, 'site.json': JSON.stringify(site, null, 2),
  }
}
export const countNodes = (site: Site) => site.pages.flatMap((p) => subtree(site, p.root)).length
export type { SiteNode }
