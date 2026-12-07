import {buildTree, demo, lab, distance, paths, connectStep, presets} from './model.mjs';
import {contributionAt, interpolate, phaseAt, polylineAt, smooth} from './motion-kit.mjs';

const root = buildTree(demo.sinks, demo.firstAxis);
const [left, right] = root.children;
const [toA, , , toD] = paths(root);
const point = p => [43 + 33 * p.x, 300 - 25 * p.y];
const side = i => i === 0 ? 'svg-left' : 'svg-right';
const xy = p => `(${p.x},${p.y})`;
const text = (x, y, content, css = 'svg-label', anchor = 'start') =>
  `<text x="${x}" y="${y}" class="${css}" text-anchor="${anchor}">${content}</text>`;
const line = (a, b, attrs) => `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" ${attrs}/>`;
const grid = (() => {
  const rows = Array.from({length: 11}, (_, y) => line(point({x:0,y}), point({x:17,y}), 'class="svg-grid"'));
  const columns = Array.from({length: 18}, (_, x) => line(point({x,y:0}), point({x,y:10}), 'class="svg-grid"'));
  const marks = [0, 4, 8, 12, 16].map(x => text(point({x,y:0})[0], 324, x, 'svg-axis-text', 'middle'));
  const ymarks = [2, 4, 6, 8, 10].map(y => text(28, point({x:0,y})[1]+6, y, 'svg-axis-text', 'end'));
  return `<g aria-hidden="true">${[...rows, ...columns, ...marks, ...ymarks].join('')}
    ${line([43,300],[604,300], 'class="svg-axis"')}${line([43,300],[43,45],'class="svg-axis"')}
    ${text(613, 318, 'x', 'svg-axis-text')}${text(42, 39, 'y', 'svg-axis-text', 'middle')}</g>`;
})();

function nodeAttributes(p,lang,target=p.id) {
  if (!lang) return '';
  const label = lang === 'zh' ? '接收点' : 'Sink';
  return `data-cell="${target}" tabindex="0" role="button" aria-label="${label} ${p.id} (${p.x},${p.y})"`;
}

function pin(p, css = 'svg-neutral', position = 'above', lang, movable=false) {
  const [x, y] = point(p);
  return `<g class="${css}" ${nodeAttributes(p,lang)} ${movable ? 'data-repair-sink="P"' : ''}><circle cx="${x}" cy="${y}" r="7.5" fill="currentColor" stroke="#102124" stroke-width="2"/>
    ${lang || movable ? `<circle class="point-target" cx="${x}" cy="${y}" r="24" fill="transparent"/>` : ''}
    ${text(x+10, y+(position === 'below' ? 22 : -8), p.id)}</g>`;
}

function mean(p, name, offset = -14) {
  const [x, y] = point(p);
  return `<rect x="${x-4.7}" y="${y-4.7}" width="9.4" height="9.4" rx="1" class="svg-mean" transform="rotate(45 ${x} ${y})"/>
    ${text(x, y+offset, name, 'svg-label', 'middle')}`;
}

function edge(a, b, progress, css, width = 3, opacity = 1) {
  if (progress <= 0) return '';
  const trace = polylineAt([[a.x,a.y],[b.x,a.y],[b.x,b.y]],progress).map(([x,y]) => point({x,y}));
  return `<polyline class="${css}" points="${trace.map(p => p.join(',')).join(' ')}" fill="none"
    stroke="currentColor" stroke-width="${width}" opacity="${opacity}" stroke-linecap="round" stroke-linejoin="round"/>`;
}

function edgeLength(a, b, offset) {
  const [x, y] = point(a), [tx] = point(b);
  return text((x + tx) / 2, y + offset, distance(a, b), 'svg-label', 'middle');
}

function leafLength(group,leaf,index) {
  const [x,y] = point(leaf), [,at] = point(group);
  return text(x + (index ? 10 : -10),(y + at)/2 + 5,distance(group,leaf),
    'svg-label',index ? 'start' : 'end');
}

