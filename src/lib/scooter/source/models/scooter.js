// RideGuard scooter: a 125 cc gear-less scooter (Activa-style) as an explodable point cloud.
// Same group format as engines.js / vehicles.js. Units: cm. Front of the scooter = +x, y up,
// z = rider's right (so the left side is -z). Every labelled group is one RideGuard part; the
// health colours (green / yellow / red) are applied on top of these by src/ride/health.js.
import {
  line, polyline, quad, box, tube, pipe, disc, paramSurface, torus, ellipsoid, orient, ring,
} from '../lib/sampling.js';
import { linspace } from '../lib/vec.js';
// Source group descriptor, extracted to avoid importing the unrelated engine catalog.
const G = (label, color, offset, stage, parts, extra = {}) => ({ label, color, offset, stage, parts, ...extra });

const Z = [0, 0, 1];
const OK = [0.25, 1.0, 0.45];            // default colour of a labelled part (recoloured by health.js)
const BODY = [0.38, 0.62, 0.95];         // frame and panels: neutral, not selectable

const FW = [62, 23.5, 0];                // front wheel centre
const RW = [-64, 23.5, 0];               // rear wheel centre
const TYRE_R = 17.5, TYRE_r = 6;

/** Wheel rim + spokes in the x-y plane at lateral offset z0. */
function rim(c, r, z0, spokes = 5, density = 1) {
  const P = [disc([c[0], c[1], c[2] + z0], r * 0.82, r, Z, density * 1.4)];
  for (let k = 0; k < spokes; k++) {
    const a = (k / spokes) * Math.PI * 2 + 0.3;
    P.push(line([c[0], c[1], c[2] + z0], [c[0] + r * 0.82 * Math.cos(a), c[1] + r * 0.82 * Math.sin(a), c[2] + z0], 0, 2.2 * density));
  }
  P.push(disc([c[0], c[1], c[2] + z0], 0, r * 0.2, Z, density * 1.6));
  return P;
}
const wheel = (c, density) => [
  torus(c, TYRE_R, TYRE_r, Z, 0.5 * density),
  rim(c, 12.5, -3.5, 5, density), rim(c, 12.5, 3.5, 5, density),
  // tread lines
  ...[-3, 0, 3].map((dz) => orient(ring([0, 0, 0], TYRE_R + TYRE_r - 0.2, { density: 0.9 * density }), Z, [c[0], c[1], c[2] + dz])),
];

