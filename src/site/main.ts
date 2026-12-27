import "./style.css";
import { basicSetup, EditorView } from "codemirror";
import { javascript } from "@codemirror/lang-javascript";
import { compilerRequest } from "./compiler-client.ts";
import type { compileScenario } from "./compiler.ts";
import type { ActorMethod } from "../core/actor-methods.ts";
import { lessons } from "../lessons/lessons.ts";
import { observedMilestones } from "../lessons/progress.ts";
import type { Milestone } from "../lessons/progress.ts";
import { formatTypeScript, formattingError } from "./formatting.ts";
import type { Lesson } from "../lessons/lessons.ts";
import type { ActorState, WorldState } from "../core/runtime.ts";
import type { Command, Response } from "../core/simulation.worker.ts";
import { drawWorld, hitTest } from "./render.ts";
import { appMarkup } from "./layout.ts";
import { copyText, installClipboardDialog } from "./clipboard.ts";
import {
  installSounds,
  unlockAudio,
  playSound,
  stopRecording,
  exportSounds,
  importSounds,
} from "./sounds.ts";
import { byId as $ } from "./dom.ts";

const app = document.querySelector<HTMLDivElement>("#app")!;
app.innerHTML = appMarkup;
const canvas = $<HTMLCanvasElement>("world");
const message = $("message"),
  inspector = $("inspector");
// Keep the original storage key so the product rename preserves saved projects.
const prefix = "greenfootjs:v1:";
const load = (key: string): string | null => {
  try {
    return localStorage.getItem(prefix + key);
  } catch {
    return null;
  }
};
const save = (key: string, val: string): boolean => {
  try {
    localStorage.setItem(prefix + key, val);
    return true;
  } catch {
    return false;
  }
};
let lesson: Lesson = lessons.find((l) => l.id === load("lesson")) ?? lessons[0];
let editor: EditorView | undefined,
  selected: number | null = null,
  placing: string | null = null;
let state: WorldState | undefined,
  worker: Worker | undefined,
  activeCode = "",
  running = false,
  inFlight = false,
  generation = 0,
  serial = 0;
let timer: ReturnType<typeof setTimeout> | undefined;
const queuedActions: { command: Command; success: string }[] = [];
let actorMethods: Record<string, ActorMethod[]> = {};
const pending = new Map<
  number,
  {
    resolve: (v: Response) => void;
    reject: (error: Error) => void;
    timer: ReturnType<typeof setTimeout>;
  }
>();
function status(text: string, error = false) {
  message.textContent = text;
  message.classList.toggle("error", error);
}
// Playback failures are nonfatal: keep the warning separate from the Act status
// and from source-code diagnostics. Do not announce the same error repeatedly.
const reportedIssues = new Set<string>();
let displayedIssue: string | undefined;

function reportRuntimeIssue(key: string, text: string) {
  if (reportedIssues.has(key)) {
    return;
  }
  reportedIssues.add(key);
  displayedIssue = key;
  $("runtimeIssueText").textContent = text;
  $("runtimeIssue").hidden = false;
}

function clearRuntimeIssue() {
  displayedIssue = undefined;
  $("runtimeIssue").hidden = true;
  $("runtimeIssueText").textContent = "";
}

function resetRuntimeIssues() {
  clearRuntimeIssue();
  reportedIssues.clear();
}

async function playRuntimeSound(name: string, currentGeneration: number) {
  const error = await playSound(name);
  if (currentGeneration !== generation) {
    return;
  }
  const key = "sound:" + name;
  if (error) {
    reportRuntimeIssue(key, "Sound error (simulation continues): " + error);
  } else {
    reportedIssues.delete(key);
    if (displayedIssue === key) {
      clearRuntimeIssue();
    }
  }
}

$("clearRuntimeIssue").onclick = clearRuntimeIssue;

