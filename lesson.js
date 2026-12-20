/* =====================================================================
   lesson.js – המנוע המשותף לכל דפי השיעור
   כל דף שיעור מגדיר את התוכן שלו (סרטונים, דף סיכום, משבצות חידון)
   וקורא ל-initLesson({...}).
   ===================================================================== */

/* ---------- עזרי תצוגה מתמטית ----------
   M('a_n = a_1*q^{n-1}')  →  נוסחה בשורה
   _  כתב תחתון, ^ חזקה, \f{מונה}{מכנה} שבר, \s{...} שורש, * כפל (·), - מינוס (−)  */
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function M0(s){
  s = String(s); let i = 0, out = '';
  const grp = () => {
    if (s[i] === '{') { let d = 1, j = i + 1; while (j < s.length && d) { if (s[j] === '{') d++; else if (s[j] === '}') d--; j++; }
      const g = s.slice(i + 1, j - 1); i = j; return M0(g); }
    let j = i; if (s[j] === '-') j++;
    while (j < s.length && /[0-9A-Za-z.]/.test(s[j])) j++;
    if (j === i) j++;
    const g = s.slice(i, j); i = j; return M0(g);
  };
  while (i < s.length) {
    const c = s[i];
    if (c === '\\') { const k = s[i + 1]; i += 2;
      if (k === 'f') { const a = grp(), b = grp(); out += `<span class="fr"><span>${a}</span><span>${b}</span></span>`; }
      else if (k === 's') { out += `√<span class="sq">${grp()}</span>`; } }
    else if (c === '^') { i++; out += '<sup>' + grp() + '</sup>'; }
    else if (c === '_') { i++; out += '<sub>' + grp() + '</sub>'; }
    else if (/[A-Za-z]/.test(c)) { out += '<i>' + c + '</i>'; i++; }
    else if (c === '-') { out += '−'; i++; }
    else if (c === '*') { out += '·'; i++; }
    else { out += esc(c); i++; }
  }
  return out;
}
const M = s => `<span class="m" dir="ltr">${M0(s)}</span>`;
const MB = s => `<div class="mb">${M(s)}</div>`;
const P = x => x < 0 ? `(${x})` : `${x}`;

/* ---------- עזרי הגרלה וחישוב ---------- */
const ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const near = (a, b) => Math.abs(a - b) < 1e-9;
/* תשובה לא שלמה (שבר) מתקבלת גם כמספר עשרוני מעוגל ל-2 ספרות */
const close = (g, a) => near(g, a) || (!Number.isInteger(a) && Math.abs(g - a) <= 0.006);
const gs = (a1, q, n) => q === 1 ? a1 * n : a1 * (q ** n - 1) / (q - 1);          // סכום n איברים
const sumTerms = (a1, q, n) => { let s = 0, t = a1; for (let i = 0; i < n; i++) { s += t; t *= q; } return s; };
/* מספר כשבר יפה: 0.5 → ½ בתצוגה */
function frac(v){
  if (Number.isInteger(v)) return String(v);
  for (let d = 2; d <= 30; d++) { const n = v * d; if (Math.abs(n - Math.round(n)) < 1e-9) { const nn = Math.round(n); return `${nn < 0 ? '-' : ''}\\f{${Math.abs(nn)}}{${d}}`; } }
  return String(+v.toFixed(3));
}

/* ---------- בחירה מרובה: עוזר ליצירת שאלה ---------- */
function choiceQ(options, correct, extra){ // options: מערך HTML; correct: אינדקס במערך המקורי
  const order = shuffle(options.map((_, i) => i));
  const q = { type: 'choice', options: order.map(i => options[i]), ans: order.indexOf(correct) };
  if (extra && extra.traps) q.traps = extra.traps.map(t => ({ v: order.indexOf(t.i), m: t.m }));
  return Object.assign({}, extra || {}, q);
}

/* =====================================================================
   מצב ושמירה
   ===================================================================== */
