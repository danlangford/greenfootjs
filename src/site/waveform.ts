export type Peak = { min: number; max: number };

/** Preserve quiet gaps and short peaks when compressing many samples into bars. */
export function waveformPeaks(samples: Float32Array, columns: number): Peak[] {
  const count = Math.min(samples.length, Math.max(0, Math.floor(columns)));
  const peaks: Peak[] = [];
  for (let column = 0; column < count; column++) {
    const start = Math.floor((column * samples.length) / count);
    const end = Math.floor(((column + 1) * samples.length) / count);
    let min = 0;
    let max = 0;
    for (let index = start; index < end; index++) {
      min = Math.min(min, samples[index]);
      max = Math.max(max, samples[index]);
    }
    peaks.push({ min, max });
  }
  return peaks;
}

/** Draw the original recording, time ruler, and the student's currently selected trim. */
export function drawWaveform(
  canvas: HTMLCanvasElement,
  recording: AudioBuffer,
  start: number,
  end: number,
): void {
  const drawing = canvas.getContext("2d");
  if (!drawing) {
    return;
  }
  const width = canvas.width;
  const height = canvas.height;
  const left = 16;
  const right = width - 16;
  const top = 8;
  const bottom = height - 24;
  const middle = (top + bottom) / 2;
  const duration = recording.duration;
  const timeToX = (time: number) => left + (time / duration) * (right - left);
  drawing.clearRect(0, 0, width, height);
  drawing.fillStyle = "#f3f6ef";
  drawing.fillRect(left, top, right - left, bottom - top);

  const valid = start >= 0 && end > start && end <= duration + 0.001;
  if (valid) {
    drawing.fillStyle = "#d5edbd";
    drawing.fillRect(
      timeToX(start),
      top,
      timeToX(Math.min(end, duration)) - timeToX(start),
      bottom - top,
    );
  }

  drawing.strokeStyle = "#96aa9a";
  drawing.beginPath();
  drawing.moveTo(left, middle);
  drawing.lineTo(right, middle);
  drawing.stroke();

  const peaks = waveformPeaks(recording.getChannelData(0), right - left);
  const scale = (bottom - top) / 2;
  drawing.strokeStyle = "#315c41";
  drawing.beginPath();
  peaks.forEach((peak, index) => {
    const x = left + (index / peaks.length) * (right - left);
    drawing.moveTo(x, middle - peak.max * scale);
    drawing.lineTo(x, middle - peak.min * scale);
  });
  drawing.stroke();

  drawing.strokeStyle = "#738a79";
  drawing.fillStyle = "#315348";
  drawing.font = "13px system-ui, sans-serif";
  drawing.textAlign = "center";
  for (let second = 0; second <= duration; second++) {
    const x = timeToX(second);
    drawing.beginPath();
    drawing.moveTo(x, bottom);
    drawing.lineTo(x, bottom + 6);
    drawing.stroke();
    drawing.fillText(second + "s", x, height - 5);
  }
  if (valid) {
    drawing.strokeStyle = "#386b33";
    drawing.lineWidth = 2;
    for (const time of [start, Math.min(end, duration)]) {
      const x = timeToX(time);
      drawing.beginPath();
      drawing.moveTo(x, top);
      drawing.lineTo(x, bottom);
      drawing.stroke();
    }
    drawing.lineWidth = 1;
  }

  canvas.setAttribute(
    "aria-label",
    "Recording waveform, " +
      duration.toFixed(2) +
      " seconds. " +
      (valid
        ? "Trim selected from " +
          start.toFixed(2) +
          " to " +
          end.toFixed(2) +
          " seconds."
        : "Choose a valid trim range."),
  );
}
