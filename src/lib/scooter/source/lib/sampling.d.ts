import type { SourceRng } from "./rng.js";

export interface SourcePart {
  readonly weight: number;
  sample(n: number, rng: SourceRng, out: Float64Array, off: number): void;
}
export type SourceParts = SourcePart | SourceParts[];
export function flatten(parts: SourceParts): SourcePart[];
export function allocate(weights: number[], n: number): number[];
export function build(parts: SourceParts, n: number, rng: SourceRng): Float32Array;
export function normalize(points: Float32Array, radius?: number): { center: [number, number, number]; scale: number };