function xCut(value, arrival, subtle = false) {
  if (!arrival) return '';
  const x = point({x:value,y:0})[0];
  return line([x,50], [x,50+250*arrival], `stroke="#a2e6cc" stroke-width="2" stroke-dasharray="5 6" opacity="${subtle ? .32 : .82}"`);
}

function yCut(branch, progress, start, end) {
  if (!progress) return '';
  const begin = branch.points[0].y;
  const current = interpolate(begin, branch.cut, smooth(progress));
  const y = point({x:0,y:current})[1];
  return line([start,y], [end,y], 'stroke="#a2e6cc" stroke-width="2" stroke-dasharray="5 6" opacity=".55"');
}

function movingMeans(branch, amount, c) {
  if (!amount || amount >= 1) return '';
  const target = point(branch);
  return branch.points.map(p => {
    const from = point(p);
    const [x,y] = interpolate(from, target, smooth(amount));
    return `<g class="${c}">${line(from,[x,y],'stroke="currentColor" opacity=".45" stroke-dasharray="3 4"')}
      <circle cx="${x}" cy="${y}" r="5" fill="currentColor"/></g>`;
  }).join('');
}

function prefixCue(scene, time, id, seconds, fraction = 1) {
  const cue = scene.cues[id];
  const end = Math.min(cue.end, cue.start + seconds);
  const offset = (end - cue.start) * fraction;
  return phaseAt(time, cue.start, cue.start + Math.max(.01, offset));
}

const hasCue = (scene, time, cue) => time >= scene.cues[cue].start;
function recurseProgress(cue,time) {
  const {cut,length}=cue.marks;
  const start = Math.max(cut+.65,length-2);
  return phaseAt(time,start,length);
}
const topEdges = (tree, progress = 1, opacity = 1) =>
  tree.children.map((child, i) => edge(tree, child, progress, side(i), 3, opacity)).join('');
const leafEdges = (group, i, progress = 1, opacity = 1) =>
  group.children.map(leaf => edge(group, leaf, progress, side(i), 3, opacity)).join('');

function walk(p, scene, time, id, group, c) {
  const {first, second, total} = scene.cues[id].marks;
  const progress = contributionAt([
    {id:'root', start:first, end:Math.min(second, first + 1.7), value:p.legs[0].length},
    {id:'leaf', start:second, end:Math.max(second + .05, total), value:p.legs[1].length}
  ], time);
  const leaf = group.children.find(n => n.id === p.id);
  const svg = edge(root, group, progress.parts[0].progress,c,6) +
    edge(group, leaf, progress.parts[1].progress,c,6);
  return {...progress, svg};
}

function introduction(scene,time) {
  const mark = scene.cues.job.marks;
  const hint = demo.sinks.map((p,i)=>{
    const [x,y] = point(p);
    const grow = phaseAt(time,scene.start+.2+i*.8,scene.start+1.6+i*.8);
    const alpha = Math.sin(grow*Math.PI);
    return `<circle cx="${x}" cy="${y}" r="${8+grow*16}" fill="none" stroke="#a2e6cc" stroke-width="2.5" opacity="${alpha.toFixed(3)}"/>`;
  }).join('');
  if (time<mark.split) {
    const u = phaseAt(time,scene.cues.placement.marks.question,scene.cues.placement.marks.question+1.3);
    return hint + (u ? `<g opacity="${u}">${mean(root,'?')}</g>` : '');
  }
  return hint + [left,right].map((group,i)=>{
    const points = group.points.map(point), xs = points.map(p=>p[0]), ys = points.map(p=>p[1]);
    const frame = `<rect x="${Math.min(...xs)-20}" y="${Math.min(...ys)-20}" width="${Math.max(...xs)-Math.min(...xs)+50}" height="${Math.max(...ys)-Math.min(...ys)+43}"
      rx="12" fill="currentColor" fill-opacity=".08" stroke="currentColor" stroke-dasharray="6 5"/>`;
    const progress = phaseAt(time,mark.mean,mark.mean+1.3);
    const connect = phaseAt(time,mark.repeat,mark.repeat+1.2);
    return `<g class="${side(i)}">${frame}${movingMeans(group,progress,side(i))}
      ${progress===1?mean(group,i?'G₂':'G₁'):''}${edge(root,group,connect,side(i),2)}</g>`;
  }).join('') + (time>=mark.repeat ? mean(root,'R') : '');
}

