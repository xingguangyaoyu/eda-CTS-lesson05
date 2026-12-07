import {mountInteractive} from './engine.mjs';
import {copy,questions} from './copy.mjs';
import {buildTree,demo,distance,analysis,presets,connectStep} from './model.mjs';
import {renderScene,readout,worldAt} from './stage.mjs';
import {renderQuiz} from './quiz-stage.mjs';
import {mountLab} from './lab.mjs';
import {mountPractice} from './practice.mjs';

const $ = id => document.getElementById(id);
const languageKey = (new URLSearchParams(location.search).get('qa') === '1' ? 'qa:' : '') + 'lesson-lang:cts-lesson05';
let lang = 'zh';
try { if (localStorage.getItem(languageKey)==='en') lang = 'en'; } catch {}
let api, player;
const t = () => copy[lang];
const lab = mountLab(() => player.pauseForPractice());
const practice = mountPractice(() => player.pauseForPractice());
const sceneQuestion = {problem:0,median:0,mean:1,recurse:1,measure:2,scope:2};
const picks = [null,null,null];
const position = p => `(${p.x},${p.y})`;
let quizIndex = 0;

function switchMode(kind, selected) {
  if (!api.state.trial) api.beginTrial(api.sceneAt(api.state.time),selected);
  api.state.exercise = false;
  const trial = api.state.trial;
  if (trial.kind !== kind || (selected && selected !== trial.selected)) {
    api.editTrial(draft => {
      if (kind !== draft.kind) { draft.kind = kind; draft.connected = []; draft.layer = 1; draft.wrong = null; }
      if (selected) draft.selected = selected;
    },{record:false});
  } else api.render();
}

function moveSink(id,next,record) {
  const trial = api.state.trial;
  const current = trial.sinks.find(p => p.id === id);
  if (current.x === next.x && current.y === next.y && !trial.blocked) return false;
  if (trial.sinks.some(p => p.id !== id && p.x === next.x && p.y === next.y)) {
    if (!trial.blocked) api.editTrial(draft => {draft.blocked = true;},{record:false});
    return false;
  }
  const changed = current.x !== next.x || current.y !== next.y;
  api.editTrial(draft => {
    const p = draft.sinks.find(p => p.id === id);
    Object.assign(p,next);
    draft.blocked = false;
  },{record:record && changed});
  return changed;
}

function connectTarget(id) {
  const trial = api.state.trial;
  if (trial.connected.includes(id)) return;
  const step = connectStep(buildTree(trial.sinks,trial.axis),trial);
  if (!step.parent) return;
  if (step.parent.children.some(node=>node.id===id)) {
    api.editTrial(draft => { draft.connected.push(id); draft.wrong = null; });
  } else {
    api.editTrial(draft => { draft.wrong = id; },{record:false});
  }
}

function wireStage() {
  const stage = $('stage');
  let drag = null;
  const bounded = (x,limit) => Math.max(1,Math.min(limit,x));
  stage.addEventListener('pointerdown',event => {
    const id = event.target.closest('[data-cell]')?.dataset.cell;
    if (!id || event.button !== 0 || drag) return;
    event.preventDefault();
    if (api.state.trial?.kind === 'connect') { connectTarget(id); return; }
    switchMode('drag',id);
    drag = {pointer:event.pointerId,id,x:event.clientX,y:event.clientY,changed:false};
    stage.setPointerCapture(drag.pointer);
    stage.querySelector(`[data-cell="${id}"]`)?.focus({preventScroll:true});
  });
  stage.addEventListener('pointermove',event => {
    if (!drag || event.pointerId !== drag.pointer || api.state.trial?.kind !== 'drag') return;
    if (!drag.changed && Math.hypot(event.clientX-drag.x,event.clientY-drag.y)<4) return;
    const moved = moveSink(drag.id,worldAt(stage,event.clientX,event.clientY),!drag.changed);
    drag.changed ||= moved;
  });
  for (const name of ['pointerup','pointercancel','lostpointercapture']) {
    stage.addEventListener(name,event => {
      if (drag?.pointer === event.pointerId) drag = null;
    });
  }
  stage.addEventListener('keydown',event => {
    const id = event.target.closest('[data-cell]')?.dataset.cell;
    if (!id) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (api.state.trial?.kind === 'connect') connectTarget(id);
      else switchMode('drag',id);
      return;
    }
    const offsets = {ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]};
    const delta = offsets[event.key];
    if (!delta || api.state.trial?.kind === 'connect') return;
    event.preventDefault();
    switchMode('drag',id);
    const point = api.state.trial.sinks.find(p => p.id === id);
    moveSink(id,{x:Math.max(0,Math.min(16,point.x+delta[0])),y:bounded(point.y+delta[1],9)},true);
  });
}

