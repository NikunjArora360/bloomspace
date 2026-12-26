/** Every style a site may use, with a strict check for each. Anything else is refused. */

export const STYLE_KEYS = ['color', 'background', 'fontSize', 'fontWeight', 'font', 'lineHeight', 'letterSpacing', 'textAlign', 'padX', 'padY', 'marginTop', 'marginBottom', 'gap', 'width', 'maxWidth', 'minHeight', 'radius', 'border', 'align', 'justify', 'columns', 'opacity', 'shadow', 'ratio'] as const
export type StyleKey = (typeof STYLE_KEYS)[number]
export type Style = Partial<Record<StyleKey, string>>

const range = (min: number, max: number) => (v: string) => { const m = /^(\d{1,4}(?:\.\d{1,2})?)px$/.exec(v); return !!m && +m[1] >= min && +m[1] <= max }
const color = (v: string) => /^#[0-9a-fA-F]{6}$/.test(v) || /^\$(bg|surface|text|muted|accent|onAccent|line)$/.test(v) || v === 'transparent'
const one = (...a: string[]) => (v: string) => a.includes(v)
const num = (min: number, max: number) => (v: string) => /^\d(\.\d{1,2})?$/.test(v) && +v >= min && +v <= max
const width = (v: string) => range(20, 2000)(v) || (/^(\d{1,3})%$/.test(v) && parseInt(v) >= 5 && parseInt(v) <= 100) || v === 'auto'

const RULES: Record<StyleKey, (v: string) => boolean> = {
  color, background: color, fontSize: range(8, 160), fontWeight: one('300', '400', '500', '600', '700', '800', '900'),
  font: one('sans', 'serif', 'mono', 'rounded'), lineHeight: num(0.8, 2.5),
  letterSpacing: (v) => /^-?\d{1,2}(\.\d)?px$/.test(v) && Math.abs(parseFloat(v)) <= 12,
  textAlign: one('left', 'center', 'right'), padX: range(0, 300), padY: range(0, 400), marginTop: range(0, 300), marginBottom: range(0, 300),
  gap: range(0, 200), width, maxWidth: width, minHeight: range(0, 1200), radius: range(0, 200), border: one('none', 'thin', 'thick'),
  align: one('start', 'center', 'end', 'stretch'), justify: one('start', 'center', 'end', 'between'), columns: one('1', '2', '3', '4', '5', '6'),
  opacity: num(0, 1), shadow: one('none', 'soft', 'strong'), ratio: one('1/1', '4/3', '3/2', '16/9', '3/4'),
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
  mono: 'ui-monospace,Consolas,Menlo,monospace', rounded: '"Trebuchet MS","Segoe UI",Verdana,sans-serif',
}

export function toCss(s: Style, heading = false): string {
  const out: string[] = []
  for (const k of STYLE_KEYS) {
    const v = s[k]; if (v === undefined || !RULES[k](v)) continue
    switch (k) {
      case 'color': out.push(`color:${col(v)}`); break
      case 'background': out.push(`background:${col(v)}`); break
      // Big headings shrink on narrow screens on their own.
      case 'fontSize': out.push(`font-size:${heading && parseFloat(v) > 36 ? `min(${v},12vw)` : v}`); break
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
      case 'shadow': out.push(`box-shadow:${v === 'none' ? 'none' : v === 'soft' ? '0 2px 12px rgb(0 0 0/.12)' : '0 8px 32px rgb(0 0 0/.28)'}`); break
      case 'ratio': out.push(`aspect-ratio:${v}`); break
    }
  }
  return out.join(';')
}