export function scooter() {
  // ---------------------------------------------------------------- body (neutral colour, unlabelled)
  // front leg-shield / apron
  const apronFn = (u, t) => [56 - 11 * t + 3 * Math.sin(Math.PI * t), 30 + 62 * t, u * (21 - 5 * t)];
  const apron = [
    paramSurface(apronFn, -1, 1, 0, 1, { density: 1.5, gu: 14, gv: 18 }),
    polyline(linspace(0, 1, 18).map((t) => apronFn(-1, t)), 0, 3),
    polyline(linspace(0, 1, 18).map((t) => apronFn(1, t)), 0, 3),
    polyline(linspace(-1, 1, 14).map((u) => apronFn(u, 1)), 0, 3),
  ];
  // floorboard
  const floorY = 27;
  const floor = [
    quad([-24, floorY, -20], [54, floorY, -20], [54, floorY, 20], [-24, floorY, 20], 1.0),
    polyline([[-24, floorY, -20], [54, floorY, -20], [54, floorY, 20], [-24, floorY, 20]], 0, 3, true),
    polyline([[-24, floorY + 1, 0], [54, floorY + 1, 0]], 0, 2),
  ];
  // under-seat body (rear cowl): side silhouette top/bottom, swept in z
  const yTop = (x) => 56 + 12 * Math.sin(Math.min(1, (-x - 22) / 30) * (Math.PI / 2)) - Math.max(0, (-x - 70) * 0.45);
  const yBot = (x) => 34 + Math.max(0, (-x - 62) * 0.55);
  const halfW = (x) => 19 - Math.max(0, (-x - 60) * 0.18);
  const wheelArch = (x, y) => Math.hypot(x - RW[0], y - RW[1]) > TYRE_R + TYRE_r + 2;
  const cowl = [];
  for (const s of [-1, 1]) {
    const f = (x, t) => [x, yBot(x) + t * (yTop(x) - yBot(x)), s * halfW(x)];
    cowl.push(paramSurface(f, -94, -22, 0, 1, { density: 1.1, gu: 20, gv: 8, keep: (x, y) => wheelArch(x, y) }));
    cowl.push(polyline(linspace(-94, -22, 22).map((x) => f(x, 1)), 0, 3));
    cowl.push(polyline(linspace(-94, -22, 22).filter((x) => wheelArch(x, yBot(x))).map((x) => f(x, 0)), 0, 2));
  }
  cowl.push(polyline([[-94, yTop(-94), -halfW(-94)], [-94, yTop(-94), halfW(-94)]], 0, 3));
  // seat (slightly above the cowl)
  const seatY = (x) => yTop(x) + 6 + 2 * Math.cos(((x + 50) / 40) * Math.PI * 0.5);
  const seatFn = (x, s) => [x, seatY(x), s * (halfW(x) - 1.5)];
  const seat = [
    paramSurface(seatFn, -90, -14, -1, 1, { density: 1.6, gu: 18, gv: 8 }),
    polyline(linspace(-90, -14, 20).map((x) => seatFn(x, -1)), 0, 3),
    polyline(linspace(-90, -14, 20).map((x) => seatFn(x, 1)), 0, 3),
    polyline([seatFn(-90, -1), seatFn(-90, 1)], 0, 3), polyline([seatFn(-14, -1), seatFn(-14, 1)], 0, 3),
  ];
  // steering: forks, stem, handlebar, grips, headlight cowl
  const frame = [];
  for (const s of [-1, 1]) {
    frame.push(tube([FW[0], FW[1], s * 8], [45, 90, s * 8], 1.5, 1.5, 0.5));
    frame.push(line([-24, floorY - 1, s * 20], [54, floorY - 1, s * 20], 0.4, 3));          // floor rail
    frame.push(line([36, 99, s * 32], [33, 99, s * 39], 1.2, 3));              // grip
  }
  frame.push(polyline([[37, 100, -32], [41, 102, -22], [42, 103, 0], [41, 102, 22], [37, 100, 32]], 0, 4));
  frame.push(tube([43, 90, 0], [42, 103, 0], 2.2, 2.2, 0.6));
  frame.push(ellipsoid([45, 99, 0], [7, 5, 17], 0.7));                          // handlebar cowl
  frame.push(polyline([[-92, 62, -17], [-60, 74, -17], [-40, 74, -10]], 0, 3), polyline([[-92, 62, 17], [-60, 74, 17], [-40, 74, 10]], 0, 3)); // grab rail
  frame.push(pipe([[-30, 26, 12], [-52, 21, 15], [-82, 27, 15]], 3.6, 0.5));    // muffler (right side)
  // rear mudguard hugger + front mudguard
  frame.push(polyline(linspace(0.4, 2.7, 16).map((a) => [FW[0] + 25 * Math.cos(a), FW[1] + 25 * Math.sin(a), 0]), 0, 3));
  frame.push(polyline(linspace(0.1, 2.9, 16).map((a) => [RW[0] + 24.5 * Math.cos(a), RW[1] + 24.5 * Math.sin(a), 0]), 0, 2));

  // ---------------------------------------------------------------- labelled parts
  const headlight = [
    disc([56, 94, 0], 0, 8, [1, 0, 0], 1.2), orient(ring([0, 0, 0], 8, { density: 5 }), [1, 0, 0], [56, 94, 0]),
    ellipsoid([52, 94, 0], [4, 6, 9], 0.6),
  ];
  const taillight = [box([-95, 62, 0], [3, 5, 24], 1.2, 3), line([-96, 66, -12], [-96, 66, 12], 0, 4)];
  const indicator = (s) => [ellipsoid([49, 100, s * 25], [3, 2.2, 3.5], 1.3), ellipsoid([-90, 66, s * 15], [2.6, 2, 3.2], 1.3)];
  const mirrors = [];
  for (const s of [-1, 1]) {
    mirrors.push(tube([40, 104, s * 20], [35, 118, s * 26], 0.7, 0.7, 2));
    mirrors.push(disc([34, 120, s * 27], 0, 5.2, [1, 0, 0], 1.2), orient(ring([0, 0, 0], 5.2, { density: 5 }), [1, 0, 0], [34, 120, s * 27]));
  }
  const horn = [tube([46, 72, -6], [46, 72, 6], 4, 3, 1.6)];
  const frontBrake = [disc([FW[0], FW[1], 7], 5, 11, Z, 1.6), box([FW[0] + 11, FW[1] + 6, 7.5], [7, 5, 4], 1.2, 3)];
  const rearBrake = [disc([RW[0], RW[1], 6.5], 0, 10, Z, 1.2), orient(ring([0, 0, 0], 10, { density: 6 }), Z, [RW[0], RW[1], 6.5]),
    tube([RW[0], RW[1], 6.5], [RW[0] + 9, RW[1] + 9, 6.5], 0.8, 0.8, 2)];
  const battery = [box([-10, 47, 8], [14, 11, 10], 0.9, 3), line([-14, 53, 8], [-14, 55, 8], 0, 6), line([-6, 53, 8], [-6, 55, 8], 0, 6)];
  const engine = [box([-40, 34, 3], [27, 22, 19], 0.55, 3), box([-30, 46, 3], [14, 8, 15], 0.7, 3),
    ...linspace(-32, -23, 4).map((x) => line([x, 43, -4], [x, 49, -4], 0, 3))];
  const beltCase = [ellipsoid([-48, 30, -15], [24, 9.5, 2.6], 0.55)];
  const belt = [
    ...beltCase,
    orient(ring([0, 0, 0], 7, { density: 5 }), Z, [-32, 32, -14.5]), orient(ring([0, 0, 0], 9, { density: 5 }), Z, [RW[0], RW[1], -14.5]),
    line([-32, 39, -14.5], [RW[0], RW[1] + 9, -14.5], 0, 6), line([-32, 25, -14.5], [RW[0], RW[1] - 9, -14.5], 0, 6),
  ];
  const sparkPlug = [tube([-36, 49, 0], [-36, 60, 0], 1.0, 0.8, 3), tube([-36, 60, 0], [-36, 63, 0], 1.6, 1.6, 3), line([-36, 63, 0], [-36, 66, 0], 0.3, 4)];
  const airFilter = [box([-63, 50, -11], [22, 11, 12], 0.7, 3), ...linspace(-72, -54, 6).map((x) => line([x, 45, -17], [x, 55, -17], 0, 2.5))];
  const carb = [tube([-52, 46, -6], [-44, 41, -2], 3.6, 3.0, 1.6), tube([-44, 41, -2], [-40, 39, 0], 2.4, 2.4, 1.6)];
  const oil = [box([-40, 21.5, 3], [20, 5, 14], 0.9, 3), tube([-48, 30, 8], [-48, 40, 8], 0.8, 0.8, 3)];

  return [
    G('Frame and body', BODY, [0, 0, 0], 1, [apron, floor, frame, cowl], { showLabel: false }),
    G('Seat', BODY, [0, 26, 0], 0.15, [seat], { showLabel: false }),
    G('Headlight', OK, [30, 16, 0], 0.1, [headlight]),
    G('Tail light', OK, [-34, 10, 0], 0.1, [taillight]),
    G('Left indicator', OK, [20, 10, -34], 0.1, [indicator(-1)]),
    G('Right indicator', OK, [20, 10, 34], 0.1, [indicator(1)]),
    G('Mirrors', OK, [10, 26, 0], 0.1, [mirrors]),
    G('Horn', OK, [34, -4, 0], 0.2, [horn]),
    G('Front tyre', OK, [44, -2, 0], 0.15, [wheel(FW, 1)]),
    G('Rear tyre', OK, [-44, -2, 0], 0.15, [wheel(RW, 1)]),
    G('Front brake', OK, [38, -6, 38], 0.25, [frontBrake]),
    G('Rear brake', OK, [-36, -6, 38], 0.25, [rearBrake]),
    G('Battery', OK, [2, 34, 26], 0.3, [battery]),
    G('Engine', OK, [12, -20, 0], 0.45, [engine]),
    G('Belt / CVT', OK, [0, -6, -40], 0.35, [belt]),
    G('Spark plug', OK, [16, 30, 20], 0.55, [sparkPlug]),
    G('Air filter', OK, [-30, 30, -26], 0.5, [airFilter]),
    G('Carburettor / injector', OK, [-22, 14, 26], 0.55, [carb]),
    G('Engine oil', OK, [-4, -34, 16], 0.5, [oil]),
  ];
}

export const SCOOTER = [
  { name: 'RideGuard Scooter', groups: scooter, color: [0.4, 0.9, 1.0], tilt: 8, viewYaw: 0.3, fact: '125 cc scooter · 17 monitored parts' },
];