function tieDemo(scene,time,lang) {
  const {tie,order}=scene.cues.rank.marks;
  if (time<tie) return '';
  const move=phaseAt(time,tie,Math.min(tie+1.4,order));
  const tied=buildTree(presets.tie);
  const label=tr(lang,'临时对照 · 同 x，以 y 定顺序','Tie example · Same x, order by y');
  return `<g data-animation="tie"><rect class="overlay-card" x="74" y="42" width="488" height="241" rx="14"/>
    ${text(95,73,label,'svg-label')}
    ${line([318,91],[318,235],'stroke="#a2e6cc" stroke-dasharray="5 5" stroke-width="2"')}
    ${[demo.sinks[1],demo.sinks[2]].map((p,i)=>{
      const x=interpolate(i===0?188:448,318,smooth(move)), y=i===0?119:180;
      return `<g class="${side(i===0?1:0)}"><circle cx="${x}" cy="${y}" r="9" fill="currentColor"/>
        ${text(x+16,y+6,`${p.id} · y=${p.y}`,'svg-label')}</g>`;
    }).join('')}
    ${time>=order?text(318,246,`${tied.children[0].points.map(p=>p.id).join(', ')}  |  ${tied.children[1].points.map(p=>p.id).join(', ')}`,'svg-label','middle'):''}
  </g>`;
}

function balancedDepth(scene,time,lang) {
  const start=scene.cues.cut.marks.height;
  const grow=phaseAt(time,start,start+1.15);
  if(!grow) return '';
  return `<g data-animation="height" pointer-events="none" opacity="${grow}">
    <rect class="overlay-card" x="194" y="52" width="250" height="168" rx="12"/>
    ${text(319,80,tr(lang,'二叉树最少两层','Minimum depth: 2'),'svg-label','middle')}
    ${[[319,106,269,142],[319,106,369,142],[269,142,234,177],[269,142,289,177],[369,142,349,177],[369,142,404,177]].map(
      ([x,y,tx,ty],i)=>line([x,y],[interpolate(x,tx,grow),interpolate(y,ty,grow)],
        `stroke="${[0,2,3].includes(i)?'#78dcf2':'#f9bf79'}" stroke-width="2.5"`)).join('')}
    ${grow===1?['A','B','C','D'].map((id,i)=>text([234,289,349,404][i],202,id,'svg-small','middle')).join(''):''}
  </g>`;
}

function orthogonalRoot(scene,time) {
  const {horizontal,vertical,total}=scene.cues.top.marks;
  const across=phaseAt(time,horizontal,Math.min(horizontal+1.1,vertical));
  const rise=phaseAt(time,vertical,Math.min(vertical+.85,total));
  if (!across && !rise) return '';
  return [left,right].map((g,i)=>{
    const [x,y]=point(root),[tx,ty]=point(g);
    const dx=Math.abs(g.x-root.x),dy=Math.abs(g.y-root.y), color=side(i);
    return `<g class="${color}" data-animation="root-legs">
      ${line([x,y],[interpolate(x,tx,across),y],'stroke="currentColor" stroke-width="4" stroke-linecap="round"')}
      ${rise?line([tx,y],[tx,interpolate(y,ty,rise)],'stroke="currentColor" stroke-width="4" stroke-linecap="round"'):''}
      ${time>=total?edgeLength(root,g,i?23:-11):
        (across?text((x+tx)/2,y-11,dx,'svg-label','middle'):'')+
        (rise?text(tx+(i?13:-13),(y+ty)/2+6,dy,'svg-label',i?'start':'end'):'')}
    </g>`;
  }).join('');
}

