import React, { useEffect, useRef } from 'react';
import { Color, Mesh, Program, Renderer, Triangle } from 'ogl';

const VERTEX_SHADER = `
  attribute vec2 uv;
  attribute vec2 position;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER = `
  precision highp float;

  uniform float uTime;
  uniform vec2 uResolution;
  uniform vec2 uMouse;
  uniform vec3 uBase;
  uniform vec3 uViolet;
  uniform vec3 uCyan;
  uniform float uMix;

  varying vec2 vUv;

  vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec2 mod289(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec3 permute(vec3 x) { return mod289(((x * 34.0) + 1.0) * x); }

  float snoise(vec2 v) {
    const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
    vec2 i = floor(v + dot(v, C.yy));
    vec2 x0 = v - i + dot(i, C.xx);
    vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
    vec4 x12 = x0.xyxy + C.xxzz;
    x12.xy -= i1;
    i = mod289(i);
    vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
    vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
    m = m * m;
    m = m * m;
    vec3 x = 2.0 * fract(p * C.www) - 1.0;
    vec3 h = abs(x) - 0.5;
    vec3 ox = floor(x + 0.5);
    vec3 a0 = x - ox;
    m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
    vec3 g;
    g.x = a0.x * x0.x + h.x * x0.y;
    g.yz = a0.yz * x12.xz + h.yz * x12.yw;
    return 130.0 * dot(m, g);
  }

  void main() {
    vec2 aspect = vec2(uResolution.x / max(uResolution.y, 1.0), 1.0);
    vec2 uv = (vUv - 0.5) * aspect;
    vec2 drift = (uMouse - 0.5) * 0.09;

    float t = uTime * 0.055;
    float n1 = snoise(uv * 0.95 + drift + vec2(t, -t * 0.7));
    float n2 = snoise(uv * 1.4 - drift + vec2(-t * 0.5, t * 0.8) + n1 * 0.45);

    float lightField = smoothstep(-0.25, 0.85, n2);
    float focusMask = smoothstep(1.38, 0.12, length(uv - vec2(-0.08, 0.0)));

    vec3 tint = mix(uViolet, uCyan, clamp(n1 * 0.5 + 0.5, 0.0, 1.0));
    vec3 col = mix(uBase, tint, lightField * focusMask * uMix);

    // Subtle filmic grain
    float grain = (fract(sin(dot(vUv * uResolution, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.015;
    col += grain;

    gl_FragColor = vec4(col, 1.0);
  }
`;

/**
 * Quiet, studio-grade OGL GLSL atmosphere unifying background, sculpture, and typography.
 */
export default function ObsidianSilkOGL() {
  const containerRef = useRef(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return undefined;

    let renderer;
    let gl;
    try {
      renderer = new Renderer({
        alpha: false,
        antialias: false,
        dpr: Math.min(window.devicePixelRatio || 1, 1.5),
      });
      gl = renderer.gl;
    } catch {
      return undefined;
    }

    if (!gl) return undefined;
    gl.canvas.style.width = '100%';
    gl.canvas.style.height = '100%';
    gl.canvas.style.display = 'block';
    container.appendChild(gl.canvas);

    const getPalette = () => {
      const isDark = document.documentElement.classList.contains('dark');
      return isDark
        ? { base: '#050609', violet: '#1D1A3B', cyan: '#0F2A38', mix: 0.92 }
        : { base: '#F6F7FA', violet: '#E2E6F8', cyan: '#DCEFF5', mix: 0.65 };
    };

    const pal = getPalette();
    const geometry = new Triangle(gl);
    const program = new Program(gl, {
      vertex: VERTEX_SHADER,
      fragment: FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uResolution: { value: [container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight] },
        uMouse: { value: [0.5, 0.5] },
        uBase: { value: new Color(pal.base) },
        uViolet: { value: new Color(pal.violet) },
        uCyan: { value: new Color(pal.cyan) },
        uMix: { value: pal.mix },
      },
      depthTest: false,
      depthWrite: false,
    });

    const mesh = new Mesh(gl, { geometry, program });

    const resize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      renderer.setSize(w, h);
      program.uniforms.uResolution.value = [w, h];
    };
    resize();

    let mx = 0.5;
    let my = 0.5;
    const onPointer = (e) => {
      mx = e.clientX / Math.max(window.innerWidth, 1);
      my = 1 - e.clientY / Math.max(window.innerHeight, 1);
    };

    const observer = new MutationObserver(() => {
      const next = getPalette();
      program.uniforms.uBase.value.set(next.base);
      program.uniforms.uViolet.value.set(next.violet);
      program.uniforms.uCyan.value.set(next.cyan);
      program.uniforms.uMix.value = next.mix;
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onPointer, { passive: true });

    let rafId = null;
    const start = performance.now();

    const loop = (now) => {
      rafId = requestAnimationFrame(loop);
      if (document.hidden) return;
      program.uniforms.uTime.value = (now - start) * 0.001;
      const cur = program.uniforms.uMouse.value;
      cur[0] += (mx - cur[0]) * 0.03;
      cur[1] += (my - cur[1]) * 0.03;
      renderer.render({ scene: mesh });
    };
    rafId = requestAnimationFrame(loop);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      observer.disconnect();
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointer);
      if (gl.canvas && gl.canvas.parentNode === container) {
        container.removeChild(gl.canvas);
      }
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    };
  }, []);

  return <div ref={containerRef} aria-hidden="true" className="fixed inset-0 pointer-events-none z-0" />;
}
