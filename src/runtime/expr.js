// A tiny, safe rule language. It never uses eval, and it cannot reach the page.
// Shared by the builder (to check rules) and by every built site (to run them).

const FUNCS = {
  num: (x) => Number(x) || 0,
  round: (x, d) => { const p = Math.pow(10, d || 0); return Math.round(Number(x) * p) / p },
  money: (x) => (Number(x) || 0).toFixed(2),
  min: (a, b) => Math.min(a, b), max: (a, b) => Math.max(a, b), abs: (x) => Math.abs(x),
  len: (x) => String(x == null ? '' : x).length, lower: (x) => String(x == null ? '' : x).toLowerCase(),
  if: (c, a, b) => (c ? a : b),
  concat: (...x) => x.map((v) => String(v == null ? '' : v)).join(''),
  time: (s) => { const m = /^(\d{1,2}):(\d{2})/.exec(String(s)); return m ? +m[1] * 60 + +m[2] : 0 },
  clock: (n) => { const t = ((Math.round(n) % 1440) + 1440) % 1440; const h = Math.floor(t / 60); const m = t % 60; return (h % 12 || 12) + ':' + String(m).padStart(2, '0') + (h < 12 ? ' am' : ' pm') },
  hours: (n) => { const t = Math.max(0, Math.round(n)); return Math.floor(t / 60) + 'h' + (t % 60 ? ' ' + (t % 60) + 'm' : '') },
}
const DATA_FUNCS = { count: 1, sum: 1, avg: 1 }

function tokenize(src) {
  const out = []; let i = 0
  while (i < src.length) {
    const c = src[i]
    if (/\s/.test(c)) { i++; continue }
    let m
    if ((m = /^\d+(\.\d+)?/.exec(src.slice(i)))) { out.push({ t: 'num', v: Number(m[0]) }); i += m[0].length; continue }
    if (c === "'") { const e = src.indexOf("'", i + 1); if (e < 0) throw new Error('Unclosed text'); out.push({ t: 'str', v: src.slice(i + 1, e) }); i = e + 1; continue }
    if ((m = /^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z][a-zA-Z0-9_]*)?/.exec(src.slice(i)))) { out.push({ t: 'name', v: m[0] }); i += m[0].length; continue }
    if ((m = /^(==|!=|<=|>=|&&|\|\||[+\-*/%<>!(),])/.exec(src.slice(i)))) { out.push({ t: 'op', v: m[0] }); i += m[0].length; continue }
    throw new Error('Unexpected ' + c)
  }
  return out
}

const BIND = { '||': 1, '&&': 2, '==': 3, '!=': 3, '<': 4, '>': 4, '<=': 4, '>=': 4, '+': 5, '-': 5, '*': 6, '/': 6, '%': 6 }

export function parseExpr(src) {
  const text = String(src)
  if (!text.trim() || text.length > 300) throw new Error('Empty or too long')
  const toks = tokenize(text); let p = 0; let depth = 0
  const isOp = (v) => toks[p] && toks[p].t === 'op' && toks[p].v === v
  const need = (v) => { if (!isOp(v)) throw new Error('Expected ' + v); p++ }
  function unary() {
    if (++depth > 40) throw new Error('Too deep')
    try {
      const k = toks[p++]
      if (!k) throw new Error('Unexpected end')
      if (k.t === 'num' || k.t === 'str') return { k: 'val', v: k.v }
      if (k.t === 'op' && (k.v === '!' || k.v === '-')) return { k: 'un', o: k.v, a: unary() }
      if (k.t === 'op' && k.v === '(') { const e = binary(0); need(')'); return e }
      if (k.t === 'name') {
        if (k.v === 'true' || k.v === 'false') return { k: 'val', v: k.v === 'true' }
        if (!isOp('(')) return { k: 'ref', n: k.v }
        if (!Object.hasOwn(FUNCS, k.v) && !Object.hasOwn(DATA_FUNCS, k.v)) throw new Error('Unknown function ' + k.v)
        p++; const args = []
        if (!isOp(')')) { args.push(binary(0)); while (isOp(',')) { p++; args.push(binary(0)) } }
        need(')'); return { k: 'call', f: k.v, args }
      }
      throw new Error('Unexpected ' + k.v)
    } finally { depth-- }
  }
  function binary(min) {
    let a = unary()
    while (toks[p] && toks[p].t === 'op' && BIND[toks[p].v] > min) { const o = toks[p++].v; a = { k: 'bin', o, a, b: binary(BIND[o]) } }
    return a
  }
  const e = binary(0)
  if (p < toks.length) throw new Error('Unexpected ' + toks[p].v)
  return e
}