function axisIllustration(scene,time,lang) {
  const {repeat,switch:alternate,cut}=scene.cues['rec-left'].marks;
  if (time<repeat || time>=cut) return '';
  const u = phaseAt(time,repeat,repeat+1.2), v=phaseAt(time,alternate,alternate+1.1);
  const cells=(cx,axis,amount)=>{
    const vertical=axis==='x', x=cx-42, y=97;
    const color=vertical?'#f9bf79':'#a2e6cc';
    return `<g data-axis-strip="${axis}"><rect x="${x}" y="${y}" width="84" height="156" rx="5" fill="#132e30" stroke="#789a91"/>
      ${vertical?
        `<rect x="${x}" y="${y}" width="42" height="${156*amount}" fill="${color}" opacity=".16"/>
        ${line([cx,y],[cx,y+156*amount],`stroke="${color}" stroke-width="3" stroke-dasharray="6 5"`)}`:
        `<rect x="${x}" y="${y}" width="${84*amount}" height="78" fill="${color}" opacity=".16"/>
        ${line([x,y+78],[x+84*amount,y+78],`stroke="${color}" stroke-width="3" stroke-dasharray="6 5"`)}`}
      ${[[12,17],[62,12],[28,40],[56,116],[19,141],[72,137]].map(([a,b])=>
        `<circle cx="${x+a}" cy="${y+b}" r="4.8" fill="${vertical?a<42?color:'#d9eaeb':b<78?color:'#78dcf2'}"/>`).join('')}
      ${text(cx,277,vertical?tr(lang,'纵向跨度保留','Tall strips remain'):tr(lang,'纵向跨度缩短','Vertical span shrinks'),'svg-small','middle')}
    </g>`;
  };
  return `<g data-animation="axis-example"><rect class="overlay-card" x="74" y="40" width="491" height="261" rx="14"/>
    <g opacity="${1-.18*v}">${text(205,76,tr(lang,'继续按 x 切','Repeat x'),'svg-label','middle')}${cells(205,'x',u)}</g>
    ${v?`<g opacity="${v}">${text(435,76,tr(lang,'这层改按 y 切','Switch to y'),'svg-label','middle')}${cells(435,'y',v)}</g>`:''}
  </g>`;
}

function timingIllustration(scene,time,lang) {
  const {wires,load,launch,late}=scene.cues.limit.marks;
  const labTime=scene.cues.lab.start;
  if(time>=labTime) {
    const old=lab.sinks.find(p=>p.id===lab.change.id);
    const u=phaseAt(time,labTime,labTime+2);
    const p={...lab.change,x:interpolate(old.x,lab.change.x,u),y:interpolate(old.y,lab.change.y,u)};
    return grid+movement([p],old)+lab.sinks.map(q=>pin(q.id===p.id?p:q,q.id===p.id?'svg-right':'svg-neutral')).join('');
  }
  if(time<wires) return '';
  const u=phaseAt(time,wires,Math.min(load,wires+1.4));
  const earlyArrival=Math.min(late-.15,launch+1.65);
  const flow=phaseAt(time,launch,earlyArrival);
  const lateFlow=phaseAt(time,Math.max(launch+.05,earlyArrival-.35),late);
  const trace=(y,x,c)=>`<path d="M165 ${y} H${x} V${y-16} H542" fill="none" stroke="${c}" stroke-width="3"/>`;
  return `<g data-animation="timing">
    ${text(320,42,tr(lang,'两条等长支路','Equal-length branches'),'svg-label','middle')}
    ${[83,134].map((y,i)=>{
      const color=i?'#f9bf79':'#78dcf2';
      return line([152,y],[152+354*u,y],`stroke="${color}" stroke-width="4"`)+
        (flow?`<circle cx="${152+354*(i?(.65*flow+.35*lateFlow):flow)}" cy="${y}" r="8" fill="${color}"/>`:'');
    }).join('')}
    ${time>=load?`<path d="M475 134 V152 M461 152 H489 M461 158 H489 M475 158 V172" stroke="#f9bf79" stroke-width="2" fill="none"/>
      ${text(449,170,tr(lang,'较大负载','Larger load'),'svg-small','end')}`:''}
    ${time>=launch?text(147,206,tr(lang,'同一输入','Same input'),'svg-small','end')+trace(207,228,'#e4f3ed'):''}
    ${flow===1?text(147,248,tr(lang,'上支到达','Upper arrival'),'svg-small','end')+trace(249,310,'#78dcf2'):''}
    ${time>=late?text(147,286,tr(lang,'下支到达','Lower arrival'),'svg-small','end')+trace(287,380,'#f9bf79')+
      line([310,228],[310,306],'stroke="#78dcf2" stroke-dasharray="3 5" opacity=".7"')+
      line([380,254],[380,306],'stroke="#f9bf79" stroke-dasharray="3 5" opacity=".7"')+
      text(345,325,'Δt','svg-label','middle'):''}
    ${text(560,288,'t →','svg-small')}
  </g>`;
}

