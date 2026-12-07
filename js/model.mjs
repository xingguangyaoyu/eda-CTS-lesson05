import demo from '../authoring/lecture-case.json' with { type: 'json' };
import lab from '../authoring/lab-case.json' with { type: 'json' };

export { demo, lab };
export const distance = (p, q) => Math.abs(p.x - q.x) + Math.abs(p.y - q.y);

export function centroid(points) {
  const sum = points.reduce((total, p) => ({ x: total.x + p.x, y: total.y + p.y }), { x: 0, y: 0 });
  return { x: sum.x / points.length, y: sum.y / points.length };
}

export function buildTree(points, axis = 'x', id = 'R') {
  const other = axis === 'x' ? 'y' : 'x';
  const sorted = [...points].sort((a, b) => a[axis] - b[axis] || a[other] - b[other] || a.id.localeCompare(b.id, 'en'));
  const center = centroid(sorted);
  if (sorted.length === 1) return { ...center, id: sorted[0].id, points: sorted, children: [] };
  const mid = Math.floor(sorted.length / 2);
  return {
    ...center, id, axis, points: sorted, cut: (sorted[mid - 1][axis] + sorted[mid][axis]) / 2,
    children: [buildTree(sorted.slice(0, mid), other, id + '0'), buildTree(sorted.slice(mid), other, id + '1')]
  };
}

export function paths(node, prefix = [], walked = 0) {
  if (!node.children.length) return [{ id: node.id, legs: prefix, total: walked }];
  return node.children.flatMap(child => {
    const length = distance(node, child);
    return paths(child, [...prefix, { from: node.id, to: child.id, length }], walked + length);
  });
}

function wireLengths(tree, level=0, lengths=[]) {
  for (const child of tree.children) {
    lengths[level] = (lengths[level] ?? 0) + distance(tree,child);
    wireLengths(child,level+1,lengths);
  }
  return lengths;
}

export function analysis(tree) {
  const leaves = paths(tree);
  const shortest = Math.min(...leaves.map(p => p.total));
  const longest = Math.max(...leaves.map(p => p.total));
  const levels = wireLengths(tree);
  return {tree, leaves, shortest, longest, spread:longest-shortest,
    levels, wire:levels.reduce((a,b) => a+b,0)};
}

export const versions = ['before','after'];
export const axes = ['x','y'];
export function placement(version) {
  return lab.sinks.map(p => version === 'after' && p.id === lab.change.id ? lab.change : p);
}
export const evaluate = (version,axis) => analysis(buildTree(placement(version),axis));
export function gates(candidate,spreadLimit=lab.limits.spread) {
  return {wire:candidate.wire <= lab.limits.wire,spread:candidate.spread <= spreadLimit};
}
const feasible = (result, limit) => Object.values(gates(result,limit)).every(Boolean);

export const presets = {
  base:demo.sinks,
  odd:[{id:'A',x:0,y:5},{id:'B',x:2,y:5},{id:'C',x:10,y:5}],
  tie:demo.sinks.map(p => p.id==='B' || p.id==='C' ? {...p,x:7} : p)
};

export function diagnose(before,after) {
  const increments = after.levels.map((sum,i)=>sum-before.levels[i]);
  const right = before.tree.children[1].points.map(point=>point.id);
  const crossed = after.tree.children[0].points.map(point=>point.id).filter(id=>right.includes(id));
  return {layer:increments.indexOf(Math.max(...increments))+1,increments,crossed,
    before:before.levels,after:after.levels};
}

export function evaluateRepair(rawX,rawY,axis) {
  if (![rawX,rawY].every(v=>String(v??'').trim()!=='') || !axes.includes(axis)) return {key:'repairMissing'};
  const x = Number(rawX), y = Number(rawY);
  const inside = (n,[a,b])=>Number.isInteger(n) && a<=n && n<=b;
  if (!inside(x,lab.repair.x) || !inside(y,lab.repair.y)) return {key:'repairRegion'};
  if (lab.sinks.some(p=>p.id!==lab.change.id && p.x===x && p.y===y)) return {key:'repairOccupied'};
  const moved = {id:lab.change.id,x,y};
  const points = placement('after').map(p=>p.id===moved.id?moved:p);
  return {moved,axis,result:analysis(buildTree(points,axis))};
}

export function connectStep(tree,trial) {
  const deeper = tree.children.filter(n=>n.children.length);
  const rootDone = tree.children.every(n=>trial.connected.includes(n.id));
  if (!rootDone) return {phase:'root',parent:tree};
  if (trial.layer===1 && deeper.length) return {phase:'wait'};
  const parent = deeper.find(n=>n.children.some(c=>!trial.connected.includes(c.id)));
  return parent ? {phase:'leaves',parent} : {phase:'done'};
}

export function gradeAudit(measured, form) {
  if (versions.some(v => axes.some(a => !measured[v]?.[a]))) return {key:'measure'};
  for (const v of versions) {
    const a = form[v];
    if (!axes.includes(a)) return {key:'missingAxis',version:v};
    if (!feasible(measured[v][a])) {
      const failed = gates(measured[v][a]);
      return {key:failed.wire ? 'failSpread' : 'failWire',version:v,axis:a,
        value:failed.wire ? measured[v][a].spread : measured[v][a].wire};
    }
  }
  for (const v of versions) {
    const axis = form[v+'Rejected'], field = form[v+'Metric'];
    if (!axes.includes(axis) || Object.values(gates(measured[v][axis])).every(Boolean))
      return {key:'wrongRejected',version:v};
    if (!['wire','spread'].includes(field) || gates(measured[v][axis])[field])
      return {key:'wrongMetric',version:v,axis};
    if (String(form[v+'Value']??'').trim() === '' || Number(form[v+'Value']) !== measured[v][axis][field])
      return {key:'wrongValue',version:v,axis};
  }
  const diagnosis = diagnose(measured.before.x,measured.after.x);
  if (Number(form.layer)!==diagnosis.layer) return {key:'wrongLayer'};
  if (!diagnosis.crossed.includes(form.crossed)) return {key:'wrongSink'};
  const repair = evaluateRepair(form.repairX,form.repairY,form.repairAxis);
  if (!repair.result) return repair;
  if (!feasible(repair.result,lab.limits.tightSpread))
    return {key:'repairFails',wire:repair.result.wire,spread:repair.result.spread};
  return {key:'pass',diagnosis,repair};
}