let C = null, S = null, resetArmed = false;
const defState = () => ({ videos: {}, quiz: null, qh: { attempts: 0, best: 0, passed: false, seen: {}, lastWrong: null } });
function save(){
  try { localStorage.setItem(C.key, JSON.stringify(S)); } catch (e) {}
  if (window.UNIT) UNIT.setStages(C.n, [S.qh.passed]);
}

function parseNum(str){
  let s = String(str).trim().replace(/\s+/g, '').replace(/[−–]/g, '-').replace(',', '.');
  if (!s) return null;
  const f = s.match(/^(-?\d+(?:\.\d+)?)\/(-?\d+(?:\.\d+)?)$/);
  if (f) { const d = +f[2]; return d === 0 ? NaN : +f[1] / d; }
  if (/^-?(\d+\.?\d*|\.\d+)$/.test(s)) return +s;
  return NaN;
}
function fmtAns(v){
  if (Number.isInteger(v)) return M(String(v));
  const f = frac(v);
  return f.includes('\\f') ? M(f) + ` (${String(+v.toFixed(3)).replace('-', '−')})` : M(f);
}

/* ---------- סרטונים ---------- */
const ytId = u => { const m = String(u).match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/); return m ? m[1] : null; };
const vKeys = () => Object.keys(C.videos);
const isT = () => !!(window.UNIT && UNIT.isTeacher());
const allWatched = () => isT() || vKeys().every(k => S.videos[k]);
function videoBox(k){
  const v = C.videos[k], done = S.videos[k];
  let player;
  if (!v.src) player = `<div class="vph"><div class="vph-ico">▶</div><div>כאן יוטמע הסרטון</div><div class="muted small">${esc(v.len || '')}</div></div>`;
  else if (ytId(v.src)) player = `<div class="vwrap"><div id="yt-${k}"></div></div>`;
  else player = `<div class="vwrap"><video controls preload="metadata" playsinline src="${esc(v.src)}" data-vid="${k}"></video></div>`;
  const status = done ? '<span class="ok-badge">✓ נצפה עד הסוף</span>'
    : !v.src ? `<button class="btn ghost small" data-act="watch" data-k="${k}">סימון: צפיתי עד הסוף (מצב הדגמה)</button>`
    : '<span class="muted small">צפו עד הסוף כדי להמשיך</span>';
  return `<section class="card" id="video-${k}"><h3>${esc(v.title)}</h3>${player}<div class="vstatus">${status}</div></section>`;
}
function setupPlayers(){
  document.querySelectorAll('video[data-vid]').forEach(v => v.addEventListener('ended', () => watched(v.dataset.vid)));
  const yts = vKeys().filter(k => C.videos[k].src && ytId(C.videos[k].src) && document.getElementById('yt-' + k));
  if (!yts.length) return;
  const make = () => yts.forEach(k => new YT.Player('yt-' + k, { videoId: ytId(C.videos[k].src), playerVars: { rel: 0, playsinline: 1 },
    events: { onStateChange: e => { if (e.data === YT.PlayerState.ENDED) watched(k); } } }));
  if (window.YT && YT.Player) make();
  else { window.onYouTubeIframeAPIReady = make;
    if (!document.getElementById('ytapi')) { const s = document.createElement('script'); s.id = 'ytapi'; s.src = 'https://www.youtube.com/iframe_api'; document.head.appendChild(s); } }
}
function watched(k){ if (S.videos[k]) return; S.videos[k] = true; S.vt = S.vt || {}; S.vt[k] = new Date().toISOString(); save(); render(); if (allWatched()) setTimeout(() => goTo('#summary'), 50); }

/* ---------- מצגת ----------
   src יכול להיות: קישור Google Slides, קישור Canva (view), שם קובץ PDF או PPTX שנמצא באותה תיקייה, או כל קישור אחר */