export function renderScene(scene, time, state, data) {
  if (state?.trial) {
    const t = state.trial;
    return renderTopology(buildTree(t.sinks,t.axis),{language:data.lang,selected:t.selected,
      connection:t.kind==='connect'?t:null});
  }
  const lang = data?.lang;
  let wires = '', guides = '', markers = '';
  let ids = ['svg-neutral','svg-neutral','svg-neutral','svg-neutral'];
  switch (scene.key) {
    case 'problem': {
      guides = introduction(scene,time);
      markers = demo.sinks.map(p => pin(p,undefined,undefined,lang)).join('');
      break;
    }
    case 'median': {
      const ghost=tieDemo(scene,time,lang);
      if (ghost) return grid+ghost;
      const projection = prefixCue(scene,time,'project',1.7);
      const cut = prefixCue(scene,time,'cut',1.0);
      guides = demo.sinks.map((p,i) => {
        if (!projection) return '';
        const at = interpolate(point(p),point({x:p.x,y:0}),smooth(projection));
        return line(point(p), at, 'stroke="#a5c2b9" opacity=".58" stroke-dasharray="4 5"') +
          `<circle cx="${at[0]}" cy="${at[1]}" r="3.6" fill="#a2e6cc"/>` +
          (projection === 1 ? text(at[0], at[1]-9, `${i+1}·${p.id}`, 'svg-label', 'middle') : '');
      }).join('') + xCut(root.cut, cut);
      if (cut === 1) {
        ids = [side(0),side(0),side(1),side(1)];
        guides += text(point({x:root.cut,y:0})[0]+7, 66, `x = ${root.cut}`, 'svg-label');
      }
      markers=balancedDepth(scene,time,lang);
      break;
    }
    case 'mean': {
      ids = [side(0),side(0),side(1),side(1)];
      const {left: l, right: r, root: rt} = scene.cues.means.marks;
      const lp = phaseAt(time,l,Math.min(l+1.3,r));
      const rp = phaseAt(time,r,Math.min(r+1.3,rt));
      guides = xCut(root.cut,1,true) + movingMeans(left,lp,side(0)) + movingMeans(right,rp,side(1));
      if (lp === 1) markers += mean(left,'G₁',21);
      if (rp === 1) markers += mean(right,'G₂',-13);
      if (time >= rt) markers += mean(root,'R');
      const midpoint = prefixCue(scene,time,'midpoint',1.5);
      if (midpoint > 0 && time<scene.cues.top.marks.horizontal) {
        const a = interpolate(point(root),point(left),midpoint), b = interpolate(point(root),point(right),midpoint);
        guides += line(a,b,'stroke="#a2e6cc" stroke-width="2" stroke-dasharray="3 5" opacity=".6"');
      }
      wires = orthogonalRoot(scene,time);
      break;
    }
    case 'recurse': {
      const illustration=axisIllustration(scene,time,lang);
      if (illustration) return grid+illustration;
      ids = [side(0),side(0),side(1),side(1)];
      guides = xCut(root.cut,1,true);
      wires = topEdges(root);
      [left,right].forEach((branch,i) => {
        const cue = scene.cues[i ? 'rec-right' : 'rec-left'];
        const cut = phaseAt(time,cue.marks.cut,cue.marks.cut+1.3);
        const branches = recurseProgress(cue,time);
        guides += yCut(branch,cut,i ? 290 : 65,i ? 594 : 256);
        wires += leafEdges(branch,i,branches);
        if (time>=cue.marks.length) markers += `<g data-edge-length="${i?6:3}">${branch.children.map((leaf,j)=>leafLength(branch,leaf,j)).join('')}</g>`;
      });
      markers += mean(root,'R') + mean(left,'G₁',-14) + mean(right,'G₂',-14);
      break;
    }
    case 'measure': {
      ids = [side(0),side(0),side(1),side(1)];
      const a = walk(toA,scene,time,'walk-a',left,side(0));
      const d = walk(toD,scene,time,'walk-d',right,side(1));
      wires = topEdges(root,1,.39) + leafEdges(left,0,1,.39) + leafEdges(right,1,1,.39) + a.svg + d.svg;
      markers = mean(root,'R') + mean(left,'G₁') + mean(right,'G₂') +
        (a.complete ? text(...point({x:2.8,y:1.36}), 'A · 9', 'svg-label') : '') +
        (d.complete ? text(...point({x:13.5,y:9.65}), 'D · 12', 'svg-label') : '');
      break;
    }
    case 'scope': {
      const illustration=timingIllustration(scene,time,lang);
      if (illustration) return illustration;
      ids = [side(0),side(0),side(1),side(1)];
      wires = topEdges(root) + leafEdges(left,0) + leafEdges(right,1);
      markers = mean(root,'R') + mean(left,'G₁') + mean(right,'G₂') +
        text(...point({x:3,y:1.1}), '9', 'svg-label') + text(...point({x:13,y:9.5}), '12', 'svg-label');
      break;
    }
  }
  const pins = scene.key === 'problem' ? '' : demo.sinks.map((p,i) => pin(p,ids[i],undefined,lang)).join('');
  return grid + guides + wires + pins + markers;
}