function stop() {
  running = false;
  if (timer) {
    clearTimeout(timer);
  }
  $("run").textContent = "▷ Run";
}
function shutdown() {
  stop();
  queuedActions.length = 0;
  generation++;
  worker?.terminate();
  worker = undefined;
  inFlight = false;
  for (const p of pending.values()) {
    clearTimeout(p.timer);
    p.reject(new Error("The simulation was reset."));
  }
  pending.clear();
}
function command(cmd: Command): Promise<Response> {
  if (!worker) {
    return Promise.reject(new Error("Apply code to start a simulation."));
  }
  const requestId = ++serial;
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      pending.delete(requestId);
      shutdown();
      reportRuntimeIssue(
        "timeout",
        "Execution stopped: code stopped responding. Review your act method and Apply code again.",
      );
      status("Simulation stopped.", true);
      reject(new Error("The simulation timed out."));
    }, 1600);
    pending.set(requestId, { resolve, reject, timer: timeout });
    worker!.postMessage({ ...cmd, requestId });
  });
}
function createWorker() {
  worker = new Worker(
    new URL("../core/simulation.worker.ts", import.meta.url),
    { type: "module" },
  );
  worker.onmessage = (event: MessageEvent<Response>) => {
    const response = event.data;
    const p = pending.get(response.requestId);
    if (!p) {
      return;
    }
    pending.delete(response.requestId);
    clearTimeout(p.timer);
    if (response.error) {
      p.reject(new Error(response.error));
    } else {
      for (const sound of response.sounds ?? []) {
        void playRuntimeSound(sound, generation);
      }
      p.resolve(response);
    }
  };
  worker.onerror = () => {
    shutdown();
    reportRuntimeIssue(
      "worker",
      "Execution stopped: the simulation could not run. Check your code and Apply again.",
    );
    status("Simulation stopped.", true);
  };
}
function updateWorld(newState: WorldState) {
  state = newState;
  if (selected !== null && !state.actors.some((a) => a.id === selected)) {
    selected = null;
  }
  drawWorld(canvas, state, selected);
  $("worldInfo").textContent =
    state.width +
    " × " +
    state.height +
    " · " +
    state.actors.length +
    " objects";
  $("hint").hidden = state.actors.length > 0;
  updateInspector();
}
async function doCommand(cmd: Command, success?: string) {
  if (inFlight) {
    return;
  }
  inFlight = true;
  const g = generation;
  const before = state;
  const wasRunning = running;
  try {
    const reply = await command(cmd);
    if (g !== generation) {
      return;
    }
    if (displayedIssue?.startsWith("execution:")) {
      reportedIssues.delete(displayedIssue);
      clearRuntimeIssue();
    }
    if (reply.state) {
      updateWorld(reply.state);
      const milestones = observedMilestones(
        cmd,
        before,
        reply.state,
        wasRunning,
      );
      for (const milestone of milestones) {
        completeMilestone(milestone);
      }
    }
    if (success) {
      status(
        reply.result !== undefined ? success + " → " + reply.result : success,
      );
    }
  } catch (error) {
    if (g === generation) {
      stop();
      queuedActions.length = 0;
      const detail = error instanceof Error ? error.message : String(error);
      reportRuntimeIssue("execution:" + detail, "Execution stopped: " + detail);
      status("Simulation paused.", true);
    }
  } finally {
    if (g === generation) {
      inFlight = false;
      flushActionQueue();
    }
  }
}
// Each deliberate tap is processed in order, even while the worker is busy.
function flushActionQueue() {
  if (!inFlight && worker && state) {
    const action = queuedActions.shift();
    if (action) {
      void doCommand(action.command, action.success);
    }
  }
}

function enqueueAction(command: Command, success: string) {
  stop();
  if (!worker || !state) {
    return;
  }
  queuedActions.push({ command, success });
  flushActionQueue();
}

