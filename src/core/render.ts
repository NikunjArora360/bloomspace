import exprSource from '../runtime/expr.js?raw'
import runtimeSource from '../runtime/runtime.js?raw'
import { isContainer, type Site, type SiteNode, type Theme } from './schema'
import { FONT_STACKS, toCss } from './style'
import { subtree } from './site'

export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
export type AssetMap = Record<string, { type: string; data: string }>

const EMPTY_PICTURE = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="#ddd"/><path d="M0 0L400 300M400 0L0 300" stroke="#bbb"/></svg>')}`

export function themeCss(t: Theme): string {
  const vars = Object.entries(t.colors).map(([k, v]) => `--${k}:${v}`).join(';'); const size = (n: number) => (16 * t.scale ** n).toFixed(1)
  return `:root{${vars};--r:${t.radius}px;--s:${t.space};--head:${FONT_STACKS[t.heading]};--body:${FONT_STACKS[t.body]}}`
    + [1, 2, 3, 4].map((l) => `.h${l}{font-size:min(${size(5 - l)}px,${l === 1 ? 12 : 9}vw)}`).join('')
}

export const BASE_CSS = `*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;font:16px/1.6 var(--body);background:var(--bg);color:var(--text);overflow-wrap:break-word}
[hidden]{display:none!important}h1,h2,h3,h4,p{margin:0}h1,h2,h3,h4{font-family:var(--head);line-height:1.15;font-weight:700}
.section{display:flex;flex-direction:column;align-items:center;gap:24px;padding:calc(64px*var(--s)) 24px}.section>*{width:100%;max-width:1040px}
.header{padding-block:18px;border-bottom:1px solid var(--line)}.footer{padding-block:32px;border-top:1px solid var(--line);color:var(--muted)}
.box{display:flex;flex-direction:column;gap:14px;align-items:flex-start}.box>*{max-width:100%}.box>:not(.btn):not(.lnk){width:100%}
.row{display:flex;flex-wrap:wrap;gap:16px;align-items:center}.row>*{min-width:0}.grid{display:grid;gap:24px;grid-template-columns:repeat(2,minmax(0,1fr))}
.card{padding:22px;border:1px solid var(--line);border-radius:var(--r);background:var(--surface)}
.btn{display:inline-block;font:600 16px/1.3 var(--body);padding:13px 22px;border-radius:var(--r);border:1px solid var(--accent);background:var(--accent);color:var(--onAccent);cursor:pointer;text-decoration:none;text-align:center}
.section>.btn{width:auto}.btn.secondary{background:transparent;color:var(--text);border-color:var(--text)}.lnk{color:inherit;text-underline-offset:4px;padding-block:4px}
.img{display:block;width:100%;height:auto;object-fit:cover;border-radius:var(--r);aspect-ratio:4/3}hr{border:0;border-top:1px solid var(--line);width:100%;margin:0}
.fld{display:flex;flex-direction:column;gap:6px;font-weight:600;font-size:15px}.fld input,.fld select,.fld textarea{font:400 16px/1.4 var(--body);padding:11px 12px;border:1px solid var(--muted);border-radius:var(--r);background:var(--bg);color:var(--text);width:100%}
.fld textarea{min-height:110px;resize:vertical}.err{color:#b00020;font-weight:600;font-size:14px}.ok{font-weight:600;padding:14px;border:1px solid var(--line);border-radius:var(--r)}
.form{display:flex;flex-direction:column;gap:16px;align-items:flex-start}.form>:not(.btn){width:100%}:focus-visible{outline:3px solid var(--accent);outline-offset:2px}
@media(max-width:640px){.grid{grid-template-columns:minmax(0,1fr)}.section{padding-inline:18px}}@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}}`

export function siteCss(site: Site): string {
  const base: string[] = [], wide: string[] = [], phone: string[] = []
  for (const n of Object.values(site.nodes)) {
    const { columns, ...rest } = n.style; const sel = `#site [data-n="${n.id}"]`; const h = n.type === 'heading'
    // Form fields: text styles go on the wrapper, which the control inherits.
    const a = toCss(rest, h); if (a) base.push(`${sel}{${a}}`)
    if (columns) wide.push(`${sel}{${toCss({ columns })}}`)
    const p = toCss(n.phone, h); if (p) phone.push(`${sel}{${p}}`)
  }
  return themeCss(site.theme) + BASE_CSS + base.join('') + `@media(min-width:641px){${wide.join('')}}@media(max-width:640px){${phone.join('')}}`
}