const tr = (lang, zh, en) => lang === 'zh' ? zh : en;
const formula = str => `<p class="formula">${str}</p>`;
const note = str => `<p>${str}</p>`;
export function readout(scene, time, lang) {
  const t = (zh,en) => tr(lang,zh,en);
  if (scene.key === 'problem') {
    return note(t('已知四个时钟接收点。','Four clock sinks are given.')) +
      formula(demo.sinks.map(p=>`${p.id}${xy(p)}`).join(' · ')) +
      (hasCue(scene,time,'job') ? note(t('分组 → 取均值 → 连枝 → 递归','Split → average → connect → recurse')) : '');
  }
  if (scene.key === 'median') {
    const {tie,order}=scene.cues.rank.marks;
    if(time>=tie){
      const tied=buildTree(presets.tie);
      return note(t('并列算例：B 和 C 的 x 都是 7，比较 y。','Tie example: B and C both have x = 7. Compare y.'))+
        (time>=order?formula(tied.points.map(p=>p.id).join(' → '))+
          formula(tied.children.map(group=>group.points.map(p=>p.id).join(', ')).join(' | ')):'');
    }
    if (!hasCue(scene,time,'project')) return note(t('第一层按 x 排序。','Level 1 sorts by x.'));
    return formula(`A₂ &lt; B₄ &lt; C₁₀ &lt; D₁₆`) +
      (prefixCue(scene,time,'cut',1) === 1 ? formula(`x = (4 + 10) / 2 = ${root.cut}`) + note(t('左组 A、B · 右组 C、D','Left A, B · Right C, D')) : '') +
      (hasCue(scene,time,'rank') ? note(t('分组由排序名次决定。','Sorted ranks determine membership.')) : '')+
      (time>=scene.cues.cut.marks.height ?
        note(t('每层最多把叶数翻倍，4 叶至少要 2 层。这里恰好两层。','A binary level at most doubles the leaf count. Four leaves need at least two levels, and this split achieves two.') ):'');
  }
  if (scene.key === 'mean') {
    const {left:l,right:r,root:rt} = scene.cues.means.marks;
    return note(t('每组分别平均 x 和 y。','Average x and y within each group.')) +
      (time >= l ? formula(`G₁ = ((2+4)/2, (2+6)/2) = ${xy(left)}`) : '') +
      (time >= r ? formula(`G₂ = ((10+16)/2, (3+9)/2) = ${xy(right)}`) : '') +
      (time >= rt ? formula(`R = ${xy(root)}`) : '') +
      (hasCue(scene,time,'midpoint') ? note(t('两组等人数，R 是 G₁、G₂ 的中点。','Equal group sizes put R halfway between G₁ and G₂.')) : '') +
      (time>=scene.cues.top.marks.total ? formula('R → G₁ = R → G₂ = 5 + 1 = 6') :
        time>=scene.cues.top.marks.vertical ? formula('Δx = 5 · Δy = 1') :
        time>=scene.cues.top.marks.horizontal ? formula('Δx = 5') : '');
  }
  if (scene.key === 'recurse') {
    const group = (id,node,name,length) => time>=scene.cues[id].marks.cut ?
      formula(`${name} · y = ${node.cut}` +
        (recurseProgress(scene.cues[id],time) === 1 ? ` · ${t('新边各','each edge')} ${length}` : '')) : '';
    return note(time<scene.cues['rec-left'].marks.switch ?
      t('反复按 x 切，窄区仍可能沿 y 拉得很长。','Repeated x cuts can leave a long span along y.') :
      t('第二层各组独立按 y 排序。','Level 2 sorts each group by y.')) +
      group('rec-left',left,'G₁',3) + group('rec-right',right,'G₂',6) +
      (hasCue(scene,time,'predict') ? note(t('单点停止。现在比较到 A 和 D 的完整路径。','Stop at single sinks. Now compare the full paths to A and D.')) : '');
  }
  if (scene.key === 'measure') {
    const a = walk(toA,scene,time,'walk-a',left,side(0));
    const d = walk(toD,scene,time,'walk-d',right,side(1));
    const row = (p, full) => p.complete ? full : p.visualTotal > 0 ? `${p.visualTotal.toFixed(1)} …` : '—';
    return note(t('沿根到叶的拓扑路径累加。','Add edges along each root-to-leaf path.')) +
      `<div class="path-readout"><b>A</b><span>${row(a,'6 + 3 = 9')}</span><b>D</b><span>${row(d,'6 + 6 = 12')}</span></div>` +
      (hasCue(scene,time,'spread') ? formula(t('长度差','Spread') + ' = 12 − 9 = 3') : '');
  }
  if (hasCue(scene,time,'lab')) return note(t('先定位增加的边长，再测试局部修复。','Trace the extra length, then test a local repair.'))+
    `<a class="tag" href="#lab">${t('去做布局变更实验 ↓','Go to the layout change lab ↓')}</a>`;
  const {wires,late}=scene.cues.limit.marks;
  if(time<wires) return formula(t('原算例的几何长度差 = 3','Geometric spread in the tree example = 3'))+
    note(t('时钟偏斜取到达时间差。','Clock skew compares arrival times.'));
  return formula(t('等长支路示意 · 长度差 = 0','Equal-length illustration · length spread = 0'))+
    (time>=late?formula(t('到达时间差 Δt > 0','Arrival-time difference Δt > 0')):'')+
    note(t('到达沿的间隔用于示意。实际延迟还要考虑负载、布线和缓冲。','The edge spacing is illustrative. Real delay estimates need the loads, wiring, and buffers.'));
}

