/** Every style a site may use, with a strict check for each. Anything else is refused. */

export const STYLE_KEYS = ['place', 'x', 'y', 'color', 'background', 'backgroundTo', 'angle', 'fontSize', 'fontWeight', 'font', 'lineHeight', 'letterSpacing', 'case', 'textAlign', 'padX', 'padY', 'marginTop', 'marginBottom', 'gap', 'width', 'maxWidth', 'height', 'minHeight', 'radius', 'border', 'align', 'justify', 'columns', 'span', 'opacity', 'glass', 'shadow', 'ratio', 'fit', 'rotate', 'layer', 'clip', 'blend', 'motion', 'hover'] as const
export type StyleKey = (typeof STYLE_KEYS)[number]
export type Style = Partial<Record<StyleKey, string>>

const range = (min: number, max: number) => (v: string) => { const m = /^(\d{1,4}(?:\.\d{1,2})?)px$/.exec(v); return !!m && +m[1] >= min && +m[1] <= max }
const color = (v: string) => /^#[0-9a-fA-F]{6}$/.test(v) || /^\$(bg|surface|text|muted|accent|onAccent|line)$/.test(v) || v === 'transparent'
const one = (...a: string[]) => (v: string) => a.includes(v)
const num = (min: number, max: number) => (v: string) => /^\d(\.\d{1,2})?$/.test(v) && +v >= min && +v <= max
const width = (v: string) => range(20, 2400)(v) || (/^\d{1,3}(\.\d)?%$/.test(v) && parseInt(v) >= 5 && parseInt(v) <= 200) || (/^(\d{1,3})vw$/.test(v) && parseInt(v) >= 5 && parseInt(v) <= 150) || v === 'auto'
const tall = (v: string) => range(0, 2400)(v) || (/^(\d{1,3})(vh|vw|%)$/.test(v) && parseInt(v) <= 200) || v === 'auto'
const spot = (v: string) => (/^-?\d{1,3}(\.\d{1,2})?%$/.test(v) && Math.abs(parseFloat(v)) <= 150) || (/^-?\d{1,4}px$/.test(v) && Math.abs(parseFloat(v)) <= 2000)
export const MOTIONS = ['none', 'rise', 'words', 'float', 'spin', 'marquee', 'drift', 'loose'] as const
export const HOVERS = ['none', 'lift', 'grow', 'tilt', 'slide', 'invert'] as const
export const FACES = ['sans', 'serif', 'mono', 'rounded', 'tight', 'grotesk', 'news', 'wide', 'poster', 'chunky', 'pixel', 'script']

const RULES: Record<StyleKey, (v: string) => boolean> = {
  color, background: color, fontSize: (v) => range(8, 480)(v) || (/^\d{1,2}(\.\d{1,2})?vw$/.test(v) && parseFloat(v) >= 1 && parseFloat(v) <= 45), fontWeight: (v) => /^[1-9][0-9]0$/.test(v),
  font: one(...FACES), lineHeight: num(0.7, 2.5),
  letterSpacing: (v) => (/^-?\d{1,2}(\.\d)?px$/.test(v) && Math.abs(parseFloat(v)) <= 12) || (/^-?0?\.\d{1,3}em$/.test(v) && Math.abs(parseFloat(v)) <= 0.4),
  textAlign: one('left', 'center', 'right'), padX: range(0, 300), padY: range(0, 400), marginTop: range(0, 300), marginBottom: range(0, 300),
  gap: range(0, 200), width, maxWidth: width, height: tall, minHeight: tall, radius: range(0, 999), border: one('none', 'thin', 'thick'),
  align: one('start', 'center', 'end', 'stretch'), justify: one('start', 'center', 'end', 'between'), columns: one('1', '2', '3', '4', '5', '6'),
  opacity: num(0, 1), shadow: one('none', 'soft', 'strong'), ratio: one('auto', '1/1', '4/3', '3/2', '16/9', '21/9', '3/4', '4/5', '2/3', '9/16'),
  place: one('fill', 'free', 'top', 'dock'), x: spot, y: spot, backgroundTo: color, angle: (v) => /^\d{1,3}deg$/.test(v) && parseInt(v) <= 360, case: one('upper', 'lower', 'none'), span: one('1', '2', '3', '4', '5', '6'),
  glass: one('none', 'light', 'dark'), fit: one('cover', 'contain'), rotate: (v) => /^-?\d{1,3}deg$/.test(v) && Math.abs(parseInt(v)) <= 180, layer: one('0', '1', '2', '3', '4', '5', '6', '7', '8', '9'), clip: one('hidden', 'visible'), blend: one('normal', 'difference', 'multiply', 'screen', 'overlay'),
  motion: one(...MOTIONS), hover: one(...HOVERS),
}

export const styleOk = (k: string, v: string) => (STYLE_KEYS as readonly string[]).includes(k) && RULES[k as StyleKey](v)

export function cleanStyle(input: Record<string, string>) {
  const style: Style = {}; const rejected: string[] = []
  for (const [k, v] of Object.entries(input)) styleOk(k, v) ? (style[k as StyleKey] = v) : rejected.push(k)
  return { style, rejected }
}

