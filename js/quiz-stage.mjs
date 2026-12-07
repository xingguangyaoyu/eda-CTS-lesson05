import {buildTree,analysis,demo} from './model.mjs';

const text = (x,y,value) => `<text x="${x}" y="${y}" class="svg-label" text-anchor="middle">${value}</text>`;
const line = (x,y,xx,yy,stroke='#648782',dash='') => `<line x1="${x}" y1="${y}" x2="${xx}" y2="${yy}"
  stroke="${stroke}" stroke-width="2.5" ${dash?'stroke-dasharray="5 5"':''}/>`;
const dot = (x,y,color='#effbf6') => `<circle cx="${x}" cy="${y}" r="6" fill="${color}"/>`;

function rankQuiz(index,reveal,t) {
  const xs = index===0?[0,1,2,20]:[0,2,10];
  const tree = buildTree(xs.map((x,i)=>({id:'ABCD'[i],x,y:0})));
  const scale = index===0?24:44, x = n=>66+scale*n;
  const axisY=221;
  const pins = xs.map((v,i)=>{
    const cx=x(v), offset=i%2?27:55;
    return dot(cx,axisY)+line(cx,axisY+4,cx,axisY+offset-19)+text(cx,axisY+offset,v);
  }).join('');
  const result = reveal ? line(x(tree.cut),87,x(tree.cut),axisY,'#a2e6cc','dash')+
    text(x(tree.cut)+48,94,t(`切线 ${tree.cut}`,`Cut ${tree.cut}`))+
    dot(x(tree.x),150,'#a2e6cc')+text(x(tree.x),132,`R = ${tree.x}`)+
    (index===1?tree.children.map((g,i)=>line(x(g.x),173,x(tree.x),173,i===0?'#78dcf2':'#f9bf79')+
      dot(x(g.x),173,i===0?'#78dcf2':'#f9bf79')+text((x(g.x)+x(tree.x))/2,200,Math.abs(tree.x-g.x))).join(''):''):'';
  return text(320,50,index===0?t('切线和根的坐标','Cut and root coordinates'):t('一个点对两个点','One sink versus two'))+
    line(52,axisY,590,axisY)+text(597,axisY+8,'x')+pins+result;
}

function trunkQuiz(reveal,t) {
  const {shortest,longest}=analysis(buildTree(demo.sinks));
  return text(320,56,t('所有路径先走公共入口','All paths share the trunk'))+
    dot(77,163)+line(77,163,263,163,'#a2e6cc')+dot(263,163)+text(167,142,'+5')+text(263,140,'R')+
    line(263,163,263,108,'#78dcf2')+line(263,108,493,108,'#78dcf2')+
    line(263,163,263,219,'#f9bf79')+line(263,219,493,219,'#f9bf79')+
    dot(493,108,'#78dcf2')+dot(493,219,'#f9bf79')+text(537,115,'A, B')+text(537,226,'C, D')+
    text(391,97,reveal?`5 + ${shortest} = ${5+shortest}`:shortest)+
    text(391,250,reveal?`5 + ${longest} = ${5+longest}`:longest)+
    (reveal?text(320,302,t(`长度差 = ${longest-shortest}`,`Spread = ${longest-shortest}`)):'');
}

export function renderQuiz(index,reveal,lang) {
  const t=(zh,en)=>lang==='zh'?zh:en;
  return `<g data-quiz-diagram="${index+1}" data-quiz-reveal="${reveal}">${index===2?trunkQuiz(reveal,t):rankQuiz(index,reveal,t)}</g>`;
}