/** scope: { vars, item, rows(collectionId) } */
export function evalExpr(e, scope) {
  switch (e.k) {
    case 'val': return e.v
    case 'un': { const v = evalExpr(e.a, scope); return e.o === '!' ? !v : -Number(v) }
    case 'ref': {
      if (e.n.startsWith('item.')) { const k = e.n.slice(5); return scope.item && Object.hasOwn(scope.item, k) ? scope.item[k] : '' }
      return Object.hasOwn(scope.vars, e.n) ? scope.vars[e.n] : ''
    }
    case 'call': {
      const args = e.args.map((a) => evalExpr(a, scope))
      if (Object.hasOwn(DATA_FUNCS, e.f)) {
        const rows = scope.rows(String(args[0])) || []
        if (e.f === 'count') return rows.length
        const nums = rows.map((r) => Number(r[String(args[1])])).filter((n) => Number.isFinite(n))
        const total = nums.reduce((a, b) => a + b, 0)
        return e.f === 'sum' ? total : nums.length ? total / nums.length : 0
      }
      return FUNCS[e.f](...args)
    }
    case 'bin': {
      const a = evalExpr(e.a, scope)
      if (e.o === '&&') return a && evalExpr(e.b, scope)
      if (e.o === '||') return a || evalExpr(e.b, scope)
      const b = evalExpr(e.b, scope)
      switch (e.o) {
        case '==': return String(a) === String(b)
        case '!=': return String(a) !== String(b)
        case '<': return Number(a) < Number(b)
        case '>': return Number(a) > Number(b)
        case '<=': return Number(a) <= Number(b)
        case '>=': return Number(a) >= Number(b)
        case '+': return typeof a === 'string' || typeof b === 'string' ? String(a) + String(b) : a + b
        case '-': return Number(a) - Number(b)
        case '*': return Number(a) * Number(b)
        case '/': return Number(b) === 0 ? 0 : Number(a) / Number(b)
        case '%': return Number(b) === 0 ? 0 : Number(a) % Number(b)
      }
    }
  }
  return ''
}

/** Splits "Hello {{name}}" into plain text and rules. Throws if a rule is broken. */
export function parseTemplate(text) {
  const parts = []; let i = 0; const s = String(text)
  while (i < s.length) {
    const a = s.indexOf('{{', i)
    if (a < 0) { parts.push(s.slice(i)); break }
    const b = s.indexOf('}}', a); if (b < 0) throw new Error('Missing }}')
    if (a > i) parts.push(s.slice(i, a))
    parts.push(parseExpr(s.slice(a + 2, b))); i = b + 2
  }
  return parts
}

export function runTemplate(parts, scope) {
  return parts.map((p) => (typeof p === 'string' ? p : String(evalExpr(p, scope) ?? ''))).join('')
}

/** Names of every collection a rule reads. */
export function exprCollections(e, out = []) {
  if (e.k === 'call') { if (Object.hasOwn(DATA_FUNCS, e.f) && e.args[0] && e.args[0].k === 'val') out.push(String(e.args[0].v)); e.args.forEach((a) => exprCollections(a, out)) }
  if (e.a) exprCollections(e.a, out)
  if (e.b) exprCollections(e.b, out)
  return out
}
