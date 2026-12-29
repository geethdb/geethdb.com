// Draws the records of the film with WebGL. Every record is a small box, and all of them are drawn at once.

import { COUNT, dice, NUMBERS, SHAPES, VIEWS } from './shapes.ts';
import type { View } from './shapes.ts';

/** What is to be seen: a shape, on its way to the next one. `side` moves it out of the way of the text. */
export type Scene = { shape: string; side: number; colors: Float32Array };
export type Look = { from: Scene; to: Scene; way: number; turn: number; tilt: number; time: number };

const VERTEX = `#version 300 es
layout(location=0) in vec3 corner;
layout(location=1) in vec3 normal;
layout(location=2) in vec4 a0;
layout(location=3) in vec4 a1;
layout(location=4) in vec4 b0;
layout(location=5) in vec4 b1;
layout(location=6) in vec4 chance;
uniform mat4 view;
uniform vec2 offset;
uniform vec3 fromColors[4];
uniform vec3 toColors[4];
uniform float way, time, ground;
uniform bool isShadow;
out vec3 color;
const vec3 LIGHT = vec3(0.45, 0.8, 0.4);

vec3 turnBy(vec3 v, vec3 axis, float angle) {
  return v * cos(angle) + cross(axis, v) * sin(angle) + axis * dot(axis, v) * (1.0 - cos(angle));
}

void main() {
  float t = clamp(way * 1.7 - chance.x * 0.7, 0.0, 1.0);
  t = t * t * t * (t * (6.0 * t - 15.0) + 10.0);
  float fly = sin(t * 3.14159265);
  vec3 away = chance.yzw - 0.5;
  vec3 axis = normalize(away + 0.001);
  float turn = mix(a0.w, b0.w, t);
  vec3 up = vec3(0.0, 1.0, 0.0);
  vec3 at = corner * mix(a1.xyz, b1.xyz, t);
  at = turnBy(turnBy(at, up, turn), axis, t * 6.2831853);
  vec3 facing = turnBy(turnBy(normal, up, turn), axis, t * 6.2831853);
  at += mix(a0.xyz, b0.xyz, t) + away * fly * vec3(4.5, 3.6, 4.5) + vec3(0.0, sin(time * 0.9 + chance.y * 6.28) * 0.018, 0.0);
  if (isShadow) at = vec3(at.xz - LIGHT.xz / LIGHT.y * (at.y - ground), ground).xzy;
  vec3 base = mix(fromColors[int(a1.w + 0.5)], toColors[int(b1.w + 0.5)], t);
  color = base * (0.6 + 0.4 * max(dot(facing, normalize(LIGHT)), 0.0) + 0.1 * max(facing.y, 0.0));
  gl_Position = view * vec4(at, 1.0);
  gl_Position.xy += offset * gl_Position.w;
}`;

const FRAGMENT = `#version 300 es
precision mediump float;
in vec3 color;
uniform bool isShadow;
uniform float shade;
out vec4 result;
void main() { result = isShadow ? vec4(0.0, 0.0, 0.0, shade) : vec4(min(color, 1.0), 1.0); }`;

/** The corners of a box with the direction of each side. */
function box(): Float32Array {
  const all: number[] = [];
  for (const axis of [0, 1, 2]) {
    for (const sign of [-1, 1]) {
      const [u, v] = [(axis + 1) % 3, (axis + 2) % 3];
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]] as const) {
        const [corner, normal] = [[0, 0, 0], [0, 0, 0]];
        [corner[axis], corner[u], corner[v], normal[axis]] = [sign / 2, a / 2, b / 2, sign];
        all.push(...corner, ...normal);
      }
    }
  }
  return new Float32Array(all);
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** From the world to the picture, for an eye that goes around the middle. */
function viewOf(view: View, aspect: number): Float32Array {
  const [ct, st, cp, sp] = [Math.cos(view.turn), Math.sin(view.turn), Math.cos(view.tilt), Math.sin(view.tilt)];
  const [f, near, far] = [1 / Math.tan(0.28), 1, 60];
  // Right, up and back as the eye sees them.
  const [r, u, b] = [[ct, 0, -st], [-sp * st, cp, -sp * ct], [cp * st, sp, cp * ct]];
  const move = [0, -view.middle * u[1]!, -view.middle * b[1]! - view.far];
  const [zz, zw] = [(far + near) / (near - far), (2 * far * near) / (near - far)];
  return new Float32Array([
    ...[0, 1, 2].flatMap((i) => [(f / aspect) * r[i]!, f * u[i]!, zz * b[i]!, -b[i]!]),
    (f / aspect) * move[0]!, f * move[1]!, zz * move[2]! + zw, -move[2]!,
  ]);
}