function nodeHtml(site: Site, id: string, assets: AssetMap): string {
  const n = site.nodes[id]; if (!n) return ''
  const kids = () => n.children.map((c) => nodeHtml(site, c, assets)).join('')
  const at = (cls = '') => ` data-n="${n.id}" data-t="${n.type}"${isContainer(n.type) ? ' data-c' : ''}${cls ? ` class="${cls}"` : ''}${n.hidden ? ' data-hidden' : ''}`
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
    case 'image': { const a = n.src && assets[n.src.slice(6)]; return `<img${at('img')} alt="${esc(n.alt ?? '')}" src="${a ? esc(a.data) : EMPTY_PICTURE}">` }
    case 'divider': return `<hr${at()}>`
    case 'input': {
      const k = n.kind ?? 'text'; const c = `name="${esc(n.field ?? n.bind ?? n.id)}"${n.required ? ' required aria-required="true"' : ''}${n.placeholder ? ` placeholder="${esc(n.placeholder)}"` : ''}`
      const ctl = k === 'long' ? `<textarea ${c} maxlength="2000"></textarea>` : k === 'choice' ? `<select ${c}><option value="">Choose</option>${(n.options ?? []).map((o) => `<option>${esc(o)}</option>`).join('')}</select>`
        : `<input ${c} type="${k}"${k === 'number' ? ' step="any"' : ' maxlength="300"'}${k === 'email' ? ' autocomplete="email"' : ''}>`
      return `<label${at('fld')}><span>${esc(n.label ?? n.name)}</span>${ctl}</label>`
    }
  }
}

const LOGIC = ['action', 'when', 'repeat', 'bind', 'field', 'kind', 'required', 'label', 'href'] as const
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
export function render(site: Site, assets: AssetMap = {}): Payload {
  const html = nodeHtml(site, site.frame.top, assets) + site.pages.map((p) => `<main data-page="${p.id}" hidden>${nodeHtml(site, p.root, assets)}</main>`).join('') + nodeHtml(site, site.frame.bottom, assets)
  return { html, css: siteCss(site), logic: logicOf(site), pages: site.pages.map((p) => ({ id: p.id, title: p.title })), vars: site.vars }
}

/** The script every site runs. The rule language is joined in front of it. */
export const RUNTIME = `(()=>{\n${exprSource.replace(/^export /gm, '')}\n${runtimeSource}\n})()`
const safeScript = (s: string) => s.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--')
// The sandbox has to allow forms, or the browser drops them before our code sees them. form-action stops them leaving.
const csp = (nonce: string) => `default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'nonce-${nonce}'; base-uri 'none'; form-action 'none'`

/** The sealed page the preview runs in. Only our script may run, and it can't call the network. */
export const shell = (token: string) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${csp(token)}"><meta name="viewport" content="width=device-width,initial-scale=1"><style id="css"></style></head><body><div id="site"></div><script nonce="${token}">window.__BLOOM__=${JSON.stringify({ token })};${safeScript(RUNTIME)}</script></body></html>`

/** Files a person can take anywhere. */
export function exportSite(site: Site, assets: AssetMap): Record<string, string> {
  const p = render(site, assets); const tables = site.collections.map((c) => ({ id: c.id, access: c.access, fields: c.fields, seed: c.access === 'private' ? [] : c.seed }))
  const boot = JSON.stringify({ static: { ...p, name: site.name, tables } }).replace(/</g, '\\u003c').replace(/\u2028|\u2029/g, '')
  return {
    'index.html': `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'self' 'unsafe-inline'; script-src 'self'; base-uri 'none'; form-action 'none'">\n<meta name="viewport" content="width=device-width,initial-scale=1">\n<title>${esc(site.name)}</title>\n<meta name="description" content="${esc(site.pages[0].description)}">\n<link rel="stylesheet" href="style.css">\n</head>\n<body>\n<div id="site">${p.html}</div>\n<script src="data.js"></script>\n<script src="app.js"></script>\n</body>\n</html>\n`,
    'style.css': p.css, 'app.js': RUNTIME, 'data.js': `window.__BLOOM__=${boot}\n`, 'site.json': JSON.stringify(site, null, 2),
  }
}
export const countNodes = (site: Site) => site.pages.flatMap((p) => subtree(site, p.root)).length
export type { SiteNode }
