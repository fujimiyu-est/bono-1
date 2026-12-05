/* =========================================================
   BONO マイページ：学習プラン & 見せる場（プロトタイプ）
   - 予定（自学習／作業会／15分フィードバック／オンラインフィードバック）のCRUD
   - 「今日の学習を終える」→ 1行メモ → 自分だけ保存 / times / 未経験質問チャンネル
   - 学習カレンダー（予定・作業会・見せる日・メモ）
   - お題記事の「途中でも見せよう」＋ 同じお題のみんなの投稿
   永続化：localStorage（KEY 1つ）
   ========================================================= */
'use strict';

const KEY = 'bono/learning-plan/v1';

/* 実際のURLに差し替えてください。空のままだとトーストで案内します。 */
const CONFIG = {
  slackInvite: '',                 // BONO Slackの招待URL
  slack: {
    times: '',                     // 自分のtimesチャンネル
    question: '',                  // 未経験質問チャンネル
    cowork: '',                    // 作業会チャンネル（Meet URLが貼ってあるページ）
    fb15: ''                       // 15分フィードバックのチャンネル
  },
  meet: {
    cowork: '',                    // 作業会の Google Meet URL
    fb15: ''                       // 15分フィードバックの Google Meet URL
  },
  feedbackApply: ''                // 既存のオンラインフィードバック応募画面
};

const KINDS = {
  self:   { label: '自学習',               short: '自学習' },
  cowork: { label: '作業会',               short: '作業会' },
  fb15:   { label: '15分フィードバック',    short: '15分FB' },
  fb:     { label: 'オンラインフィードバック', short: 'オンラインFB' }
};
const STYLES = { hands: '手を動かす', read: '読みもの', video: '動画', slack: 'Slackだけ' };
const TAGS = { learned: '学んだこと', unclear: '分からないこと', stuck: '迷っていること' };

/* コミュニティの定例（作業会・15分フィードバック） */
const SESSIONS = [
  { id: 'cw-night', kind: 'cowork', title: '夜のもくもく作業会',   dows: [2, 4], start: '20:00', mins: 90 },
  { id: 'cw-sat',   kind: 'cowork', title: '土曜朝の作業会',       dows: [6],    start: '09:00', mins: 90 },
  { id: 'fb15-wed', kind: 'fb15',   title: '15分フィードバック',   dows: [3],    start: '21:00', mins: 15 },
  { id: 'fb15-sun', kind: 'fb15',   title: '15分フィードバック',   dows: [0],    start: '14:00', mins: 15 }
];

const LESSON = {
  id: 'trip-approval',
  course: '出張申請ソフトをデザインしよう',
  title: '申請を承認するフローをデザインしよう',
  steps: [
    { id: 1, t: '承認する人の1日を想像する', d: '上長は会議の合間にスマホで承認することが多いもの。「いつ・どこで・何を見て判断するか」を3行で書き出してみましょう。' },
    { id: 2, t: '承認に必要な情報を洗い出す', d: '金額・日程・目的・申請者のコメントなど、判断に必要な情報をリストにします。全部を同じ強さで見せる必要はありません。' },
    { id: 3, t: '承認・差し戻しのフローを描く', d: '申請 → 確認 → 承認／差し戻し の流れを、画面単位で矢印でつなぎます。差し戻した後に申請者がどう直すかまで描けると◎。' },
    { id: 4, t: '承認画面のワイヤーをつくる', d: '一覧から詳細、承認ボタンまで。判断に必要な情報が最初の画面で見えるかをチェックしましょう。' },
    { id: 5, t: '見直して、見せる', d: '自分で見直したら、完成していなくても見せましょう。途中の段階でもらう一言が、いちばん効きます。' }
  ]
};

const POSTS = [
  { ch: 'question', name: 'あおい', who: 'デザイン未経験・学習2か月', step: 'Step 3', mid: true, text: '差し戻しのあと、申請者側の画面ってどこまで描けばいいんでしょう？ 一覧に戻るのか、修正画面に直接いくのかで迷ってます。', reacts: 6, replies: 3 },
  { ch: 'times', name: 'けんた', who: 'IT業界・デザインは初めて', step: 'Step 2', mid: true, text: '承認に必要な情報を書き出したら20個になった…。とりあえず「最初に見たい」「あとで見たい」に分けてみた。明日の作業会でフロー描きます！', reacts: 11, replies: 2 },
  { ch: 'fb', name: 'みさき', who: 'デザイン未経験・学習4か月', step: 'Step 4', mid: true, text: '15分フィードバックでワイヤーを見てもらいました。「金額と日付が同じ強さで並んでいるので、判断の軸を1つ決めると良い」とのこと。途中で見せてよかった。', reacts: 18, replies: 4 },
  { ch: 'question', name: 'ゆう', who: '学び直し中', step: 'Step 1', mid: true, text: '初歩的な質問ですみません…「承認者」と「決裁者」は同じものとして考えて大丈夫ですか？', reacts: 9, replies: 5 },
  { ch: 'times', name: 'りな', who: 'デザイン未経験・休職中に学習', step: 'Step 3', mid: true, text: '今日はここまで。フローは描けたけど合ってるか分からない！ 水曜の15分フィードバックで見せる予定。', reacts: 14, replies: 1 },
  { ch: 'fb', name: 'たくや', who: 'エンジニア→UIデザイン', step: 'Step 5', mid: false, text: 'フィードバックで「一覧で承認できると速いけど、誤承認をどう防ぐ？」と聞かれてハッとした。確認ダイアログ以外の方法を考え中。', reacts: 7, replies: 2 }
];
const CH = { times: 'times', question: '未経験質問', fb: 'フィードバック' };

/* ===== Date helpers ===== */
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return ymd(d); };
const today = () => ymd(new Date());
const WD = ['日', '月', '火', '水', '木', '金', '土'];
const fmtDate = (s) => { const d = parse(s); return `${d.getMonth() + 1}/${d.getDate()}(${WD[d.getDay()]})`; };
const fmtLong = (s) => { const d = parse(s); return `${d.getMonth() + 1}月${d.getDate()}日（${WD[d.getDay()]}）`; };
const diffDays = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);
const toMin = (hm) => { const [h, m] = hm.split(':').map(Number); return h * 60 + m; };
const fromMin = (m) => `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`;
const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const fmtDur = (m) => (m >= 60 ? `${Math.floor(m / 60)}時間${m % 60 ? (m % 60) + '分' : ''}` : `${m}分`);
const relDay = (s) => { const n = diffDays(today(), s); return n === 0 ? '今日' : n === 1 ? '明日' : n === 2 ? 'あさって' : n < 0 ? `${-n}日前` : fmtDate(s); };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function sessionsOn(date) {
  const dow = parse(date).getDay();
  return SESSIONS.filter((s) => s.dows.includes(dow)).map((s) => ({ ...s, key: `${s.id}@${date}`, date }));
}
function upcomingSessions(kind, days = 21) {
  const t = today(), out = [];
  for (let i = 0; i < days; i++) {
    const d = addDays(t, i);
    sessionsOn(d).forEach((s) => {
      if (kind && s.kind !== kind) return;
      if (i === 0 && toMin(s.start) + s.mins < nowMin()) return;
      out.push(s);
    });
  }
  return out;
}

/* ===== State ===== */
let S = load();
function seed() {
  const t = today();
  const nextCw = upcomingSessions('cowork')[0];
  const nextFb = upcomingSessions('fb15')[0];
  const plans = [
    { id: uid(), kind: 'self', style: 'hands', title: `${LESSON.title}（Step 3）`, date: t, start: '21:00', mins: 30, done: false },
    { id: uid(), kind: 'self', style: 'read', title: '読みもの「起点になるページ群」を読む', date: addDays(t, -1), start: '20:30', mins: 15, done: true }
  ];
  if (nextCw) plans.push({ id: uid(), kind: 'cowork', title: nextCw.title, date: nextCw.date, start: nextCw.start, mins: nextCw.mins, sessionKey: nextCw.key, done: false });
  if (nextFb) plans.push({ id: uid(), kind: 'fb15', title: '15分フィードバックでフローを見せる', date: nextFb.date, start: nextFb.start, mins: nextFb.mins, sessionKey: nextFb.key, done: false });
  return {
    plans,
    logs: [
      { id: uid(), date: addDays(t, -1), mins: 45, tag: 'stuck', text: '承認に必要な情報を洗い出した。金額と日付、どっちを先に見せるか迷ってる。', lesson: LESSON.title, shared: [] },
      { id: uid(), date: addDays(t, -4), mins: 30, tag: 'learned', text: '承認者は会議の合間にスマホで見る、という前提で考えると情報を減らせると分かった。', lesson: LESSON.title, shared: ['times'] },
      { id: uid(), date: addDays(t, -9), mins: 20, tag: 'unclear', text: 'フローとワイヤーの違いがまだよく分からない。', lesson: LESSON.course, shared: [] }
    ],
    steps: [1, 2],
    slackJoined: false,
    ui: { tab: 'today', showDone: false, month: t.slice(0, 7), sel: t, postFilter: 'all', editLog: null }
  };
}
function load() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY));
    if (d && Array.isArray(d.plans) && Array.isArray(d.logs)) { d.ui = { ...seed().ui, ...(d.ui || {}), editLog: null }; return d; }
  } catch (e) { /* noop */ }
  return seed();
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* noop */ } }

