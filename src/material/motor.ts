// Ein einziger WebGL-Kontext zeichnet alle Materialflächen und kopiert sie in 2D-Canvas.
import { VERTEX, KOPF, LICHT, FORMEN } from './kern'
import { MUSTER } from './muster'
import { farbenVon, materialVon, wert, type Rezept } from './rezept'
import { TAGESLICHT } from './licht'
import type { Form } from './daten'

export interface Auftrag {
  rezept: Rezept; form: Form; licht: [number, number]; dreh?: [number, number]
  /** nur diesen Anteil der Breite zeichnen (Vergleich) */ schnitt?: [number, number]
  /** Ziel im gemeinsamen Canvas in Pixeln */ x?: number; y?: number; w: number; h: number
}
const FORMNR: Record<Form, number> = { kugel: 2, koerper: 4, vase: 5, welle: 6 }
const RAUM = new Set<Form>(['koerper', 'vase', 'welle'])
const ohneKommentar = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '')
interface Prog { p: WebGLProgram; v: WebGLShader; f: WebGLShader; bereit: boolean; fehler: boolean; u: Map<string, WebGLUniformLocation | null> }

class Motor {
  canvas!: HTMLCanvasElement
  gl: WebGL2RenderingContext | null = null
  parallel: { COMPLETION_STATUS_KHR: number } | null = null
  weich = false                         // Software-Darstellung: sparsam zeichnen
  verloren = false
  private progs = new Map<string, Prog>()
  private gebaut = -1e3
  private rueckrufe = new Set<() => void>()

