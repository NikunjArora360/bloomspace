/** The sky behind the first page. One formula paints night and day, so turning one into the other is a real change of light, not a swap. */
const FRAG = `
precision highp float;
uniform vec2 size; uniform float time, day, lift;
vec3 c(float r, float g, float b) { return vec3(r, g, b) / 255.; }
float grain(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 fade(vec3 a, vec3 b, vec3 m, vec3 d, vec3 e, float s) {
  vec3 o = mix(a, b, smoothstep(0., .46, s)); o = mix(o, m, smoothstep(.24, .7, s));
  o = mix(o, d, smoothstep(.52, .88, s)); return mix(o, e, smoothstep(.76, 1.03, s));
}
void main() {
  vec2 uv = gl_FragCoord.xy / size; float x = uv.x - .5; float wide = clamp(size.x / size.y / 1.6, .35, 1.15);
  // The horizon: low behind the prompt, climbing at both sides, a little higher on the right.
  float bump = sin(3.14159 * day) * .07;
  float h = mix(.5, .56, day) + bump + lift * .05 + wide * (1.35 * x * x + .12 * x) + .016 * sin(time * .16 + x * 4.) + .011 * sin(time * .11 - x * 7.);
  float s = clamp(1. - uv.y / h, 0., 1.);
  vec3 night = fade(c(0.,0.,0.), c(5.,15.,56.), c(18.,56.,200.), c(64.,124.,248.), c(237.,243.,255.), s);
  vec3 light = fade(c(255.,255.,255.), c(228.,238.,253.), c(182.,212.,252.), c(120.,176.,250.), c(82.,146.,243.), s);
  // Deeper blue on the left, clearer blue on the right. Never purple.
  float band = smoothstep(.28, .62, s) * (1. - smoothstep(.8, 1., s));
  night += band * x * vec3(.02, .1, .03); light += band * x * vec3(.05, .03, .0);
  // Dawn. The light climbs from the horizon, and it goes through blue. Straight from black to white would be grey.
  float k = smoothstep(0., 1., clamp(day * 1.55 - uv.y * .55, 0., 1.)); vec3 dawn = mix(c(38.,92.,222.), c(132.,182.,253.), smoothstep(0., .7, s));
  vec3 col = mix(mix(night, dawn, k), mix(dawn, light, k), k);
  // Smooth dark gradients show steps on most screens. A whisper of noise hides them.
  float n = grain(gl_FragCoord.xy) + grain(gl_FragCoord.xy + 71.7) - 1.;
  gl_FragColor = vec4(col + n * 1.6 / 255., 1.);
}`
const VERT = 'attribute vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }'
const TURN = 1100
const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2)

export interface Sky { turn(light: boolean): void; lift(n: number): void; stop(): void }
/** Returns null when the browser can't draw it. The page has a plain gradient underneath for that. */
export function sky(canvas: HTMLCanvasElement, light: boolean, still: boolean): Sky | null {
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' }); if (!gl) return null
  const make = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); return s }
  const prog = gl.createProgram()!; gl.attachShader(prog, make(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, make(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(prog)
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null
  gl.useProgram(prog); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const at = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0)
  const u = (n: string) => gl.getUniformLocation(prog, n); const uSize = u('size'), uTime = u('time'), uDay = u('day'), uLift = u('lift')

  let day = light ? 1 : 0, from = day, to = day, began = -1, wish = 0, rise = 0, frame = 0, last = 0, lost = false; const born = performance.now()
  const fit = () => { const k = Math.min(devicePixelRatio || 1, 1.5); canvas.width = Math.max(1, Math.round(canvas.clientWidth * k)); canvas.height = Math.max(1, Math.round(canvas.clientHeight * k)); gl.viewport(0, 0, canvas.width, canvas.height) }
  const draw = (now: number) => {
    if (began >= 0) { const k = Math.min(1, (now - began) / (still ? 200 : TURN)); day = from + (to - from) * ease(k); if (k === 1) began = -1 }
    rise += (wish - rise) * 0.06
    gl.uniform2f(uSize, canvas.width, canvas.height); gl.uniform1f(uTime, still ? 0 : (now - born) / 1000); gl.uniform1f(uDay, day); gl.uniform1f(uLift, still ? 0 : rise); gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
  // The drift is slow, so half the frames are enough until something really moves.
  const loop = (now: number) => { frame = 0; if (lost) return; const busy = began >= 0 || Math.abs(wish - rise) > 0.004; if (busy || now - last > 30) { last = now; draw(now) } if (!still || busy) go() }
  const go = () => { if (!frame && !lost) frame = requestAnimationFrame(loop) }
  const seen = new ResizeObserver(() => { fit(); draw(performance.now()) }); seen.observe(canvas)
  const onLost = (e: Event) => { e.preventDefault(); lost = true; canvas.style.visibility = 'hidden' }; canvas.addEventListener('webglcontextlost', onLost)
  fit(); draw(born); go()
  return {
    turn(l) { from = day; to = l ? 1 : 0; began = performance.now(); go() },
    lift(n) { wish = Math.max(0, Math.min(1, n)); go() },
    stop() { cancelAnimationFrame(frame); lost = true; seen.disconnect(); canvas.removeEventListener('webglcontextlost', onLost) },
  }
}
