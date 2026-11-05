import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { PART_BY_ID, PART_IDS, type Condition, type PartId } from "@/lib/scooter/parts";
import { BODY_INDEX, EXPLODE, SLOT_COUNT, Y_OFFSET, buildScooter, partIndex } from "@/lib/scooter/shape";

export interface SceneProps {
  condition: Condition;
  focus: PartId | null;
  engineView: boolean;
  themeKey: string;
  onReady?: () => void;
}

const HOME_POS = new THREE.Vector3(3.4, 1.5, 4.4);
const HOME_TARGET = new THREE.Vector3(0, -0.15, 0);
const ENGINE_TARGET = new THREE.Vector3(-0.75, 0.85 + Y_OFFSET, 0);
const ENGINE_POS = new THREE.Vector3(-0.2, 1.1, 2.9);
const STATE_VALUE = { ok: 0, warn: 1, fault: 2 } as const;

const vertex = /* glsl */ `
  #define SLOTS ${SLOT_COUNT}
  attribute float aPart;
  attribute float aRand;
  uniform vec3 uColor[SLOTS];
  uniform float uState[SLOTS];
  uniform vec3 uExplode[SLOTS];
  uniform float uEngineMask[SLOTS];
  uniform float uTime;
  uniform float uFocus;
  uniform float uFocusAmt;
  uniform float uEngine;
  uniform float uSize;
  uniform float uPixelRatio;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    int i = int(aPart + 0.5);
    float st = uState[i];
    vec3 p = position + uExplode[i] * uEngine;
    float a = i == 0 ? 0.5 : 1.0;
    float size = 1.0;

    if (st > 1.5) {
      // Fault: half the particles drift away and everything flickers.
      vec3 dir = normalize(vec3(fract(aRand * 13.13) - 0.5, fract(aRand * 7.77) - 0.5, fract(aRand * 3.31) - 0.5) + 0.0001);
      float drift = (0.08 + 0.1 * (0.5 + 0.5 * sin(uTime * 2.5 + aRand * 40.0))) * step(0.45, aRand);
      p += dir * drift;
      float flick = step(0.25, fract(sin(floor(uTime * 14.0) + aRand * 91.7) * 43758.5453));
      a = (0.55 + 0.45 * sin(uTime * 6.0)) * mix(0.25, 1.0, flick);
      size = 1.25;
    } else if (st > 0.5) {
      // Warning: slow pulse.
      a = 0.55 + 0.45 * (0.5 + 0.5 * sin(uTime * 3.0));
      size = 1.1;
    }

    float isFocus = abs(float(i) - uFocus) < 0.5 ? 1.0 : 0.0;
    a *= mix(1.0, mix(0.16, 1.4, isFocus), uFocusAmt);
    size *= mix(1.0, mix(0.85, 1.6, isFocus), uFocusAmt);
    // Engine close-up: fade everything that is not part of the engine.
    a *= mix(1.0, mix(0.08, 1.2, uEngineMask[i]), uEngine);

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * size * uPixelRatio / max(0.5, -mv.z);
    vColor = uColor[i];
    vAlpha = a;
  }
`;

const fragment = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    float glow = pow(1.0 - d * 2.0, 1.6);
    gl_FragColor = vec4(vColor * glow * vAlpha, 1.0);
  }
