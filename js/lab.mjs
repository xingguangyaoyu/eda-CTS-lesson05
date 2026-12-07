import {lab,axes,versions,evaluate,evaluateRepair,gradeAudit,placement} from './model.mjs';
import {renderTopology,renderPlacement,worldPosition} from './stage.mjs';

const $ = id => document.getElementById(id);
const strings = {
  zh:{
    before:'变更前',after:'变更后',wire:'边长总和',spread:'路径长度差',choose:'请选择',value:'实测值',
    runs:'量测两种起始轴',runX:'测 x 起始',runY:'测 y 起始',unrun:'待测',ready:'选一个起始轴，生成树并量测。',
    roots:'各层边长',range:'最长 − 最短',paths:'点击端点核对路径',can:'还能过',cannot:'至少一版过不了',
    beforeMove:'初始布局 · P (4,4)',afterMove:'P 移到 (9,7) · 虚线标出原位置',
    units:'单位为网格长度。总边长按拓扑逐边计入。',
    rejected:'淘汰的起始轴',metric:'超限指标',layer:'主要增量层',crossed:'右组 → 左组的接收点',
    measureCount:'已记录 {count}/4 次量测',
    compare:'并排看两棵 x 起始树',repairAxis:'修复后的起始轴',repairSize:'局部区域',
    status:{
      measure:'请量测变更前后各两种起始轴，再提交证据。',
      missingAxis:'请选择{version}的起始轴。',
      failSpread:'{version}从 {axis} 起始，路径差为 {value}，超过限额 3。',
      failWire:'{version}从 {axis} 起始，树边总长为 {value}，超过预算 38。',
      wrongMetric:'再看{version} {axis} 起始的记录。哪一个量超过了限额？',
      wrongValue:'{version} {axis} 起始的实测值与输入不符，请核对账本。',
      wrongRejected:'重新判断{version}的两个候选，选出有指标超限的起始轴。',
      wrongLayer:'逐层用变更后边长减变更前边长，找出最大的正增量。',
      wrongSink:'对照两棵 x 起始树的根分组，找出原来在右组、后来在左组的点。',
      repairMissing:'请填入 P 的横、纵坐标并选择起始轴。',
      repairRegion:'请在标出的局部区域内选整数坐标。',
      repairOccupied:'该坐标已有接收点，请试另一个位置。',
      repairFails:'当前方案总边长 {wire}、路径差 {spread}。请同时核对 38 和 2.5 两项限额。',
      pass:'评审通过。修复方案 P ({x},{y})，从 {axis} 起切，总边长 {wire}，路径差 {spread}。报告已记录淘汰证据和分层诊断。'
    }
  },
  en:{
    before:'Before change',after:'After change',wire:'Total edge length',spread:'Path spread',choose:'Choose',value:'Measured value',
    runs:'Measure both starting axes',runX:'Measure x first',runY:'Measure y first',unrun:'Pending',ready:'Choose a starting axis to build and measure a tree.',
    roots:'Edge length by layer',range:'Longest − shortest',paths:'Pick a leaf to trace its path',can:'Both versions can pass',cannot:'At least one version fails',
    beforeMove:'Initial placement · P (4,4)',afterMove:'P moved to (9,7) · dashed line shows its old position',
    units:'Grid length units. Total length sums the edges in the tree topology.',
    rejected:'Rejected starting axis',metric:'Metric over its limit',layer:'Layer with largest increase',crossed:'Sink that moved right → left',
    measureCount:'{count}/4 measurements recorded',
    compare:'Compare the x-first trees',repairAxis:'Starting axis for the repair',repairSize:'Local region',
    status:{
      measure:'Measure both starting axes in each version before submitting evidence.',
      missingAxis:'Choose a starting axis for {version}.',
      failSpread:'{version}, {axis} first gives a spread of {value}, above the limit of 3.',
      failWire:'{version}, {axis} first gives total edge length {value}, over the budget of 38.',
      wrongMetric:'Check the readings for {version}, {axis} first. Which metric is over its limit?',
      wrongValue:'Compare your measurement for {version}, {axis} first with the displayed result.',
      wrongRejected:'Compare the two candidates for {version}. Select the one that exceeds a limit.',
      wrongLayer:'Subtract the before length from the after length in each layer. Look for the largest positive increase.',
      wrongSink:'Compare the root groups in the x-first trees. Find the sink that was in the right group and is now in the left group.',
      repairMissing:'Enter both coordinates for P and choose the starting axis.',
      repairRegion:'Choose integer coordinates inside the marked region.',
      repairOccupied:'A sink already occupies that location. Try another point.',
      repairFails:'This layout has total length {wire} and path spread {spread}. Check both limits, 38 and 2.5.',
      pass:'Review accepted. P ({x},{y}), starting axis {axis}, total length {wire}, path spread {spread}. The record includes the rejections and layer diagnosis.'
    }
  }
};