export function worldPosition(svg, clientX, clientY) {
  const p = new DOMPoint(clientX,clientY).matrixTransform(svg.getScreenCTM().inverse());
  return {x:(p.x-43)/33,y:(300-p.y)/25};
}

export function worldAt(svg, clientX, clientY) {
  const p=worldPosition(svg,clientX,clientY);
  return {x:Math.max(0,Math.min(16,Math.round(p.x))),
    y:Math.max(1,Math.min(9,Math.round(p.y)))};
}

export function renderPlacement(points,previous,region,movableSink) {
  return grid + regionBox(region,!!movableSink) + movement(points,previous) +
    points.map(p => pin(p,'svg-neutral',p.y<=5?'below':'above',undefined,p.id===movableSink)).join('');
}

function regionBox(region, showGridPoints) {
  if (!region) return '';
  let dots = '';
  if (showGridPoints) {
    for(let x=region.x[0];x<=region.x[1];x++) for(let y=region.y[0];y<=region.y[1];y++){
      const [cx,cy]=point({x,y});
      dots += `<circle cx="${cx}" cy="${cy}" r="2.2" fill="#a2e6cc" opacity=".55"/>`;
    }
  }
  return `<rect x="${point({x:region.x[0],y:0})[0]}" y="${point({x:0,y:region.y[1]})[1]}"
    width="${33*(region.x[1]-region.x[0])}" height="${25*(region.y[1]-region.y[0])}" rx="7"
    fill="#a2e6cc" fill-opacity=".08" stroke="#a2e6cc" stroke-dasharray="6 5"/>` + dots;
}

