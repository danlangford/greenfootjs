/** The site layout, not part of the simulation runtime. */
export const appMarkup = `
<header class="masthead">
  <div class="brand"><img src="./icon.svg" alt="" width="40" height="40"><div><strong>Greenstep<span> / lab</span></strong><small>Make code move.</small></div></div>
  <div class="status-pill" id="offline">Local workspace · no account</div>
</header>
<nav class="lesson-tabs" aria-label="Lessons" id="lessonTabs"></nav>
<main class="layout">
  <aside class="lesson-panel panel"><div class="eyebrow">THE LESSON</div><h1 id="lessonTitle"></h1><p class="subtitle" id="subtitle"></p><p class="small progress-note">Some boxes check themselves as you explore. You can always check or uncheck them.</p><div id="steps"></div></aside>
  <section class="stage">
    <div class="panel world-panel">
      <div class="panel-heading"><div><div class="eyebrow">YOUR WORLD</div><strong id="worldName"></strong></div><span class="small" id="worldInfo"></span></div>
      <div class="world-area"><canvas id="world" width="600" height="400" tabindex="0" role="img" aria-label="Greenstep simulation world"></canvas><span id="hint" class="canvas-hint"></span></div>
      <div class="world-controls"><button id="act" class="primary">▶ Act</button><button id="run" class="primary">▷ Run</button><button id="reset">↻ Reset world</button><button id="saveWorld" hidden>Save world</button><label class="speed">Speed <input type="range" id="speed" min="1" max="30" value="6" aria-label="Simulation speed"></label></div>
      <div id="steering" class="steering" hidden><p id="steerHelp">Press and hold to steer. Same as <code>Greenfoot.isKeyDown("left")</code> or <code>Greenfoot.isKeyDown("right")</code>.</p><div class="steer-buttons"><button id="steerLeft" aria-describedby="steerHelp">← Left</button><button id="steerRight" aria-describedby="steerHelp">Right →</button><button id="fire" aria-describedby="steerHelp" hidden>Fire (Space)</button></div></div><p id="message" class="message" aria-live="polite">Choose an actor to begin.</p><div id="runtimeIssue" class="runtime-issue" hidden><p id="runtimeIssueText" role="alert"></p><button id="clearRuntimeIssue">Dismiss</button></div>
    </div>
    <div class="panel editor-panel">
      <div class="panel-heading editor-heading"><div><div class="eyebrow">SOURCE CODE</div><strong>scenario.ts</strong></div><span class="small" id="saveState">Saved on this device</span><button id="copyCode" aria-describedby="copyStatus">Copy code</button><button id="formatCode" aria-describedby="codeStatus">Format code</button><button id="restore">Restore example</button><button class="primary" id="apply">Apply code</button></div>
      <p id="codeStatus" class="code-status" aria-live="polite"></p><div id="editor"></div><p id="copyStatus" class="copy-status" aria-live="polite"></p><p class="editor-note">TypeScript uses <code>this.move(5)</code> for methods of the current actor. Format code tidies indentation without running anything. Apply code formats, checks TypeScript types locally and creates a new world only if the code is valid.</p>
      <details><summary>Supported actor and world methods</summary><p><code>act(), move(n), turn(n), getX(), getY(), getRotation(), setRotation(n), setLocation(x,y), isAtEdge(), getWorld(), isTouching(Class), removeTouching(Class), getOneIntersectingObject(Class), getOneObjectAtOffset(x,y,Class), setCollisionRadius(n), setText(text)</code></p><p><code>World.addObject(actor,x,y), removeObject(actor), getObjects(Class), getObjectsAt(x,y,Class), getWidth(), getHeight(), getCellSize()</code><br><code>Greenfoot.isKeyDown(key), Greenfoot.getRandomNumber(max), Greenfoot.playSound(name)</code></p></details>
    </div>
  </section>
  <aside class="class-panel">
    <div class="panel" id="palettePanel"><div class="eyebrow">CLASS PALETTE</div><div class="tree"><b>World</b><span id="worldClass"></span><b>Actor</b></div><div id="palette"></div><button id="select" class="selection-button" aria-pressed="false">Select / inspect</button><p class="small" id="activeTool" aria-live="polite"></p><p class="small">Choose a class, then click or tap the world as many times as you like. Choose another class or Select / inspect to switch tools. New Actor subclasses appear here after Apply code.</p></div>
    <div class="panel inspect-panel"><div class="eyebrow">OBJECT INSPECTOR</div><div id="inspector"><p class="small">Select an actor in the world to see its state and invoke a method.</p></div></div>
    <div class="panel" id="soundsPanel" hidden><div class="eyebrow">SOUNDS</div>
    <p class="small">Built-in eat sound and your own short recordings. Recording begins only when you click Record.</p>
    <label class="small">Saved sounds <select id="soundChoice"></select></label><button id="playSound">Preview</button><button id="deleteSound">Delete recording</button>
    <button id="recordSound">Record</button><button id="stopRecording" disabled>Stop recording</button>
    <div id="trimSound" hidden>
      <canvas id="recordingWaveform" class="recording-waveform" width="480" height="132" role="img" aria-label="Recording waveform"></canvas><p class="small">The shaded area is what you will save. Adjust the start and end below.</p>
      <label class="small">Start (seconds) <input id="trimStart" type="number" min="0" step="0.05" value="0"></label>
      <label class="small">End (seconds) <input id="trimEnd" type="number" min="0" step="0.05"></label>
      <button id="previewRecording">Preview trim</button>
      <label class="small">Name <input id="soundName" maxlength="40" value="crunch"></label>
      <button id="saveSound">Save recording</button>
    </div><p id="soundStatus" class="small" aria-live="polite"></p></div>
    <div class="panel workspace-panel"><div class="eyebrow">YOUR WORKSPACE</div><p class="small">Code and progress stay in this browser. No accounts, no server.</p><button id="export">Export project (.json)</button><label class="import-label">Import project<input id="import" type="file" accept=".json,application/json"></label></div>
  </aside>
</main>
<dialog id="copyDialog" aria-labelledby="copyDialogTitle"><div class="panel-heading"><strong id="copyDialogTitle">Copy source code</strong><button id="closeCopyDialog" aria-label="Close copy dialog">Close</button></div><p>Clipboard access is unavailable. Select this text, then use your device’s Copy command.</p><textarea id="manualCopy" aria-label="Source code to copy" readonly spellcheck="false"></textarea><button id="selectCopyText">Select all</button></dialog>
<footer>Greenstep · unofficial TypeScript reimagining inspired by <a href="https://www.greenfoot.org" target="_blank" rel="noreferrer">Greenfoot</a> · <span>v0.1</span></footer>
`;
