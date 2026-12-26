import './style.css';
import { basicSetup, EditorView } from 'codemirror';
import { javascript } from '@codemirror/lang-javascript';
import ts from 'typescript';
import { lessons } from './lessons.ts';
import type { Lesson } from './lessons.ts';
import type { ActorState, WorldState } from './runtime.ts';
import type { Request, Response } from './simulation.worker.ts';
import { drawWorld, hitTest } from './render.ts';

const app = document.querySelector<HTMLDivElement>('#app')!;
app.innerHTML = `
<header class="masthead">
  <div class="brand"><img src="./icon.svg" alt="" width="40" height="40"><div><strong>GreenfootJS<span> / lab</span></strong><small>Make code move.</small></div></div>
  <div class="status-pill" id="offline">Local workspace · no account</div>
</header>
<nav class="lesson-tabs" aria-label="Lessons" id="lessonTabs"></nav>
<main class="layout">
  <aside class="lesson-panel panel"><div class="eyebrow">THE LESSON</div><h1 id="lessonTitle"></h1><p class="subtitle" id="subtitle"></p><div id="steps"></div></aside>
  <section class="stage">
    <div class="panel world-panel">
      <div class="panel-heading"><div><div class="eyebrow">YOUR WORLD</div><strong id="worldName"></strong></div><span class="small" id="worldInfo"></span></div>
      <div class="world-area"><canvas id="world" width="600" height="400" tabindex="0" role="img" aria-label="Greenfoot simulation world"></canvas><span id="hint" class="canvas-hint"></span></div>
      <div class="world-controls"><button id="act" class="primary">▶ Act</button><button id="run" class="primary">▷ Run</button><button id="reset">↻ Reset world</button><label class="speed">Speed <input type="range" id="speed" min="1" max="30" value="6" aria-label="Simulation speed"></label></div>
      <p id="message" class="message" aria-live="polite">Choose an actor to begin.</p>
    </div>
    <div class="panel editor-panel">
      <div class="panel-heading editor-heading"><div><div class="eyebrow">SOURCE CODE</div><strong>scenario.ts</strong></div><span class="small" id="saveState">Saved on this device</span><button id="copyCode" aria-describedby="copyStatus">Copy code</button><button id="restore">Restore example</button><button class="primary" id="apply">Apply code</button></div>
      <div id="editor"></div><p id="copyStatus" class="copy-status" aria-live="polite"></p><p class="editor-note">TypeScript uses <code>this.move(5)</code> for methods of the current actor. Apply code compiles locally and creates a new world.</p>
      <details><summary>Supported actor and world methods</summary><p><code>act(), move(n), turn(n), getX(), getY(), getRotation(), setRotation(n), setLocation(x,y), isAtEdge(), getWorld(), isTouching(Class), removeTouching(Class), getOneIntersectingObject(Class)</code></p><p><code>World.addObject(actor,x,y), removeObject(actor), getObjects(Class), getObjectsAt(x,y,Class), getWidth(), getHeight(), getCellSize()</code><br><code>Greenfoot.isKeyDown(key), Greenfoot.getRandomNumber(max)</code></p></details>
    </div>
  </section>
  <aside class="class-panel">
    <div class="panel"><div class="eyebrow">CLASS PALETTE</div><div class="tree"><b>World</b><span id="worldClass"></span><b>Actor</b></div><div id="palette"></div><button id="select" class="selection-button">Select / inspect</button><p class="small">Choose a class, then click the world to create an object. Hold Shift to keep placing.</p></div>
    <div class="panel inspect-panel"><div class="eyebrow">OBJECT INSPECTOR</div><div id="inspector"><p class="small">Select an actor in the world to see its state and invoke a method.</p></div></div>
    <div class="panel workspace-panel"><div class="eyebrow">YOUR WORKSPACE</div><p class="small">Codes and progress stay in this browser. No accounts, no server.</p><button id="export">Export project (.json)</button><label class="import-label">Import project<input id="import" type="file" accept=".json,application/json"></label></div>
  </aside>
</main>
<dialog id="copyDialog" aria-labelledby="copyDialogTitle"><div class="panel-heading"><strong id="copyDialogTitle">Copy source code</strong><button id="closeCopyDialog" aria-label="Close copy dialog">Close</button></div><p>Clipboard access is unavailable. Select this text, then use your device’s Copy command.</p><textarea id="manualCopy" aria-label="Source code to copy" readonly spellcheck="false"></textarea><button id="selectCopyText">Select all</button></dialog>
<footer>Independent TypeScript reimagining · inspired by <a href="https://www.greenfoot.org" target="_blank" rel="noreferrer">Greenfoot</a> · <span>v0.1</span></footer>
`;
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id)! as T;
const canvas = $<HTMLCanvasElement>('world');
const message = $('message'), inspector = $('inspector');
const prefix = 'greenfootjs:v1:';
const load = (key: string): string | null => { try {return localStorage.getItem(prefix+key);} catch {return null;} };
const save = (key: string, val: string): boolean => {try{localStorage.setItem(prefix+key,val);return true;}catch{return false;}};
let lesson: Lesson = lessons.find(l => l.id === load('lesson')) ?? lessons[0];
let editor: EditorView | undefined, selected: number | null = null, placing: string | null = null;
let state: WorldState | undefined, worker: Worker | undefined, activeCode = '', running = false, inFlight = false, generation = 0, serial = 0;
let timer: ReturnType<typeof setTimeout> | undefined;
let queuedSteps = 0;
let copyStatusTimer: ReturnType<typeof setTimeout> | undefined;
const pending = new Map<number,{resolve:(v:Response)=>void,reject:(error:Error)=>void,timer:ReturnType<typeof setTimeout>}>();
function status(text: string, error = false) {message.textContent=text;message.classList.toggle('error',error);}
function stop() { running=false; if(timer) clearTimeout(timer); $('run').textContent='▷ Run'; }
function shutdown() {
  stop(); queuedSteps=0; generation++; worker?.terminate(); worker=undefined; inFlight=false;
  for(const p of pending.values()) {clearTimeout(p.timer);p.reject(new Error('The simulation was reset.'));}
  pending.clear();
}
function command(cmd: Omit<Request, 'requestId'> & Record<string,unknown>): Promise<Response> {
  if(!worker) return Promise.reject(new Error('Apply code to start a simulation.'));
  const requestId=++serial;
  return new Promise((resolve,reject)=>{
    const timeout=setTimeout(()=>{
      pending.delete(requestId);
      shutdown();
      status('Code stopped responding. Review your act method and Apply code again.',true);
      reject(new Error('The simulation timed out.'));
    },1600);
    pending.set(requestId,{resolve,reject,timer:timeout}); worker!.postMessage({...cmd,requestId});
  });
}
function createWorker() {
  worker=new Worker(new URL('./simulation.worker.ts',import.meta.url),{type:'module'});
  worker.onmessage=(event:MessageEvent<Response>)=>{
    const response=event.data; const p=pending.get(response.requestId);
    if(!p) return;
    pending.delete(response.requestId); clearTimeout(p.timer);
    if(response.error) p.reject(new Error(response.error)); else p.resolve(response);
  };
  worker.onerror=()=>{shutdown();status('The simulation could not run. Check your code and apply it again.',true);};
}
function updateWorld(newState: WorldState) {
  state=newState;
  if(selected!==null&&!state.actors.some(a=>a.id===selected)) selected=null;
  drawWorld(canvas,state,selected);
  $('worldInfo').textContent=state.width+' × '+state.height+' · '+state.actors.length+' objects';
  $('hint').hidden=state.actors.length>0;
  updateInspector();
}
async function doCommand(cmd: Omit<Request,'requestId'> & Record<string,unknown>, success?: string) {
  if(inFlight) return; inFlight=true; const g=generation;
  try {
    const reply=await command(cmd); if(g!==generation)return;
    if(reply.state) updateWorld(reply.state);
    if(success)status(reply.result!==undefined?success+' → '+reply.result:success);
  } catch(error) { if(g===generation){stop();queuedSteps=0;status(error instanceof Error?error.message:String(error),true);} }
  finally {if(g===generation){inFlight=false;flushActQueue();}}
}
// A tap is one turn, even if the previous worker request has not replied yet.
function flushActQueue() {
  if(!inFlight && queuedSteps>0 && worker && state) {
    queuedSteps--;
    void doCommand({type:"tick"},"One Act completed.");
  }
}
function enqueueAct() {
  stop();
  if(!worker || !state) return;
  queuedSteps++;
  flushActQueue();
}
function choosePlacement(kind: string | null) {
  placing=kind;
  $('palette').querySelectorAll('button').forEach(b=>b.classList.toggle('chosen',b.dataset.kind===kind));
  $('select').classList.toggle('chosen',kind===null);
  canvas.classList.toggle('placing',kind!==null);
  $('hint').textContent=kind?'Click here to place '+kind:'Choose an actor in the class palette';
}
function selectActor(actor: ActorState|undefined) {
  selected=actor?.id??null; choosePlacement(null); drawWorld(canvas,state,selected); updateInspector();
}
let lastInspected: number | null = null;
function updateInspector() {
  const actor=state?.actors.find(a=>a.id===selected);
  if(!actor) {
    lastInspected=null; inspector.innerHTML='<p class="small">Select an actor in the world to see its state and invoke a method.</p>';return;
  }
  if(lastInspected!==actor.id||!$('method')){
    lastInspected=actor.id;
    inspector.innerHTML='<strong id="actorName"></strong><dl><dt>Location</dt><dd id="location"></dd><dt>Rotation</dt><dd id="rotation"></dd></dl><label class="small" for="method">Invoke a method</label><select id="method"></select><label id="argLabel" class="small">Argument <input id="arg" type="number" value="1"></label><label id="arg2Label" class="small">Y <input id="arg2" type="number" value="1"></label><button id="invoke" class="invoke">Call method</button><button id="removeActor">Remove object</button>';
    const methods=['act','move','turn','getX','getY','getRotation','isAtEdge','setRotation','setLocation'];
    if(actor.kind==='Wombat')methods.push('turnLeft','canMove','eatLeaf','getLeavesEaten');
    const dropdown=$<HTMLSelectElement>('method');
    methods.forEach(m=>dropdown.add(new Option(m+'()',m)));
    function argsChanged(){const m=dropdown.value; $('argLabel').hidden=!['move','turn','setRotation','setLocation'].includes(m);$('arg2Label').hidden=m!=='setLocation';}
    dropdown.onchange=argsChanged;argsChanged();
    $('invoke').onclick=()=>{stop(); const method=dropdown.value; const args: number[]=[];
      if(!$('argLabel').hidden)args.push(Number($<HTMLInputElement>('arg').value));
      if(!$('arg2Label').hidden)args.push(Number($<HTMLInputElement>('arg2').value));
      void doCommand({type:'call',actorId:actor.id,method,args},method+'('+args.join(', ')+')');};
    $('removeActor').onclick=()=>{stop();void doCommand({type:'remove',actorId:actor.id},'Object removed.');};
  }
  $('actorName').textContent=actor.kind+' #'+actor.id;
  $('location').textContent=actor.x+', '+actor.y;
  $('rotation').textContent=actor.rotation+'°';
}
function coords(event: MouseEvent) {
  const rect=canvas.getBoundingClientRect();const s=state!;
  return {x:Math.min(s.width-1,Math.max(0,Math.floor((event.clientX-rect.left)/rect.width*s.width))),y:Math.min(s.height-1,Math.max(0,Math.floor((event.clientY-rect.top)/rect.height*s.height)))};
}
canvas.onclick=event=>{
  if(!state)return;const {x,y}=coords(event);canvas.focus();
  if(placing){const kind=placing;stop();void doCommand({type:'add',kind,x,y},kind+' created at ('+x+', '+y+').');if(!event.shiftKey)choosePlacement(null);}
  else {selectActor(hitTest(state,x,y));}
};
canvas.oncontextmenu=event=>{event.preventDefault();if(state){const{x,y}=coords(event);stop();selectActor(hitTest(state,x,y));}};
function keyboard(event: KeyboardEvent,down:boolean){
  const key=event.key;if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(key)||!worker)return;
  event.preventDefault();if(event.repeat&&down)return;void command({type:'key',key,down}).catch(()=>{});
}
canvas.onkeydown=e=>keyboard(e,true);canvas.onkeyup=e=>keyboard(e,false);
canvas.onblur=()=>{if(worker)void command({type:'clearKeys'}).catch(()=>{});};
window.addEventListener('blur',()=>{if(worker)void command({type:'clearKeys'}).catch(()=>{});});

