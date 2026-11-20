import type { SourceParts } from "../lib/sampling.js";

export interface SourceGroup {
  label: string;
  color: [number, number, number];
  offset: [number, number, number];
  stage: number;
  parts: SourceParts;
  showLabel?: boolean;
}
export function scooter(): SourceGroup[];