function trialReadout(trial) {
  const tree = buildTree(trial.sinks,trial.axis);
  const [a,b] = tree.children;
  const members = n => n.points.map(p => p.id).join(', ');
  const group = `<p class="formula">G₁ ${position(a)} · ${members(a)}<br>G₂ ${position(b)} · ${members(b)}</p>`;
  if (trial.kind === 'connect') {
    const {phase}=connectStep(tree,trial);
    const message = trial.wrong ? (phase==='root'?'connectWrong':'connectOtherGroup') :
      {root:trial.connected.length?'connectOne':'connectSelect',wait:'connectWait',leaves:'connectLeaves',done:'connectComplete'}[phase];
    return group + `<p data-connect-count="${trial.connected.length}">${t()[message]}</p>`;
  }
  const stats = analysis(tree);
  const selected = stats.leaves.find(p => p.id === trial.selected);
  const short = stats.leaves.find(p=>p.total===stats.shortest);
  const long = stats.leaves.findLast(p=>p.total===stats.longest);
  const path = leaf => `${leaf.id} · ${leaf.legs.map(l=>l.length).join(' + ')} = ${leaf.total}`;
  const insight = a.points.length!==b.points.length ? t().unequalLeg :
    short.legs[0].length===long.legs[0].length && stats.spread ? t().sharedLeg : '';
  return `<p class="formula">${t().split} · ${trial.axis} = ${tree.cut}</p>` + group +
    `<p>${t().top} · ${distance(tree,a)} / ${distance(tree,b)}</p>
      <div class="path-compare"><p data-extreme="min"><b>${t().shortest}</b> ${path(short)}</p>
        <p data-extreme="max"><b>${t().longest}</b> ${path(long)}</p></div>
      ${selected && selected!==short && selected!==long ? `<p data-selected="${selected.id}">${t().path} ${path(selected)}</p>` : ''}
      <p>${t().spread} · ${stats.longest} − ${stats.shortest} = ${stats.spread}</p>
      ${insight ? `<p>${insight}</p>` : ''}
      ${new Set(trial.sinks.map(p=>p[trial.axis])).size<trial.sinks.length ?
        `<p data-axis-tie>${t().tieNote.replace('{axis}',trial.axis).replace('{other}',trial.axis==='x'?'y':'x')}</p>` : ''}
      ${trial.blocked ? `<p class="trial-warning">${t().occupied}</p>` : ''}`;
}

function paintQuiz() {
  const panel = $('quiz-panel');
  panel.hidden = !api?.state.exercise;
  if (panel.hidden) return;
  const card = questions[quizIndex], [prompt,options,explanation] = card[lang], pick = picks[quizIndex];
  panel.innerHTML = `<div class="quiz-switch button-row" role="group" aria-label="${t().questions}">
    ${questions.map((_,i) => `<button type="button" data-quiz-index="${i}" aria-pressed="${i===quizIndex}">${i+1}</button>`).join('')}
    <button type="button" data-quiz-close>${t().closeQuiz}</button></div>
    <h4>${prompt}</h4><div class="quiz-picks button-row">
    ${options.map((value,i) => `<button type="button" data-pick="${i}" aria-pressed="${i===pick}"
      data-answer="${i!==pick?'':i===card.answer?'correct':'wrong'}">${value}</button>`).join('')}</div>
    <p role="status">${pick === null ? '' : `${pick===card.answer ? t().correct : t().retry} ${explanation}`}</p>`;
}

function wire(controller) {
  api = controller;
  wireStage();
  $('try-drag').onclick = () => switchMode('drag');
  $('try-connect').onclick = () => switchMode('connect');
  $('next-branch').onclick = () => api.editTrial(draft=>{draft.layer=2;draft.wrong=null;});
  $('preset-tools').onclick = event => {
    const preset=event.target.closest('[data-preset]')?.dataset.preset;
    if(!preset || !api.state.trial) return;
    api.editTrial(draft=>Object.assign(draft,{preset,sinks:structuredClone(presets[preset]),axis:'x',
      kind:'drag',selected:'A',connected:[],layer:1,wrong:null,blocked:false}));
  };
  for (const axis of ['x','y']) {
    $('axis-'+axis).onclick = () => {
      if (axis !== api.state.trial.axis) api.editTrial(draft => {
        draft.axis = axis; draft.connected = []; draft.layer = 1; draft.wrong = null;
      });
    };
  }
  $('open-quiz').onclick = () => {
    if (!api.state.exercise) {
      api.holdQ();
      api.pause();
      quizIndex = sceneQuestion[api.sceneAt(api.state.time).key];
    }
    api.state.exercise = !api.state.exercise;
    api.render();
    if (api.state.exercise) $('quiz-panel').querySelector('[data-pick]')?.focus();
  };
  $('quiz-panel').addEventListener('click',event => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.hasAttribute('data-quiz-close')) {
      api.state.exercise = false;
      api.render();
      $('open-quiz').focus();
      return;
    }
    const key = button.hasAttribute('data-quiz-index') ? 'quizIndex' : 'pick';
    if (key === 'quizIndex') quizIndex = Number(button.dataset.quizIndex);
    else picks[quizIndex] = Number(button.dataset.pick);
    paintQuiz();
    api.render();
    $('quiz-panel').querySelector(`[data-${key==='quizIndex'?'quiz-index':'pick'}][aria-pressed="true"]`)?.focus();
  });
}

