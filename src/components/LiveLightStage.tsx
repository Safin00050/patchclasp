"use client";

import { useEffect, useRef } from "react";

const VERT = `attribute vec2 p;
void main() { gl_Position = vec4(p, 0.0, 1.0); }`;

const FRAG = `precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform vec2 uMouse;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float amp = 0.5;
  for (int i = 0; i < 5; i++) {
    v += amp * noise(p);
    p = p * 2.03 + vec2(1.7, 9.2);
    amp *= 0.5;
  }
  return v;
}

// Volumetric ribbon: distance from a flowing curve, softened into a light band.
float ribbon(vec2 uv, float base, float amp, float freq, float speed, float width, float t) {
  float curve = base
    + amp * sin(uv.x * freq + t * speed)
    + amp * 0.45 * sin(uv.x * freq * 2.3 - t * speed * 0.7 + 1.3)
    + 0.06 * (fbm(vec2(uv.x * 1.5, t * 0.15)) - 0.5);
  float d = abs(uv.y - curve);
  float core = exp(-d * d / (width * width * 0.08));
  float halo = exp(-d / (width * 3.2));
  return core * 0.9 + halo * 0.35;
}

void main() {
  vec2 uv = gl_FragCoord.xy / uRes.xy;
  vec2 p = uv;
  p.x *= uRes.x / uRes.y;
  vec2 m = (uMouse - 0.5);
  float t = uTime;

  vec3 deep = vec3(0.016, 0.039, 0.094);
  vec3 mid = vec3(0.027, 0.075, 0.161);
  vec3 top = vec3(0.047, 0.114, 0.227);
  vec3 col = mix(deep, mid, smoothstep(0.0, 0.6, uv.y));
  col = mix(col, top, smoothstep(0.55, 1.0, uv.y) * 0.8);

  // slow volumetric haze
  float haze = fbm(p * 1.6 + vec2(t * 0.025, -t * 0.015) + m * 0.15);
  col += vec3(0.02, 0.07, 0.13) * haze * 0.9;

  vec2 ruv = uv + m * vec2(0.035, 0.05) * (0.4 + uv.y);
  float r1 = ribbon(ruv, 0.70, 0.10, 2.2, 0.22, 0.055, t);
  float r2 = ribbon(ruv, 0.52, 0.13, 1.6, -0.17, 0.07, t + 4.0);
  float r3 = ribbon(ruv, 0.30, 0.09, 2.8, 0.13, 0.05, t + 9.0);
  float r4 = ribbon(ruv, 0.84, 0.06, 3.1, -0.11, 0.035, t + 2.0);

  vec3 cyan = vec3(0.024, 0.714, 0.831);
  vec3 sky = vec3(0.220, 0.741, 0.973);
  vec3 gold = vec3(0.961, 0.620, 0.043);

  col += cyan * r1 * 0.42;
  col += sky * r2 * 0.30;
  col += cyan * r3 * 0.20;
  col += gold * r4 * 0.26;

  // mouse bloom
  vec2 md = (uv - uMouse) * vec2(uRes.x / uRes.y, 1.0);
  float bloom = exp(-dot(md, md) * 5.5);
  col += mix(sky, gold, 0.25) * bloom * 0.16;

  // vignette
  float vig = smoothstep(1.25, 0.35, length((uv - 0.5) * vec2(1.1, 1.0)));
  col *= 0.72 + 0.28 * vig;

  gl_FragColor = vec4(col, 1.0);
}`;