function slidesBox(){
  const sl = C.slides; if (!sl) return '';
  const src = (sl.src || '').trim(), title = esc(sl.title || 'מצגת השיעור');
  if (sl.images && sl.images.length) {
    const n = sl.images.length, i = Math.min(S.slide || 0, n - 1);
    return `<section class="card" id="slides"><h3>📊 ${title}</h3>
      <a class="carousel" id="slidelink" href="${esc(sl.images[i])}" target="_blank" rel="noopener" title="הגדלת השקף"><img id="slideimg" src="${esc(sl.images[i])}" alt="שקף ${i + 1} מתוך ${n}" loading="lazy"></a>
      <div class="cnav"><button class="btn small ghost" data-act="slide" data-d="-1" ${i === 0 ? 'disabled' : ''} aria-label="השקף הקודם">→ הקודם</button>
        <span class="muted small" id="slidecount">${i + 1} / ${n}</span>
        <button class="btn small ghost" data-act="slide" data-d="1" ${i === n - 1 ? 'disabled' : ''} aria-label="השקף הבא">הבא ←</button></div>
      <div class="vstatus">${sl.pdf ? `<a class="link" href="${esc(sl.pdf)}" target="_blank" rel="noopener">↗ פתיחת המצגת המלאה (PDF)</a>` : ''}</div></section>`;
  }
  if (!src) return `<section class="card" id="slides"><h3>📊 ${title}</h3><div class="vph"><div class="vph-ico">📊</div><div>כאן תוצג המצגת</div><div class="muted small">${esc(sl.note || 'Google Slides, Canva, PDF או PowerPoint')}</div></div></section>`;
  let embed = src, kind = 'web';
  const g = src.match(/docs\.google\.com\/presentation\/d\/(?:e\/)?([\w-]+)/);
  if (g) { embed = src.includes('/d/e/') ? src.replace(/\/(pub|edit|embed)[^]*$/, '/embed?start=false&loop=false') : `https://docs.google.com/presentation/d/${g[1]}/embed?start=false&loop=false`; kind = 'google'; }
  else if (/canva\.com\/design\//.test(src)) { embed = src.split('?')[0].replace(/\/(edit|view)$/, '/view') + '?embed'; kind = 'canva'; }
  else if (/\.pdf($|[?#])/i.test(src)) { kind = 'pdf'; }
  else if (/\.pptx?($|[?#])/i.test(src)) { const abs = new URL(src, location.href).href; embed = 'https://view.officeapps.live.com/op/embed.aspx?src=' + encodeURIComponent(abs); kind = 'pptx'; }
  const open = kind === 'pptx' ? `<a class="link" href="${esc(src)}" download>⬇️ הורדת המצגת</a>` : `<a class="link" href="${esc(src)}" target="_blank" rel="noopener">↗ פתיחה בחלון מלא</a>`;
  return `<section class="card" id="slides"><h3>📊 ${title}</h3>
    <div class="sframe ${kind === 'pdf' ? 'pdf' : ''}"><iframe src="${esc(embed)}" title="${title}" loading="lazy" allowfullscreen></iframe></div>
    <div class="vstatus">${open}</div></section>`;
}

/* ---------- חידון ---------- */
function newQuiz(){
  const H = S.qh; H.seen = H.seen || {};
  const items = C.slots.map((sl, si) => {
    const seen = H.seen[si] || [];
    let pool = sl.tpls.filter(t => !seen.includes(t.id));
    if (!pool.length) { const last = seen[seen.length - 1]; pool = sl.tpls.filter(t => t.id !== last); H.seen[si] = []; }
    const t = pick(pool); (H.seen[si] = H.seen[si] || []).push(t.id);
    return Object.assign({ slot: si, tid: t.id }, t.gen());
  });
  S.quiz = { items, draft: {}, submitted: false };
  save(); render(); goTo('#quiz');
}
function submitQuiz(){
  const Q = S.quiz, msg = $('#qmsg');
  const missing = Q.items.map((it, i) => (Q.draft[i] === undefined || Q.draft[i] === '') ? i + 1 : 0).filter(Boolean);
  if (missing.length) { msg.textContent = `עוד לא ענית על שאלה ${missing.join(', ')}.`; return; }
  const bad = Q.items.map((it, i) => it.type === 'num' && isNaN(parseNum(Q.draft[i])) ? i + 1 : 0).filter(Boolean);
  if (bad.length) { msg.textContent = `התשובה בשאלה ${bad.join(', ')} אינה מספר. אפשר לכתוב מספר שלם, עשרוני או שבר כמו 1/2.`; return; }
  Q.res = Q.items.map((it, i) => {
    const given = it.type === 'num' ? parseNum(Q.draft[i]) : +Q.draft[i];
    const ok = it.type === 'num' ? close(given, it.ans) : given === it.ans;
    let trap = null;
    if (!ok && it.traps) for (const t of it.traps) if (near(t.v, given) && !near(t.v, it.ans)) { trap = t.m; break; }
    return { ok, trap };
  });
  Q.submitted = true;
  Q.score = Q.res.filter(r => r.ok).length;
  const pct = Math.round(Q.score / Q.items.length * 100);
  const H = S.qh, now = new Date().toISOString();
  const att = { t: now, score: Q.score, n: Q.items.length, pct, ok: Q.res.map(r => r.ok), slots: Q.items.map(it => it.slot) };
  if (!H.bestAt || pct > H.bestAt.pct) H.bestAt = att;
  H.attempts++; H.best = Math.max(H.best, pct); if (pct >= C.passQuiz && !H.passed) { H.passed = true; H.passedAt = now; }
  H.lastWrong = Q.res.map((r, i) => r.ok ? null : Q.items[i].slot).filter(x => x !== null);
  save(); render(); goTo('#quiz');
}
function qCard(it, i, Q){
  const sl = C.slots[it.slot], sub = Q.submitted, r = sub ? Q.res[i] : null;
  const label = sl.trap ? '⚠️ שאלת מלכודת · קראו בעיון' : sl.mistake ? '🔍 מצא את הטעות בפתרון' : esc(sl.name);
  let h = `<div class="q ${sl.trap ? 'trap' : ''} ${sl.mistake ? 'mist' : ''} ${sub ? (r.ok ? 'right' : 'wrong') : ''}">
    <div class="qhead"><span class="qnum">${i + 1}</span><span class="slotname">${label}</span></div>
    <div class="qtext">${it.q}</div>`;
  if (it.type === 'num') {
    const val = Q.draft[i] !== undefined ? Q.draft[i] : '';
    h += `<input class="ans" type="text" autocomplete="off" dir="ltr" data-qi="${i}" placeholder="תשובה" aria-label="תשובה לשאלה ${i + 1}" value="${esc(val)}" ${sub ? 'disabled' : ''}>`;
  } else {
    h += '<div class="opts">' + it.options.map((o, j) => {
      const chosen = Q.draft[i] !== undefined && +Q.draft[i] === j;
      const cls = sub ? (j === it.ans ? 'correct' : chosen ? 'chosen-wrong' : '') : '';
      return `<label class="opt ${cls}"><input type="radio" name="q${i}" value="${j}" data-qi="${i}" ${chosen ? 'checked' : ''} ${sub ? 'disabled' : ''}><span>${o}</span></label>`;
    }).join('') + '</div>';
  }
  if (sub) {
    h += `<div class="fb">${r.ok ? '<b class="okc">✓ נכון</b>' : `<b class="badc">✗ לא נכון</b> · ${it.type === 'num' ? 'התשובה הנכונה: ' + fmtAns(it.ans) : 'התשובה הנכונה מסומנת בירוק'}`}</div>`;
    if (!r.ok && r.trap) h += `<div class="hint">💡 ${r.trap}</div>`;
    h += `<div class="explain"><b>הסבר:</b> ${it.explain}</div>`;
    if (!r.ok && (it.slide != null || (it.video == null && sl.slide != null))) { const P = it.slide != null ? it : sl;
      h += `<button class="link" data-act="goslide" data-k="${P.slide}">📊 לחזרה במצגת: שקף ${P.slide}${P.where ? ' – ' + esc(P.where) : ''}</button>`; }
    else if (!r.ok) { const P = it.video ? it : sl; const v = C.videos[P.video] || C.videos[vKeys()[0]];
      const k = C.videos[P.video] ? P.video : vKeys()[0], at = P.at != null ? P.at : '';
      const mm = at !== '' ? ` (דקה ${Math.floor(at / 60)}:${String(Math.floor(at % 60)).padStart(2, '0')})` : '';
      h += `<button class="link" data-act="gotovideo" data-k="${k}" data-at="${at}">📺 לחזרה בסרטון: ${esc(v.title)}${P.where ? ' – ' + esc(P.where) : ''}${mm}</button>`; }
  }
  return h + '</div>';
}
function nextLessonText(){
  if (!window.UNIT) return '';
  const nx = UNIT.LESSONS[C.n];
  if (!nx) return 'זה היה השיעור האחרון ביחידה. בהצלחה בבגרות!';
  return `שיעור ${nx.n} – ${nx.title} – פתוח עכשיו.`;
}
/* ---------- דף סיכום לשליחה למורה ---------- */
const fmtDT = iso => { if (!iso) return ''; const d = new Date(iso); return d.toLocaleDateString('he-IL') + ' · ' + d.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' }); };
function reportData(){
  const H = S.qh, B = H.bestAt, name = window.UNIT ? UNIT.student() : '';
  const vids = vKeys().map(k => ({ title: C.videos[k].title, len: C.videos[k].len, ok: !!S.videos[k], t: (S.vt || {})[k] }));
  const rows = B ? B.slots.map((si, i) => ({ name: C.slots[si].name, ok: B.ok[i], si })) : [];
  return { H, B, name, vids, rows, review: rows.filter(r => !r.ok) };
}
function reportHtml(){
  const { H, B, name, vids, rows, review } = reportData();
  const allV = vids.every(v => v.ok), pass = H.passed;
  return `<div class="rp-back" id="report"><div class="rp-page" role="dialog" aria-modal="true" aria-labelledby="rp-t">
    <div class="rp-tools"><button class="btn small" data-act="rp-print">🖨️ הדפסה / שמירה כ-PDF</button>${navigator.share ? '<button class="btn small" data-act="rp-share">📤 שליחה</button>' : ''}<button class="btn small ghost" data-act="rp-copy">📋 העתקת טקסט</button><button class="btn small ghost" data-act="rp-close">סגירה</button><span class="small muted" id="rp-msg"></span></div>
    <div class="rp-head"><div class="small muted">סדרה הנדסית · בגרות 5 יח"ל</div><h2 id="rp-t">דף סיכום · שיעור ${C.n}: ${esc(C.title)}</h2></div>
    <table class="rp-t">
      <tr><th>שם התלמיד/ה</th><td><b>${esc(name)}</b></td></tr>
      <tr><th>הדף הופק</th><td>${fmtDT(new Date().toISOString())}</td></tr>
      <tr><th>צפייה בסרטונים</th><td>${allV ? '<span class="rp-ok">✓ צפה/תה בכל הסרטונים עד הסוף</span>' : '<span class="rp-no">✗ לא כל הסרטונים נצפו</span>'}
        <ul class="rp-l">${vids.map(v => `<li>${v.ok ? '✓' : '✗'} ${esc(v.title)}${v.len ? ` <span class="muted">(${esc(v.len.split('·')[0].trim())})</span>` : ''}${v.t ? ` <span class="muted">· ${fmtDT(v.t)}</span>` : ''}</li>`).join('')}</ul></td></tr>
      <tr><th>ציון בבוחן</th><td>${B ? `<b class="rp-big">${B.pct}%</b> (${B.score} מתוך ${B.n}) · ${pass ? '<span class="rp-ok">✓ עבר/ה</span>' : `<span class="rp-no">טרם עבר/ה (נדרש ${C.passQuiz}%)</span>`}` : 'טרם נפתר'}</td></tr>
      <tr><th>ניסיונות</th><td>${H.attempts}${H.passedAt ? ` · עבר/ה לראשונה ב-${fmtDT(H.passedAt)}` : ''}</td></tr>
    </table>
    ${rows.length ? `<h3>פירוט הבוחן <span class="small muted">(הניסיון הטוב ביותר)</span></h3><table class="rp-t rp-q">${rows.map((r, i) => `<tr><td>${i + 1}. ${esc(r.name)}</td><td>${r.ok ? '<span class="rp-ok">✓ נכון</span>' : '<span class="rp-no">✗ שגוי</span>'}</td></tr>`).join('')}</table>` : ''}
    <h3>נושאים לחיזוק</h3>
    <p>${review.length ? review.map(r => esc(r.name)).join(' · ') : 'אין – כל הכבוד! 🎉'}</p>
  </div></div>`;
}
function reportText(){
  const { H, B, name, vids, rows, review } = reportData();
  return [`דף סיכום · סדרה הנדסית · שיעור ${C.n}: ${C.title}`, `שם: ${name}`, `הופק: ${fmtDT(new Date().toISOString())}`,
    `סרטונים: ${vids.every(v => v.ok) ? 'צפה/תה בכל הסרטונים עד הסוף ✓' : 'לא כל הסרטונים נצפו'}`,
    B ? `ציון בבוחן: ${B.pct}% (${B.score} מתוך ${B.n}) – ${H.passed ? 'עבר/ה ✓' : 'טרם עבר/ה'}` : 'בוחן: טרם נפתר',
    `ניסיונות: ${H.attempts}`,
    ...rows.map((r, i) => `${i + 1}. ${r.name}: ${r.ok ? '✓' : '✗'}`),
    `נושאים לחיזוק: ${review.length ? review.map(r => r.name).join(', ') : 'אין'}`].join('\n');
}
function openReport(){ const old = $('#report'); if (old) old.remove(); document.body.insertAdjacentHTML('beforeend', reportHtml()); document.body.classList.add('rp-open'); }
function closeReport(){ const r = $('#report'); if (r) r.remove(); document.body.classList.remove('rp-open'); }
function quizHtml(){
  const H = S.qh, Q = S.quiz;
  let h = `<section class="card" id="quiz"><div class="row between"><h3>חידון · ${C.slots.length} שאלות</h3>${H.attempts ? `<span class="muted small">ניסיונות: ${H.attempts} · ציון הכי טוב: ${H.best}%</span>` : ''}</div>`;
  if (H.passed) h += `<div class="banner ok">✓ השלמת את השיעור! נתראה בכיתה. ${nextLessonText()}<br><button class="btn small" data-act="report">📄 דף סיכום לשליחה למורה</button> <a class="btn small ghost" style="display:inline-block;text-decoration:none;margin-top:8px" href="index.html">חזרה למפת היחידה</a></div><p class="muted small" style="margin-top:0">אפשר לנסות את החידון שוב לתרגול – הציון הטוב ביותר נשמר.</p>`;
  if (!Q) return h + `<p>כל שאלה בודקת מיומנות אחת. המספרים מוגרלים, כך שבכל ניסיון השאלות קצת שונות. כדי להשלים את השיעור צריך לפחות ${C.passQuiz}%.</p><button class="btn" data-act="newquiz">התחלת החידון</button></section>`;
  if (Q.submitted) {
    const pct = Math.round(Q.score / Q.items.length * 100), pass = pct >= C.passQuiz;
    h += `<div class="score ${pass ? 'ok' : 'bad'}"><b>${Q.score} מתוך ${Q.items.length}</b> · ${pct}% ${pass ? '– עברת!' : `– צריך לפחות ${C.passQuiz}%. עברו על ההסברים ונסו שוב.`}</div>`;
    if (!H.passed) h += `<p class="small muted" style="margin:0 0 10px">אפשר להפיק <button class="linkbtn" data-act="report">דף סיכום</button> כבר עכשיו, אבל עדיף לנסות שוב ולעבור קודם.</p>`;
  }
  Q.items.forEach((it, i) => h += qCard(it, i, Q));
  h += Q.submitted ? `<button class="btn" data-act="newquiz">ניסיון חדש (שאלות אחרות)</button>`
                   : `<div class="msg" id="qmsg" role="alert"></div><button class="btn" data-act="submitquiz">בדיקת החידון</button>`;
  return h + '</section>';
}

/* ---------- תצוגה ---------- */
function viewMain(){
  const many = vKeys().length > 1;
  let h = `<div class="card soft"><h2>לפני השיעור (בבית)</h2><p style="margin:0">${C.slides && C.slides.first ? 'עברו על המצגת, צפו בסרטון' : `צפו בסרטון${many ? ` (${vKeys().length} חלקים)` : ''}`}, קראו את ${C.summaryName || 'דף הסיכום'} ופתרו את החידון. כדי להשלים את השיעור צריך לפחות ${C.passQuiz}% בחידון – ומותר לנסות שוב כמה פעמים שרוצים.</p></div>`;
  if (C.slides && C.slides.first) h += slidesBox() + vKeys().map(videoBox).join('');
  else h += vKeys().map(videoBox).join('') + slidesBox();
  if (!allWatched()) return h + `<div class="card locked">🔒 ${C.summaryName || 'דף הסיכום'} והחידון${C.extraName ? ' ו' + C.extraName : ''} ייפתחו אחרי שתצפו ${many ? 'בכל חלקי הסרטון' : 'בסרטון'} עד הסוף.</div>`;
  h += `<details class="card summary" id="summary" ${S.quiz ? '' : 'open'}><summary><h3>📄 ${C.summaryName || 'דף סיכום'}</h3></summary>${C.summary()}</details>`;
  h += quizHtml();
  if (C.extra) h += C.extra();
  return h;
}
function renderHeader(){
  $('#hdr').innerHTML = `<a class="back" href="index.html">→ מפת היחידה</a>
    <div class="unit">סדרה הנדסית · בגרות 5 יח"ל · שיעור ${C.n} מתוך 4</div><h1>${esc(C.title)}</h1>${window.UNIT ? UNIT.whoHtml() : ''}`;
}
function renderDemo(){
  $('#demobar').innerHTML = isT()
    ? `<b>👩‍🏫 מצב מורה</b><span>כל החומרים פתוחים – סרטונים, סיכום וחידון.</span><span class="sp"></span>
    <button class="dbtn" data-act="tostudent">🎒 תלמיד</button>
    <button class="dbtn" data-act="theme" aria-label="מצב כהה/בהיר">🌓</button>`
    : `<b>שימו לב</b><span>ההתקדמות נשמרת בדפדפן הזה, לכל תלמיד בנפרד.</span><span class="sp"></span>
    <button class="dbtn" data-act="reset" id="resetbtn">איפוס השיעור</button>
    <button class="dbtn" data-act="theme" aria-label="מצב כהה/בהיר">🌓</button>`;
}
function render(){
  if (window.UNIT) UNIT.applyTheme();
  renderDemo(); renderHeader();
  const st = window.UNIT ? UNIT.status(C.n) : { state: 'open' };
  if (st.state === 'locked') {
    $('#main').innerHTML = `<div class="card locked">🔒 השיעור עדיין נעול.<br>${st.reasons.map(esc).join('<br>')}<br><a class="btn" style="display:inline-block;text-decoration:none;margin-top:12px" href="index.html">חזרה למפת היחידה</a></div>`;
    return;
  }
  $('#main').innerHTML = viewMain();
  setupPlayers();
}
function goTo(sel){ const el = $(sel); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }

function moveSlide(d){
  const n = C.slides.images.length, i = Math.max(0, Math.min(n - 1, (S.slide || 0) + d));
  if (i === (S.slide || 0)) return;
  S.slide = i; save();
  const img = $('#slideimg'); if (!img) return;
  img.src = C.slides.images[i]; const ln = $('#slidelink'); if (ln) ln.href = C.slides.images[i]; img.alt = `שקף ${i + 1} מתוך ${n}`;
  $('#slidecount').textContent = `${i + 1} / ${n}`;
  document.querySelectorAll('[data-act=slide]').forEach(b => b.disabled = (+b.dataset.d < 0 ? i === 0 : i === n - 1));
  const nx = new Image(); nx.src = C.slides.images[Math.min(n - 1, i + 1)];
}
function bindEvents(){
  let tx = null;
  document.addEventListener('touchstart', e => { tx = e.target.closest('.carousel') ? e.touches[0].clientX : null; }, { passive: true });
  document.addEventListener('touchend', e => { if (tx === null) return; const dx = e.changedTouches[0].clientX - tx; tx = null;
    if (Math.abs(dx) > 40) moveSlide(dx > 0 ? 1 : -1); });   /* בעברית: החלקה ימינה = השקף הבא */
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#report')) { closeReport(); return; } if (!C.slides || !C.slides.images || !$('#slideimg')) return;
    if (e.target.closest('input')) return;
    if (e.key === 'ArrowLeft') moveSlide(1); else if (e.key === 'ArrowRight') moveSlide(-1); });

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const a = b.dataset.act;
    if (a === 'slide') moveSlide(+b.dataset.d);
    else if (a === 'goslide') { const n = C.slides.images.length, tg = Math.max(0, Math.min(n - 1, +b.dataset.k - 1)); moveSlide(tg - (S.slide || 0)); goTo('#slides'); }
    else if (a === 'watch') watched(b.dataset.k);
    else if (a === 'newquiz') newQuiz();
    else if (a === 'submitquiz') submitQuiz();
    else if (a === 'report') openReport();
    else if (a === 'rp-close') closeReport();
    else if (a === 'rp-print') window.print();
    else if (a === 'rp-share') navigator.share({ title: `דף סיכום · שיעור ${C.n}`, text: reportText() }).catch(() => {});
    else if (a === 'rp-copy') { const m = $('#rp-msg'); (navigator.clipboard ? navigator.clipboard.writeText(reportText()) : Promise.reject()).then(() => { m.textContent = 'הועתק ✓ – אפשר להדביק בוואטסאפ או במייל'; }, () => { m.textContent = 'לא הצלחתי להעתיק – אפשר לצלם את המסך'; }); }
    else if (a === 'gotovideo') { goTo('#video-' + b.dataset.k);
      const vd = document.querySelector(`video[data-vid="${b.dataset.k}"]`);
      if (vd && b.dataset.at !== '') { vd.currentTime = +b.dataset.at; vd.play().catch(() => {}); } }
    else if (a === 'theme') { if (window.UNIT) UNIT.toggleTheme(); }
    else if (a === 'tostudent') { UNIT.teacherLogout(); render(); window.scrollTo({ top: 0 }); }
    else if (a === 'reset') {
      if (!resetArmed) { resetArmed = true; b.textContent = 'לחצו שוב לאישור האיפוס'; setTimeout(() => { resetArmed = false; const r = $('#resetbtn'); if (r) r.textContent = 'איפוס השיעור'; }, 3000); return; }
      resetArmed = false; S = defState(); save(); render(); window.scrollTo({ top: 0 });
    }
  });
  document.addEventListener('input', e => {
    const t = e.target;
    if (t.dataset.qi !== undefined && S.quiz && !S.quiz.submitted) { S.quiz.draft[t.dataset.qi] = t.value; save(); }
  });
  document.addEventListener('change', e => {
    const t = e.target;
    if (t.type === 'radio' && t.dataset.qi !== undefined && S.quiz && !S.quiz.submitted) { S.quiz.draft[t.dataset.qi] = t.value; save(); }
  });
  window.addEventListener('pageshow', ev => { if (ev.persisted) render(); });
}

function initLesson(cfg){
  C = Object.assign({ passQuiz: 80 }, cfg);
  const start = () => {
    if (window.UNIT) C.key = UNIT.lessonKey(cfg.key);
    try { S = Object.assign(defState(), JSON.parse(localStorage.getItem(C.key) || '{}')); } catch (e) { S = defState(); }
    S.videos = S.videos || {}; S.qh = Object.assign(defState().qh, S.qh || {});
    bindEvents(); save(); render();
  };
  if (window.UNIT) UNIT.needName(start); else start();
}