function compile(code: string) {
  const result=ts.transpileModule(code,{reportDiagnostics:true,compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.None,isolatedModules:true}});
  const errors=result.diagnostics?.filter(d=>d.category===ts.DiagnosticCategory.Error)??[];
  if(errors.length){const e=errors[0];const line=e.file&&e.start!==undefined?e.file.getLineAndCharacterOfPosition(e.start).line+1:undefined;throw new Error((line?'Line '+line+': ':'')+ts.flattenDiagnosticMessageText(e.messageText,' '));}
  return result.outputText;
}
async function resetWorld(code: string, applied: boolean) {
  let js:string;try{js=compile(code);}catch(error){status(error instanceof Error?error.message:String(error),true);return;}
  shutdown();selected=null;lastInspected=null;state=undefined;drawWorld(canvas,undefined,null);updateInspector();
  createWorker();activeCode=code;
  const g=generation;inFlight=true;
  try {
    const result=await command({type:'init',code:js,worldName:lesson.world,classNames:lesson.classes});
    if(g!==generation)return;
    if(result.state)updateWorld(result.state);
    choosePlacement(lesson.classes[0]);
    status(applied?'Code applied. Create an actor to try it out.':'World reset. Choose a class and place an object.');
  }catch(error){if(g===generation)status(error instanceof Error?error.message:String(error),true);}
  finally{if(g===generation)inFlight=false;}
}
$('apply').onclick=()=>{stop();void resetWorld(editor!.state.doc.toString(),true);};
$('reset').onclick=()=>void resetWorld(activeCode,false);
$('act').onclick=enqueueAct;
$('run').onclick=()=>{
  if(running){stop();status('Paused.');return;}
  if(!worker||!state)return;running=true;$('run').textContent='Ⅱ Pause';canvas.focus();status('Running. Click Pause to inspect objects.');
  const g=generation;
  const loop=async()=>{if(!running||g!==generation)return;await doCommand({type:'tick'});if(running&&g===generation)timer=setTimeout(loop,1000/Number($<HTMLInputElement>('speed').value));};void loop();
};
$('select').onclick=()=>choosePlacement(null);
function renderLesson(next: Lesson) {
  lesson=next;save('lesson',lesson.id);stop();
  $('lessonTabs').replaceChildren(...lessons.map(l=>{const button=document.createElement('button');button.className='lesson-tab'+(l.id===lesson.id?' active':'');button.textContent=l.number+'  '+l.title;button.onclick=()=>renderLesson(l);return button;}));
  $('lessonTitle').textContent=lesson.title;$('subtitle').textContent=lesson.subtitle;$('worldName').textContent=lesson.world;$('worldClass').textContent='↳ '+lesson.world;
  $('steps').replaceChildren(...lesson.steps.map((step,index)=>{
    const item=document.createElement('article');item.className='step';const label=document.createElement('label');const checkbox=document.createElement('input');checkbox.type='checkbox';checkbox.checked=load(lesson.id+':step:'+index)==='true';checkbox.onchange=()=>{save(lesson.id+':step:'+index,String(checkbox.checked));};
    const title=document.createElement('strong');title.textContent=(index+1)+'. '+step.title;label.append(checkbox,title);const p=document.createElement('p');p.textContent=step.detail;item.append(label,p);
    if(step.snippet){
      const example=document.createElement('div');example.className='step-example';
      const copy=document.createElement('button');copy.className='snippet-copy';copy.textContent='Copy';copy.setAttribute('aria-label','Copy code example: '+step.title);
      copy.onclick=()=>void copyText(step.snippet!,copy);
      const pre=document.createElement('pre');pre.textContent=step.snippet;example.append(copy,pre);item.append(example);
    }return item;
  }));
  $('palette').replaceChildren(...lesson.classes.map(kind=>{const b=document.createElement('button');b.className='class-button';b.dataset.kind=kind;b.textContent='↳  '+kind+'  +';b.onclick=()=>{selected=null;choosePlacement(kind);drawWorld(canvas,state,selected);updateInspector();};return b;}));
  const initial=load(lesson.id+':source')??lesson.source;
  editor?.destroy();$('editor').replaceChildren();
  editor=new EditorView({
    doc:initial,extensions:[basicSetup,javascript({typescript:true}),EditorView.lineWrapping,EditorView.updateListener.of(update=>{
      if(update.docChanged){const ok=save(lesson.id+':source',update.state.doc.toString());$('saveState').textContent=ok?'Saved locally · not applied':'Storage unavailable · export a copy';}
    })],parent:$('editor'),
  });
  $('saveState').textContent='Saved on this device';
  void resetWorld(initial,false);
}
// Try the modern clipboard API first. If it is absent or rejected, use a
// selectable textarea fallback without replacing or modifying the editor.
function announceCopy(text: string) {
  const status=$('copyStatus');status.textContent=text;
  if(copyStatusTimer)clearTimeout(copyStatusTimer);
  copyStatusTimer=setTimeout(()=>{status.textContent='';},5000);
}
function legacyCopy(text: string): boolean {
  const area=document.createElement('textarea');area.value=text;area.readOnly=true;area.className='clipboard-helper';
  area.setAttribute('aria-hidden','true');area.tabIndex=-1;
  const previous=document.activeElement as HTMLElement|null;document.body.append(area);
  let copied=false;
  try{area.focus({preventScroll:true});area.select();area.setSelectionRange(0,text.length);copied=document.execCommand('copy');}catch{/* Use the manual dialog below. */}
  finally{area.remove();if(previous?.isConnected)previous.focus({preventScroll:true});}
  return copied;
}
function selectManualText() { const area=$<HTMLTextAreaElement>('manualCopy');area.focus({preventScroll:true});area.select();area.setSelectionRange(0,area.value.length); }
async function copyText(text: string, button: HTMLButtonElement) {
  let copied=false;
  try{if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(text);copied=true;}}catch{/* Clipboard permission can be denied even on HTTPS. */}
  if(!copied)copied=legacyCopy(text);
  if(copied){
    const original=button.dataset.label??button.textContent??'Copy code';
    button.dataset.label=original;button.textContent='Copied!';
    announceCopy('Code copied to clipboard.');
    setTimeout(()=>{if(button.isConnected)button.textContent=original;},1800);
  }else{
    const area=$<HTMLTextAreaElement>('manualCopy');area.value=text;
    const dialog=$<HTMLDialogElement>('copyDialog');
    if(!dialog.open)dialog.showModal();
    selectManualText();
    announceCopy('Copy the selected code using your device’s Copy command.');
  }
}
$<HTMLButtonElement>('copyCode').onclick=()=>void copyText(editor!.state.doc.toString(),$<HTMLButtonElement>('copyCode'));
$('closeCopyDialog').onclick=()=>$<HTMLDialogElement>('copyDialog').close();
$('selectCopyText').onclick=selectManualText;
$('restore').onclick=()=>{if(!confirm('Restore the original example code for this lesson?'))return;editor!.dispatch({changes:{from:0,to:editor!.state.doc.length,insert:lesson.source}});void resetWorld(lesson.source,true);};
$('export').onclick=()=>{
  const data={format:1,name:'GreenfootJS project',lessons:Object.fromEntries(lessons.map(l=>[l.id,load(l.id+':source')??l.source]))};
  const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='greenfootjs-project.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};
$<HTMLInputElement>('import').onchange=async event=>{
  const input=event.target as HTMLInputElement;const file=input.files?.[0];if(!file)return;
  try{if(file.size>1024*1024)throw new Error('Project must be smaller than 1 MB.');
    const data=JSON.parse(await file.text());if(data.format!==1||typeof data.lessons!=='object'||!data.lessons)throw new Error('Not a GreenfootJS project.');
    if(!lessons.every(l=>typeof data.lessons[l.id]==='string'))throw new Error('Project does not contain both lessons.');
    if(!confirm('Replace your saved lesson code with this project?'))return;
    for(const l of lessons)save(l.id+':source',data.lessons[l.id]);renderLesson(lesson);
  }catch(error){status(error instanceof Error?error.message:String(error),true);}finally{input.value='';}
};
renderLesson(lesson);
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready).then(()=>{$('offline').textContent='Ready offline · no account';}).catch(()=>{$('offline').textContent='Local workspace · offline cache unavailable';});
}