export function mountLab(onWork) {
  let lang = 'zh', version = 'before', axis = null, selected = null, feedback = null;
  const measured = {before:{},after:{}};
  const draft = {before:'',after:'',beforeRejected:'',afterRejected:'',beforeMetric:'',beforeValue:'',
    afterMetric:'',afterValue:'',layer:'',crossed:'',repairX:String(lab.change.x),repairY:String(lab.change.y),repairAxis:'x'};
  const candidate = () => evaluateRepair(draft.repairX,draft.repairY,draft.repairAxis);
  let repairPreview = candidate();
  const t = () => strings[lang];
  const current = () => measured[version][axis];
  const prior = lab.sinks.find(p => p.id === lab.change.id);
  const metric = (name,value) => `<span>${name} ${value}</span>`;
  function layerSummary(result) { return result.levels.map((n,i)=>`L${i+1} ${n}`).join(' · '); }

  function map() {
    const tree = current()?.tree;
    const previous = version==='after' ? prior : undefined;
    const region = version==='after' ? lab.repair : undefined;
    $('lab-stage').innerHTML = tree ? renderTopology(tree,{selected,previous,region}) : renderPlacement(placement(version),previous,region);
    $('lab-invariant').textContent = t()[version==='before'?'beforeMove':'afterMove'];
  }

  function ledger() {
    const count=versions.reduce((sum,v)=>sum+Object.keys(measured[v]).length,0);
    $('measure-count').textContent=t().measureCount.replace('{count}',count);
    const rows = versions.flatMap(v => axes.map(a => {
      const result = measured[v][a];
      return `<li data-case="${v}-${a}"><strong>${t()[v]} · ${a}</strong>${
        result ? metric(t().wire,result.wire)+metric(t().spread,result.spread)+metric(t().roots,layerSummary(result))
        : `<span>${t().unrun}</span>`}</li>`;
    })).join('');
    const result = current();
    const detail = result ? `<p class="grid-note">${t().roots} · ${result.levels.join(' + ')} = ${result.wire}</p>
      <p class="grid-note">${t().range} · ${result.longest} − ${result.shortest} = ${result.spread}</p>
      <p class="grid-note">${t().paths}</p>
      <div class="path-buttons">${result.leaves.map(p =>
        `<button type="button" data-leaf="${p.id}" aria-pressed="${selected===p.id}">
          ${p.id} · ${p.legs.map(e => e.length).join(' + ')} = ${p.total}</button>`).join('')}</div>`
      : `<p class="grid-note">${t().ready}</p>`;
    const wasOpen = $('ledger').querySelector('details')?.open ?? true;
    const comparison = versions.every(v=>measured[v].x) ? `<details id="lab-comparison" ${wasOpen?'open':''}>
      <summary>${t().compare}</summary><div class="compare-trees">${versions.map(v=>{
        const m = measured[v].x;
        return `<figure><figcaption>${t()[v]} · ${layerSummary(m)}</figcaption>
          <svg viewBox="0 0 640 340" role="img" aria-label="${t()[v]}">${renderTopology(m.tree)}</svg>
          <p class="grid-note">${m.tree.children.map((g,i)=>`G${i+1} · ${g.points.map(p=>p.id).join(', ')}`).join(' | ')}</p></figure>`;
      }).join('')}</div></details>` : '';
    $('ledger').innerHTML = `<ul class="case-list">${rows}</ul>${comparison}${detail}<p class="grid-note">${t().units}</p>`;
    $('repair-context').hidden = !axes.every(a=>measured.after[a]);
  }

  function controls() {
    $('versions').innerHTML = versions.map(v =>
      `<button type="button" data-version="${v}" aria-pressed="${v===version}">${t()[v]}</button>`).join('');
    $('bench-runs').setAttribute('aria-label',t().runs);
    $('bench-runs').innerHTML = axes.map(a => `<button type="button" data-run="${a}" aria-pressed="${a===axis}">
      ${t()[a==='x'?'runX':'runY']}</button>`).join('');
  }

  function select(id,label,entries) {
    return `<label>${label}<select id="${id}"><option value="">${t().choose}</option>${entries.map(([key,name]) =>
      `<option value="${key}" ${draft[id]===key?'selected':''}>${name}</option>`).join('')}</select></label>`;
  }

  function inputs() {
    const choices = axes.map(a=>[a,a]);
    $('audit-plans').innerHTML = versions.map(v => select(v,t()[v],choices)).join('');
    $('audit-evidence').innerHTML = versions.map(v => `<fieldset class="rejection"><legend>${t()[v]}</legend>
      <div class="audit-line">${select(v+'Rejected',t().rejected,choices)}
      ${select(v+'Metric',t().metric,['wire','spread'].map(key=>[key,t()[key]]))}
      ${number(v+'Value',t().value,'any')}</div></fieldset>`).join('');
    $('audit-diagnosis').innerHTML = select('layer',t().layer,['1','2','3'].map(i=>[i,'L'+i]))+
      select('crossed',t().crossed,lab.sinks.map(p=>[p.id,p.id]));
    $('audit-tight').innerHTML = number('repairX','P · x','1',lab.repair.x)+number('repairY','P · y','1',lab.repair.y)+
      select('repairAxis',t().repairAxis,choices);
  }

  function number(id,label,step,bounds) {
    const limits = bounds ? `min="${bounds[0]}" max="${bounds[1]}"` : '';
    return `<label>${label}<input id="${id}" type="number" step="${step}" ${limits} inputmode="decimal" value="${draft[id]}"></label>`;
  }

  function repairView() {
    const stage = $('repair-stage'), summary = $('repair-summary');
    stage.removeAttribute('hidden');
    if (!repairPreview.result) {
      summary.textContent = t().status[repairPreview.key];
      stage.innerHTML = renderPlacement(placement('after'),undefined,lab.repair,lab.change.id);
    } else {
      const {moved,axis,result} = repairPreview;
      summary.textContent = `P (${moved.x},${moved.y}) · ${axis} · ${t().wire} ${result.wire} · ${t().spread} ${result.spread} · ${layerSummary(result)}`;
      stage.innerHTML = renderTopology(result.tree,{previous:lab.change,region:lab.repair,movableSink:lab.change.id});
    }
    stage.setAttribute('aria-label',summary.textContent);
  }

  function message() {
    const node = $('lab-feedback');
    node.dataset.result = feedback ? (feedback.key==='pass'?'pass':'fail') : '';
    const repair = feedback?.repair;
    const values = repair ? {...repair.moved, axis:repair.axis, wire:repair.result.wire, spread:repair.result.spread} : feedback;
    node.textContent = feedback ? t().status[feedback.key].replace(/\{(\w+)\}/g,(_,key) =>
      key==='version' ? t()[feedback.version] : values[key]) : '';
    $('download').hidden = feedback?.key !== 'pass';
  }

  function redraw() { controls(); map(); ledger(); }

  $('open-lab-comparison').onclick = event => {
    const comparison=$('lab-comparison');
    if(!comparison) return;
    event.preventDefault();
    comparison.open=true;
    comparison.scrollIntoView({block:'start'});
    comparison.querySelector('summary').focus({preventScroll:true});
  };

  $('versions').onclick = event => {
    const v = event.target.closest('[data-version]')?.dataset.version;
    if (!v || v===version) return;
    onWork();
    version = v;
    axis = measured[v][axis] ? axis : axes.find(a=>measured[v][a]) ?? null;
    selected = null;
    redraw();
    $('versions').querySelector(`[data-version="${v}"]`).focus({preventScroll:true});
  };
  $('bench-runs').onclick = event => {
    const a = event.target.closest('[data-run]')?.dataset.run;
    if (!a) return;
    onWork();
    axis = a;
    measured[version][a] = evaluate(version,a);
    selected = null;
    redraw();
    $('bench-runs').querySelector(`[data-run="${a}"]`).focus({preventScroll:true});
  };
  $('ledger').onclick = event => {
    const leaf = event.target.closest('[data-leaf]')?.dataset.leaf;
    if (!leaf) return;
    onWork();
    selected = selected===leaf ? null : leaf;
    map(); ledger();
    $('ledger').querySelector(`[data-leaf="${leaf}"]`).focus({preventScroll:true});
  };
  $('lab-form').oninput = event => {
    const {id,value} = event.target;
    if (!Object.hasOwn(draft,id)) return;
    onWork();
    draft[id] = value;
    feedback = null;
    if (id.startsWith('repair')) {repairPreview = candidate(); repairView();}
    message();
  };
  $('measure-repair').onclick = () => {
    onWork();
    repairPreview = candidate();
    repairView();
  };
  const repairStage = $('repair-stage');
  let repairPointer = null;
  const inside = (value,[low,high]) => low-.04<=value && value<=high+.04;
  function tryGridPoint(event) {
    const p = worldPosition(repairStage,event.clientX,event.clientY);
    if (!inside(p.x,lab.repair.x) || !inside(p.y,lab.repair.y)) return;
    const x = String(Math.round(p.x)), y = String(Math.round(p.y));
    if (draft.repairX===x && draft.repairY===y) return;
    draft.repairX = $('repairX').value = x;
    draft.repairY = $('repairY').value = y;
    feedback = null;
    repairPreview = candidate();
    repairView();
    message();
  }
  repairStage.addEventListener('pointerdown',event => {
    if (event.button!==0 || repairPointer!==null) return;
    if (event.target.closest('[data-repair-sink]')) {
      repairPointer = event.pointerId;
      repairStage.setPointerCapture(repairPointer);
    }
    onWork();
    tryGridPoint(event);
  });
  repairStage.addEventListener('pointermove',event => {
    if (event.pointerId===repairPointer) tryGridPoint(event);
  });
  repairStage.addEventListener('pointerup',event => {
    if (event.pointerId===repairPointer) tryGridPoint(event);
  });
  for (const type of ['pointerup','pointercancel','lostpointercapture']){
    repairStage.addEventListener(type,event => { if(repairPointer===event.pointerId) repairPointer=null; });
  }
  $('lab-form').onsubmit = event => {
    event.preventDefault();
    onWork();
    feedback = gradeAudit(measured,draft);
    if (feedback.repair) {repairPreview = feedback.repair; repairView();}
    message();
  };
  $('download').onclick = () => {
    if (feedback?.key !== 'pass') return;
    const calculations = Object.fromEntries(versions.map(v => [v,Object.fromEntries(axes.map(a => {
      const {wire,spread,levels,leaves} = measured[v][a];
      return [a,{wire,spread,levels,leaves}];
    }))]));
    const {moved,axis:repairAxis,result} = feedback.repair;
    const record = {lesson:'cts-lesson05',limits:lab.limits,region:lab.repair,placementBefore:lab.sinks,
      placementAfter:placement('after'),calculations,review:{...draft},
      diagnosis:feedback.diagnosis,repair:{moved,axis:repairAxis,levels:result.levels,wire:result.wire,
        spread:result.spread,paths:result.leaves}};
    const url = URL.createObjectURL(new Blob([JSON.stringify(record,null,2)],{type:'application/json'}));
    Object.assign(document.createElement('a'),{href:url,download:'mmm-layout-review.json'}).click();
    setTimeout(() => URL.revokeObjectURL(url),1000);
  };
  return {update(language) {lang = language; redraw(); inputs(); message(); repairView();}};
}
