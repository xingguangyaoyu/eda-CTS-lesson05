import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildTree,demo,lab,paths,analysis,evaluate,gates,gradeAudit,placement,versions,axes,
  diagnose,evaluateRepair,connectStep,presets} from './js/model.mjs';
import {renderScene,readout} from './js/stage.mjs';
import {renderQuiz} from './js/quiz-stage.mjs';
import {copy,questions} from './js/copy.mjs';
import {practiceQuestions} from './js/practice.mjs';
import zh from './js/data-zh.mjs';
import en from './js/data-en.mjs';

const base = analysis(buildTree(demo.sinks));
assert.deepEqual(base.leaves.map(p=>p.total),[9,9,12,12]);
const sinks = demo.sinks.map(p => p.id==='D' ? {...p,x:3,y:8}:p);
const dragged = analysis(buildTree(sinks));
assert.deepEqual(dragged.tree.children.map(n=>n.points.map(p=>p.id)),[['A','D'],['C','B']]);
assert.deepEqual(dragged.levels,[5,16]);
assert.equal(dragged.spread,1);
const odd = buildTree([{id:'A',x:0,y:0},{id:'B',x:2,y:0},{id:'C',x:10,y:0}]);
assert.deepEqual(paths(odd).map(p=>p.legs[0].length),[4,2,2]);
const tie = [{id:'B',x:2,y:5},{id:'A',x:2,y:5},{id:'C',x:2,y:6}];
assert.deepEqual(buildTree(tie).points.map(p=>p.id),['A','B','C']);
assert.deepEqual(buildTree(tie),buildTree([...tie].reverse()));
assert.deepEqual(buildTree(presets.tie).children.map(n=>n.points.map(p=>p.id)),[['A','C'],['B','D']]);
assert.deepEqual(paths(buildTree(presets.odd)).map(p=>p.legs[0].length),[4,2,2]);
const root=buildTree(demo.sinks);
const step = (layer,...connected)=>connectStep(root,{layer,connected});
assert.equal(step(1,'R0').phase,'root');
assert.equal(step(1,'R0','R1').phase,'wait');
assert.equal(step(2,'R0','R1').parent.id,'R0');
assert.equal(step(2,'R0','R1','A','B').parent.id,'R1');
assert.equal(step(2,'R0','R1','A','B','C','D').phase,'done');

const expected = {
  before:{x:[37,2.5,true,true],y:[36,4,true,false]},
  after:{x:[41,2,false,true],y:[36,3,true,true]}
};
const measured = Object.fromEntries(versions.map(v=>[v,Object.fromEntries(axes.map(a=>[a,evaluate(v,a)]))]));
const report = {};
for (const v of versions) {
  report[v] = {};
  for (const a of axes) {
    const m = measured[v][a];
    const rating = gates(m);
    assert.deepEqual([m.wire,m.spread,rating.wire,rating.spread],expected[v][a]);
    assert.equal(m.leaves.length,8);
    assert.equal(m.leaves.flatMap(p=>p.legs).length,24);
    assert.equal(m.leaves.every(p=>p.legs.reduce((s,e)=>s+e.length,0)===p.total),true);
    report[v][a] = {wire:m.wire,spread:m.spread,levels:m.levels,paths:m.leaves.map(p=>[p.id,p.total])};
  }
}
assert.deepEqual(placement('before').filter((p,i)=>p!==placement('after')[i]).map(p=>p.id),['P']);
const diagnosed = diagnose(measured.before.x,measured.after.x);
assert.deepEqual(diagnosed,{layer:3,increments:[1,-1,4],crossed:['Q'],before:[8,15,14],after:[9,14,18]});
const accepted = {before:'x',after:'y',beforeRejected:'y',afterRejected:'x',beforeMetric:'spread',
  beforeValue:'4',afterMetric:'wire',afterValue:'41',layer:'3',crossed:'Q',repairX:'8',repairY:'7',repairAxis:'x'};
assert.equal(gradeAudit(measured,accepted).key,'pass');
for (const [adjustment,key] of [
  [{after:'x'},'failWire'],[{before:'y'},'failSpread'],[{beforeRejected:'x'},'wrongRejected'],
  [{beforeMetric:'wire'},'wrongMetric'],[{afterValue:'3'},'wrongValue'],[{before:''},'missingAxis'],
  [{layer:'1'},'wrongLayer'],[{crossed:'P'},'wrongSink'],[{repairX:''},'repairMissing'],
  [{repairX:'6'},'repairRegion'],[{repairY:'7.5'},'repairRegion'],
  [{repairX:'9'},'repairFails'],[{repairX:'9',repairAxis:'y'},'repairFails']
]) assert.equal(gradeAudit(measured,{...accepted,...adjustment}).key,key);
assert.equal(gradeAudit({},accepted).key,'measure');
const feasibleRepairs=[];
for (let x=lab.repair.x[0];x<=lab.repair.x[1];x++) for(let y=lab.repair.y[0];y<=lab.repair.y[1];y++) {
  for (const a of axes) {
    const m=evaluateRepair(x,y,a);
    assert.equal(m.result.tree.points.filter(p=>p.id!=='P').length,7);
    assert.deepEqual(m.result.tree.points.filter(p=>p.id!=='P').sort((a,b)=>a.id.localeCompare(b.id)),lab.sinks.filter(p=>p.id!=='P'));
    if(m.result.wire<=38 && m.result.spread<=2.5)
      feasibleRepairs.push({x,y,axis:a,wire:m.result.wire,spread:m.result.spread,levels:m.result.levels});
  }
}
assert.equal(feasibleRepairs.length,11);
assert.ok(feasibleRepairs.some(r=>r.x===8&&r.y===7&&r.axis==='x'&&r.wire===36.75&&r.spread===2.25));
assert.equal(gradeAudit(measured,{...accepted,repairX:'7',repairY:'8',repairAxis:'y'}).key,'pass');

