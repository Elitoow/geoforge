import { createElevationGrid, type ElevationGrid } from '../core/elevation-grid.ts';

const MAX_BYTES = 32 * 1024 * 1024;

function assertUniqueObjectKeys(text: string): void {
  const scopes: Array<Set<string>> = [];
  for (let i = 0; i < text.length;) {
    const c = text[i]!;
    if (c === '{') { scopes.push(new Set()); i++; continue; }
    if (c === '}') { scopes.pop(); i++; continue; }
    if (c !== '"') { i++; continue; }
    const start = i++;
    let escaped = false;
    while (i < text.length) {
      const n = text[i++]!;
      if (escaped) escaped = false;
      else if (n === '\\') escaped = true;
      else if (n === '"') break;
    }
    const token = text.slice(start, i);
    let look = i;
    while (/\s/.test(text[look] ?? '')) look++;
    if (text[look] === ':' && scopes.length) {
      const key = JSON.parse(token) as string;
      const scope = scopes.at(-1)!;
      if (scope.has(key)) throw new SyntaxError(`Duplicate JSON key: ${key}`);
      scope.add(key);
    }
  }
}

export function parseElevationJson(bytes: Uint8Array): ElevationGrid {
  if (bytes.byteLength > MAX_BYTES) throw new RangeError('JSON input exceeds 32 MiB.');
  const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  assertUniqueObjectKeys(text);
  const data: unknown = JSON.parse(text);
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new TypeError('Elevation JSON root must be an object.');
  const o = data as Record<string, unknown>;
  const width = o.width, height = o.height;
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || (width as number) < 2 || (height as number) < 2 || (width as number) * (height as number) > 1_048_576) {
    throw new RangeError('Elevation JSON dimensions must be 2×2 or larger and at most 1,048,576 samples.');
  }
  const w = width as number, h = height as number;
  const valuesInput = o.values;
  if (!Array.isArray(valuesInput)) throw new TypeError('Elevation JSON values must be an array.');
  let values: number[];
  if (valuesInput.length === h && valuesInput.every(Array.isArray)) {
    const rows = valuesInput as unknown[][];
    if (rows.some(row => row.length !== w)) throw new RangeError('Elevation JSON rows must have equal width.');
    values = rows.flat() as number[];
  } else {
    if (valuesInput.length !== w * h || valuesInput.some(Array.isArray)) throw new RangeError('Elevation JSON must contain width×height row-major values.');
    values = valuesInput as number[];
  }
  if (values.some(v => typeof v !== 'number' || !Number.isFinite(v))) throw new TypeError('Elevation JSON samples must be finite numbers.');
  const spacing = (o.spacing && typeof o.spacing === 'object' ? o.spacing : {}) as Record<string, unknown>;
  const spacingX = spacing.x ?? o.spacingX, spacingY = spacing.y ?? o.spacingY;
  if (spacing.unit !== undefined && typeof spacing.unit !== 'string') throw new TypeError('Spacing unit must be a text label.');
  const origin = o.origin as Record<string, unknown> | undefined;
  const requestedAnchor=o.originAnchor;
  const originAnchor: 'sample'|'outer-corner'|'unknown'=requestedAnchor==='sample'||requestedAnchor==='outer-corner'?requestedAnchor:origin?'unknown':'sample';
  const maskInput = o.validMask;
  const mask = Array.isArray(maskInput) ? (maskInput.every(Array.isArray) ? (maskInput as unknown[][]).flat() : maskInput) as number[] : undefined;
  if (mask && mask.length !== w * h) throw new RangeError('Elevation JSON validity mask dimensions do not match.');
  const metadata = Object.fromEntries(Object.entries(o).filter(([k]) => !['version','width','height','values','spacing','spacingX','spacingY','crs','origin','originAnchor','noData','validMask','verticalLabel','sampleType','source'].includes(k)));
  return createElevationGrid({
    width: w, height: h, values, spacingX: Number(spacingX), spacingY: Number(spacingY), spacingUnit: typeof spacing.unit==='string'?spacing.unit:null,
    crs: typeof o.crs === 'string' ? o.crs : undefined,
    origin: origin ? { easting: Number(origin.easting), northing: Number(origin.northing) } : undefined,
    originAnchor,
    noData: typeof o.noData === 'number' ? o.noData : null,
    validMask: mask, verticalLabel: typeof o.verticalLabel === 'string' ? o.verticalLabel : null,
    verticalUnit: typeof o.verticalUnit === 'string' ? o.verticalUnit : null,
    sampleType: typeof o.sampleType === 'string' ? o.sampleType : 'JSON Number', metadata,
    source: { format: 'JSON elevation grid' },
  });
}