export class Stage {
  private readonly gl: WebGL2RenderingContext;
  private readonly canvas: HTMLCanvasElement;
  private readonly shapes = new Map<string, WebGLBuffer>();
  private readonly places: Record<string, WebGLUniformLocation | null> = {};

  /** Fails if this browser or computer has no WebGL. The page is complete without the film. */
  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, stencil: true, powerPreference: 'low-power' });
    if (!gl) throw new Error('no WebGL');
    this.gl = gl;
    const program = gl.createProgram()!;
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? 'no program');
    gl.useProgram(program);
    for (const name of ['view', 'offset', 'fromColors', 'toColors', 'way', 'time', 'ground', 'isShadow', 'shade']) this.places[name] = gl.getUniformLocation(program, name);

    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, box(), gl.STATIC_DRAW);
    for (const i of [0, 1]) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i * 12);
    }
    const roll = dice(1);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, Float32Array.from({ length: COUNT * 4 }, roll), gl.STATIC_DRAW);
    gl.vertexAttribPointer(6, 4, gl.FLOAT, false, 0, 0);
    for (const i of [2, 3, 4, 5, 6]) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribDivisor(i, 1);
    }
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.frontFace(gl.CCW);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  /** A shape is only worked out when it is needed. */
  private shape(name: string): WebGLBuffer {
    const known = this.shapes.get(name);
    if (known) return known;
    const { gl } = this;
    const buffer = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(SHAPES[name]!().flat()), gl.STATIC_DRAW);
    this.shapes.set(name, buffer);
    return buffer;
  }

  draw({ from, to, way, turn, tilt, time }: Look): void {
    const { gl, canvas, places } = this;
    const sharp = Math.min(devicePixelRatio, 2);
    const [width, height] = [Math.round(canvas.clientWidth * sharp), Math.round(canvas.clientHeight * sharp)];
    if (!width || !height) return;
    if (canvas.width !== width || canvas.height !== height) [canvas.width, canvas.height] = [width, height];
    gl.viewport(0, 0, width, height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);

    for (const [i, name] of [from.shape, to.shape].entries()) {
      gl.bindBuffer(gl.ARRAY_BUFFER, this.shape(name));
      gl.vertexAttribPointer(2 + i * 2, 4, gl.FLOAT, false, NUMBERS * 4, 0);
      gl.vertexAttribPointer(3 + i * 2, 4, gl.FLOAT, false, NUMBERS * 4, 16);
    }
    const [a, b] = [VIEWS[from.shape]!, VIEWS[to.shape]!];
    const eased = way * way * (3 - 2 * way);
    const aspect = width / height;
    // On an upright screen, the shape is above the text instead of beside it, as in styles.css.
    const isNarrow = aspect < 1 || innerWidth <= innerHeight;
    const wide = isNarrow ? Math.max(1, 0.82 / aspect) * 1.12 : Math.max(1, 1.45 / aspect);
    const view: View = {
      far: mix(a.far, b.far, eased) * wide,
      turn: mix(a.turn, b.turn, eased) + turn,
      tilt: mix(a.tilt, b.tilt, eased) + tilt,
      middle: mix(a.middle, b.middle, eased),
      ground: mix(a.ground, b.ground, eased),
      shade: mix(a.shade, b.shade, eased) * (1 - 0.7 * Math.sin(way * Math.PI)),
    };
    gl.uniformMatrix4fv(places['view']!, false, viewOf(view, aspect));
    gl.uniform2f(places['offset']!, isNarrow ? 0 : mix(from.side, to.side, eased), isNarrow ? 0.44 : 0);
    gl.uniform3fv(places['fromColors']!, from.colors);
    gl.uniform3fv(places['toColors']!, to.colors);
    gl.uniform1f(places['way']!, way);
    gl.uniform1f(places['time']!, time);
    gl.uniform1f(places['ground']!, view.ground);
    gl.uniform1f(places['shade']!, view.shade);

    if (view.shade > 0.01) {
      // Each spot of the ground gets dark once, however many records are above it.
      gl.uniform1i(places['isShadow']!, 1);
      gl.enable(gl.STENCIL_TEST);
      gl.stencilFunc(gl.EQUAL, 0, 0xff);
      gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR);
      gl.enable(gl.BLEND);
      gl.disable(gl.CULL_FACE);
      gl.depthMask(false);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, COUNT);
      gl.depthMask(true);
      gl.enable(gl.CULL_FACE);
      gl.disable(gl.BLEND);
      gl.disable(gl.STENCIL_TEST);
    }
    gl.uniform1i(places['isShadow']!, 0);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, COUNT);
  }

  end(): void {
    this.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}
