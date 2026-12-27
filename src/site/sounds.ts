import { byId as $ } from "./dom.ts";
import { drawWaveform } from "./waveform.ts";

const builtIn = "eat";
const maxSeconds = 3;
const storageKey = "greenfootjs:v1:sounds";
let context: AudioContext | undefined;
let recording: AudioBuffer | undefined;
let recorder: MediaRecorder | undefined;
let timer: ReturnType<typeof setTimeout> | undefined;
let opening = false;
let stream: MediaStream | undefined;

type Sounds = Record<string, string>;
let sounds: Sounds = {};
try {
  sounds = validSounds(JSON.parse(localStorage.getItem(storageKey) ?? "{}"));
} catch {
  // Optional local storage may be unavailable.
}

function validSounds(value: unknown): Sounds {
  if (!value || typeof value !== "object") {
    return {};
  }
  return Object.fromEntries(
    Object.entries(value).filter(
      ([name, data]) =>
        /^[a-zA-Z0-9_-]{1,40}$/.test(name) &&
        name !== builtIn &&
        typeof data === "string" &&
        data.startsWith("data:audio/wav;base64,") &&
        data.length < 300000,
    ),
  );
}

function status(message: string) {
  if ($("soundStatus").textContent !== message) {
    $("soundStatus").textContent = message;
  }
}

function refresh() {
  const choice = $<HTMLSelectElement>("soundChoice");
  choice.replaceChildren(
    ...[builtIn, ...Object.keys(sounds)].map((name) => new Option(name, name)),
  );
  $("deleteSound").toggleAttribute("disabled", choice.value === builtIn);
}

function persist(next: Sounds) {
  localStorage.setItem(storageKey, JSON.stringify(next));
  sounds = next;
  refresh();
}

export function exportSounds(): Sounds {
  return { ...sounds };
}

export function importSounds(value: unknown) {
  if (value !== undefined) {
    persist({ ...sounds, ...validSounds(value) });
  }
}

function audioContext(): AudioContext {
  context ??= new AudioContext();
  return context;
}

/** Unlock audio on an explicit user gesture, never request microphone here. */
export function unlockAudio() {
  try {
    void audioContext()
      .resume()
      .catch(() => {});
  } catch {
    // A browser without Web Audio still runs the simulation.
  }
}

function playBuffer(buffer: AudioBuffer) {
  const audio = audioContext();
  const source = audio.createBufferSource();
  source.buffer = buffer;
  source.connect(audio.destination);
  source.start();
}

/** Original short crunch-like noise, not music or a sampled recording. */
function crunch(): AudioBuffer {
  const audio = audioContext();
  const duration = 0.13;
  const buffer = audio.createBuffer(
    1,
    Math.round(audio.sampleRate * duration),
    audio.sampleRate,
  );
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) {
    const envelope = Math.pow(1 - i / samples.length, 2);
    samples[i] = (Math.random() * 2 - 1) * envelope * 0.22;
  }
  return buffer;
}

export async function playSound(name: string): Promise<string | undefined> {
  try {
    if (name === builtIn) {
      playBuffer(crunch());
    } else if (Object.hasOwn(sounds, name)) {
      const bytes = await (await fetch(sounds[name])).arrayBuffer();
      playBuffer(await audioContext().decodeAudioData(bytes));
    } else {
      const message =
        'No saved sound named "' +
        name +
        '". Save your recording or use an existing sound name.';
      status(message);
      return message;
    }
    status("Played sound: " + name);
  } catch {
    const message =
      'Could not play sound "' + name + '". Try Preview in the Sounds panel.';
    status(message);
    return message;
  }
}

function updateWaveform() {
  if (recording) {
    drawWaveform(
      $<HTMLCanvasElement>("recordingWaveform"),
      recording,
      Number($<HTMLInputElement>("trimStart").value),
      Number($<HTMLInputElement>("trimEnd").value),
    );
  }
}

function trimmedBuffer(): AudioBuffer {
  if (!recording) {
    throw new Error("Record a sound first.");
  }
  const start = Number($<HTMLInputElement>("trimStart").value);
  const end = Number($<HTMLInputElement>("trimEnd").value);
  if (!(start >= 0 && end > start && end <= recording.duration + 0.001)) {
    throw new Error("Choose a start and end inside the recording.");
  }
  const first = Math.round(start * recording.sampleRate);
  const last = Math.min(
    recording.length,
    Math.round(end * recording.sampleRate),
  );
  const buffer = audioContext().createBuffer(
    1,
    last - first,
    recording.sampleRate,
  );
  buffer.copyToChannel(recording.getChannelData(0).subarray(first, last), 0);
  return buffer;
}

