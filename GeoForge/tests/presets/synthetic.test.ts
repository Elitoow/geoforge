import test from 'node:test';
import assert from 'node:assert/strict';
import { createSyntheticPreset, presetIds } from '../../src/presets/synthetic.ts';

test('six synthetic presets are deterministic, bounded, and contain only generated data', () => {
  assert.equal(presetIds.length, 6);
  for (const id of presetIds) {
    const a = createSyntheticPreset(id, 32, 42), b = createSyntheticPreset(id, 32, 42);
    assert.deepEqual(a.values, b.values);
    assert.deepEqual(a.validMask, b.validMask);
    assert.ok(Array.from(a.values).every(Number.isFinite));
    assert.equal(a.values.length, 1024);
    assert.equal(a.source?.format, 'synthetic');
  }
  assert.ok(createSyntheticPreset('missing', 32).validMask.some(v => v === 0));
});