function enqueueAct() {
  unlockAudio();
  enqueueAction({ type: "tick" }, "One Act completed.");
}
function choosePlacement(kind: string | null) {
  placing = kind;
  $("palette")
    .querySelectorAll("button")
    .forEach((button) => {
      const chosen = button.dataset.kind === kind;
      button.classList.toggle("chosen", chosen);
      button.setAttribute("aria-pressed", String(chosen));
    });
  $("select").classList.toggle("chosen", kind === null);
  $("select").setAttribute("aria-pressed", String(kind === null));
  $("activeTool").textContent = kind
    ? "Placing " + kind + " objects"
    : "Select / inspect mode";
  canvas.classList.toggle("placing", kind !== null);
  $("hint").textContent = kind
    ? "Click here to place " + kind
    : "Choose an actor in the class palette";
}
function selectActor(actor: ActorState | undefined) {
  selected = actor?.id ?? null;
  drawWorld(canvas, state, selected);
  updateInspector();
}
let lastInspected: number | null = null;
function updateInspector() {
  const actor = state?.actors.find((a) => a.id === selected);
  if (!actor) {
    lastInspected = null;
    inspector.innerHTML =
      '<p class="small">Select an actor in the world to see its state and invoke a method.</p>';
    return;
  }
  if (lastInspected !== actor.id || !$("method")) {
    lastInspected = actor.id;
    inspector.innerHTML =
      '<strong id="actorName"></strong><dl><dt>Location</dt><dd id="location"></dd><dt>Rotation</dt><dd id="rotation"></dd></dl><label class="small" for="method">Invoke a method</label><select id="method"></select><label id="argLabel" class="small">Argument <input id="arg" type="number" value="1"></label><label id="arg2Label" class="small">Y <input id="arg2" type="number" value="1"></label><button id="invoke" class="invoke">Call method</button><button id="removeActor">Remove object</button>';
    const methods = actorMethods[actor.kind] ?? actorMethods.Actor ?? [];
    const dropdown = $<HTMLSelectElement>("method");
    for (const method of methods) {
      dropdown.add(new Option(method.name + "()", method.name));
    }

    function argsChanged() {
      const method = methods.find((item) => item.name === dropdown.value);
      $("argLabel").hidden = (method?.argumentCount ?? 0) < 1;
      $("arg2Label").hidden = (method?.argumentCount ?? 0) < 2;
    }
    dropdown.onchange = argsChanged;
    argsChanged();
    $("invoke").onclick = () => {
      unlockAudio();
      stop();
      const method = dropdown.value;
      const args: number[] = [];
      if (!$("argLabel").hidden) {
        args.push(Number($<HTMLInputElement>("arg").value));
      }
      if (!$("arg2Label").hidden) {
        args.push(Number($<HTMLInputElement>("arg2").value));
      }
      void doCommand(
        { type: "call", actorId: actor.id, method, args },
        method + "(" + args.join(", ") + ")",
      );
    };
    $("removeActor").onclick = () => {
      stop();
      void doCommand({ type: "remove", actorId: actor.id }, "Object removed.");
    };
  }
  $("actorName").textContent = actor.kind + " #" + actor.id;
  $("location").textContent = actor.x + ", " + actor.y;
  $("rotation").textContent = actor.rotation + "°";
}
function coords(event: MouseEvent) {
  const rect = canvas.getBoundingClientRect();
  const s = state!;
  return {
    x: Math.min(
      s.width - 1,
      Math.max(
        0,
        Math.floor(((event.clientX - rect.left) / rect.width) * s.width),
      ),
    ),
    y: Math.min(
      s.height - 1,
      Math.max(
        0,
        Math.floor(((event.clientY - rect.top) / rect.height) * s.height),
      ),
    ),
  };
}
canvas.onclick = (event) => {
  if (!state) {
    return;
  }
  const { x, y } = coords(event);
  canvas.focus();
  if (placing) {
    const kind = placing;
    enqueueAction(
      { type: "add", kind, x, y },
      kind + " created at (" + x + ", " + y + ").",
    );
  } else {
    selectActor(hitTest(state, x, y));
  }
};
canvas.oncontextmenu = (event) => {
  event.preventDefault();
  if (state) {
    const { x, y } = coords(event);
    stop();
    choosePlacement(null);
    selectActor(hitTest(state, x, y));
  }
};
function keyboard(event: KeyboardEvent, down: boolean) {
  const key = event.key;
  if (key === "Escape" && down) {
    choosePlacement(null);
    return;
  }
  if (
    !["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(key) ||
    !worker
  ) {
    return;
  }
  event.preventDefault();
  if (event.repeat && down) {
    return;
  }
  void command({ type: "key", key, down }).catch(() => {});
}
// Touch learners can steer at the same time as the simulation runs.
function bindSteering(button: HTMLButtonElement, key: string) {
  function set(down: boolean) {
    if (worker) {
      void command({ type: "key", key, down }).catch(() => {});
    }
    button.setAttribute("aria-pressed", String(down));
  }
  button.onpointerdown = (event) => {
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    set(true);
  };
  button.onpointerup = () => set(false);
  button.onpointercancel = () => set(false);
  button.onlostpointercapture = () => set(false);
  button.onkeydown = (event) => {
    if ([" ", "Enter"].includes(event.key)) {
      event.preventDefault();
      if (!event.repeat) {
        set(true);
      }
    }
  };
  button.onkeyup = (event) => {
    if ([" ", "Enter"].includes(event.key)) {
      event.preventDefault();
      set(false);
    }
  };
  button.onblur = () => set(false);
}
bindSteering($<HTMLButtonElement>("steerLeft"), "left");
bindSteering($<HTMLButtonElement>("steerRight"), "right");

canvas.onkeydown = (e) => keyboard(e, true);
canvas.onkeyup = (e) => keyboard(e, false);
canvas.onblur = () => {
  if (worker) {
    void command({ type: "clearKeys" }).catch(() => {});
  }
};
window.addEventListener("blur", () => {
  if (worker) {
    void command({ type: "clearKeys" }).catch(() => {});
  }
});

function setCodeStatus(text: string, error = false) {
  const element = $("codeStatus");
  element.textContent = text;
  element.classList.toggle("error", error);
}

let checkRevision = 0;

async function resetWorld(code: string, applied: boolean) {
  stop();
  const revision = ++checkRevision;
  const view = editor;
  const currentText = view?.state.doc.toString();
  function current() {
    return (
      revision === checkRevision &&
      view === editor &&
      currentText === view?.state.doc.toString()
    );
  }

  let compiled: ReturnType<typeof compileScenario>;
  setCodeStatus("Checking TypeScript locally…");
  try {
    const response = await compilerRequest({ type: "compile", source: code });
    if (!current()) {
      return false;
    }
    if (response.type !== "compiled") {
      throw new Error("Compiler returned an unexpected response.");
    }
    compiled = response.compiled;
  } catch (error) {
    if (current()) {
      setCodeStatus(formattingError(error), true);
      status("Code was not applied. Your previous world is unchanged.");
    }
    return false;
  }
  resetRuntimeIssues();
  shutdown();
  selected = null;
  lastInspected = null;
  state = undefined;
  drawWorld(canvas, undefined, null);
  updateInspector();
  createWorker();
  const classNames = [
    ...lesson.classOrder.filter((name) => compiled.actorClasses.includes(name)),
    ...compiled.actorClasses.filter(
      (name) => !lesson.classOrder.includes(name),
    ),
  ];
  const g = generation;
  inFlight = true;
  try {
    const result = await command({
      type: "init",
      code: compiled.code,
      worldName: lesson.world,
      classNames,
    });
    if (g !== generation) {
      return false;
    }
    actorMethods = result.actorMethods ?? {};
    activeCode = code;
    renderPalette(classNames);
    if (result.state) {
      updateWorld(result.state);
    }
    choosePlacement(
      result.state?.actors.length ? null : (classNames[0] ?? null),
    );
    setCodeStatus("TypeScript checked successfully.");
    status(
      applied
        ? "Code applied. Create an actor to try it out."
        : "World reset. Choose a class and place an object.",
    );
    return true;
  } catch (error) {
    if (g === generation) {
      const detail = formattingError(error);
      reportRuntimeIssue("initialization", "World could not start: " + detail);
      status("Simulation stopped.", true);
      setCodeStatus(
        "TypeScript checked successfully; world initialization failed.",
        true,
      );
    }
    return false;
  } finally {
    if (g === generation) {
      inFlight = false;
    }
  }
}
/**
 * Format only on an explicit Format/Apply request. Pasted fragments can be
 * incomplete; leaving them alone avoids moving the learner's caret while typing.
 */
async function formatEditor(applyAfter: boolean) {
  const view = editor;
  if (!view) {
    return;
  }

  if (applyAfter) {
    stop();
  }

  const source = view.state.doc.toString();
  const selection = view.state.selection.main;
  setCodeStatus("Formatting TypeScript locally…");

  try {
    const result = await formatTypeScript(source, selection);
    // The formatter loads asynchronously. Never replace newer work or a new lesson.
    if (view !== editor || source !== view.state.doc.toString()) {
      return;
    }
    const currentSelection = view.state.selection.main;
    if (
      selection.anchor !== currentSelection.anchor ||
      selection.head !== currentSelection.head
    ) {
      setCodeStatus("Selection changed. Your code is unchanged; try again.");
      return;
    }

    if (result.code !== source) {
      view.dispatch({
        changes: { from: 0, to: view.state.doc.length, insert: result.code },
        selection: { anchor: result.anchor, head: result.head },
      });
    }

    if (applyAfter) {
      setCodeStatus("Code formatted and ready to compile.");
      const applied = await resetWorld(result.code, true);
      if (applied && view === editor) {
        $("saveState").textContent = "Saved on this device";
        setCodeStatus("Code formatted, type-checked and applied.");
      }
    } else {
      setCodeStatus("Code formatted. Apply when you are ready to run it.");
    }
  } catch (error) {
    if (view === editor && source === view.state.doc.toString()) {
      setCodeStatus(
        "Cannot format yet: " +
          formattingError(error) +
          ". Your code has not changed.",
        true,
      );
    }
  }
}

$("formatCode").onclick = () => void formatEditor(false);
$("apply").onclick = () => void formatEditor(true);
$("reset").onclick = () => {
  if (activeCode) {
    void resetWorld(activeCode, false);
  }
};
$("saveWorld").onclick = async () => {
  stop();
  if (
    !state ||
    !editor ||
    inFlight ||
    editor.state.doc.toString() !== activeCode
  ) {
    status("Pause and apply any edited code before saving your world.", true);
    return;
  }
  try {
    if (!confirm("Replace prepare() with the current starting positions?")) {
      return;
    }
    const view = editor;
    const original = activeCode;
    const originalGeneration = generation;
    const result = await compilerRequest({
      type: "saveWorld",
      source: original,
      worldName: lesson.world,
      state,
    });
    if (
      view !== editor ||
      originalGeneration !== generation ||
      original !== view.state.doc.toString()
    ) {
      return;
    }
    if (result.type !== "savedWorld") {
      throw new Error("Compiler returned an unexpected response.");
    }
    view.dispatch({
      changes: { from: 0, to: view.state.doc.length, insert: result.source },
    });
    void formatEditor(true);
  } catch (error) {
    status(error instanceof Error ? error.message : String(error), true);
  }
};
$("act").onclick = enqueueAct;
$("run").onclick = () => {
  unlockAudio();
  if (running) {
    stop();
    status("Paused.");
    return;
  }
  if (!worker || !state) {
    return;
  }
  running = true;
  $("run").textContent = "Ⅱ Pause";
  canvas.focus();
  status("Running. Click Pause to inspect objects.");
  const g = generation;
  const loop = async () => {
    if (!running || g !== generation) {
      return;
    }
    await doCommand({ type: "tick" });
    if (running && g === generation) {
      timer = setTimeout(
        loop,
        1000 / Number($<HTMLInputElement>("speed").value),
      );
    }
  };
  void loop();
};
$("select").onclick = () => choosePlacement(null);
$("palette").onkeydown = (event) => {
  if (event.key === "Escape") {
    choosePlacement(null);
  }
};
function completeMilestone(milestone: Milestone) {
  const index = lesson.steps.findIndex((step) => step.milestone === milestone);
  if (index < 0) {
    return;
  }

  const key = lesson.id + ":step:" + index;
  // A learner can undo an automatic check. Do not override that choice.
  if (load(key) === "false") {
    return;
  }
  const checkbox = $<HTMLInputElement>("lessonStep" + index);
  checkbox.checked = true;
  save(key, "true");
}

/** The class palette represents classes that were actually loaded, not lesson-specific rules. */
function renderPalette(classNames: string[]) {
  $("palette").replaceChildren(
    ...classNames.map((kind) => {
      const b = document.createElement("button");
      b.className = "class-button";
      b.dataset.kind = kind;
      b.setAttribute("aria-pressed", "false");
      b.textContent = "↳  " + kind + "  +";
      b.onclick = () => {
        selected = null;
        choosePlacement(kind);
        drawWorld(canvas, state, selected);
        updateInspector();
      };
      return b;
    }),
  );
}

function renderLesson(next: Lesson) {
  resetRuntimeIssues();
  shutdown();
  state = undefined;
  activeCode = "";
  selected = null;
  lastInspected = null;
  actorMethods = {};
  drawWorld(canvas, undefined, null);
  updateInspector();
  stopRecording();
  lesson = next;
  $("saveWorld").hidden = !lesson.saveWorld;
  $("soundsPanel").hidden = !lesson.sounds;
  $("steering").hidden = !lesson.steering;
  save("lesson", lesson.id);
  setCodeStatus("");
  $("lessonTabs").replaceChildren(
    ...lessons.map((l) => {
      const button = document.createElement("button");
      button.className = "lesson-tab" + (l.id === lesson.id ? " active" : "");
      button.textContent = l.number + "  " + l.title;
      button.onclick = () => renderLesson(l);
      return button;
    }),
  );
  $("lessonTitle").textContent = lesson.title;
  $("subtitle").textContent = lesson.subtitle;
  $("worldName").textContent = lesson.world;
  $("worldClass").textContent = "↳ " + lesson.world;
  $("steps").replaceChildren(
    ...lesson.steps.map((step, index) => {
      const item = document.createElement("article");
      item.className = "step";
      const label = document.createElement("label");
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.id = "lessonStep" + index;
      checkbox.checked = load(lesson.id + ":step:" + index) === "true";
      checkbox.onchange = () => {
        save(lesson.id + ":step:" + index, String(checkbox.checked));
      };
      const title = document.createElement("strong");
      title.textContent = index + 1 + ". " + step.title;
      label.append(checkbox, title);
      const p = document.createElement("p");
      p.textContent = step.detail;
      item.append(label, p);
      if (step.snippet) {
        const example = document.createElement("div");
        example.className = "step-example";
        const copy = document.createElement("button");
        copy.className = "snippet-copy";
        copy.textContent = "Copy";
        copy.setAttribute("aria-label", "Copy code example: " + step.title);
        copy.onclick = () => void copyText(step.snippet!, copy);
        const pre = document.createElement("pre");
        pre.textContent = step.snippet;
        example.append(copy, pre);
        item.append(example);
      }
      return item;
    }),
  );
  renderPalette([]);
  const initial = load(lesson.id + ":source") ?? lesson.source;
  editor?.destroy();
  $("editor").replaceChildren();
  editor = new EditorView({
    doc: initial,
    extensions: [
      basicSetup,
      javascript({ typescript: true }),
      EditorView.lineWrapping,
      EditorView.updateListener.of((update) => {
        if (update.docChanged) {
          setCodeStatus("");
          const ok = save(lesson.id + ":source", update.state.doc.toString());
          $("saveState").textContent = ok
            ? "Saved locally · not applied"
            : "Storage unavailable · export a copy";
        }
      }),
    ],
    parent: $("editor"),
  });
  $("saveState").textContent = "Saved on this device";
  void resetWorld(initial, false);
}
installClipboardDialog();
installSounds();
$<HTMLButtonElement>("copyCode").onclick = () =>
  void copyText(editor!.state.doc.toString(), $<HTMLButtonElement>("copyCode"));
$("restore").onclick = () => {
  if (!confirm("Restore the original example code for this lesson?")) {
    return;
  }
  editor!.dispatch({
    changes: { from: 0, to: editor!.state.doc.length, insert: lesson.source },
  });
  void resetWorld(lesson.source, true);
};
$("export").onclick = () => {
  const data = {
    format: 1,
    sounds: exportSounds(),
    name: "Greenstep project",
    lessons: Object.fromEntries(
      lessons.map((l) => [l.id, load(l.id + ":source") ?? l.source]),
    ),
  };
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = "greenstep-project.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
$<HTMLInputElement>("import").onchange = async (event) => {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) {
    return;
  }
  try {
    if (file.size > 5 * 1024 * 1024) {
      throw new Error("Project must be smaller than 5 MB.");
    }
    const data = JSON.parse(await file.text());
    if (
      data.format !== 1 ||
      typeof data.lessons !== "object" ||
      !data.lessons
    ) {
      throw new Error("Not a Greenstep project.");
    }
    const included = lessons.filter((lesson) =>
      Object.hasOwn(data.lessons, lesson.id),
    );
    if (
      included.length === 0 ||
      included.some((lesson) => typeof data.lessons[lesson.id] !== "string")
    ) {
      throw new Error("Project does not contain valid lesson code.");
    }
    if (!confirm("Replace your saved lesson code with this project?")) {
      return;
    }
    importSounds(data.sounds);
    for (const l of included) {
      save(l.id + ":source", data.lessons[l.id]);
    }
    renderLesson(lesson);
  } catch (error) {
    status(error instanceof Error ? error.message : String(error), true);
  } finally {
    input.value = "";
  }
};
renderLesson(lesson);
if ("serviceWorker" in navigator && import.meta.env.PROD) {
  navigator.serviceWorker
    .register("./sw.js")
    .then(() => navigator.serviceWorker.ready)
    .then(() => {
      $("offline").textContent = "Ready offline · no account";
    })
    .catch(() => {
      $("offline").textContent = "Local workspace · offline cache unavailable";
    });
}