/* ===== Derived ===== */
const sortPlans = (a, b) => (a.date + a.start).localeCompare(b.date + b.start);
function nextPlan() {
  const t = today(), nm = nowMin();
  return S.plans.filter((p) => !p.done && (p.date > t || (p.date === t && toMin(p.start) + p.mins >= nm - 60))).sort(sortPlans)[0]
      || S.plans.filter((p) => !p.done && p.date === t).sort(sortPlans)[0] || null;
}
function nextShowDay() {
  const t = today();
  return S.plans.filter((p) => !p.done && (p.kind === 'fb15' || p.kind === 'fb') && p.date >= t).sort(sortPlans)[0] || null;
}
const lastLog = () => [...S.logs].sort((a, b) => b.date.localeCompare(a.date))[0] || null;
const studiedDates = () => new Set([...S.logs.map((l) => l.date), ...S.plans.filter((p) => p.done).map((p) => p.date)]);
function lastStudyGap() {
  const ds = [...studiedDates()].filter((d) => d <= today()).sort();
  return ds.length ? diffDays(ds[ds.length - 1], today()) : null;
}

/* ===== Icons ===== */
const I = {
  check: (on) => `<svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="gc" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F7A8C4"/><stop offset=".5" stop-color="#C9A2F0"/><stop offset="1" stop-color="#7FA6F2"/></linearGradient></defs><circle cx="12" cy="12" r="10.25" fill="${on ? 'url(#gc)' : 'none'}" stroke="${on ? 'none' : 'currentColor'}" stroke-width="1.6" style="color:var(--line-strong)"/><path d="M7.5 12.3l3 3 6-6.3" fill="none" stroke="${on ? '#1B1030' : 'none'}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  x: '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
  chev: '<svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  left: '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  right: '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  arrow: '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  video: '<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="13" height="12" rx="3" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M16 10.5l5-3v9l-5-3z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>',
  slack: '<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 3.5v7M14.5 13.5v7M3.5 14.5h7M13.5 9.5h7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
  book: '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5zM4 20.5A2.5 2.5 0 0 0 6.5 23H20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>',
  play: '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M10 8.5l5.5 3.5-5.5 3.5z" fill="currentColor"/></svg>',
  chat: '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4.5h14a1.5 1.5 0 0 1 1.5 1.5v10a1.5 1.5 0 0 1-1.5 1.5H10l-4.5 3v-3H5A1.5 1.5 0 0 1 3.5 16V6A1.5 1.5 0 0 1 5 4.5z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>',
  people: '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8.5" r="3.2" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="17" cy="9.5" r="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3 19.5c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5M15.5 14.3c3 0 5.5 1.9 5.5 5.2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  timer: '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="13.5" r="7.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 9.5v4l2.5 1.5M9.5 2.5h5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  pen: '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1-4.5L15.5 5a2.1 2.1 0 0 1 3 3L8 18.5z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>',
  spark: '<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" fill="currentColor"/></svg>',
  cal: '<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="3.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3.5 10h17M8 3v4M16 3v4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  circle: '<svg width="44" height="44" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="20" fill="none" stroke="currentColor" stroke-width="2.5" style="color:var(--line-strong)"/></svg>'
};

/* ===== Render: shared pieces ===== */
function planMeta(p) {
  const time = `${relDay(p.date) === fmtDate(p.date) ? fmtDate(p.date) : relDay(p.date) + ' ' + fmtDate(p.date)} ${p.start}〜 · ${fmtDur(p.mins)}`;
  const style = p.kind === 'self' && p.style ? `<span class="tag tag--muted">${STYLES[p.style]}</span>` : '';
  return `<span class="tag tag--${p.kind}">${KINDS[p.kind].short}</span>${style}<span>${esc(time)}</span>`;
}
function joinable(p) { return !p.done && (p.kind === 'cowork' || p.kind === 'fb15'); }
function planCard(p) {
  const anim = S.ui.justAdded === p.id ? ' in' : '';
  const join = joinable(p) ? `<button class="join-btn" type="button" data-act="join" data-id="${p.id}">${I.video}参加</button>` : '';
  return `<li class="pc${p.done ? ' is-done' : ''}${anim}" data-plan="${p.id}">
    <button class="check" type="button" data-act="plan-toggle" data-id="${p.id}" aria-label="${p.done ? '未完了に戻す' : '完了にする'}" aria-pressed="${p.done}">${I.check(p.done)}</button>
    <button class="pc__main" type="button" data-act="plan-edit" data-id="${p.id}" aria-label="${esc(p.title)}を編集">
      <span class="pc__top">${planMeta(p)}</span>
      <span class="pc__t">${esc(p.title)}</span>
    </button>
    ${join}
    <button class="x" type="button" data-act="plan-del" data-id="${p.id}" aria-label="削除">${I.x}</button>
  </li>`;
}

/* ===== Views ===== */
function viewHome() {
  const t = today();
  const gap = lastStudyGap();
  const greet = gap === null ? 'はじめましょう。5分の読みものからでもOK。'
    : gap >= 14 ? 'おかえりなさい。久しぶりでも大丈夫、前回のメモから始めましょう。'
    : gap >= 3 ? `前回の学習から${gap}日。今日は5分だけでも。`
    : 'いいペースです。この調子でいきましょう。';
  return `<div class="page">
    <header class="ph">
      <div><h1>マイページ</h1><p class="ph__sub">${esc(greet)}</p></div>
      <button class="pill" type="button" data-act="toast" data-msg="プロフィールはプロトタイプでは未実装です">プロフィール</button>
    </header>
    <div class="tabs" role="group" aria-label="表示">
      <button type="button" aria-pressed="true">すべて</button>
      <button type="button" aria-pressed="false" data-act="toast" data-msg="プロトタイプでは「すべて」のみ表示します">進捗</button>
      <button type="button" aria-pressed="false" data-act="toast" data-msg="プロトタイプでは「すべて」のみ表示します">お気に入り</button>
      <button type="button" aria-pressed="false" data-act="toast" data-msg="プロトタイプでは「すべて」のみ表示します">閲覧履歴</button>
    </div>

    <section class="sec" aria-labelledby="h-next">
      <div class="sec__h"><h2 id="h-next">次の予定</h2><a class="more" href="#calendar">カレンダーを表示する</a></div>
      ${nowCard()}
    </section>

    <section class="sec" aria-labelledby="h-plans">
      <div class="sec__h"><h2 id="h-plans">学習の予定</h2></div>
      ${planList()}
    </section>

    <section class="sec" aria-labelledby="h-prog">
      <div class="sec__h"><h2 id="h-prog">進行中</h2><span class="more">すべてみる</span></div>
      <div class="grid2">
        ${lessonCard('a', LESSON.course, Math.round(30 + (S.steps.length / LESSON.steps.length) * 40), `お題：${LESSON.title}`, '#lesson')}
        ${lessonCard('b', 'ゼロからはじめるUI情報設計', 15, 'お題を把握する-デザインの前に始めること', '')}
      </div>
    </section>

    <section class="sec" aria-labelledby="h-log">
      <div class="sec__h"><h2 id="h-log">これまでの学習</h2><a class="more" href="#calendar">カレンダーで見る</a></div>
      ${statsBlock()}
    </section>

    <section class="sec" aria-labelledby="h-quick">
      <div class="sec__h"><h2 id="h-quick">PCを開けない日も、少しだけ</h2></div>
      <p class="sec__lead">5分からでも予定に入れられます。続けることがいちばん大事。</p>
      <div class="quick">
        <button type="button" data-act="quick" data-style="read"><span class="ic">${I.book}</span><div><b>読みもの 5分</b><span>明日の通勤時間に、ひとつ読む</span></div></button>
        <button type="button" data-act="quick" data-style="video"><span class="ic">${I.play}</span><div><b>動画だけ 15分</b><span>スマホで解説動画を見る</span></div></button>
        <button type="button" data-act="quick" data-style="slack"><span class="ic">${I.slack}</span><div><b>Slackだけ 5分</b><span>みんなのtimesにリアクションする</span></div></button>
      </div>
    </section>
  </div>`;
}

function nowCard() {
  const p = nextPlan();
  if (!p) {
    const cw = upcomingSessions('cowork')[0], fb = upcomingSessions('fb15')[0];
    return `<div class="cardx now now--empty"><div class="cardx__body">
      <div class="now__top"><span class="now__label"><span class="now__icon">${I.cal}</span>次はいつやる？</span></div>
      <p class="now__title">次の学習の予定がまだありません</p>
      <p class="now__meta">人と一緒の時間に決めておくと、続けやすくなります。</p>
      <div class="qopts">
        ${cw ? `<button class="qopt" type="button" data-act="add-session" data-key="${cw.key}"><b>${esc(cw.title)}</b><span>${relDay(cw.date)} ${fmtDate(cw.date)} ${cw.start}〜</span></button>` : ''}
        ${fb ? `<button class="qopt" type="button" data-act="add-session" data-key="${fb.key}"><b>15分フィードバックで見せる</b><span>${relDay(fb.date)} ${fmtDate(fb.date)} ${fb.start}〜</span></button>` : ''}
        <button class="qopt" type="button" data-act="plan-new"><b>自分で日時を決める</b><span>5分の読みものからOK</span></button>
      </div>
    </div><div class="cardx__band">${I.spark} 続いている人は、勉強する時間を先に決めています</div></div>`;
  }
  const t = today();
  const startIn = p.date === t ? toMin(p.start) - nowMin() : null;
  const when = p.date === t ? (startIn > 0 ? `あと${startIn >= 60 ? Math.floor(startIn / 60) + '時間' : ''}${startIn % 60 ? (startIn % 60) + '分' : ''}` : 'いまの予定') : `${relDay(p.date)}`;
  const last = lastLog();
  let acts, band;
  if (p.kind === 'cowork' || p.kind === 'fb15') {
    acts = `<button class="btn btn--primary" type="button" data-act="join" data-id="${p.id}">${I.video}Google Meetで参加</button>
      <button class="btn btn--sub" type="button" data-act="slack-page" data-id="${p.id}">${I.slack}Slackのページを開く</button>`;
    band = p.kind === 'fb15'
      ? `${I.spark} 見せる日です。あっているか分からないままでOK`
      : `${I.people} みんなと同じ時間に作業できます`;
  } else if (p.kind === 'fb') {
    acts = `<button class="btn btn--primary" type="button" data-act="fb-apply">${I.arrow}フィードバック応募画面へ</button>
      <button class="btn btn--sub" type="button" data-act="plan-edit" data-id="${p.id}">日時を変える</button>`;
    band = `${I.spark} 完成前でも出してOK。途中で見せるほうがうまくいきます`;
  } else {
    acts = `<a class="btn btn--primary" href="#lesson">${I.arrow}学習をはじめる</a>
      <button class="btn btn--sub" type="button" data-act="plan-toggle" data-id="${p.id}">${I.pen}終わった・メモを書く</button>`;
    band = last ? `<span>前回のメモ：${esc(last.text)}</span>` : `${I.spark} 5分だけでも、開いたら勝ち`;
  }
  return `<div class="cardx now"><div class="cardx__body">
      <div class="now__top">
        <span class="now__label"><span class="now__icon">${I.cal}</span>次の予定</span>
        <span class="now__when">${esc(when)}</span>
      </div>
      <p class="now__title">${esc(p.title)}</p>
      <p class="now__meta">${planMeta(p)}</p>
      <div class="now__acts">${acts}</div>
    </div><div class="cardx__band">${band}</div></div>`;
}

function planList() {
  const t = today(), tm = addDays(t, 1), tab = S.ui.tab;
  const inTab = (p) => (tab === 'today' ? p.date === t : tab === 'tomorrow' ? p.date === tm : true);
  const list = S.plans.filter(inTab).sort(sortPlans);
  const open = list.filter((p) => !p.done && (tab !== 'all' || p.date >= t || true));
  const done = list.filter((p) => p.done).reverse();
  const seg = [['today', '今日'], ['tomorrow', '明日'], ['all', 'すべて']]
    .map(([k, l]) => `<button type="button" data-act="tab" data-tab="${k}" aria-pressed="${tab === k}">${l}</button>`).join('');
  return `<div class="tabs tabs--full" role="group" aria-label="予定の表示切り替え">${seg}</div>
    ${open.length ? `<ul class="plans" aria-label="未完了の予定">${open.map(planCard).join('')}</ul>`
      : `<div class="empty">${I.circle}<p class="empty__t">${tab === 'tomorrow' ? '明日の予定はありません' : '予定がありません'}</p><p class="empty__s">下のバーから追加できます</p></div>`}
    ${done.length ? `<button class="fold" type="button" data-act="fold" aria-expanded="${S.ui.showDone}">完了 (${done.length}) ${I.chev}</button>
      ${S.ui.showDone ? `<ul class="plans" aria-label="完了した予定">${done.map(planCard).join('')}</ul>` : ''}` : ''}`;
}

function lessonCard(th, title, pct, next, href) {
  const inner = `<span class="lc__row">
      <span class="thumb thumb--${th}" aria-hidden="true">${th === 'a' ? 'UI Flow Challenge' : 'ゼロからはじめる UI情報設計'}</span>
      <span class="lc__main"><span class="lc__t" style="display:block">${esc(title)}</span><span class="bar" style="display:block"><span style="width:${pct}%"></span></span></span>
      <span class="lc__pct">${pct}<small>%</small></span>
    </span>`;
  const body = href ? `<a class="cardx__body" href="${href}">${inner}</a>` : `<button class="cardx__body" type="button" data-act="toast" data-msg="このレッスンはプロトタイプでは未実装です">${inner}</button>`;
  return `<div class="cardx">${body}<div class="cardx__band"><span class="tag tag--muted">次</span>${esc(next)}</div></div>`;
}

function statsBlock() {
  const t = today(), m = t.slice(0, 7);
  const days = [...studiedDates()].filter((d) => d.startsWith(m)).length;
  const mins = S.logs.filter((l) => l.date.startsWith(m)).reduce((a, l) => a + (l.mins || 0), 0);
  const gap = lastStudyGap();
  return `<div class="stats">
    <div class="stat"><b>${days}<small>日</small></b><span>今月学習した日</span></div>
    <div class="stat"><b>${(mins / 60).toFixed(1)}<small>時間</small></b><span>今月の学習時間</span></div>
    <div class="stat"><b>${gap === null ? '-' : gap === 0 ? '今日' : gap + '<small>日前</small>'}</b><span>最後に学習した日</span></div>
  </div>`;
}

/* ----- Calendar ----- */
function viewCalendar() {
  const [y, m] = S.ui.month.split('-').map(Number);
  const first = new Date(y, m - 1, 1), daysIn = new Date(y, m, 0).getDate(), t = today();
  const studied = studiedDates();
  let cells = '';
  for (let i = 0; i < first.getDay(); i++) cells += '<span class="cday is-blank" aria-hidden="true"></span>';
  for (let d = 1; d <= daysIn; d++) {
    const ds = `${y}-${pad(m)}-${pad(d)}`;
    const plans = S.plans.filter((p) => p.date === ds);
    const kinds = [...new Set(plans.map((p) => p.kind))];
    const dots = kinds.slice(0, 3).map((k) => `<i class="d-${k}"></i>`).join('');
    const cls = ['cday', ds === t && 'is-today', studied.has(ds) && 'is-studied', ds === S.ui.sel && 'is-sel'].filter(Boolean).join(' ');
    const label = `${m}月${d}日${studied.has(ds) ? '、学習した日' : ''}${plans.length ? `、予定${plans.length}件` : ''}`;
    cells += `<button type="button" class="${cls}" data-act="cal-day" data-date="${ds}" aria-label="${label}" aria-pressed="${ds === S.ui.sel}"><span class="n">${d}</span><span class="dots">${dots}</span></button>`;
  }
  return `<div class="page">
    <header class="ph">
      <div><h1>学習カレンダー</h1><p class="ph__sub">予定・作業会・見せる日・その日のメモを、ひとつに。</p></div>
      <button class="pill" type="button" data-act="plan-new">予定を追加</button>
    </header>
    ${statsBlock()}
    <div class="cal-wrap" style="margin-top:20px">
      <div class="cal">
        <div class="cal__head">
          <h2>${y}年${m}月</h2>
          <div><button class="icon-btn" type="button" data-act="cal-prev" aria-label="前の月">${I.left}</button><button class="icon-btn" type="button" data-act="cal-next" aria-label="次の月">${I.right}</button></div>
        </div>
        <div class="cal__grid">${WD.map((w) => `<span class="cal__wd">${w}</span>`).join('')}${cells}</div>
        <div class="legend">
          <span><i class="studied"></i>学習した日</span><span><i class="d-self"></i>自学習</span><span><i class="d-cowork"></i>作業会</span><span><i class="d-fb15"></i>15分FB（見せる日）</span><span><i class="d-fb"></i>オンラインFB</span>
        </div>
      </div>
      ${dayPanel(S.ui.sel)}
    </div>
  </div>`;
}

function dayPanel(ds) {
  const logs = S.logs.filter((l) => l.date === ds);
  const plans = S.plans.filter((p) => p.date === ds).sort(sortPlans);
  const mins = logs.reduce((a, l) => a + (l.mins || 0), 0);
  const ses = ds >= today() ? sessionsOn(ds).filter((s) => !S.plans.some((p) => p.sessionKey === s.key)) : [];
  const memo = (l) => S.ui.editLog === l.id
    ? `<div class="memo"><label class="sr" for="memo-edit">メモを編集</label><textarea id="memo-edit" maxlength="200">${esc(l.text)}</textarea>
        <div class="memo__acts" style="margin-top:8px"><button type="button" data-act="log-save" data-id="${l.id}">保存</button><button type="button" data-act="log-cancel">キャンセル</button></div></div>`
    : `<div class="memo">
        <div class="memo__top"><span class="tag tag--${l.tag}">${TAGS[l.tag]}</span><span>${fmtDur(l.mins || 0)}</span>${l.lesson ? `<span>· ${esc(l.lesson)}</span>` : ''}${(l.shared || []).map((s) => `<span class="tag tag--grad">${s === 'times' ? 'timesでシェア済' : '質問済'}</span>`).join('')}</div>
        <p class="memo__text">${esc(l.text)}</p>
        <div class="memo__acts">
          <button type="button" data-act="log-share" data-id="${l.id}" data-to="times">timesでシェア</button>
          <button type="button" data-act="log-share" data-id="${l.id}" data-to="question">質問する</button>
          <button type="button" data-act="log-edit" data-id="${l.id}">編集</button>
          <button type="button" class="danger" data-act="log-del" data-id="${l.id}">削除</button>
        </div></div>`;
  return `<section class="panel" aria-label="${fmtLong(ds)}の記録">
    <div class="panel__h"><h3>${fmtLong(ds)}</h3><span>${mins ? `学習 ${fmtDur(mins)}` : ds === today() ? '今日' : ''}</span></div>
    <p class="panel__sub">学習の終わりに書いたメモ</p>
    ${logs.length ? logs.map(memo).join('') : `<p class="none">${ds > today() ? 'まだ先の日です。' : 'この日のメモはありません。'}</p>`}
    <p class="panel__sub">予定</p>
    ${plans.length ? `<ul class="plans">${plans.map(planCard).join('')}</ul>` : '<p class="none">予定はありません。</p>'}
    ${ses.length ? `<p class="panel__sub">この日の作業会・フィードバック</p>${ses.map((s) => `<div class="ses"><div class="ses__b"><div class="ses__t">${esc(s.title)}</div><div class="ses__m">${s.start}〜 · ${fmtDur(s.mins)}</div></div><button class="btn btn--primary btn--sm" type="button" data-act="add-session" data-key="${s.key}">参加予定にする</button></div>`).join('')}` : ''}
    <div class="panel__foot"><button class="btn btn--sub btn--block" type="button" data-act="plan-new" data-date="${ds}">この日に予定を追加</button></div>
  </section>`;
}

/* ----- Lesson (お題) ----- */
function viewLesson() {
  const show = nextShowDay();
  const f = S.ui.postFilter;
  const posts = POSTS.filter((p) => f === 'all' || p.ch === f);
  const steps = LESSON.steps.map((s, i) => {
    const on = S.steps.includes(s.id);
    const block = `<div class="step"><button class="check" type="button" data-act="step" data-id="${s.id}" aria-pressed="${on}" aria-label="Step ${s.id}を${on ? '未完了に戻す' : '完了にする'}">${I.check(on)}</button>
      <div><div class="step__no">STEP ${s.id}</div><h3 class="step__t">${esc(s.t)}</h3><p class="step__d">${esc(s.d)}</p></div></div>`;
    return i === 2 ? block + showBlock() : block;
  }).join('');
  return `<div class="page">
    <p class="crumb"><a href="#home">マイページ</a> › ${esc(LESSON.course)}</p>
    <header class="ph"><div><h1 style="font-size:28px">${esc(LESSON.title)}</h1><p class="ph__sub">お題 · 手を動かす · 進捗 ${S.steps.length}/${LESSON.steps.length}</p></div></header>
    <div class="lesson-wrap">
      <div>
        <article class="article">
          <p class="article__lead">出張申請ソフトの「承認する側」の体験を考えます。正解はひとつではありません。迷ったところこそ、途中で見せるチャンスです。</p>
          ${steps}
        </article>
        <section class="sec" aria-labelledby="h-posts" style="margin-top:36px">
          <div class="sec__h"><h2 id="h-posts">このお題のみんなの投稿</h2></div>
          <p class="sec__lead">公開OKの times・質問・フィードバックです。途中で出している人がたくさんいます。</p>
          <div class="tabs" role="group" aria-label="投稿の絞り込み">
            ${[['all', 'すべて'], ['times', 'times'], ['question', '未経験質問'], ['fb', 'フィードバック']].map(([k, l]) => `<button type="button" data-act="post-filter" data-pf="${k}" aria-pressed="${f === k}">${l}</button>`).join('')}
          </div>
          <div class="posts">
            ${posts.map((p) => `<article class="post">
              <div class="post__h"><span class="post__av" aria-hidden="true">${esc(p.name[0])}</span><div><div class="post__n">${esc(p.name)}</div><div class="post__who">${esc(p.who)}</div></div><span class="post__ch tag ${p.ch === 'times' ? 'tag--self' : p.ch === 'question' ? 'tag--cowork' : 'tag--fb15'}">${CH[p.ch]}</span></div>
              <p class="post__text">${esc(p.text)}</p>
              <div class="post__f"><span class="tag tag--muted">${p.step}</span>${p.mid ? '<span class="tag tag--grad">途中で共有</span>' : ''}<span class="react">♡ ${p.reacts}</span><span class="react">返信 ${p.replies}</span></div>
            </article>`).join('')}
          </div>
          <p class="note">※ プロトタイプ用のサンプル投稿です。実装時は、公開OKにした投稿だけを表示します。</p>
        </section>
      </div>
      <div class="aside-stack">
        <div class="showday">
          <h3>見せる日</h3>
          ${show ? `<p>${relDay(show.date)} ${fmtDate(show.date)} ${show.start}〜<br>${esc(show.title)}</p><button class="btn btn--sub btn--block btn--sm" type="button" data-act="plan-edit" data-id="${show.id}">変更する</button>`
            : `<p>まだ決まっていません</p><button class="btn btn--primary btn--block btn--sm" type="button" data-act="plan-new" data-kind="fb15">見せる日を決める</button>`}
        </div>
        <div class="showday">
          <h3>今日はここまでにする？</h3>
          <p style="font-weight:500;font-size:14px">1行だけメモを残すと、次に始めるのがラクになります。そのまま times や質問の下書きにもなります。</p>
          <button class="btn btn--primary btn--block" type="button" data-act="finish">今日の学習を終える</button>
        </div>
      </div>
    </div>
  </div>`;
}

function showBlock() {
  const fb = upcomingSessions('fb15')[0];
  return `<section class="show" aria-labelledby="h-show">
    <h3 class="show__t" id="h-show"><span class="now__icon">${I.spark}</span>途中でも見せよう</h3>
    <p class="show__lead"><strong>あっているか分からないままでOK。</strong>完成してから見せるより、<strong>途中で見せるほうがうまくいきます。</strong>「どこで迷っているか」を一言添えるだけで、ちゃんと届きます。</p>
    <div class="places">
      <button class="place" type="button" data-act="place" data-place="times"><b>${I.pen}times</b><span>今日やったこと・迷っていることを、ひとりごとのように</span></button>
      <button class="place" type="button" data-act="place" data-place="question"><b>${I.chat}未経験質問チャンネル</b><span>「こんなこと聞いていいのかな」を歓迎する場所</span></button>
      <button class="place" type="button" data-act="place" data-place="fb15"><b>${I.timer}15分フィードバック</b><span>${fb ? `次回 ${relDay(fb.date)} ${fmtDate(fb.date)} ${fb.start}〜` : '画面を見せながら15分だけ相談'}</span></button>
      <button class="place" type="button" data-act="place" data-place="fb"><b>${I.people}フィードバック</b><span>作ったものに意見をもらう。完成前でもOK</span></button>
    </div>
  </section>`;
}

/* ===== Router / render ===== */
function route() { const r = location.hash.slice(1); return ['home', 'calendar', 'lesson'].includes(r) ? r : 'home'; }
function render() {
  const r = route();
  document.getElementById('view').innerHTML = r === 'calendar' ? viewCalendar() : r === 'lesson' ? viewLesson() : viewHome();
  document.querySelectorAll('[data-nav]').forEach((a) => {
    const on = a.dataset.nav === r;
    a.classList.toggle('is-on', on);
    if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  const n = S.plans.filter((p) => !p.done && p.date === today()).length;
  const b = document.getElementById('cal-badge');
  b.hidden = !n; b.textContent = n;
  S.ui.justAdded = null;
}
window.addEventListener('hashchange', () => { render(); document.getElementById('main').scrollTo?.(0, 0); window.scrollTo(0, 0); });

/* ===== Toast / links / clipboard ===== */
let toastTimer;
function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg; el.classList.add('is-on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('is-on'), 2400);
}
function openExt(url, label) {
  if (url) window.open(url, '_blank', 'noopener');
  else toast(`${label}を開きます（プロトタイプ：URL未設定）`);
}
async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch (e) {
    const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (_) { /* noop */ }
    ta.remove(); return ok;
  }
}

/* ===== Mutations ===== */
function commit() { save(); render(); }
function addPlan(p) { const np = { id: uid(), done: false, ...p }; S.plans.push(np); S.ui.justAdded = np.id; return np; }
function addSessionPlan(key, title) {
  const [sid, date] = key.split('@');
  const s = SESSIONS.find((x) => x.id === sid);
  if (!s) return null;
  const exist = S.plans.find((p) => p.sessionKey === key);
  if (exist) return exist;
  return addPlan({ kind: s.kind, title: title || (s.kind === 'fb15' ? '15分フィードバックで見せる' : s.title), date, start: s.start, mins: s.mins, sessionKey: key });
}
function removePlan(id) {
  const el = document.querySelector(`[data-plan="${id}"]`);
  const go = () => { S.plans = S.plans.filter((p) => p.id !== id); commit(); };
  if (el) { el.classList.add('out'); setTimeout(go, 180); } else go();
}

/* ===== Drum roll ===== */
const ITEM_H = 40;
function drum(name, values, sel, fmt, label) {
  return `<div class="drum" tabindex="0" role="listbox" aria-label="${label}" data-drum="${name}">
    <div class="drum__pad"></div>
    ${values.map((v) => `<div class="drum__item${v === sel ? ' is-sel' : ''}" role="option" aria-selected="${v === sel}" data-v="${v}">${fmt(v)}</div>`).join('')}
    <div class="drum__pad"></div></div>`;
}
function wireDrums(root, onChange) {
  root.querySelectorAll('.drum').forEach((el) => {
    const items = [...el.querySelectorAll('.drum__item')];
    const setIdx = (i, smooth) => el.scrollTo({ top: i * ITEM_H, behavior: smooth ? 'smooth' : 'auto' });
    const cur = Math.max(0, items.findIndex((x) => x.classList.contains('is-sel')));
    requestAnimationFrame(() => setIdx(cur, false));
    let tm;
    el.addEventListener('scroll', () => {
      clearTimeout(tm);
      tm = setTimeout(() => {
        const i = Math.min(items.length - 1, Math.max(0, Math.round(el.scrollTop / ITEM_H)));
        items.forEach((x, j) => { x.classList.toggle('is-sel', j === i); x.setAttribute('aria-selected', j === i); });
        onChange(el.dataset.drum, Number(items[i].dataset.v));
      }, 90);
    });
    el.addEventListener('click', (e) => { const it = e.target.closest('.drum__item'); if (it) setIdx(items.indexOf(it), true); });
    el.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
      e.preventDefault();
      const i = Math.round(el.scrollTop / ITEM_H) + (e.key === 'ArrowDown' ? 1 : -1);
      setIdx(Math.min(items.length - 1, Math.max(0, i)), true);
    });
  });
}
const HOURS = Array.from({ length: 24 }, (_, i) => i);
const MINS5 = Array.from({ length: 12 }, (_, i) => i * 5);
const DURS = Array.from({ length: 48 }, (_, i) => (i + 1) * 5); // 5分〜4時間

/* ===== Dialog ===== */
const dlg = document.getElementById('dlg');
let F = null;          // form state of the open sheet
let sheetRender = null;
function openSheet(renderFn) {
  sheetRender = renderFn;
  paintSheet();
  if (!dlg.open) dlg.showModal();
}
function paintSheet() {
  dlg.innerHTML = sheetRender();
  wireDrums(dlg, (name, v) => { F[name] = v; if (F.onDrum) F.onDrum(); });
}
function closeSheet() { dlg.close(); F = null; sheetRender = null; }
dlg.addEventListener('close', () => { F = null; sheetRender = null; });
dlg.addEventListener('click', (e) => { if (e.target === dlg) closeSheet(); });

/* ----- 予定を追加 / 編集 ----- */
function openPlan(opts = {}) {
  const t = today();
  const p = opts.id ? S.plans.find((x) => x.id === opts.id) : null;
  const base = p || {};
  const [h, mi] = (base.start || '21:00').split(':').map(Number);
  F = {
    id: p ? p.id : null,
    kind: base.kind || opts.kind || 'self',
    style: base.style || opts.style || 'hands',
    title: base.title || '',
    date: base.date || opts.date || t,
    h, m: mi - (mi % 5),
    mins: base.mins || opts.mins || 30,
    sessionKey: base.sessionKey || null
  };
  if (opts.style && !p) { F.mins = opts.style === 'video' ? 15 : 5; F.date = addDays(t, 1); F.h = opts.style === 'read' ? 8 : 21; F.m = 0; F.title = opts.style === 'read' ? '読みものを1つ読む' : opts.style === 'video' ? '解説動画を1本見る' : 'Slackでみんなのtimesを見る'; }
  openSheet(planSheet);
}
function planSheet() {
  const editing = !!F.id;
  const seg = Object.entries(KINDS).map(([k, v]) => `<button type="button" data-f="kind" data-v="${k}" aria-pressed="${F.kind === k}">${v.short}</button>`).join('');
  let body = '';
  if (F.kind === 'self' || F.kind === 'fb') {
    const days = Array.from({ length: 21 }, (_, i) => addDays(today(), i)).map((d) => {
      const pd = parse(d);
      return `<button type="button" data-f="date" data-v="${d}" aria-pressed="${F.date === d}" class="${sessionsOn(d).length ? 'has-ev' : ''}" aria-label="${fmtLong(d)}${sessionsOn(d).length ? '、作業会あり' : ''}"><small>${i18nDay(d)}</small>${pd.getDate()}</button>`;
    }).join('');
    const ses = sessionsOn(F.date).filter((s) => !(F.date === today() && toMin(s.start) + s.mins < nowMin()));
    body += F.kind === 'fb' ? `
      <div class="hint" style="margin-top:16px"><span class="now__icon">${I.people}</span><div class="hint__b"><b>オンラインフィードバックは、いつもの応募画面から</b>応募の締切や提出日を予定に入れておくと、そこまでに進めやすくなります。<div style="margin-top:8px"><button class="link-btn" type="button" data-act="fb-apply">フィードバック応募画面へ ${I.arrow}</button></div></div></div>` : `
      <label class="fl">やること</label>
      <div class="chips" role="group" aria-label="やること">${Object.entries(STYLES).map(([k, v]) => `<button type="button" data-f="style" data-v="${k}" aria-pressed="${F.style === k}">${v}</button>`).join('')}</div>
      <p class="fh">PCを開けない日は「読みもの」「動画」「Slackだけ」でも。5分から入れられます。</p>`;
    body += `
      <label class="fl" for="f-title">タイトル</label>
      <div class="fw"><input id="f-title" class="fi" maxlength="60" value="${esc(F.title)}" placeholder="${F.kind === 'fb' ? '例：承認フローのワイヤーを提出する' : `例：${LESSON.title}（Step 3）`}"></div>
      <span class="fl">日にち</span>
      <div class="days" role="group" aria-label="日にち">${days}</div>
      ${ses.length && F.kind === 'self' ? `<div class="hint"><span class="now__icon">${I.people}</span><div class="hint__b"><b>この日は、みんなと一緒にできる時間があります</b>${ses.map((s) => `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:8px"><span>${esc(s.title)}　${s.start}〜（${fmtDur(s.mins)}）</span><button class="btn btn--primary btn--sm" type="button" data-act="pick-session" data-key="${s.key}">一緒にやる</button></div>`).join('')}</div></div>` : ''}
      <span class="fl">はじめる時間・学習時間（5分きざみ）</span>
      <div class="drums">
        ${drum('h', HOURS, F.h, (v) => pad(v), '時')}<span class="drum-sep">:</span>${drum('m', MINS5, F.m, (v) => pad(v), '分')}
        <span class="drum-sep" style="width:14px"></span>${drum('mins', DURS, F.mins, (v) => fmtDur(v), '学習時間')}
      </div>
      <div class="drum-cap"><span>時</span><span class="sp"></span><span>分</span><span class="sp" style="width:14px"></span><span>学習時間</span></div>`;
  } else {
    const list = upcomingSessions(F.kind);
    body += `
      <p class="fh" style="margin-top:16px">${F.kind === 'cowork' ? 'カメラオフ・無言でもOK。同じ時間にみんなで作業します。' : '画面を見せながら15分だけ相談できます。途中でも、迷っていることがあればOK。'}</p>
      <span class="fl">参加する回を選ぶ</span>
      <div class="opts" role="radiogroup" aria-label="参加する回">
        ${list.map((s) => `<button class="opt" type="button" role="radio" data-f="session" data-v="${s.key}" aria-checked="${F.sessionKey === s.key}"><span class="radio"></span><span class="opt__b"><span class="opt__t" style="display:block">${relDay(s.date)} ${fmtDate(s.date)} ${s.start}〜</span><span class="opt__m" style="display:block">${esc(s.title)} · ${fmtDur(s.mins)} · Google Meet</span></span></button>`).join('')}
      </div>
      <label class="fl" for="f-title">メモ（任意）</label>
      <div class="fw"><input id="f-title" class="fi" maxlength="60" value="${esc(F.title)}" placeholder="${F.kind === 'fb15' ? '例：承認フローを見せる' : '例：Step 4のワイヤーを進める'}"></div>`;
  }
  const canSave = F.kind === 'cowork' || F.kind === 'fb15' ? !!F.sessionKey : true;
  return `<div class="sh__head"><button type="button" data-act="sheet-close">キャンセル</button><h2 id="dlg-title">${editing ? '予定を編集' : '予定を追加'}</h2><button class="end" type="button" data-act="plan-save" ${canSave ? '' : 'disabled'}>保存</button></div>
    <div class="sh__body">
      <span class="fl">種類</span>
      <div class="segc" role="group" aria-label="予定の種類">${seg}</div>
      ${body}
      ${editing ? `<div class="fw" style="margin-top:24px"><button class="btn btn--danger btn--block" type="button" data-act="plan-del-sheet">この予定を削除</button></div>` : ''}
    </div>`;
}
function i18nDay(d) { const n = diffDays(today(), d); return n === 0 ? '今日' : n === 1 ? '明日' : WD[parse(d).getDay()]; }
function savePlan() {
  const title = (dlg.querySelector('#f-title')?.value || '').trim();
  let data;
  if (F.kind === 'cowork' || F.kind === 'fb15') {
    const [sid, date] = F.sessionKey.split('@');
    const s = SESSIONS.find((x) => x.id === sid);
    data = { kind: F.kind, title: title || (F.kind === 'fb15' ? '15分フィードバックで見せる' : s.title), date, start: s.start, mins: s.mins, sessionKey: F.sessionKey, style: null };
  } else {
    data = { kind: F.kind, style: F.kind === 'self' ? F.style : null, title: title || (F.kind === 'fb' ? 'オンラインフィードバックに提出する' : `${STYLES[F.style]}の学習`), date: F.date, start: `${pad(F.h)}:${pad(F.m)}`, mins: F.mins, sessionKey: null };
  }
  if (F.id) Object.assign(S.plans.find((p) => p.id === F.id), data);
  else addPlan(data);
  const msg = F.id ? '予定を更新しました' : `${relDay(data.date)} ${data.start}〜 の予定を追加しました`;
  closeSheet(); commit(); toast(msg);
}

/* ----- 今日の学習を終える（メモ） ----- */
function openFinish(opts = {}) {
  const t = today();
  const donePlan = opts.planId ? S.plans.find((p) => p.id === opts.planId) : null;
  const todays = S.plans.filter((p) => p.date === t && p.kind === 'self');
  const mins = donePlan ? donePlan.mins : (todays.reduce((a, p) => a + p.mins, 0) || 30);
  const lessonName = donePlan && donePlan.kind === 'self' ? donePlan.title : LESSON.title;
  F = {
    mode: donePlan ? 'plan' : 'day', planId: donePlan ? donePlan.id : null,
    h: Math.min(5, Math.floor(mins / 60)), m: mins % 60 - (mins % 5),
    tag: 'stuck', text: '', lesson: lessonName,
    next: null, out: 'times', draftEdited: false, draft: '', step: 'write',
    onDrum: () => updateDraft()
  };
  const cw = upcomingSessions('cowork')[0], fb = upcomingSessions('fb15')[0];
  F.nextOpts = [];
  if (fb) F.nextOpts.push({ k: 'fb:' + fb.key, t: '15分フィードバックで見せる', m: `${relDay(fb.date)} ${fmtDate(fb.date)} ${fb.start}〜 · 見せる日にする`, label: `${relDay(fb.date)}の15分フィードバック` });
  if (cw) F.nextOpts.push({ k: 'cw:' + cw.key, t: cw.title + 'で続きをやる', m: `${relDay(cw.date)} ${fmtDate(cw.date)} ${cw.start}〜 · みんなと一緒に`, label: `${relDay(cw.date)}の${cw.title}` });
  F.nextOpts.push({ k: 'tomorrow', t: '明日、5分だけ読みもの', m: `${fmtDate(addDays(t, 1))} 21:00〜 · 5分`, label: '明日の21時' });
  F.nextOpts.push({ k: 'custom', t: '自分で日時を決める', m: '保存したあとに予定の画面を開きます', label: '' });
  const already = nextPlan();
  F.next = already && already.date > t ? 'keep' : (F.nextOpts[0] && F.nextOpts[0].k);
  if (already && already.date > t) F.nextOpts.unshift({ k: 'keep', t: '予定どおり', m: `${relDay(already.date)} ${fmtDate(already.date)} ${already.start}〜 ${already.title}`, label: `${relDay(already.date)} ${already.start}` });
  updateDraft(true);
  openSheet(finishSheet);
}
function nextLabel() { const o = F.nextOpts.find((x) => x.k === F.next); return o ? o.label : ''; }
function buildDraft(kind, text, tag, lesson, mins, next) {
  const body = text.trim() || '（ここに1行）';
  if (kind === 'question') {
    return `【お題】${lesson}\n【${TAGS[tag]}】${body}\n【自分で考えたこと】\n【見てほしいところ】\n\nデザイン未経験です。途中ですが、ヒントをもらえるとうれしいです。`;
  }
  return `今日の学習：${lesson}（${fmtDur(mins)}）\n${TAGS[tag]}：${body}${next ? `\n次は ${next} にやります！` : ''}`;
}
function updateDraft(force) {
  if (!F || (F.draftEdited && !force)) return;
  F.draft = buildDraft(F.out, F.text, F.tag, F.lesson, F.h * 60 + F.m, nextLabel());
  const ta = dlg.querySelector('#f-draft');
  if (ta) ta.value = F.draft;
}
function finishSheet() {
  if (F.step === 'join') return joinSheet();
  const isPlan = F.mode === 'plan';
  return `<div class="sh__head"><button type="button" data-act="sheet-close">キャンセル</button><h2 id="dlg-title">${isPlan ? 'おつかれさまでした' : '今日の学習を終える'}</h2>${isPlan ? '<button class="end" type="button" data-act="skip-memo">書かずに完了</button>' : '<span></span>'}</div>
    <div class="sh__body">
      <span class="fl">今日の学習時間（5分きざみ）</span>
      <div class="drums">${drum('h', [0, 1, 2, 3, 4, 5], F.h, (v) => `${v}時間`, '時間')}${drum('m', MINS5, F.m, (v) => `${v}分`, '分')}</div>

      <span class="fl">1行だけメモする</span>
      <div class="chips" role="group" aria-label="メモの種類">${Object.entries(TAGS).map(([k, v]) => `<button type="button" data-f="tag" data-v="${k}" aria-pressed="${F.tag === k}">${v}</button>`).join('')}</div>
      <div class="fw" style="margin-top:10px"><label class="sr" for="f-text">今日のメモ</label>
        <textarea id="f-text" class="fi" maxlength="140" rows="2" placeholder="${F.tag === 'learned' ? '例：承認者は会議の合間にスマホで見る前提だと、情報を減らせると分かった' : F.tag === 'unclear' ? '例：差し戻し後の画面をどこまで描けばいいか分からない' : '例：金額と日付、どっちを先に見せるか迷ってる'}">${esc(F.text)}</textarea></div>
      <p class="fh">あっているか分からないままでOK。次に始めるとき、ここから再開できます。</p>

      <span class="fl">次はいつやる？</span>
      <div class="opts" role="radiogroup" aria-label="次の予定">
        ${F.nextOpts.map((o) => `<button class="opt" type="button" role="radio" data-f="next" data-v="${o.k}" aria-checked="${F.next === o.k}"><span class="radio"></span><span class="opt__b"><span class="opt__t" style="display:block">${esc(o.t)}</span><span class="opt__m" style="display:block">${esc(o.m)}</span></span></button>`).join('')}
      </div>

      <span class="fl">このメモの下書き（書き直さずにそのまま投稿できます）</span>
      <div class="segc" role="group" aria-label="下書きの投稿先"><button type="button" data-f="out" data-v="times" aria-pressed="${F.out === 'times'}">timesでシェア</button><button type="button" data-f="out" data-v="question" aria-pressed="${F.out === 'question'}">未経験質問チャンネル</button></div>
      <div class="prev" style="margin-top:10px"><div class="prev__h"><span>${F.out === 'times' ? '#times-わらみ' : '#未経験質問'}</span><span>編集できます</span></div>
        <label class="sr" for="f-draft">下書き</label><textarea id="f-draft">${esc(F.draft)}</textarea></div>
    </div>
    <div class="sh__foot">
      <button class="btn btn--primary btn--block" type="button" data-act="finish-save" data-to="${F.out}">${I.slack}保存して${F.out === 'times' ? 'timesでシェア' : '質問チャンネルで聞く'}</button>
      <button class="btn btn--sub btn--block" type="button" data-act="finish-save" data-to="self">自分だけに保存</button>
    </div>`;
}
function joinSheet() {
  return `<div class="sh__head"><button type="button" data-act="join-back">戻る</button><h2 id="dlg-title">Slackに参加する</h2><span></span></div>
    <div class="sh__body"><div class="joinbox">
      <span class="now__icon" style="width:48px;height:48px;border-radius:24px">${I.slack}</span>
      <h3>BONOのSlackに参加しませんか？</h3>
      <p>times・未経験質問チャンネル・作業会の案内はSlackにあります。参加すると、このメモをそのまま投稿できます。メモはもう保存してあります。</p>
      <button class="btn btn--primary" type="button" data-act="join-slack">Slackに参加して投稿する</button>
      <button class="btn btn--sub" type="button" data-act="sheet-close">今回は保存だけにする</button>
    </div></div>`;
}
function saveFinish(to) {
  const t = today();
  const text = (dlg.querySelector('#f-text')?.value || F.text).trim();
  const draft = dlg.querySelector('#f-draft')?.value || F.draft;
  const mins = F.h * 60 + F.m;
  if (text) S.logs.push({ id: uid(), date: t, mins, tag: F.tag, text, lesson: F.lesson, shared: [] });
  else if (mins) S.logs.push({ id: uid(), date: t, mins, tag: 'learned', text: '（メモなし）', lesson: F.lesson, shared: [] });
  const log = S.logs[S.logs.length - 1];
  if (F.planId) { const p = S.plans.find((x) => x.id === F.planId); if (p) p.done = true; }
  else S.plans.filter((p) => p.date === t && p.kind === 'self').forEach((p) => { p.done = true; });
  let openCustom = false;
  if (F.next && F.next !== 'keep') {
    if (F.next.startsWith('fb:') || F.next.startsWith('cw:')) addSessionPlan(F.next.slice(3), F.next.startsWith('fb:') ? '15分フィードバックで見せる' : `${F.lesson}の続き`);
    else if (F.next === 'tomorrow') addPlan({ kind: 'self', style: 'read', title: '読みものを1つ読む（5分）', date: addDays(t, 1), start: '21:00', mins: 5 });
    else if (F.next === 'custom') openCustom = true;
  }
  save();
  if (to === 'self') { closeSheet(); render(); toast('メモをカレンダーに保存しました'); if (openCustom) openPlan(); return; }
  F.pending = { to, draft, logId: log && log.id, openCustom };
  if (!S.slackJoined) { F.step = 'join'; paintSheet(); render(); return; }
  share(to, draft, log && log.id); closeSheet(); render(); if (openCustom) openPlan();
}
async function share(to, draft, logId) {
  const ok = await copy(draft);
  const log = S.logs.find((l) => l.id === logId);
  if (log) { log.shared = [...new Set([...(log.shared || []), to])]; save(); }
  openExt(to === 'times' ? CONFIG.slack.times : CONFIG.slack.question, to === 'times' ? 'times' : '未経験質問チャンネル');
  setTimeout(() => toast(ok ? '下書きをコピーしました。Slackに貼り付けて投稿できます' : 'Slackを開きました'), 400);
}

/* ----- 見せる場（お題の入り口） ----- */
function openPlace(place) {
  F = { place, out: place === 'question' ? 'question' : 'times' };
  const l = lastLog();
  F.draft = buildDraft(F.out, l && l.text !== '（メモなし）' ? l.text : '', l ? l.tag : 'stuck', LESSON.title, l ? l.mins : 30, '');
  openSheet(placeSheet);
}
function placeSheet() {
  const p = F.place;
  if (F.step === 'join') return joinSheet();
  const head = (t) => `<div class="sh__head"><button type="button" data-act="sheet-close">閉じる</button><h2 id="dlg-title">${t}</h2><span></span></div>`;
  if (p === 'times' || p === 'question') {
    return `${head(p === 'times' ? 'timesに書く' : '未経験質問チャンネルで聞く')}
      <div class="sh__body">
        <div class="hint" style="margin-top:16px"><span class="now__icon">${I.spark}</span><div class="hint__b">${p === 'times' ? '<b>timesは、自分のための場所です</b>独り言のように「今日やったこと」「迷っていること」を書くだけでOK。反応がつくと、続ける力になります。' : '<b>基本的な質問ほど、歓迎されています</b>「お題」「困っていること」「見てほしいところ」の順に書くと、答えやすくなります。'}</div></div>
        <span class="fl">下書き（前回のメモから作りました）</span>
        <div class="prev"><div class="prev__h"><span>${p === 'times' ? '#times-わらみ' : '#未経験質問'}</span><span>編集できます</span></div><label class="sr" for="f-draft">下書き</label><textarea id="f-draft">${esc(F.draft)}</textarea></div>
      </div>
      <div class="sh__foot"><button class="btn btn--primary btn--block" type="button" data-act="place-share">${I.slack}コピーしてSlackで開く</button></div>`;
  }
  if (p === 'fb15') {
    const list = upcomingSessions('fb15').slice(0, 4);
    return `${head('15分フィードバック')}
      <div class="sh__body">
        <div class="hint" style="margin-top:16px"><span class="now__icon">${I.timer}</span><div class="hint__b"><b>画面を見せながら、15分だけ</b>完成していなくてOK。「どこで迷っているか」を一言用意しておけば十分です。</div></div>
        <span class="fl">見せる日にする回を選ぶ</span>
        <div class="opts">${list.map((s) => { const added = S.plans.some((x) => x.sessionKey === s.key); return `<div class="opt"><span class="opt__b"><span class="opt__t" style="display:block">${relDay(s.date)} ${fmtDate(s.date)} ${s.start}〜</span><span class="opt__m" style="display:block">Google Meet · ${fmtDur(s.mins)}</span></span>${added ? '<span class="tag tag--grad">予定に追加済み</span>' : `<button class="btn btn--primary btn--sm" type="button" data-act="add-session" data-key="${s.key}">見せる日にする</button>`}</div>`; }).join('')}</div>
      </div>
      <div class="sh__foot"><button class="btn btn--sub btn--block" type="button" data-act="open-link" data-url="slack.fb15" data-label="15分フィードバックのSlackページ">${I.slack}Slackのページを開く</button></div>`;
  }
  return `${head('フィードバック')}
    <div class="sh__body">
      <div class="hint" style="margin-top:16px"><span class="now__icon">${I.people}</span><div class="hint__b"><b>作ったものに、意見をもらう</b>完成前でも出してOK。途中で見せるほうが、直す範囲が小さくてすみます。</div></div>
      <span class="fl">締切を予定に入れておく</span>
      <div class="fw"><button class="btn btn--sub btn--block" type="button" data-act="plan-new" data-kind="fb">提出日を予定に追加</button></div>
    </div>
    <div class="sh__foot"><button class="btn btn--primary btn--block" type="button" data-act="fb-apply">${I.arrow}フィードバック応募画面へ</button></div>`;
}

/* ===== Events ===== */
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act], [data-f]');
  if (!el) return;

  /* sheet form fields */
  if (el.dataset.f && F) {
    const k = el.dataset.f, v = el.dataset.v;
    const titleEl = dlg.querySelector('#f-title'); if (titleEl) F.title = titleEl.value;
    const textEl = dlg.querySelector('#f-text'); if (textEl) F.text = textEl.value;
    if (k === 'kind') { F.kind = v; F.sessionKey = null; }
    else if (k === 'session') F.sessionKey = v;
    else if (k === 'out') { F.out = v; F.draftEdited = false; }
    else F[k] = v;
    if (sheetRender === finishSheet) updateDraft(true);
    const sc = dlg.querySelector('.sh__body')?.scrollTop || 0;
    paintSheet();
    const body = dlg.querySelector('.sh__body'); if (body) body.scrollTop = sc;
    return;
  }

  const a = el.dataset.act, id = el.dataset.id;
  switch (a) {
    case 'toast': toast(el.dataset.msg); break;
    case 'tab': S.ui.tab = el.dataset.tab; commit(); break;
    case 'fold': S.ui.showDone = !S.ui.showDone; commit(); break;
    case 'plan-new':
      if (dlg.open) closeSheet();
      openPlan({ date: el.dataset.date, kind: el.dataset.kind }); break;
    case 'plan-edit': if (dlg.open) closeSheet(); openPlan({ id }); break;
    case 'plan-save': savePlan(); break;
    case 'plan-del': removePlan(id); toast('予定を削除しました'); break;
    case 'plan-del-sheet': { const pid = F.id; closeSheet(); removePlan(pid); toast('予定を削除しました'); break; }
    case 'plan-toggle': {
      const p = S.plans.find((x) => x.id === id); if (!p) break;
      if (p.done) { p.done = false; commit(); }
      else { p.done = true; save(); render(); openFinish({ planId: p.id }); }
      break;
    }
    case 'pick-session': { F.kind = SESSIONS.find((s) => s.id === el.dataset.key.split('@')[0]).kind; F.sessionKey = el.dataset.key; paintSheet(); break; }
    case 'add-session': { const p = addSessionPlan(el.dataset.key); commit(); if (dlg.open && sheetRender === placeSheet) paintSheet(); toast(p ? `${relDay(p.date)} ${p.start}〜 を予定に入れました` : '追加できませんでした'); break; }
    case 'quick': openPlan({ style: el.dataset.style }); break;
    case 'join': { const p = S.plans.find((x) => x.id === id); openExt(p && p.kind === 'fb15' ? CONFIG.meet.fb15 : CONFIG.meet.cowork, `${p ? KINDS[p.kind].label : ''}のGoogle Meet`); break; }
    case 'slack-page': { const p = S.plans.find((x) => x.id === id); openExt(p && p.kind === 'fb15' ? CONFIG.slack.fb15 : CONFIG.slack.cowork, `${p ? KINDS[p.kind].label : ''}のSlackページ`); break; }
    case 'open-link': { const [g, k] = el.dataset.url.split('.'); openExt(CONFIG[g][k], el.dataset.label); break; }
    case 'fb-apply': openExt(CONFIG.feedbackApply, 'オンラインフィードバックの応募画面'); break;
    case 'finish': if (dlg.open) closeSheet(); openFinish(); break;
    case 'skip-memo': closeSheet(); toast('完了にしました。おつかれさまでした'); break;
    case 'finish-save': saveFinish(el.dataset.to); break;
    case 'join-back': if (sheetRender === finishSheet && !F.nextOpts) { closeSheet(); break; } F.step = 'write'; paintSheet(); break;
    case 'join-slack': {
      S.slackJoined = true; save();
      openExt(CONFIG.slackInvite, 'BONOのSlack招待ページ');
      const pend = F.pending;
      if (pend) { setTimeout(() => share(pend.to, pend.draft, pend.logId), 600); closeSheet(); render(); if (pend.openCustom) openPlan(); }
      else { F.step = null; paintSheet(); }
      break;
    }
    case 'sheet-close': closeSheet(); break;
    case 'cal-prev': case 'cal-next': {
      const [y, m] = S.ui.month.split('-').map(Number);
      const d = new Date(y, m - 1 + (a === 'cal-next' ? 1 : -1), 1);
      S.ui.month = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; commit(); break;
    }
    case 'cal-day': S.ui.sel = el.dataset.date; S.ui.editLog = null; commit(); break;
    case 'log-edit': S.ui.editLog = id; render(); document.getElementById('memo-edit')?.focus(); break;
    case 'log-cancel': S.ui.editLog = null; render(); break;
    case 'log-save': { const l = S.logs.find((x) => x.id === id); const v = document.getElementById('memo-edit').value.trim(); if (l && v) l.text = v; S.ui.editLog = null; commit(); toast('メモを更新しました'); break; }
    case 'log-del': S.logs = S.logs.filter((x) => x.id !== id); commit(); toast('メモを削除しました'); break;
    case 'log-share': {
      const l = S.logs.find((x) => x.id === id); if (!l) break;
      const draft = buildDraft(el.dataset.to, l.text, l.tag, l.lesson || LESSON.title, l.mins || 0, '');
      if (!S.slackJoined) { F = { step: 'join', pending: { to: el.dataset.to, draft, logId: id } }; openSheet(finishSheet); }
      else { share(el.dataset.to, draft, id); setTimeout(render, 500); }
      break;
    }
    case 'step': {
      const n = Number(id);
      S.steps = S.steps.includes(n) ? S.steps.filter((x) => x !== n) : [...S.steps, n];
      commit(); break;
    }
    case 'post-filter': S.ui.postFilter = el.dataset.pf; commit(); break;
    case 'place': openPlace(el.dataset.place); break;
    case 'place-share': {
      const draft = dlg.querySelector('#f-draft').value;
      if (!S.slackJoined) { F.pending = { to: F.out, draft, logId: null }; F.step = 'join'; paintSheet(); }
      else { share(F.out, draft, null); closeSheet(); }
      break;
    }
    default: break;
  }
});

dlg.addEventListener('input', (e) => {
  if (!F) return;
  if (e.target.id === 'f-text') { F.text = e.target.value; updateDraft(); }
  if (e.target.id === 'f-draft') { F.draft = e.target.value; F.draftEdited = true; }
  if (e.target.id === 'f-title') F.title = e.target.value;
});
dlg.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.id === 'f-title' && !e.isComposing) { e.preventDefault(); dlg.querySelector('[data-act="plan-save"]')?.click(); }
});

/* 日付が変わったら再描画 */
let lastDay = today();
setInterval(() => { if (today() !== lastDay) { lastDay = today(); render(); } }, 60000);

render();