/** Encode a small mono PCM WAV so the recording is portable and offline. */
export function encodeWave(buffer: AudioBuffer): string {
  const rate = 16000;
  const count = Math.floor(buffer.duration * rate);
  const bytes = new Uint8Array(44 + count * 2);
  const view = new DataView(bytes.buffer);
  const tag = (position: number, value: string) => {
    for (let i = 0; i < value.length; i++) {
      bytes[position + i] = value.charCodeAt(i);
    }
  };
  tag(0, "RIFF");
  view.setUint32(4, bytes.length - 8, true);
  tag(8, "WAVE");
  tag(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  tag(36, "data");
  view.setUint32(40, count * 2, true);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < count; i++) {
    const sample = samples[Math.floor((i * buffer.sampleRate) / rate)] ?? 0;
    view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, sample)) * 32767, true);
  }
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return "data:audio/wav;base64," + btoa(binary);
}

function stopTracks() {
  stream?.getTracks().forEach((track) => track.stop());
  stream = undefined;
}

export function stopRecording() {
  clearTimeout(timer);
  if (recorder?.state === "recording") {
    recorder.stop();
  }
  stopTracks();
}

async function record() {
  if (opening || recorder?.state === "recording") {
    return;
  }
  opening = true;
  $("recordSound").setAttribute("disabled", "");
  unlockAudio();
  try {
    if (
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      throw new Error("Recording is unavailable in this browser.");
    }
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    if ($("soundsPanel").hidden) {
      stopTracks();
      return;
    }
    const current = new MediaRecorder(stream);
    recorder = current;
    const chunks: Blob[] = [];
    current.ondataavailable = (event) => chunks.push(event.data);
    current.onstop = async () => {
      clearTimeout(timer);
      stopTracks();
      try {
        const blob = new Blob(chunks, { type: current.mimeType });
        recording = await audioContext().decodeAudioData(
          await blob.arrayBuffer(),
        );
        $<HTMLInputElement>("trimStart").value = "0";
        const end = $<HTMLInputElement>("trimEnd");
        end.max = String(recording.duration);
        end.value = String(Math.min(recording.duration, maxSeconds));
        $("trimSound").hidden = false;
        updateWaveform();
        status("Recording ready. Preview and trim it before saving.");
      } catch {
        status("Could not decode that recording. Try again.");
      } finally {
        recorder = undefined;
        $("recordSound").removeAttribute("disabled");
        $("stopRecording").setAttribute("disabled", "");
      }
    };
    current.start();
    $("stopRecording").removeAttribute("disabled");
    status("Recording…");
    timer = setTimeout(stopRecording, maxSeconds * 1000);
  } catch (error) {
    stopTracks();
    status(error instanceof Error ? error.message : "Microphone unavailable.");
  } finally {
    opening = false;
    if (!recorder) {
      $("recordSound").removeAttribute("disabled");
    }
  }
}

export function installSounds() {
  refresh();
  $("trimStart").oninput = updateWaveform;
  $("trimEnd").oninput = updateWaveform;
  const choice = $<HTMLSelectElement>("soundChoice");
  choice.onchange = () =>
    $("deleteSound").toggleAttribute("disabled", choice.value === builtIn);
  $("playSound").onclick = () => {
    unlockAudio();
    void playSound(choice.value);
  };
  $("deleteSound").onclick = () => {
    if (choice.value !== builtIn && confirm("Delete this saved recording?")) {
      const next = { ...sounds };
      delete next[choice.value];
      persist(next);
    }
  };
  $("recordSound").onclick = () => void record();
  $("stopRecording").onclick = stopRecording;
  $("previewRecording").onclick = () => {
    try {
      unlockAudio();
      playBuffer(trimmedBuffer());
    } catch (error) {
      status(String(error));
    }
  };
  $("saveSound").onclick = () => {
    try {
      const name = $<HTMLInputElement>("soundName").value.trim();
      if (!/^[a-zA-Z0-9_-]{1,40}$/.test(name) || name === builtIn) {
        throw new Error(
          "Choose a new name using letters, numbers, underscores or hyphens.",
        );
      }
      if (Object.hasOwn(sounds, name) && !confirm("Replace this sound?")) {
        return;
      }
      persist({ ...sounds, [name]: encodeWave(trimmedBuffer()) });
      choice.value = name;
      choice.dispatchEvent(new Event("change"));
      status('Saved locally. Use Greenfoot.playSound("' + name + '");');
    } catch (error) {
      status(String(error));
    }
  };
  window.addEventListener("pagehide", stopRecording);
}