const col = (v: string) => (v.startsWith('$') ? `var(--${v.slice(1)})` : v)
const flex: Record<string, string> = { start: 'flex-start', center: 'center', end: 'flex-end', stretch: 'stretch', between: 'space-between' }
export const FONT_STACKS: Record<string, string> = {
  sans: 'system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif', serif: 'Georgia,"Times New Roman",serif',
  tight: '"Bloom Tight","Helvetica Neue",Arial,sans-serif', grotesk: '"Bloom Grotesk","Helvetica Neue",Arial,sans-serif', news: '"Bloom News",Georgia,serif', wide: '"Bloom Wide","Arial Black",sans-serif', poster: '"Bloom Poster",Impact,"Arial Narrow",sans-serif', chunky: '"Bloom Chunky","Arial Rounded MT Bold",sans-serif', pixel: '"Bloom Pixel",ui-monospace,monospace', script: '"Bloom Script","Snell Roundhand",cursive',
  mono: 'ui-monospace,Consolas,Menlo,monospace', rounded: '"Trebuchet MS","Segoe UI",Verdana,sans-serif',
}

export function toCss(s: Style, heading = false): string {
  const out: string[] = []
  for (const k of STYLE_KEYS) {
    const v = s[k]; if (v === undefined || !RULES[k](v)) continue
    switch (k) {
      case 'color': out.push(`color:${col(v)}`); break
      case 'background': out.push(s.backgroundTo && RULES.backgroundTo(s.backgroundTo) ? `background:linear-gradient(${s.angle && RULES.angle(s.angle) ? s.angle : '180deg'},${col(v)},${col(s.backgroundTo)})` : `background:${col(v)}`); break
      // fill: behind everything in its section. free: exactly where you drop it. top and dock: stay on screen.
      case 'place': out.push(v === 'fill' ? 'position:absolute;inset:0;width:100%;height:100%;max-width:none;z-index:0;margin:0' : v === 'free' ? 'position:absolute;width:auto;max-width:none;margin:0;z-index:2' : v === 'top' ? 'position:sticky;top:0;z-index:20' : 'position:fixed;left:50%;bottom:18px;translate:-50% 0;width:max-content;max-width:calc(100vw - 20px);z-index:30'); break
      case 'x': out.push(`left:${v}`); break
      case 'y': out.push(`top:${v}`); break
      case 'case': out.push(`text-transform:${v === 'upper' ? 'uppercase' : v === 'lower' ? 'lowercase' : 'none'}`); break
      case 'height': out.push(`height:${v}`); break
      case 'span': out.push(`grid-column:span ${v}`); break
      case 'glass': if (v !== 'none') out.push(`background:${v === 'light' ? 'rgb(255 255 255/.24)' : 'rgb(14 16 22/.58)'};-webkit-backdrop-filter:blur(18px) saturate(1.5);backdrop-filter:blur(18px) saturate(1.5);box-shadow:inset 0 0 0 1px rgb(255 255 255/${v === 'light' ? '.38' : '.14'}),0 18px 50px -20px rgb(0 10 30/.45)`); break
      case 'fit': out.push(`object-fit:${v}`); break
      case 'rotate': out.push(`rotate:${v}`); break
      case 'layer': out.push(`z-index:${v}`); break
      case 'clip': out.push(`overflow:${v === 'hidden' ? 'clip' : 'visible'}`); break
      case 'blend': out.push(`mix-blend-mode:${v}`); break
      case 'backgroundTo': case 'angle': case 'motion': case 'hover': break // read elsewhere
      // Big headings shrink on narrow screens on their own.
      case 'fontSize': out.push(`font-size:${heading && v.endsWith('px') && parseFloat(v) > 36 ? `min(${v},12vw)` : v}`); break
      case 'fontWeight': out.push(`font-weight:${v}`); break
      case 'font': out.push(`font-family:${FONT_STACKS[v]}`); break
      case 'lineHeight': out.push(`line-height:${v}`); break
      case 'letterSpacing': out.push(`letter-spacing:${v}`); break
      case 'textAlign': out.push(`text-align:${v}`); break
      case 'padX': out.push(`padding-inline:${v}`); break
      case 'padY': out.push(`padding-block:${v}`); break
      case 'marginTop': out.push(`margin-top:${v}`); break
      case 'marginBottom': out.push(`margin-bottom:${v}`); break
      case 'gap': out.push(`gap:${v}`); break
      case 'width': out.push(`width:${v}`); break
      case 'maxWidth': out.push(`max-width:${v}`); break
      case 'minHeight': out.push(`min-height:${v}`); break
      case 'radius': out.push(`border-radius:${v}`); break
      case 'border': out.push(`border:${v === 'none' ? '0' : `${v === 'thin' ? 1 : 3}px solid var(--line)`}`); break
      case 'align': out.push(`align-items:${flex[v]}`); break
      case 'justify': out.push(`justify-content:${flex[v]}`); break
      case 'columns': out.push(`grid-template-columns:repeat(${v},minmax(0,1fr))`); break
      case 'opacity': out.push(`opacity:${v}`); break
      case 'shadow': out.push(`box-shadow:${v === 'none' ? 'none' : v === 'soft' ? '0 10px 30px -12px rgb(0 0 0/.22)' : '0 30px 80px -24px rgb(0 0 0/.5)'}`); break
      case 'ratio': out.push(`aspect-ratio:${v}`); break
    }
  }
  return out.join(';')
}