function applyI18n(data) {
  lang = data.lang;
  document.title = `${data.title} · CTS Lesson 05`;
  document.querySelectorAll('[data-copy]').forEach(node => { node.textContent = t()[node.dataset.copy]; });
  for (const [id,key] of Object.entries({nav:'nav',lecture:'watch',chapters:'chapters',stage:'stage',
    'stage-tools':'tools','lab-stage':'labStage',seek:'seek',speed:'speed'})) $(id).setAttribute('aria-label',t()[key]);
  $('axis-x').textContent = t().axisX;
  $('axis-y').textContent = t().axisY;
  lab.update(lang);
  practice.update(lang);
  paintQuiz();
}

let lastScene, lastReadout, quizWasOpen = false;
const data = (await import(`./data-${lang}.mjs?v=mmm-3.1`)).default;
player = mountInteractive({
  data, lang, audioUrl:`media/${lang}.m4a?v=${data.audioSha256.slice(0,10)}`,
  adapter:{
    renderScene:(scene,time,state,data) => state.exercise ? renderQuiz(quizIndex,picks[quizIndex]!==null,data.lang) :
      renderScene(scene,time,state,data),
    applyI18n, wire,
    trialBaseline: () => ({sinks:structuredClone(demo.sinks),preset:'base',axis:demo.firstAxis,
      kind:'drag',selected:'A',layer:1,connected:[],wrong:null,blocked:false}),
    reportTrial: () => '',
    syncBench(state,scene,data) {
      const trial = state.trial;
      if (lastScene !== scene.title) $('scene-title').textContent = lastScene = scene.title;
      const panel = trial ? trialReadout(trial) : readout(scene,state.time,data.lang);
      if (lastReadout !== panel) $('readout-content').innerHTML = lastReadout = panel;
      $('readout-content').hidden = !!state.exercise;
      $('readout-title').hidden = !!state.exercise;
      $('trial-controls').hidden = !trial || !!state.exercise;
      $('return').hidden = !trial;
      $('try-drag').setAttribute('aria-pressed',String(trial?.kind==='drag'));
      $('try-connect').setAttribute('aria-pressed',String(trial?.kind==='connect'));
      $('open-quiz').setAttribute('aria-pressed',String(!!state.exercise));
      const connect = trial?.kind==='connect';
      const phase = connect ? connectStep(buildTree(trial.sinks,trial.axis),trial).phase : '';
      $('next-branch').hidden = phase!=='wait';
      $('preset-tools').hidden = !!connect;
      const overlay = $('stage').querySelector('[data-animation="tie"], [data-animation="axis-example"], [data-animation="timing"]');
      const hint = state.exercise ? 'quizHelp' : trial ? (connect?{
        root:'connecting',wait:'connectWait',leaves:'connectLeaves',done:'connectComplete'
      }[phase]:'dragging') : overlay || !$('stage').querySelector('[data-cell]') ? 'diagramHint' : 'ready';
      if ($('stage-instruction').textContent!==t()[hint]) $('stage-instruction').textContent=t()[hint];
      for(const b of $('preset-tools').querySelectorAll('[data-preset]')) {
        b.setAttribute('aria-pressed',String(trial?.preset===b.dataset.preset));
      }
      for (const axis of ['x','y']) $('axis-'+axis).setAttribute('aria-pressed',String(trial?.axis===axis));
      if (!!state.exercise !== quizWasOpen) {
        quizWasOpen = !!state.exercise;
        paintQuiz();
      }
    }
  }
});
document.querySelectorAll('nav a[href="#lab"], nav a[href="#practice"]').forEach(
  link=>link.addEventListener('click',() => player.pauseForPractice()));
$('readout-content').addEventListener('click',event => {
  if (event.target.closest('a[href="#lab"]')) player.pauseForPractice();
});