function movement(points,previous) {
  const moved = previous && points.find(p => p.id === previous.id);
  if (!moved) return '';
  const [x,y] = point(previous);
  return `<g opacity=".6">${line([x,y],point(moved),'stroke="#d1ece3" stroke-dasharray="5 5" stroke-width="1.5"')}
    <circle cx="${x}" cy="${y}" r="8" fill="none" stroke="#d1ece3"/></g>`;
}

export function renderTopology(tree,{language,selected,connection,previous,region,movableSink}={}) {
  const guide = tree.axis === 'x' ? xCut(tree.cut,1,true) : yCut(tree,1,43,603);
  const step = connection && connectStep(tree,connection);
  function branch(n,color,level,active) {
    return n.children.map(child => {
      const chosen = active && child.points.some(p => p.id === selected);
      const visible = !connection || connection.connected.includes(child.id);
      return (visible?edge(n,child,1,color,chosen?6:level===0?3.5:2.5,chosen||!selected||connection?.layer ? .97 : .34):'') +
        branch(child,color,level+1,chosen) + (child.children.length ? mean(child,'') : '');
    }).join('');
  }
  function groupMarker(n,i) {
    const name = i ? 'G₂' : 'G₁';
    const [x,y] = point(n);
    const label = language === 'zh' ? '组均值' : 'Group mean';
    return `<g ${connection ? `data-cell="${n.id}" tabindex="0" role="button" aria-label="${label} ${name}"` : ''}>
      ${mean(n,name,i ? -13 : 20)}
      ${connection ? `<circle class="point-target" cx="${x}" cy="${y}" r="24" fill="transparent"/>` : ''}</g>`;
  }
  function group(n,i) {
    const color = side(i);
    const active = n.points.some(p => p.id === selected);
    const visible = !connection || connection.connected.includes(n.id);
    const wires = (visible?edge(tree,n,1,color,active&&!connection?6:3.5,active||!selected||connection ? .97 : .34):'')+
      branch(n,color,1,active&&!connection);
    const pins = n.points.map(p => pin(p,color,p.y<=5?'below':'above',language,p.id===movableSink)).join('');
    return wires + (n.children.length?groupMarker(n,i):'') + pins;
  }
  const wrong = connection?.wrong;
  const miss = wrong && [...tree.children,...tree.points].find(n=>n.id===wrong);
  const attempt = miss && step.parent ? `<g class="wrong-connection">${edge(step.parent,miss,1,'svg-neutral',2,.7)}</g>` : '';
  const focus = step?.parent ? `<circle data-active-parent="${step.parent.id}" cx="${point(step.parent)[0]}" cy="${point(step.parent)[1]}"
    r="12" fill="none" stroke="#a2e6cc" stroke-width="2.5" stroke-dasharray="3 3"/>` : '';
  return grid + regionBox(region,!!movableSink) + guide + movement(tree.points,previous) + attempt + tree.children.map(group).join('') + mean(tree,'R') + focus;
}
