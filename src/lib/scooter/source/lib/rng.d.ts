export interface SourceRng {
  random(): number;
  normal(): number;
}
export function makeRng(seed?: number): SourceRng;