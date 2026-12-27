import assert from "node:assert/strict";
import { test } from "node:test";
import { waveformPeaks } from "../src/site/waveform.ts";

test("waveform preserves silent sections and short positive and negative peaks", () => {
  const samples = new Float32Array([0, 0, 0, 0, 0.75, -0.5, 0, 0]);
  assert.deepEqual(waveformPeaks(samples, 4), [
    { min: 0, max: 0 },
    { min: 0, max: 0 },
    { min: -0.5, max: 0.75 },
    { min: 0, max: 0 },
  ]);
});

test("waveform supports short or empty clips without empty sample groups", () => {
  assert.deepEqual(waveformPeaks(new Float32Array([]), 100), []);
  assert.deepEqual(waveformPeaks(new Float32Array([0.5, -0.25]), 100), [
    { min: 0, max: 0.5 },
    { min: -0.25, max: 0 },
  ]);
});