  constructor() {
    if (typeof document === 'undefined') return
    this.canvas = document.createElement('canvas')
    let aus = false
    try { aus = new URLSearchParams(location.search).has('ohnewebgl') } catch { /* egal */ }
    const gl = aus ? null : this.canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' })
    if (!gl) return
    this.gl = gl
    this.einrichten()
    this.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.verloren = true; this.progs.clear(); this.melden() })
    this.canvas.addEventListener('webglcontextrestored', () => { this.einrichten(); this.verloren = false; this.melden() })
  }
  get da() { return !!this.gl && !this.verloren }
  beiWechsel(f: () => void) { this.rueckrufe.add(f); return () => this.rueckrufe.delete(f) }
  private melden() { for (const f of this.rueckrufe) f() }

  private einrichten() {
    const gl = this.gl!
    this.parallel = gl.getExtension('KHR_parallel_shader_compile')
    const info = gl.getExtension('WEBGL_debug_renderer_info')
    const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER))
    this.weich = /swiftshader|llvmpipe|software|basic render/i.test(name)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    gl.enable(gl.SCISSOR_TEST)
  }

  private name(r: Rezept, form: Form) { return `${materialVon(r).muster}:${form}` }
  /** Stößt die Übersetzung an und sagt, ob das Programm schon benutzt werden kann. Blockiert nicht. */
  bereit(r: Rezept, form: Form): boolean {
    if (!this.da) return false
    const gl = this.gl!, m = materialVon(r).muster, raum = RAUM.has(form), key = this.name(r, form)
    let p = this.progs.get(key)
    if (!p) {
      // Browser ohne paralleles Übersetzen blockieren dabei: höchstens ein Programm je Bild, damit die Seite bedienbar bleibt
      if (!this.parallel && performance.now() - this.gebaut < 24) return false
      const { code, schatten, naht, takt } = MUSTER[m]
      const quelle = KOPF.replace('//FORM', `#define uForm ${FORMNR[form]}`) + (raum ? '#define RAUM\n' : '') + (schatten ? `#define SCHATTEN ${schatten.toFixed(4)}\n` : '') + `#define NAHT vec3(${naht.map((n) => n.toFixed(3)).join()})\n` + (takt ? `#define TAKT (${takt})\n` : '') + code + LICHT + FORMEN
      const [kopf, ...rest] = quelle.split('\n')
      const sh = (typ: number, s: string) => { const o = gl.createShader(typ)!; gl.shaderSource(o, s); gl.compileShader(o); return o }
      const v = sh(gl.VERTEX_SHADER, VERTEX), f = sh(gl.FRAGMENT_SHADER, `${kopf}\n${ohneKommentar(rest.join('\n'))}`), prog = gl.createProgram()!
      gl.attachShader(prog, v); gl.attachShader(prog, f); gl.bindAttribLocation(prog, 0, 'a'); gl.linkProgram(prog)
      p = { p: prog, v, f, bereit: false, fehler: false, u: new Map() }
      this.progs.set(key, p)
      if (this.parallel) return false
    }
    if (p.bereit || p.fehler) return p.bereit
    if (this.parallel && !gl.getProgramParameter(p.p, this.parallel.COMPLETION_STATUS_KHR)) return false
    const verbunden = gl.getProgramParameter(p.p, gl.LINK_STATUS); this.gebaut = performance.now()
    if (verbunden) p.bereit = true
    else if (!gl.isContextLost()) { p.fehler = true; console.error(`Material „${key}“: ${gl.getShaderInfoLog(p.f) || gl.getProgramInfoLog(p.p)}`) }
    return p.bereit
  }

  /** Der Shader lässt sich auf dieser Grafikkarte nicht übersetzen: beim Standbild bleiben, nicht weiter versuchen. */
  unmoeglich(r: Rezept, form: Form) { return !!this.progs.get(this.name(r, form))?.fehler }

  /** Übersetzt vorab und zeichnet einmal winzig, damit Browser und Grafikkarte das Programm schon kennen. Nur, wo das nebenher geht. */
  async vorwaermen(r: Rezept, form: Form, weiter: () => boolean = () => true) {
    if (!this.da || !this.parallel) return
    while (!this.bereit(r, form)) { if (!weiter() || !this.da || this.unmoeglich(r, form)) return; await new Promise((ok) => setTimeout(ok, 16)) }
    this.zeichne({ rezept: r, form, licht: [0, 0], w: 4, h: 4 })
  }

  /** Vergrößert das gemeinsame Canvas bei Bedarf (verkleinert nie, das wäre teuer). */
  platz(w: number, h: number) {
    if (this.canvas.width < w) this.canvas.width = w
    if (this.canvas.height < h) this.canvas.height = h
  }

  zeichne(a: Auftrag): boolean {
    if (!this.bereit(a.rezept, a.form)) return false
    const gl = this.gl!, p = this.progs.get(this.name(a.rezept, a.form))!
    this.platz((a.x ?? 0) + a.w, (a.y ?? 0) + a.h)
    const x = a.x ?? 0, y = this.canvas.height - (a.y ?? 0) - a.h
    const u = (n: string) => { if (!p.u.has(n)) p.u.set(n, gl.getUniformLocation(p.p, n)); return p.u.get(n)! }
    gl.useProgram(p.p)
    gl.viewport(x, y, a.w, a.h)
    const [s0, s1] = a.schnitt ?? [0, 1]
    gl.scissor(x + Math.floor(a.w * s0), y, Math.ceil(a.w * (s1 - s0)) + 1, a.h)
    const r = a.rezept, l = TAGESLICHT, f = farbenVon(r)
    gl.uniform2f(u('uUrsprung'), x, y); gl.uniform2f(u('uGroesse'), a.w, a.h)
    gl.uniform2f(u('uLicht'), a.licht[0], a.licht[1]); gl.uniform2f(u('uDreh'), a.dreh?.[0] ?? 0, a.dreh?.[1] ?? 0)
    gl.uniform3fv(u('uC1'), f[0]); gl.uniform3fv(u('uC2'), f[1]); gl.uniform3fv(u('uC3'), f[2])
    gl.uniform1f(u('uRauh'), 0.03 + (1 - wert(r, 'glanz') / 100) ** 1.3 * 0.92)
    gl.uniform1f(u('uRelief'), (wert(r, 'struktur') / 50) ** 1.3)
    gl.uniform1f(u('uMass'), wert(r, 'massstab') / 100); gl.uniform1f(u('uFx'), wert(r, 'effekt') / 100)
    gl.uniform3fv(u('uKey'), l.key); gl.uniform3fv(u('uHimmel'), l.himmel); gl.uniform3fv(u('uBoden'), l.boden); gl.uniform3fv(u('uFuell'), l.fuell); gl.uniform3fv(u('uWand'), l.wand)
    gl.uniform4fv(u('uKeyForm'), l.form); gl.uniform1f(u('uFenster'), l.fenster)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    return true
  }
}
let einer: Motor | undefined
export const motor = () => (einer ??= new Motor())
