import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { PART_BY_ID, PART_IDS, type Condition, type PartId } from "@/lib/scooter/parts";
import { BODY_INDEX, SLOT_COUNT, STATE_VALUE, buildScooter, groupPosition, partAt, partIndex, writePositions } from "@/lib/scooter/model";
import { Button } from "@/components/ui/button";
import { Layers, Rotate3D, RotateCcw, ZoomIn, ZoomOut } from "lucide-react";

export interface SceneProps {
  condition: Condition;
  focus: PartId | null;
  engineView: boolean;
  themeKey: string;
  onReady?: () => void;
  onSelect: (id: PartId) => void;
  onReset: () => void;
}

const HOME_POS = new THREE.Vector3(3.4, 1.5, 4.4);
const HOME_TARGET = new THREE.Vector3(0, -0.15, 0);
const ENGINE_TARGET = new THREE.Vector3(-0.55, -0.45, 0);
const ENGINE_POS = new THREE.Vector3(-0.2, 1.1, 2.9);
interface InteractiveProps extends SceneProps {
  exploded: boolean;
  rotating: boolean;
  command: { type: "home" | "in" | "out"; sequence: number } | null;
}

declare global {
  interface Window {
    __scooter?: { inspect: () => unknown };
  }
}

const vertex = /* glsl */ `
  #define SLOTS ${SLOT_COUNT}
  attribute float aPart;
  attribute float aRand;
  uniform vec3 uColor[SLOTS];
  uniform float uState[SLOTS];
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
    vec3 p = position;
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

function Particles({ condition, focus, engineView, themeKey, onReady, onSelect, exploded, rotating, command }: InteractiveProps) {
  const cloud = useMemo(() => buildScooter(6000), []);
  const { camera, gl, scene } = useThree();
  const controls = useThree((s) => s.controls) as OrbitControlsImpl | null;
  const flying = useRef(false);
  const readySent = useRef(false);
  const engineAmt = useRef(0);
  const explodeAmt = useRef(0);
  const lastExplode = useRef(-1);
  const reducedMotion = useRef(false);
  const latest = useRef({ condition, focus, engineView, exploded });
  latest.current = { condition, focus, engineView, exploded };
  const focusAmt = useRef(0);

  const uniforms = useMemo(
    () => ({
      uColor: { value: Array.from({ length: SLOT_COUNT }, () => new THREE.Color()) },
      uState: { value: new Array<number>(SLOT_COUNT).fill(0) },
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
      uniforms.uEngineMask.value[i] = PART_BY_ID[id].engineSub ? 1 : 0;
    }
    uniforms.uPixelRatio.value = gl.getPixelRatio();
  }, [uniforms, gl]);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => { reducedMotion.current = query.matches; };
    update();
    query.addEventListener("change", update);
    if (import.meta.env.DEV) {
      const debug = { inspect: () => ({
        ...latest.current,
        camera: camera.position.toArray(),
        target: controls?.target.toArray(),
        distance: controls ? camera.position.distanceTo(controls.target) : 0,
        explodeAmount: explodeAmt.current,
        colors: Object.fromEntries(PART_IDS.map((id) => [id, uniforms.uColor.value[partIndex(id)].toArray()])),
        states: Object.fromEntries(PART_IDS.map((id) => [id, uniforms.uState.value[partIndex(id)]])),
        groups: cloud.groups.map((g) => ({ id: g.id, count: g.count, position: groupPosition(g, explodeAmt.current) })),
        projected: cloud.groups.filter((g) => g.id).map((g) => {
          const rect = gl.domElement.getBoundingClientRect();
          const p = new THREE.Vector3(...groupPosition(g, explodeAmt.current)).project(camera);
          return { id: g.id, x: rect.left + (p.x + 1) * rect.width / 2, y: rect.top + (1 - p.y) * rect.height / 2 };
        }),
      }) };
      window.__scooter = debug;
      return () => { query.removeEventListener("change", update); if (window.__scooter === debug) delete window.__scooter; };
    }
    return () => query.removeEventListener("change", update);
  }, [camera, controls, gl, cloud, uniforms]);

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
  }, [focus, engineView, exploded, uniforms]);

  // A drag by the owner cancels the flight.
  useEffect(() => {
    if (!controls) return;
    const stop = () => {
      flying.current = false;
    };
    controls.addEventListener("start", stop);
    return () => controls.removeEventListener("start", stop);
  }, [controls]);

  useEffect(() => {
    if (!command || !controls) return;
    flying.current = false;
    if (command.type === "home") {
      camera.position.copy(HOME_POS);
      controls.target.copy(HOME_TARGET);
    } else {
      const direction = camera.position.clone().sub(controls.target);
      const distance = THREE.MathUtils.clamp(direction.length() * (command.type === "in" ? 0.8 : 1.25), 1.2, 9);
      camera.position.copy(controls.target).add(direction.normalize().multiplyScalar(distance));
    }
    controls.update();
  }, [command, controls, camera]);

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    uniforms.uTime.value = reducedMotion.current ? 0 : state.clock.elapsedTime;
    const explodeTarget = engineView || exploded ? 1 : 0;
    explodeAmt.current += (explodeTarget - explodeAmt.current) * (1 - Math.exp(-5 * dt));
    if (Math.abs(explodeTarget - explodeAmt.current) < 0.001) explodeAmt.current = explodeTarget;
    if (explodeAmt.current !== lastExplode.current) {
      writePositions(cloud, explodeAmt.current, geometry.attributes['position'].array as Float32Array);
      geometry.attributes['position'].needsUpdate = true;
      geometry.computeBoundingSphere();
      lastExplode.current = explodeAmt.current;
    }
    engineAmt.current += ((engineView ? 1 : 0) - engineAmt.current) * (1 - Math.exp(-3 * dt));
    focusAmt.current += ((focus ? 1 : 0) - focusAmt.current) * (1 - Math.exp(-5 * dt));
    uniforms.uEngine.value = engineAmt.current;
    uniforms.uFocusAmt.value = focusAmt.current;

    if (controls) {
      controls.autoRotate = rotating && !focus && !engineView && !exploded && !reducedMotion.current;
      if (flying.current) {
        let target = HOME_TARGET;
        let pos = HOME_POS;
        if (focus) {
          const part = PART_BY_ID[focus];
          const group = cloud.groups.find((g) => g.id === focus);
          if (group) target = new THREE.Vector3(...groupPosition(group, explodeAmt.current));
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
      gl.domElement.parentElement?.setAttribute("data-scene-ready", "true");
      onReady?.();
    }
  });

  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(cloud.positions.slice(), 3));
    g.setAttribute("aPart", new THREE.BufferAttribute(cloud.parts, 1));
    g.setAttribute("aRand", new THREE.BufferAttribute(cloud.rand, 1));
    g.computeBoundingSphere();
    return g;
  }, [cloud]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  return (
    <points geometry={geometry} frustumCulled={false} onClick={(event) => {
      if (event.delta > 5 || event.index === undefined) return;
      const id = partAt(cloud, event.index);
      if (!id) return;
      event.stopPropagation();
      onSelect(id);
    }}>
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
  const [exploded, setExploded] = useState(false);
  const [rotating, setRotating] = useState(true);
  const [command, setCommand] = useState<InteractiveProps["command"]>(null);
  const control = (type: "home" | "in" | "out") => {
    if (type === "home") { setExploded(false); props.onReset(); }
    setCommand((c) => ({ type, sequence: (c?.sequence ?? 0) + 1 }));
  };
  return (
    <>
      <Canvas flat dpr={[1, 2]} camera={{ position: HOME_POS.toArray(), fov: 42, near: 0.05, far: 60 }}
        raycaster={{ params: { Points: { threshold: 0.065 }, Line: { threshold: 1 }, Mesh: {}, LOD: {}, Sprite: {} } }}>
        <Particles {...props} exploded={exploded} rotating={rotating} command={command} />
        <OrbitControls makeDefault enablePan={false} enableDamping dampingFactor={0.08}
          autoRotate={rotating} autoRotateSpeed={0.7} minDistance={1.2} maxDistance={9}
          target={HOME_TARGET.toArray()} />
      </Canvas>
      <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1 rounded-lg rg-chip p-1" role="group" aria-label="Scooter view">
        <Button size="icon" variant="ghost" aria-label="Zoom in" title="Zoom in" onClick={() => control("in")}><ZoomIn /></Button>
        <Button size="icon" variant="ghost" aria-label="Zoom out" title="Zoom out" onClick={() => control("out")}><ZoomOut /></Button>
        <Button size="icon" variant="ghost" aria-label="Reset view" title="Reset view" onClick={() => control("home")}><RotateCcw /></Button>
        <Button size="icon" variant="ghost" aria-label="Exploded view" title="Exploded view" aria-pressed={exploded}
          onClick={() => { props.onReset(); setExploded((v) => !v); }}><Layers /></Button>
        <Button size="icon" variant="ghost" aria-label="Auto rotate" title="Auto rotate" aria-pressed={rotating}
          onClick={() => setRotating((v) => !v)}><Rotate3D /></Button>
      </div>
    </>
  );
}