export function LiveLightStage() {
  const glRef = useRef<HTMLCanvasElement | null>(null);
  const starRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const glCanvas = glRef.current;
    const starCanvas = starRef.current;
    if (!glCanvas || !starCanvas) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const mouse = { x: 0.5, y: 0.6, tx: 0.5, ty: 0.6 };
    const onMove = (e: PointerEvent) => {
      mouse.tx = e.clientX / window.innerWidth;
      mouse.ty = 1 - e.clientY / window.innerHeight;
    };
    window.addEventListener("pointermove", onMove, { passive: true });

    const dpr = Math.min(window.devicePixelRatio || 1, 1.6);
    let w = window.innerWidth;
    let h = window.innerHeight;

    const gl = glCanvas.getContext("webgl", { antialias: false, alpha: false, powerPreference: "high-performance" });
    let program: WebGLProgram | null = null;
    let uRes: WebGLUniformLocation | null = null;
    let uTime: WebGLUniformLocation | null = null;
    let uMouse: WebGLUniformLocation | null = null;

    if (gl) {
      const compile = (type: number, src: string) => {
        const s = gl.createShader(type)!;
        gl.shaderSource(s, src);
        gl.compileShader(s);
        return s;
      };
      program = gl.createProgram();
      if (program) {
        gl.attachShader(program, compile(gl.VERTEX_SHADER, VERT));
        gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAG));
        gl.linkProgram(program);
        gl.useProgram(program);
        const buf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        const loc = gl.getAttribLocation(program, "p");
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
        uRes = gl.getUniformLocation(program, "uRes");
        uTime = gl.getUniformLocation(program, "uTime");
        uMouse = gl.getUniformLocation(program, "uMouse");
      }
    }

    const ctx = starCanvas.getContext("2d");
    type Node = { x: number; y: number; vx: number; vy: number; r: number; gold: boolean; tw: number };
    let nodes: Node[] = [];

    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      glCanvas.width = Math.floor(w * dpr);
      glCanvas.height = Math.floor(h * dpr);
      starCanvas.width = Math.floor(w * dpr);
      starCanvas.height = Math.floor(h * dpr);
      glCanvas.style.width = w + "px";
      glCanvas.style.height = h + "px";
      starCanvas.style.width = w + "px";
      starCanvas.style.height = h + "px";
      if (gl) gl.viewport(0, 0, glCanvas.width, glCanvas.height);
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.min(110, Math.floor((w * h) / 16000));
      nodes = Array.from({ length: count }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.12,
        vy: (Math.random() - 0.5) * 0.12,
        r: 0.6 + Math.random() * 1.4,
        gold: Math.random() < 0.16,
        tw: Math.random() * Math.PI * 2,
      }));
    };
    resize();
    window.addEventListener("resize", resize);

    let raf = 0;
    const start = performance.now();
    let last = start;

    const drawStars = (time: number, dt: number) => {
      if (!ctx) return;
      ctx.clearRect(0, 0, w, h);
      const px = (mouse.x - 0.5) * 26;
      const py = (mouse.y - 0.5) * 26;
      for (const n of nodes) {
        if (!reduce) {
          n.x += n.vx * dt * 60;
          n.y += n.vy * dt * 60;
        }
        if (n.x < -10) n.x = w + 10;
        if (n.x > w + 10) n.x = -10;
        if (n.y < -10) n.y = h + 10;
        if (n.y > h + 10) n.y = -10;
      }
      const linkDist = w < 640 ? 90 : 130;
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const a = nodes[i];
          const b = nodes[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < linkDist * linkDist) {
            const alpha = (1 - Math.sqrt(d2) / linkDist) * 0.16;
            ctx.strokeStyle = "rgba(56, 189, 248," + alpha.toFixed(3) + ")";
            ctx.lineWidth = 0.7;
            ctx.beginPath();
            ctx.moveTo(a.x + px, a.y - py);
            ctx.lineTo(b.x + px, b.y - py);
            ctx.stroke();
          }
        }
      }
      for (const n of nodes) {
        const twinkle = 0.55 + 0.45 * Math.sin(time * 1.3 + n.tw);
        ctx.fillStyle = n.gold
          ? "rgba(245, 158, 11," + (0.75 * twinkle).toFixed(3) + ")"
          : "rgba(186, 230, 253," + (0.7 * twinkle).toFixed(3) + ")";
        ctx.beginPath();
        ctx.arc(n.x + px, n.y - py, n.r, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      mouse.x += (mouse.tx - mouse.x) * 0.05;
      mouse.y += (mouse.ty - mouse.y) * 0.05;
      const t = reduce ? 8 : (now - start) / 1000;
      if (gl && program) {
        gl.uniform2f(uRes, glCanvas.width, glCanvas.height);
        gl.uniform1f(uTime, t);
        gl.uniform2f(uMouse, mouse.x, mouse.y);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      drawStars(t, dt);
      if (!reduce) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onMove);
    };
  }, []);

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#040A18]">
      <canvas ref={glRef} className="absolute inset-0" />
      <canvas ref={starRef} className="absolute inset-0" />
    </div>
  );
}
