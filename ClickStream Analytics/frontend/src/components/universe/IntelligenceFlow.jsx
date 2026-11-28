import React, { Component, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing';
import * as THREE from 'three';
import IntelligenceCoreFallback from './IntelligenceCoreFallback';

class WebGLErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return this.props.fallback || null;
    }
    return this.props.children;
  }
}

function canUseWebGL() {
  try {
    const c = document.createElement('canvas');
    return Boolean(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch {
    return false;
  }
}

/**
 * Evaluate a continuous closed 3D infinity-trefoil ribbon spine.
 */
function sampleRibbonSpine(u) {
  const x = (1.92 + 0.56 * Math.cos(2 * u)) * Math.cos(u);
  const y = 0.86 * Math.sin(2 * u) + 0.24 * Math.sin(3 * u);
  const z = (1.42 + 0.46 * Math.cos(2 * u)) * Math.sin(u);
  return new THREE.Vector3(x, y, z);
}

/**
 * Procedural twisted parametric ribbon BufferGeometry using parallel-transport framing
 * so surface curvature and UV flow remain seamless without Frenet twist flips.
 */
function createTwistedRibbonGeometry({
  uSegments = 260,
  vSegments = 16,
  halfWidth = 0.44,
  thickness = 0.045,
  twistTurns = 1.0,
  scaleFactor = 1.0,
}) {
  const positions = [];
  const uvs = [];
  const indices = [];

  const points = [];
  const tangents = [];
  for (let i = 0; i <= uSegments; i++) {
    const u = (i / uSegments) * Math.PI * 2;
    const p = sampleRibbonSpine(u).multiplyScalar(scaleFactor);
    const pNext = sampleRibbonSpine(u + 0.002).multiplyScalar(scaleFactor);
    const t = pNext.sub(p).normalize();
    points.push(p);
    tangents.push(t);
  }

  // Parallel transport frame
  const normals = [];
  const binormals = [];
  let n0 = new THREE.Vector3(0, 1, 0);
  if (Math.abs(n0.dot(tangents[0])) > 0.9) n0 = new THREE.Vector3(1, 0, 0);
  let b0 = new THREE.Vector3().crossVectors(tangents[0], n0).normalize();
  n0 = new THREE.Vector3().crossVectors(b0, tangents[0]).normalize();
  normals.push(n0);
  binormals.push(b0);

  for (let i = 1; i <= uSegments; i++) {
    const prevT = tangents[i - 1];
    const curT = tangents[i];
    const axis = new THREE.Vector3().crossVectors(prevT, curT);
    const prevN = normals[i - 1].clone();
    if (axis.lengthSq() > 1e-8) {
      axis.normalize();
      const angle = Math.acos(THREE.MathUtils.clamp(prevT.dot(curT), -1, 1));
      prevN.applyAxisAngle(axis, angle);
    }
    const curB = new THREE.Vector3().crossVectors(curT, prevN).normalize();
    const curN = new THREE.Vector3().crossVectors(curB, curT).normalize();
    normals.push(curN);
    binormals.push(curB);
  }

  const ringCols = vSegments + 1;
  for (let i = 0; i <= uSegments; i++) {
    const uFrac = i / uSegments;
    const uAngle = uFrac * Math.PI * 2;
    const twistAngle = uAngle * twistTurns;
    const widthMod = halfWidth * (0.82 + 0.28 * Math.sin(uAngle * 2.0 + 0.4));

    const N = normals[i];
    const B = binormals[i];
    const rotN = N.clone().multiplyScalar(Math.cos(twistAngle)).add(B.clone().multiplyScalar(Math.sin(twistAngle)));
    const rotB = B.clone().multiplyScalar(Math.cos(twistAngle)).sub(N.clone().multiplyScalar(Math.sin(twistAngle)));

    for (let j = 0; j <= vSegments; j++) {
      const vFrac = j / vSegments;
      const vSigned = vFrac * 2 - 1; // -1 .. 1 across ribbon width
      const arch = Math.cos(vSigned * Math.PI * 0.5) * thickness;

      const vertex = points[i]
        .clone()
        .addScaledVector(rotB, vSigned * widthMod)
        .addScaledVector(rotN, arch);

      positions.push(vertex.x, vertex.y, vertex.z);
      uvs.push(uFrac, vFrac);
    }
  }

  for (let i = 0; i < uSegments; i++) {
    for (let j = 0; j < vSegments; j++) {
      const a = i * ringCols + j;
      const b = (i + 1) * ringCols + j;
      const c = (i + 1) * ringCols + (j + 1);
      const d = i * ringCols + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

const SILK_VERTEX_SHADER = `
  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewPos;

  void main() {
    vUv = uv;
    float wave = sin(uv.x * 18.8495 - uTime * 0.75) * 0.035 + cos(uv.y * 6.283 + uTime * 0.45) * 0.018;
    vec3 displaced = position + normal * wave;
    vec4 mvPos = modelViewMatrix * vec4(displaced, 1.0);
    vViewPos = -mvPos.xyz;
    vNormalView = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const SILK_FRAGMENT_SHADER = `
  uniform float uTime;
  uniform vec3 uColorDeep;
  uniform vec3 uColorViolet;
  uniform vec3 uColorCyan;
  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewPos;

  void main() {
    vec3 N = normalize(vNormalView);
    vec3 V = normalize(vViewPos);
    float fresnel = pow(1.0 - abs(dot(N, V)), 2.6);

    // Restrained directional silk flow bands along ribbon spine
    float flow1 = smoothstep(0.62, 0.98, sin(vUv.x * 12.566 - uTime * 0.65) * 0.5 + 0.5);
    float flow2 = smoothstep(0.70, 0.99, sin(vUv.x * 18.849 + uTime * 0.42 + vUv.y * 2.0) * 0.5 + 0.5);

    vec3 base = mix(uColorDeep, uColorViolet, fresnel * 0.72 + flow2 * 0.22);
    vec3 highlight = mix(base, uColorCyan, fresnel * 0.55 * flow1 + pow(fresnel, 3.8) * 0.45);

    float edgeFade = smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.86, vUv.y);
    float alpha = clamp((0.34 + fresnel * 0.52 + flow1 * 0.14) * edgeFade, 0.08, 0.86);

    gl_FragColor = vec4(highlight, alpha);
  }
`;

const FIBER_VERTEX_SHADER = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FIBER_FRAGMENT_SHADER = `
  uniform float uTime;
  uniform float uSpeed;
  uniform float uOffset;
  uniform vec3 uSignalColor;
  varying vec2 vUv;

  void main() {
    float head = fract(uTime * uSpeed + uOffset);
    float d = fract(vUv.x - head);
    // Tail wraps gracefully behind traveling pulse
    float pulse = exp(-pow(min(d, 1.0 - d) * 14.0, 2.0));
    float trail = smoothstep(0.32, 0.0, 1.0 - d) * 0.55;
    float energy = clamp(pulse + trail, 0.0, 1.0);

    vec3 col = mix(vec3(0.14, 0.17, 0.26), uSignalColor * 1.65, energy);
    float alpha = 0.12 + energy * 0.88;
    gl_FragColor = vec4(col, alpha);
  }
`;

function FiberOpticSpline({ offsetPhase, speed, color, radiusOffset, isDark }) {
  const matRef = useRef();

  const tubeGeo = useMemo(() => {
    const pts = [];
    const steps = 160;
    for (let i = 0; i < steps; i++) {
      const u = (i / steps) * Math.PI * 2;
      const base = sampleRibbonSpine(u);
      const radial = new THREE.Vector3(Math.cos(u * 2 + offsetPhase), Math.sin(u * 3) * 0.5, Math.sin(u * 2 + offsetPhase))
        .normalize()
        .multiplyScalar(radiusOffset);
      pts.push(base.add(radial));
    }
    const curve = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.5);
    return new THREE.TubeGeometry(curve, 240, 0.011, 8, true);
  }, [offsetPhase, radiusOffset]);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uSpeed: { value: speed },
      uOffset: { value: offsetPhase },
      uSignalColor: { value: new THREE.Color(color) },
    }),
    [speed, offsetPhase, color]
  );

  useEffect(() => () => tubeGeo.dispose(), [tubeGeo]);

  useFrame(({ clock }) => {
    if (matRef.current) {
      matRef.current.uniforms.uTime.value = clock.getElapsedTime();
    }
  });

  return (
    <mesh geometry={tubeGeo}>
      <shaderMaterial
        ref={matRef}
        vertexShader={FIBER_VERTEX_SHADER}
        fragmentShader={FIBER_FRAGMENT_SHADER}
        uniforms={uniforms}
        transparent
        blending={isDark ? THREE.AdditiveBlending : THREE.NormalBlending}
        depthWrite={false}
        toneMapped={false}
      />
    </mesh>
  );
}

function IntelligenceFlowSculpture({ mouseRef, isDark }) {
  const rigRef = useRef();
  const silkMatRef = useRef();
  const { size } = useThree();
  const isCompact = size.width < 1024;

  const primaryRibbonGeo = useMemo(
    () =>
      createTwistedRibbonGeometry({
        uSegments: isCompact ? 180 : 260,
        vSegments: 16,
        halfWidth: 0.44,
        thickness: 0.05,
        twistTurns: 1.0,
        scaleFactor: 1.0,
      }),
    [isCompact]
  );

  const innerSilkGeo = useMemo(
    () =>
      createTwistedRibbonGeometry({
        uSegments: isCompact ? 160 : 220,
        vSegments: 14,
        halfWidth: 0.26,
        thickness: 0.025,
        twistTurns: -1.5,
        scaleFactor: 0.92,
      }),
    [isCompact]
  );

  const silkUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uColorDeep: { value: new THREE.Color(isDark ? '#090C12' : '#D5DDF0') },
      uColorViolet: { value: new THREE.Color('#8174F2') },
      uColorCyan: { value: new THREE.Color('#55C9E8') },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  useEffect(() => {
    if (silkMatRef.current) {
      silkMatRef.current.uniforms.uColorDeep.value.set(isDark ? '#090C12' : '#D5DDF0');
    }
  }, [isDark]);

  useEffect(() => {
    return () => {
      primaryRibbonGeo.dispose();
      innerSilkGeo.dispose();
    };
  }, [primaryRibbonGeo, innerSilkGeo]);

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime();
    const dt = Math.min(delta, 0.05);

    if (silkMatRef.current) {
      silkMatRef.current.uniforms.uTime.value = t;
    }

    if (rigRef.current) {
      const mx = mouseRef.current.x;
      const my = mouseRef.current.y;

      // Graceful, poised organic orientation & damped mouse parallax
      const targetRotY = t * 0.065 + mx * 0.28;
      const targetRotX = 0.26 + Math.sin(t * 0.28) * 0.06 + my * 0.16;
      const targetRotZ = Math.cos(t * 0.22) * 0.05;

      rigRef.current.rotation.y = THREE.MathUtils.lerp(rigRef.current.rotation.y, targetRotY, dt * 2.4);
      rigRef.current.rotation.x = THREE.MathUtils.lerp(rigRef.current.rotation.x, targetRotX, dt * 2.4);
      rigRef.current.rotation.z = THREE.MathUtils.lerp(rigRef.current.rotation.z, targetRotZ, dt * 2.4);
      rigRef.current.position.y = Math.sin(t * 0.55) * 0.09;
    }
  });

  const posX = isCompact ? 0 : -0.38;
  const posY = isCompact ? 0.45 : -0.02;
  const posZ = isCompact ? -1.4 : 0.15;
  const scale = isCompact ? 0.66 : 0.94;

  return (
    <group position={[posX, posY, posZ]} scale={scale}>
      <group ref={rigRef}>
        {/* Primary Liquid-Crystal Sculpted Ribbon */}
        <mesh geometry={primaryRibbonGeo}>
          <meshPhysicalMaterial
            color={isDark ? '#0C111C' : '#DCE4F4'}
            metalness={isDark ? 0.22 : 0.14}
            roughness={isDark ? 0.14 : 0.18}
            clearcoat={1.0}
            clearcoatRoughness={0.08}
            iridescence={1.0}
            iridescenceIOR={1.38}
            iridescenceThicknessRange={[180, 620]}
            transparent
            opacity={isDark ? 0.86 : 0.78}
            side={THREE.DoubleSide}
            envMapIntensity={isDark ? 1.55 : 1.25}
          />
        </mesh>

        {/* Secondary GLSL Translucent Silk & Fresnel Flow Fold */}
        <mesh geometry={innerSilkGeo}>
          <shaderMaterial
            ref={silkMatRef}
            vertexShader={SILK_VERTEX_SHADER}
            fragmentShader={SILK_FRAGMENT_SHADER}
            uniforms={silkUniforms}
            transparent
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>

        {/* Fine Fiber-Optic Signal Streams Tracing the Sculpture */}
        <FiberOpticSpline offsetPhase={0.0} speed={0.075} color="#55C9E8" radiusOffset={0.24} isDark={isDark} />
        <FiberOpticSpline offsetPhase={2.1} speed={0.062} color="#8174F2" radiusOffset={0.28} isDark={isDark} />
        <FiberOpticSpline offsetPhase={4.2} speed={0.052} color={isDark ? '#D9E2F2' : '#4F46E5'} radiusOffset={0.22} isDark={isDark} />
      </group>
    </group>
  );
}

export default function IntelligenceFlow() {
  const mouseRef = useRef({ x: 0, y: 0 });
  const [supported, setSupported] = useState(true);
  const [paused, setPaused] = useState(false);
  const [isDark, setIsDark] = useState(() =>
    typeof document !== 'undefined' ? document.documentElement.classList.contains('dark') : true
  );

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || !canUseWebGL()) {
      setSupported(false);
      return undefined;
    }

    const syncTheme = () => setIsDark(document.documentElement.classList.contains('dark'));
    syncTheme();
    const obs = new MutationObserver(syncTheme);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

    const onPointer = (e) => {
      mouseRef.current.x = (e.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
      mouseRef.current.y = -((e.clientY / Math.max(window.innerHeight, 1)) * 2 - 1);
    };
    const onVis = () => setPaused(document.hidden);

    window.addEventListener('pointermove', onPointer, { passive: true });
    document.addEventListener('visibilitychange', onVis);
    return () => {
      obs.disconnect();
      window.removeEventListener('pointermove', onPointer);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  if (!supported) {
    return <IntelligenceCoreFallback />;
  }

  return (
    <WebGLErrorBoundary fallback={<IntelligenceCoreFallback />}>
      <div aria-hidden="true" className="fixed inset-0 pointer-events-none z-0">
        <Canvas
          dpr={[1, 2]}
          frameloop={paused ? 'never' : 'always'}
          camera={{ position: [0, 0.25, 7.6], fov: 40 }}
          gl={{
            antialias: true,
            alpha: true,
            powerPreference: 'high-performance',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.08,
          }}
        >
          {/* Studio Lighting Rig for Liquid-Crystal Contrast */}
          <ambientLight intensity={isDark ? 0.22 : 0.45} />
          <directionalLight position={[4, 6, 5]} intensity={1.9} color="#F4F6FA" />
          <directionalLight position={[-5, 2, -3]} intensity={1.45} color="#8174F2" />
          <pointLight position={[2, -3, 3]} intensity={1.6} color="#55C9E8" />

          {/* Soft Studio Softbox Reflections */}
          <Environment resolution={256}>
            <Lightformer form="rect" intensity={2.4} color="#F4F6FA" scale={[8, 2, 1]} position={[0, 5, 3]} rotation={[Math.PI / 3, 0, 0]} />
            <Lightformer form="rect" intensity={2.1} color="#55C9E8" scale={[6, 1.5, 1]} position={[5, 0, 2]} rotation={[0, -Math.PI / 2, 0]} />
            <Lightformer form="rect" intensity={1.9} color="#8174F2" scale={[6, 2, 1]} position={[-5, -1, -2]} rotation={[0, Math.PI / 2, 0]} />
          </Environment>

          <IntelligenceFlowSculpture mouseRef={mouseRef} isDark={isDark} />

          {/* Controlled Selective Bloom + Subtle Studio Vignette */}
          <EffectComposer multisampling={0}>
            <Bloom
              luminanceThreshold={0.92}
              mipmapBlur
              intensity={isDark ? 0.36 : 0.16}
              radius={0.55}
            />
            <Vignette eskil={false} offset={0.26} darkness={isDark ? 0.42 : 0.12} />
          </EffectComposer>
        </Canvas>
      </div>
    </WebGLErrorBoundary>
  );
}
