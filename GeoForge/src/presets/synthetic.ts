import { createElevationGrid, type ElevationGrid } from '../core/elevation-grid.ts';

export const presetIds = ['flat', 'ramp', 'hills', 'valley', 'mountains', 'missing'] as const;
export type SyntheticPresetId = typeof presetIds[number];

function randomFor(seed: number): () => number {
  let state = seed >>> 0;
  return () => { state = (state * 1664525 + 1013904223) >>> 0; return state / 0x1_0000_0000; };
}

export function createSyntheticPreset(id: SyntheticPresetId, resolution = 64, seed = 17): ElevationGrid {
  if (!presetIds.includes(id)) throw new TypeError(`Unknown synthetic preset: ${id}.`);
  if (!Number.isSafeInteger(resolution) || resolution < 8 || resolution > 1024) throw new RangeError('Synthetic resolution must be from 8 to 1024 samples per side.');
  const values = new Float64Array(resolution * resolution);
  const validMask = new Uint8Array(values.length).fill(1);
  const rand = randomFor(seed);
  const scale = resolution - 1;
  for (let row = 0; row < resolution; row++) for (let col = 0; col < resolution; col++) {
    const x = col / scale * 2 - 1, z = row / scale * 2 - 1, i = row * resolution + col;
    const hill = (cx: number, cz: number, radius: number, height: number) => height * Math.exp(-((x-cx)**2 + (z-cz)**2) / (2*radius*radius));
    switch (id) {
      case 'flat': values[i] = 120; break;
      case 'ramp': values[i] = 80 + col * 0.8 + (resolution - row) * 0.25; break;
      case 'hills': values[i] = 90 + hill(-0.42,-0.12,0.27,45) + hill(0.38,0.2,0.34,32) + hill(0.05,-0.58,0.18,21); break;
      case 'valley': values[i] = 150 - 64*Math.exp(-((x*0.85)**2 + (z*0.16)**2)/0.16) + hill(-0.5,0.55,0.24,15); break;
      case 'mountains': values[i] = 110 + 36*Math.max(0, Math.sin(x*7.1 + Math.cos(z*4.7))*Math.cos(z*6.2)) + hill(0.12,-0.1,0.38,52); break;
      case 'missing': values[i] = 95 + hill(-0.25,0.1,0.4,38) + hill(0.5,-0.45,0.22,19); break;
    }
    if (id === 'missing' && (Math.hypot(x - 0.25, z + 0.08) < 0.2 || rand() < 0.008)) validMask[i] = 0;
  }
  return createElevationGrid({ width: resolution, height: resolution, values, validMask, spacingX: 10, spacingY: 10, spacingUnit: 'm', verticalUnit: 'm',
    sampleType: 'Synthetic Float64', source: { name: `Synthetic ${id}`, format: 'synthetic' },
    metadata: { presetId: id, seed, generatedAtRuntime: true } });
}