`;

/** Resolve a CSS colour variable (any syntax, incl. oklch) to RGB 0..1. */
function cssRgb(name: string): [number, number, number] {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const ctx = canvas.getContext("2d");
  if (!ctx || !value) return [0.5, 0.5, 0.5];
  ctx.fillStyle = value;
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
  return [r / 255, g / 255, b / 255];
}

function Particles({ condition, focus, engineView, themeKey, onReady }: SceneProps) {
  const cloud = useMemo(() => buildScooter(6000), []);
  const { camera, gl, scene } = useThree();
  const controls = useThree((s) => s.controls) as OrbitControlsImpl | null;
  const flying = useRef(false);
  const readySent = useRef(false);
  const engineAmt = useRef(0);
  const focusAmt = useRef(0);

  const uniforms = useMemo(
    () => ({
      uColor: { value: Array.from({ length: SLOT_COUNT }, () => new THREE.Color()) },
      uState: { value: new Array<number>(SLOT_COUNT).fill(0) },
      uExplode: { value: Array.from({ length: SLOT_COUNT }, () => new THREE.Vector3()) },
      uEngineMask: { value: new Array<number>(SLOT_COUNT).fill(0) },
      uTime: { value: 0 },
      uFocus: { value: -1 },
      uFocusAmt: { value: 0 },
      uEngine: { value: 0 },
      uSize: { value: 15 },
      uPixelRatio: { value: 1 },
    }),
    [],
  );

  // Static per-part data
  useEffect(() => {
    for (const id of PART_IDS) {
      const i = partIndex(id);
      const e = EXPLODE[id];
      if (e) uniforms.uExplode.value[i].set(e[0], e[1], e[2]);
      uniforms.uEngineMask.value[i] = PART_BY_ID[id].engineSub ? 1 : 0;
    }
    uniforms.uPixelRatio.value = gl.getPixelRatio();
  }, [uniforms, gl]);

  // Colours follow the app's theme tokens.
  useEffect(() => {
    const ok = cssRgb("--success");
    const warn = cssRgb("--warning");
    const bad = cssRgb("--destructive");
    const body = cssRgb("--accent");
    const stage = cssRgb("--stage");
    scene.background = new THREE.Color().setRGB(stage[0], stage[1], stage[2], THREE.SRGBColorSpace);
    uniforms.uColor.value[BODY_INDEX].setRGB(body[0], body[1], body[2]);
    for (const id of PART_IDS) {
      const c = condition[id] === "fault" ? bad : condition[id] === "warn" ? warn : ok;
      uniforms.uColor.value[partIndex(id)].setRGB(c[0], c[1], c[2]);
      uniforms.uState.value[partIndex(id)] = STATE_VALUE[condition[id]];
    }
  }, [condition, themeKey, uniforms, scene]);

  // Start a camera flight whenever the focus or engine view changes.
  useEffect(() => {
    flying.current = true;
    if (focus) uniforms.uFocus.value = partIndex(focus);
  }, [focus, engineView, uniforms]);

  // A drag by the owner cancels the flight.
  useEffect(() => {
    if (!controls) return;
    const stop = () => {
      flying.current = false;
    };
    controls.addEventListener("start", stop);
    return () => controls.removeEventListener("start", stop);
  }, [controls]);

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    uniforms.uTime.value = state.clock.elapsedTime;
    engineAmt.current += ((engineView ? 1 : 0) - engineAmt.current) * (1 - Math.exp(-3 * dt));
    focusAmt.current += ((focus ? 1 : 0) - focusAmt.current) * (1 - Math.exp(-5 * dt));
    uniforms.uEngine.value = engineAmt.current;
    uniforms.uFocusAmt.value = focusAmt.current;

    if (controls) {
      controls.autoRotate = !focus && !engineView;
      if (flying.current) {
        let target = HOME_TARGET;
        let pos = HOME_POS;
        if (focus) {
          const part = PART_BY_ID[focus];
          const ex = engineView ? EXPLODE[focus] : undefined;
          target = new THREE.Vector3(part.anchor[0], part.anchor[1] + Y_OFFSET, part.anchor[2]);
          if (ex) target.add(new THREE.Vector3(...ex));
          const dir = new THREE.Vector3(...part.view).normalize();
          pos = target.clone().add(dir.multiplyScalar(engineView ? 1.6 : 1.9));
        } else if (engineView) {
          target = ENGINE_TARGET;
          pos = ENGINE_POS;
        }
        const k = 1 - Math.exp(-3.2 * dt);
        controls.target.lerp(target, k);
        camera.position.lerp(pos, k);
        if (camera.position.distanceTo(pos) < 0.02 && controls.target.distanceTo(target) < 0.02) flying.current = false;
      }
    }

    if (!readySent.current) {
      readySent.current = true;
      onReady?.();
    }
  });

  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(cloud.positions, 3));
    g.setAttribute("aPart", new THREE.BufferAttribute(cloud.parts, 1));
    g.setAttribute("aRand", new THREE.BufferAttribute(cloud.rand, 1));
    g.computeBoundingSphere();
    return g;
  }, [cloud]);

  return (
    <points geometry={geometry} frustumCulled={false}>
      <shaderMaterial
        vertexShader={vertex}
        fragmentShader={fragment}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}

export default function ScooterScene(props: SceneProps) {
  return (
    <Canvas flat dpr={[1, 2]} camera={{ position: HOME_POS.toArray(), fov: 42, near: 0.05, far: 60 }}>
      <Particles {...props} />
      <OrbitControls
        makeDefault
        enablePan={false}
        enableDamping
        dampingFactor={0.08}
        autoRotate
        autoRotateSpeed={0.7}
        minDistance={1.2}
        maxDistance={9}
        target={HOME_TARGET.toArray()}
      />
    </Canvas>
  );
}
