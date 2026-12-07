export const practiceQuestions = [
  {
    id:'unequal-root', answer:1,
    zh:{
      title:'算一算：不等人数的根',
      prompt:'五个接收点在同一水平线上，x 坐标为 0、2、8、10、15。按名次分成 2 点组和 3 点组。根的 x 坐标和两条根边的长度是多少？',
      options:['根为 6，两条边各长 5','根为 7，左边长 6，右边长 4','根为 7，左边长 4，右边长 6'],
      hint:'先用全部五个点算根，再分别算组均值。用根到两组均值的距离检查左右顺序。',
      solution:'两组均值是 1 和 11。全体均值是 35 ÷ 5 = 7，所以两条根边为 7 − 1 = 6 和 11 − 7 = 4。'
    },
    en:{
      title:'Calculate a root for unequal groups',
      prompt:'Five sinks lie on one horizontal line at x = 0, 2, 8, 10, and 15. Split by rank into groups of two and three. What is the root x coordinate, and how long are its two edges?',
      options:['Root 6, both edges 5','Root 7, left edge 6 and right edge 4','Root 7, left edge 4 and right edge 6'],
      hint:'Average all five sinks for the root, then find each group mean. Check which side gives each distance.',
      solution:'The group means are 1 and 11. The overall mean is 35 ÷ 5 = 7, so the edge lengths are 7 − 1 = 6 and 11 − 7 = 4.'
    }
  },
  {
    id:'limits', answer:0,
    zh:{
      title:'判一判：碰到上限算通过吗？',
      prompt:'总边长限额是 24，路径差限额是 2.5。方案 A 测得 (24, 2.5)，方案 B 测得 (22, 2.75)。哪个方案通过，另一个方案是哪项超限？',
      options:['A 通过，B 的路径差超限','B 通过，A 的总边长超限','A 和 B 都通过'],
      hint:'两个指标要分别比上限。注意 ≤ 包含等于。',
      solution:'A 的两个实测值都恰好等于限额。B 的总边长低于限额，但 2.75 大于 2.5，因此 B 的路径差超限。'
    },
    en:{
      title:'Check a candidate at its limits',
      prompt:'The total edge length limit is 24 and the path spread limit is 2.5. Candidate A measures (24, 2.5), and B measures (22, 2.75). Which candidate passes, and which metric fails for the other one?',
      options:['A passes, and B exceeds the spread limit','B passes, and A exceeds the length limit','Both pass'],
      hint:'Check both measurements. The ≤ sign includes equality.',
      solution:'A meets both limits at equality. B is within its length limit, but 2.75 exceeds 2.5, so B fails the spread limit.'
    }
  },
  {
    id:'arrival-times', answer:2,
    zh:{
      title:'想一想：哪个改动能减小偏斜？',
      prompt:'两个接收点的路径等长，到达时间分别是 82 ps 和 97 ps。方案 A 给两边各增加 10 ps，方案 B 只给先到的一边增加 10 ps。哪一个能减小偏斜？',
      options:['只有 A，偏斜降到 5 ps','两者都能把偏斜降到 5 ps','只有 B，偏斜降到 5 ps'],
      hint:'先分别写出更新后的两个到达时间，再做减法。',
      solution:'A 同时变成 92 ps 和 107 ps，时间差仍为 15 ps。B 的新到达时间为 92 ps 和 97 ps，时间差降到 5 ps。'
    },
    en:{
      title:'Decide which change reduces skew',
      prompt:'Two sinks have equal path lengths and arrival times of 82 ps and 97 ps. Plan A adds 10 ps to both, while B adds 10 ps only to the earlier arrival. Which plan reduces skew?',
      options:['Only A, reducing skew to 5 ps','Both reduce skew to 5 ps','Only B, reducing skew to 5 ps'],
      hint:'Write down both updated arrival times for each plan, then take the difference.',
      solution:'A changes the arrival times to 92 ps and 107 ps, a spread of 15 ps. B changes them to 92 ps and 97 ps, reducing skew to 5 ps.'
    }
  }
];

export function mountPractice(onWork) {
  const root=document.getElementById('practice-items');
  const drafts=new Map();
  const labels={
    zh:{check:'检查答案',missing:'请先选一个答案。',retry:'再想一步。',correct:'答对了。'},
    en:{check:'Check answer',missing:'Choose an answer first.',retry:'Try one more step.',correct:'Correct.'}
  };
  let language='zh';
  function feedback(form) {
    const item=practiceQuestions.find(q=>q.id===form.dataset.practiceQuestion);
    const message=form.querySelector('[role="status"]');
    const draft=drafts.get(item.id);
    const label=labels[language];
    const checked=draft?.checked;
    const correct=checked && draft.pick===item.answer;
    message.dataset.result=checked ? (correct?'pass':'fail') : '';
    message.textContent=!checked ? '' : draft.pick==null ? label.missing :
      correct ? `${label.correct} ${item[language].solution}` : `${label.retry} ${item[language].hint}`;
  }

  root.addEventListener('change',event=>{
    const form=event.target.closest('form');
    if(!form || event.target.type!=='radio') return;
    onWork();
    drafts.set(form.dataset.practiceQuestion,{pick:Number(event.target.value),checked:false});
    feedback(form);
  });
  root.addEventListener('submit',event=>{
    event.preventDefault();
    onWork();
    const form=event.target;
    const id=form.dataset.practiceQuestion;
    drafts.set(id,{pick:drafts.get(id)?.pick,checked:true});
    feedback(form);
  });

  return {update(lang) {
    language=lang;
    root.innerHTML=practiceQuestions.map(item=>{
      const content=item[lang];
      const draft=drafts.get(item.id);
      return `<form class="practice-card" data-practice-question="${item.id}">
        <fieldset>
          <legend>${content.title}</legend>
          <p>${content.prompt}</p>
          <div class="practice-options">${content.options.map((text,i)=>
            `<label><input type="radio" name="${item.id}" value="${i}" ${draft?.pick===i?'checked':''}>${text}</label>`).join('')}</div>
        </fieldset>
        <button type="submit">${labels[lang].check}</button>
        <p class="feedback" role="status"></p>
      </form>`;
    }).join('');
    root.querySelectorAll('form').forEach(feedback);
  }};
}