assert.deepEqual(Object.keys(copy.zh).sort(),Object.keys(copy.en).sort());
for (const match of fs.readFileSync(new URL('./index.html',import.meta.url),'utf8').matchAll(/data-copy="([^"]+)"/g))
  for (const lang of ['zh','en']) assert.equal(typeof copy[lang][match[1]],'string');
for (let i=0;i<questions.length;i++) {
  assert.match(renderQuiz(i,false,'zh'),/data-quiz-reveal="false"/);
  assert.match(renderQuiz(i,true,'en'),/data-quiz-reveal="true"/);
  assert.doesNotMatch(renderQuiz(i,true,'en'),/\p{Script=Han}/u);
}

const animation = [zh,en].map(data=>{
  let frames = 0;
  for (const scene of data.scenes) {
    for (let at=scene.start;at<scene.end;at+=.125) {
      const frame = renderScene(scene,at,{},data);
      assert.ok(!/NaN|Infinity|undefined/.test(frame+readout(scene,at,data.lang)));
      assert.equal(frame,renderScene(scene,at,{},data));
      frames++;
    }
  }
  const [opening,median,mean,recurse,,scope]=data.scenes;
  const draw=(scene,time)=>renderScene(scene,time,{},data);
  assert.notEqual(draw(opening,opening.start),draw(opening,opening.start+1));
  assert.doesNotMatch(draw(median,median.cues.rank.marks.tie-.1),/data-animation="tie"/);
  assert.match(draw(median,median.cues.rank.marks.order+.1),/data-animation="tie"/);
  const tieNotes=readout(median,median.cues.rank.marks.order+.15,data.lang);
  assert.match(tieNotes,/A → C → B → D/);
  assert.match(tieNotes,/A, C \| B, D/);
  assert.doesNotMatch(tieNotes,/A、B|Left A, B|x = \(4 \+ 10\)/);
  const top=mean.cues.top.marks;
  assert.match(draw(mean,top.horizontal+.16),/data-animation="root-legs"/);
  assert.match(readout(mean,top.vertical+.15,data.lang),/Δx = 5 · Δy = 1/);
  assert.match(readout(mean,top.total+.1,data.lang),/5 \+ 1 = 6/);
  for (const [id,length] of [['rec-left',3],['rec-right',6]]) {
    const at=recurse.cues[id].marks.length;
    assert.ok(!draw(recurse,at-.12).includes(`data-edge-length="${length}"`));
    assert.ok(draw(recurse,at+.12).includes(`data-edge-length="${length}"`));
  }
  assert.match(draw(recurse,recurse.cues['rec-left'].marks.repeat+.5),/data-animation="axis-example"/);
  const strips=draw(recurse,recurse.cues['rec-left'].marks.switch+1.15);
  assert.match(strips,/data-axis-strip="x".*width="84" height="156"/);
  assert.match(strips,/data-axis-strip="y".*width="84" height="156"/);
  assert.match(draw(scope,scope.cues.limit.marks.late+.6),/Δt/);
  return {language:data.lang,frames,duration:data.duration,captions:data.captions.length};
});
const practiceTree=buildTree([0,2,8,10,15].map((x,i)=>({id:String(i),x,y:0})));
assert.equal(practiceTree.x,7);
assert.deepEqual(practiceTree.children.map(n=>Math.abs(n.x-practiceTree.x)),[6,4]);
assert.equal(24<=24 && 2.5<=2.5,true);
assert.equal(22<=24 && 2.75<=2.5,false);
assert.equal((97+10)-(82+10),15);
assert.equal(97-(82+10),5);
assert.deepEqual(practiceQuestions.map(q=>q.answer),[1,0,2]);
for(const item of practiceQuestions) {
  assert.equal(item.zh.options.length,item.en.options.length);
  assert.ok(item.zh.options[item.answer] && item.en.options[item.answer]);
}
const evidence = new URL('./evidence/v3.2/',import.meta.url);
fs.mkdirSync(evidence,{recursive:true});
fs.writeFileSync(new URL('model.json',evidence),JSON.stringify({baseline:[9,9,12,12],
  moved:{sinks,paths:dragged.leaves},audit:report,diagnosed,feasibleRepairs,verifiedSubmission:accepted,animation},null,2)+'\n');
console.log('Both timelines, quizzes, presets, diagnosis and all 50 repair candidates verified.');
