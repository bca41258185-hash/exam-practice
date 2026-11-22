const DATA = window.BANK_DATA;
const LAWS = ["建築技術規則","建築法","建築物無障礙設施設計規範","政府採購法","公寓大廈管理條例","建築師法","都市更新條例","國土計畫法","都市計畫法","營造業法"];
const COMMON = new Set(LAWS);
const SETS = { c5: new Set(LAWS.slice(0, 5)), c8: new Set(LAWS.slice(0, 8)), c10: new Set(LAWS) };
const BANKNAME = { c5: "五法", c8: "八法", c10: "十法", oth: "非十部法規", all: "所有法規" };
const CORE = () => SETS[bank] || SETS.c10;
const fw = s => String(s).replace(/[Ａ-Ｄ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0));
DATA.forEach((q, i) => {
  q.id = q.year + "-" + q.no;
  const a = fw(q.ans);
  q.accept = /一律給分/.test(a) ? ["A","B","C","D"] : [...new Set(a.match(/[A-D]/g) || [])];
  q.corrected = !/^[A-D]$/.test(a);
  // 章節鍵：技術規則用「編・章」，其他法規用第一層標題
  q.chap = q.law === "建築技術規則" ? (q.h1.replace(/（.*$/,"").replace(/^第.編\s*/,"") + "・" + (q.h2 || "（本編不分章）")) : (q.h1 || "");
  q.sub = q.law === "建築技術規則" ? q.h3 : (q.h2 || "");
});
const GROUPS = (() => { const c = {}; DATA.forEach(q => { c[q.g] = (c[q.g] || 0) + 1; }); return Object.keys(c).sort((a, b) => (a === "其他法規") - (b === "其他法規") || c[b] - c[a]); })();
SETS.oth = new Set(GROUPS.filter(g => !COMMON.has(g)));
let bank = "c10";
const bankPool = () => DATA.filter(q => bank === "all" || SETS[bank].has(q.g));

// ---------- 作答紀錄（每個裝置各自保存） ----------
const KEY = "lawquiz-v2", OLDKEY = "lawquiz-v1", HKEY = "lawquiz-hist-v1";
let rec = {}, hist = [];
try {
  const v2 = localStorage.getItem(KEY);
  if (v2) rec = JSON.parse(v2) || {};
  else { const old = JSON.parse(localStorage.getItem(OLDKEY) || "{}") || {}; for (const k in old) { const q = /^\d+$/.test(k) ? DATA[+k] : null; if (q) rec[q.id] = old[k]; } }
} catch (e) { rec = {}; }
try { hist = JSON.parse(localStorage.getItem(HKEY) || "[]") || []; } catch (e) { hist = []; }
const SKEY = "lawquiz-star-v1";
let stars = new Set();
try { stars = new Set(JSON.parse(localStorage.getItem(SKEY) || "[]") || []); } catch (e) { stars = new Set(); }
const saveStars = () => { try { localStorage.setItem(SKEY, JSON.stringify([...stars])); } catch (e) {} };
function toggleStar() {
  const q = S && S.list[S.i]; if (!q) return;
  if (stars.has(q.id)) stars.delete(q.id); else stars.add(q.id);
  saveStars();
  const b = $("star"); if (b) { const on = stars.has(q.id); b.setAttribute("aria-pressed", String(on)); b.textContent = on ? "★ 已標記" : "☆ 標記"; }
}
const saveHist = () => { try { localStorage.setItem(HKEY, JSON.stringify(hist)); } catch (e) {} };
const BYID = new Map(DATA.map(q => [q.id, q]));
function addHist() {
  const answered = S.list.filter(q => S.picks[q.id] != null).length; if (!answered && mode !== "exam") return;
  const ok = S.list.filter(q => S.picks[q.id] != null && q.accept.includes(S.picks[q.id])).length;
  const lawSel = $("law").value;
  hist.unshift({ t: Date.now(), mode, scope: lawSel || BANKNAME[bank] + "混合", n: S.list.length, answered, ok, ids: S.list.map(q => q.id), picks: S.picks });
  if (hist.length > 200) hist.length = 200;
  saveHist();
}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(rec)); } catch (e) {} };
function mark(q, ok) { const r = rec[q.id] || { n: 0, ok: 0, last: null }; if (r.first == null) r.first = ok; r.n++; if (ok) r.ok++; r.last = ok; rec[q.id] = r; save(); stats(); }
function stats() {
  const v = Object.values(rec); const n = v.reduce((a, r) => a + r.n, 0); const ok = v.reduce((a, r) => a + r.ok, 0);
  $("s-done").textContent = v.length; $("s-rate").textContent = n ? Math.round(ok / n * 100) + "%" : "–";
  $("s-wrong").textContent = v.filter(r => r.last === false).length;
}
const $ = id => document.getElementById(id);

// ---------- 篩選 ----------
function fillSelect(el, items, keep) {
  const prev = keep ? el.value : "";
  el.innerHTML = items.map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join("");
  if (items.some(([v]) => v === prev)) el.value = prev;
}
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
function fillLaws() {
  const bp = bankPool();
  const groups = bank === "all" || bank === "oth" ? GROUPS.filter(l => bank === "all" || SETS.oth.has(l)) : LAWS.filter(l => SETS[bank].has(l));
  fillSelect($("law"), [["", `${BANKNAME[bank]}混合出題（${bp.length} 題）`], ...groups.map(l => [l, `${l}（${bp.filter(q => q.g === l).length}）`])], true);
  $("total").textContent = bp.length;
}
function refreshFilters() {
  const law = $("law").value;
  const pool = bankPool().filter(q => !law || q.g === law);
  const chaps = [...new Set(pool.map(q => q.chap).filter(Boolean))];
  fillSelect($("chap"), [["", !law ? "請先選一部法規" : chaps.length ? `全部章節（${pool.length} 題）` : "本法規未分章節"], ...chaps.map(c => [c, `${c}（${pool.filter(q => q.chap === c).length}）`])], true);
  $("chap").disabled = !law || !chaps.length;
  const pool2 = pool.filter(q => !$("chap").value || q.chap === $("chap").value);
  const years = [...new Set(pool2.map(q => q.year))].sort((a, b) => a - b);
  fillSelect($("year"), [["", "全部年度"], ...years.map(y => [String(y), `${y} 年（${pool2.filter(q => q.year === y).length}）`])], true);
}
function selection() {
  const law = $("law").value, ch = $("chap").value, y = $("year").value;
  return bankPool().filter(q => (!law || q.g === law) && (!ch || q.chap === ch) && (!y || q.year === +y));
}
function setBank(b) {
  bank = b; ["c5", "c8", "c10", "oth", "all"].forEach(k => $("b-" + k).setAttribute("aria-pressed", String(k === b)));
  fillLaws(); refreshFilters();
}
["c5", "c8", "c10", "oth", "all"].forEach(k => $("b-" + k).onclick = () => { setBank(k); syncN(); });
fillLaws(); $("law").value = "";
["law", "chap", "year"].forEach(id => $(id).addEventListener("change", () => { refreshFilters(); syncN(); }));
// 依各法規在題庫中的比例分配題數（最大餘數法），再各自隨機抽題
function proportional(pool, n) {
  const by = {}; pool.forEach(q => (by[q.g] = by[q.g] || []).push(q));
  const keys = Object.keys(by); const tot = pool.length;
  const alloc = keys.map(k => { const x = n * by[k].length / tot; return { k, n: Math.floor(x), r: x - Math.floor(x) }; });
  let left = n - alloc.reduce((a, b) => a + b.n, 0);
  alloc.sort((a, b) => b.r - a.r).forEach(a => { if (left > 0 && a.n < by[a.k].length) { a.n++; left--; } });
  return shuffle(alloc.flatMap(a => shuffle(by[a.k]).slice(0, a.n)));
}

let mode = "prac", order = "seq";
function setMode(m) {
  mode = m;
  [["m-prac", "prac"], ["m-wrong", "wrong"], ["m-exam", "exam"]].forEach(([id, v]) => $(id).setAttribute("aria-pressed", String(v === m)));
  $("pracOpts").hidden = m === "exam";
  if (m === "exam" && !$("qN").value) $("qN").value = 80;
  syncN();
}
function syncN() {
  const v = $("qN").value;
  document.querySelectorAll('[data-n]').forEach(b => b.setAttribute("aria-pressed", String(b.dataset.n === v)));
  $("qNhint").textContent = !$("law").value && (mode === "exam" || (mode === "prac" && order === "rand")) ? "混合出題：依各法規出題比例隨機抽" + (v ? " " + v + " 題" : "（留空＝全部）") : v ? (mode === "exam" && !$("law").value ? "依出題比例抽題" : mode === "exam" || order === "rand" || mode === "wrong" ? "隨機抽出" : "依條文順序取前 " + v + " 題") : "留空＝範圍內全部";
}
document.querySelectorAll('[data-n]').forEach(b => b.onclick = () => { $("qN").value = b.dataset.n; syncN(); });
$("qN").addEventListener("input", syncN);
$("m-prac").onclick = () => setMode("prac"); $("m-wrong").onclick = () => setMode("wrong"); $("m-exam").onclick = () => setMode("exam");
$("o-seq").onclick = () => { order = "seq"; $("o-seq").setAttribute("aria-pressed", "true"); $("o-rand").setAttribute("aria-pressed", "false"); syncN(); };
$("o-rand").onclick = () => { order = "rand"; $("o-rand").setAttribute("aria-pressed", "true"); $("o-seq").setAttribute("aria-pressed", "false"); syncN(); };
$("reset").onclick = () => {
  if ($("reset").dataset.armed) { rec = {}; save(); hist = []; saveHist(); stats(); $("resetMsg").hidden = false; $("resetMsg").textContent = "作答紀錄已清除。"; delete $("reset").dataset.armed; $("reset").textContent = "清除我的作答紀錄"; return; }
  $("reset").dataset.armed = "1"; $("reset").textContent = "再按一次確認清除";
};

// ---------- 出題 ----------
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
let S = null; // session
$("start").onclick = start;
function start() {
  let pool = selection();
  if (mode === "wrong") pool = pool.filter(q => (rec[q.id] && rec[q.id].last === false) || stars.has(q.id));
  if (!pool.length) { render(); $("main").innerHTML = `<div class="card empty">${mode === "wrong" ? "這個範圍內還沒有錯題或 ★ 標記題。先在「練習」模式作答，答錯的題目會自動加進錯題本；想重看的題目可按「☆ 標記」。" : "這個範圍沒有題目，請換一個章節或年度。"}</div>`; return; }
  const nv = Math.floor(+$("qN").value || 0);
  const want = nv > 0 ? nv : (mode === "exam" ? 80 : pool.length);
  const n = Math.min(want, pool.length);
  if (mode === "exam") pool = $("law").value ? shuffle(pool).slice(0, n) : proportional(pool, n);
  else if (mode === "wrong") pool = shuffle(pool).slice(0, n);
  else if (order === "rand") pool = $("law").value ? shuffle(pool).slice(0, n) : proportional(pool, n);
  else pool = pool.slice(0, n);
  S = { list: pool, i: 0, picks: {}, done: false };
  render();
}
function render() {
  const m = $("main");
  if (!S) { m.innerHTML = welcome(); return; }
  if (S.done && S.review == null) { m.innerHTML = mode === "exam" ? examResult() : pracResult(); bindResult(); return; }
  const q = S.list[S.i]; const pick = S.picks[q.id];
  const rk = S.done && S.review != null && S.rl ? S.rl.indexOf(S.i) : -1;
  const reveal = mode !== "exam" ? (pick != null || S.done) : S.done;
  const ok = pick != null && q.accept.includes(pick);
  m.innerHTML = `
  <div class="bar" aria-hidden="true"><i style="width:${(S.i + 1) / S.list.length * 100}%"></i></div>
  <article class="card">
    <div class="meta"><span class="qno">${S.i + 1} / ${S.list.length}</span><span class="tag law">${esc(q.law)}</span>${q.chap ? `<span class="tag">${esc(q.chap)}${q.sub ? "・" + esc(q.sub) : ""}</span>` : ""}<span class="tag">民國 ${q.year} 年 第 ${q.no} 題</span>${q.art ? `<span class="tag">〔${esc(q.art)}〕</span>` : ""}<button class="star" id="star" aria-pressed="${stars.has(q.id)}" title="標記這題，檢討時一併列入（快速鍵 S）">${stars.has(q.id) ? "★ 已標記" : "☆ 標記"}</button></div>
    ${q.ctx ? `<div class="ctx"><b>本題承接民國 ${q.year} 年第 ${q.ctxNo} 題，該題題幹如下：</b>${esc(q.ctx)}</div>` : ""}
    <p class="stem">${esc(q.q)}</p>
    <div class="opts">${["A", "B", "C", "D"].map((k, n) => {
      let cls = "opt";
      if (reveal) { if (q.accept.includes(k)) cls += " right"; else if (pick === k) cls += " wrong"; }
      else if (pick === k) cls += " picked";
      return `<button class="${cls}" data-k="${k}" ${reveal ? "disabled" : ""} aria-label="選項 ${k}"><span class="k">(${k})</span><span>${esc(q.opts[k])}</span></button>`;
    }).join("")}</div>
    ${reveal ? `<div class="result">
      ${pick != null ? `<p class="verdict ${ok ? "ok" : "bad"}">${ok ? "答對了" : "答錯了，你選的是 (" + pick + ")"}</p>` : `<p class="verdict bad">本題未作答</p>`}
      <p class="ans">正確答案：<b>${esc(q.ans)}</b></p>
      ${q.corrected ? `<p class="corr">本題考選部有更正答案，上列選項皆給分。</p>` : ""}
      <div class="explanation">${renderNote(q.note)}${q.art ? `<p class="note-source"><strong>出處條文：</strong>${esc(q.art)}</p>` : ""}</div>
    </div>` : ""}
  </article>
  <div class="nav">
    <button class="btn ghost" id="prev" ${(rk >= 0 ? rk === 0 : S.i === 0) ? "disabled" : ""}>${rk >= 0 ? "上一個" : "上一題"}</button>
    <span class="pos">${rk >= 0 ? "檢討 " + (rk + 1) + " / " + S.rl.length + (pick != null && q.accept.includes(pick) ? "（★ 標記題）" : "") : mode === "exam" && !S.done ? "已作答 " + Object.keys(S.picks).length + " / " + S.list.length : ""}</span>
    ${rk >= 0 && rk < S.rl.length - 1 ? `<span style="display:flex;gap:8px"><button class="btn ghost" id="back">回到${mode === "exam" ? "成績" : "結果"}</button><button class="btn" id="rnext">下一個</button></span>` :
      mode === "exam" && !S.done && S.i === S.list.length - 1 ? `<button class="btn" id="submit">交卷</button>` :
      S.done && S.review != null ? `<button class="btn" id="back">回到${mode === "exam" ? "成績" : "結果"}</button>` :
      mode !== "exam" && S.i === S.list.length - 1 ? `<button class="btn" id="finish">結束</button>` :
      `<button class="btn" id="next" ${S.i === S.list.length - 1 ? "disabled" : ""}>下一題</button>`}
  </div>
  ${mode === "exam" && !S.done && S.i !== S.list.length - 1 ? `<div class="nav"><span></span><button class="btn ghost" id="submit">提前交卷</button></div>` : ""}
  ${mode !== "exam" && !S.done && S.i !== S.list.length - 1 ? `<div class="nav"><span class="pos">已作答 ${Object.keys(S.picks).length} / ${S.list.length}</span><button class="btn ghost" id="finish">結束練習</button></div>` : ""}`;
  m.querySelectorAll(".opt").forEach(b => b.onclick = () => choose(b.dataset.k));
  $("prev") && ($("prev").onclick = () => { if (rk >= 0) { S.i = S.review = S.rl[rk - 1]; } else S.i--; render(); window.scrollTo({ top: 0 }); });
  $("rnext") && ($("rnext").onclick = rnext);
  $("next") && ($("next").onclick = next);
  $("submit") && ($("submit").onclick = submit);
  $("back") && ($("back").onclick = () => { S.review = null; render(); window.scrollTo({ top: 0 }); });
  $("finish") && ($("finish").onclick = finish);
  $("star") && ($("star").onclick = toggleStar);
}
function choose(k) {
  const q = S.list[S.i];
  if (S.done) return;
  if (mode !== "exam") { if (S.picks[q.id] != null) return; S.picks[q.id] = k; mark(q, q.accept.includes(k)); }
  else S.picks[q.id] = k;
  render();
}
function rnext() { const k = S.rl ? S.rl.indexOf(S.i) : -1; if (k >= 0 && k < S.rl.length - 1) { S.i = S.review = S.rl[k + 1]; render(); window.scrollTo({ top: 0 }); } }
const isWrong = q => S.picks[q.id] != null && !q.accept.includes(S.picks[q.id]);
const reviewIdx = () => S.list.map((q, i) => (isWrong(q) || stars.has(q.id)) ? i : -1).filter(i => i >= 0);
const starOnly = () => S.list.filter(q => stars.has(q.id) && S.picks[q.id] != null && q.accept.includes(S.picks[q.id])).length;
const wrongIdx = () => S.list.map((q, i) => isWrong(q) ? i : -1).filter(i => i >= 0);
function next() { if (S.i < S.list.length - 1) { S.i++; render(); window.scrollTo({ top: 0 }); } }
function submit() {
  S.done = true; S.review = null;
  S.list.forEach(q => { if (S.picks[q.id] != null) mark(q, q.accept.includes(S.picks[q.id])); });
  addHist();
  render(); window.scrollTo({ top: 0 });
}
function finish() { S.done = true; S.review = null; addHist(); render(); window.scrollTo({ top: 0 }); }
function pracResult() {
  const n = S.list.length, done = S.list.filter(q => S.picks[q.id] != null);
  const ok = done.filter(q => q.accept.includes(S.picks[q.id])).length, bad = done.length - ok;
  const rate = done.length ? Math.round(ok / done.length * 1000) / 10 : 0;
  return `<div class="card">
    <div class="meta"><span class="tag law">${mode === "wrong" ? "錯題本" : "練習"}結果</span><span class="tag">本次 ${n} 題</span></div>
    <p class="score">${done.length ? rate + "%" : "—"}</p>
    <p>作答 ${done.length} 題：答對 ${ok} 題、答錯 ${bad} 題${n > done.length ? "，未作答 " + (n - done.length) + " 題" : ""}。${done.length ? (rate >= 60 ? "答對率已超過六成。" : "答對率未達六成，建議再練一次錯題。") : ""}</p>
    <p class="hint">點題號可以回頭看該題的答案與解析（綠＝答對、紅＝答錯、虛線＝未作答、★＝標記）。答錯的題目已自動加入錯題本。</p>
    <div class="grid-res">${S.list.map((q, i) => { const p = S.picks[q.id]; const c = p == null ? "skip" : q.accept.includes(p) ? "ok" : "bad"; return `<button class="${c}${stars.has(q.id) ? " st" : ""}" data-i="${i}" aria-label="第 ${i + 1} 題，${c === "ok" ? "答對" : c === "bad" ? "答錯" : "未作答"}">${i + 1}</button>`; }).join("")}</div>
    <div class="row-btns">${reviewIdx().length ? `<button class="btn" id="reviewWrong">逐題檢討錯題${starOnly() ? "＋★" : ""}（${reviewIdx().length} 題）</button>` : ""}${bad || starOnly() ? `<button class="btn ghost" id="redoWrong">只練這次答錯${starOnly() ? "＋★" : ""}的 ${bad + starOnly()} 題</button>` : ""}<button class="btn ghost" id="again">同樣設定再練一次</button><button class="btn ghost" id="bk-hist">歷次答題紀錄</button></div>
  </div>`;
}
function examResult() {
  const n = S.list.length, answered = S.list.filter(q => S.picks[q.id] != null).length;
  const ok = S.list.filter(q => S.picks[q.id] != null && q.accept.includes(S.picks[q.id])).length;
  const pts = answered ? Math.round(ok * 100 / answered * 10) / 10 : 0;
  return `<div class="card">
    <div class="meta"><span class="tag law">模擬考成績</span><span class="tag">${answered < n ? "作答 " + answered + " / " + n : n} 題</span></div>
    <p class="score">${answered ? pts + " 分" : "—"}</p>
    <p>作答 ${answered} 題：答對 ${ok} 題、答錯 ${answered - ok} 題${answered < n ? "；提前交卷，未作答 " + (n - answered) + " 題不計分，分數以作答題數換算百分制" : ""}。${answered < n ? "" : n === 80 ? `正式考試每題 1.25 分，及格 60 分約需答對 48 題；這次${ok >= 48 ? "已達及格線" : "還差 " + (48 - ok) + " 題"}。` : `換算百分制；正式考試 80 題、60 分及格。`}</p>
    ${wrongBlock()}
    <p class="hint" style="margin-top:14px">全部題號（綠＝答對、紅＝答錯、虛線＝未作答、★＝標記），點題號可看該題解析：</p>
    <div class="grid-res">${S.list.map((q, i) => { const p = S.picks[q.id]; const c = p == null ? "skip" : q.accept.includes(p) ? "ok" : "bad"; return `<button class="${c}${stars.has(q.id) ? " st" : ""}" data-i="${i}" aria-label="第 ${i + 1} 題，${c === "ok" ? "答對" : c === "bad" ? "答錯" : "未作答"}">${i + 1}</button>`; }).join("")}</div>
    <div class="row-btns"><button class="btn" id="toPredictS">只用這次考試預測分數</button><button class="btn ghost" id="toPredict">用全部紀錄預測</button><button class="btn ghost" id="bk-hist">歷次答題紀錄</button></div>
  </div>`;
}
function backBar(here) {
  const b = [];
  if (S && S.done) { b.push(`<button class="btn ghost" id="bk-res">← 返回${mode === "exam" ? "成績" : "結果"}</button>`); const nw = reviewIdx().length; if (nw) b.push(`<button class="btn" id="bk-rev">逐題檢討錯題${starOnly() ? "＋★" : ""}（${nw} 題）</button>`); }
  if (here !== "hist") b.push(`<button class="btn ghost" id="bk-hist">歷次答題紀錄</button>`);
  return b.length ? `<div class="nav" style="justify-content:flex-start">${b.join("")}</div>` : "";
}
function bindBack() {
  $("bk-res") && ($("bk-res").onclick = () => { S.review = null; S.rl = null; render(); window.scrollTo({ top: 0 }); });
  $("bk-hist") && ($("bk-hist").onclick = showHist);
  $("bk-rev") && ($("bk-rev").onclick = () => { S.rl = reviewIdx(); S.i = S.review = S.rl[0]; render(); window.scrollTo({ top: 0 }); });
}
const MODE_NAME = { prac: "練習", wrong: "錯題本", exam: "模擬考" };
const fmtT = t => { const d = new Date(t), p = n => String(n).padStart(2, "0"); return `${d.getFullYear()}/${p(d.getMonth() + 1)}/${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`; };
const hAns = h => h.answered != null ? h.answered : h.n;
const hPct = h => hAns(h) ? h.ok * 100 / hAns(h) : 0;
function showHist() {
  const exams = hist.filter(h => h.mode === "exam" && hAns(h) >= 40).slice(0, 20).reverse();
  let trend = "";
  if (exams.length >= 2) {
    const W = 640, H = 150, pad = 28, x = i => pad + i * (W - 2 * pad) / (exams.length - 1), y = v => H - 22 - v / 100 * (H - 40);
    const pts = exams.map((h, i) => `${x(i).toFixed(1)},${y(hPct(h)).toFixed(1)}`).join(" ");
    trend = `<div style="overflow-x:auto;margin:6px 0 4px"><svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="模擬考分數趨勢">
      <line x1="${pad}" x2="${W - pad}" y1="${y(60)}" y2="${y(60)}" stroke="var(--bad)" stroke-dasharray="4 3"/><text x="${W - pad}" y="${y(60) - 4}" font-size="11" text-anchor="end" fill="var(--bad)">60 分</text>
      <polyline points="${pts}" fill="none" stroke="var(--accent)" stroke-width="2"/>
      ${exams.map((h, i) => `<circle cx="${x(i)}" cy="${y(hPct(h))}" r="4" fill="${hPct(h) >= 60 ? "var(--ok)" : "var(--accent)"}"/><text x="${x(i)}" y="${y(hPct(h)) - 8}" font-size="11" text-anchor="middle" fill="var(--ink)">${Math.round(hPct(h) * 10) / 10}</text>`).join("")}
    </svg></div><p class="hint">最近 ${exams.length} 次模擬考（40 題以上）的分數，由舊到新。</p>`;
  }
  const rows = hist.map((h, i) => {
    const sc = h.mode === "exam" ? (hAns(h) ? `${Math.round(hPct(h) * 10) / 10} 分` : "—") : (h.answered ? Math.round(h.ok * 100 / h.answered) + "%" : "—");
    const wrong = hAns(h) - h.ok;
    return `<tr><td class="num">${fmtT(h.t)}</td><td>${MODE_NAME[h.mode] || h.mode}</td><td>${esc(h.scope)}</td><td class="num">${hAns(h) === h.n ? h.n : hAns(h) + " / " + h.n}</td><td class="num">${h.ok}</td><td class="num"><b>${sc}</b></td><td><button class="btn ghost" data-h="${i}" style="padding:4px 10px">${wrong ? "看錯題（" + wrong + "）" : "查看"}</button></td></tr>`;
  }).join("");
  $("main").innerHTML = `${backBar("hist")}<div class="card">
    <div class="meta"><span class="tag law">歷次答題紀錄</span><span class="tag">${hist.length} 次</span></div>
    ${trend}
    ${hist.length ? `<div style="overflow-x:auto"><table class="tbl"><thead><tr><th>時間</th><th>模式</th><th>範圍</th><th>題數</th><th>答對</th><th>成績</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>
    <p class="hint" style="margin-top:8px">模擬考成績為百分制，提前交卷只以作答題數計分；練習、錯題本為答對率（題數欄為作答 / 出題）。未作答的題目都不計入。紀錄存在這台電腦的瀏覽器裡，最多保留最近 200 次。</p>`
    : `<p class="empty">還沒有紀錄。模擬考交卷，或練習按「結束」之後，就會記在這裡。</p>`}
  </div>`;
  bindBack();
  $("main").querySelectorAll("[data-h]").forEach(b => b.onclick = () => openHist(+b.dataset.h));
  window.scrollTo({ top: 0 });
}
function openHist(i) {
  const h = hist[i]; const list = h.ids.map(id => BYID.get(id)).filter(Boolean);
  if (!list.length) return;
  setMode(h.mode);
  S = { list, i: 0, picks: { ...h.picks }, done: true, review: null };
  const w = reviewIdx();
  if (w.length) { S.rl = w; S.i = S.review = w[0]; }
  render(); window.scrollTo({ top: 0 });
}
function wrongBlock() {
  const w = wrongIdx(), so = starOnly();
  if (!w.length) return `<p class="verdict ok">全部答對，沒有錯題。</p>${so ? `<div class="row-btns"><button class="btn" id="reviewWrong">逐題檢討 ★ 標記題（${so} 題）</button></div>` : ""}`;
  const by = {}; w.forEach(i => { const g = S.list[i].g; by[g] = (by[g] || 0) + 1; });
  const tot = {}; S.list.forEach(q => { if (S.picks[q.id] != null) tot[q.g] = (tot[q.g] || 0) + 1; });
  const rows = Object.keys(by).sort((a, b) => by[b] - by[a]).map(g => `<tr><td>${esc(g)}</td><td class="num">${by[g]} / ${tot[g]}</td><td class="num">${Math.round((1 - by[g] / tot[g]) * 100)}%</td></tr>`).join("");
  return `<div class="result">
    <p class="verdict bad" style="margin-bottom:8px">錯題檢討：${w.length} 題（未作答不計）</p>
    <div style="overflow-x:auto"><table class="tbl"><thead><tr><th>法規</th><th>錯 / 作答</th><th>本次答對率</th></tr></thead><tbody>${rows}</tbody></table></div>
    <div class="row-btns"><button class="btn" id="reviewWrong">逐題檢討錯題${so ? "＋★" : ""}（${w.length + so} 題）</button><button class="btn ghost" id="redoWrong">錯題${so ? "＋★" : ""}重練</button></div>
    <p class="hint" style="margin-top:8px">「逐題檢討」依序看每題你的選項、正確答案與解析，答對但標了 ★ 的題目也會一起列入；「錯題重練」以練習模式重新作答這些題目（作答後立即顯示解析）。答錯的題目也已自動加入錯題本。</p>
  </div>`;
}
function bindResult() {
  $("main").querySelectorAll(".grid-res button").forEach(b => b.onclick = () => { S.rl = null; S.i = +b.dataset.i; S.review = S.i; render(); window.scrollTo({ top: 0 }); });
  $("reviewWrong") && ($("reviewWrong").onclick = () => { S.rl = reviewIdx(); S.i = S.review = S.rl[0]; render(); window.scrollTo({ top: 0 }); });
  $("toPredict") && ($("toPredict").onclick = () => predict());
  $("toPredictS") && ($("toPredictS").onclick = () => predict("session"));
  bindBack();
  $("again") && ($("again").onclick = () => { start(); window.scrollTo({ top: 0 }); });
  $("redoWrong") && ($("redoWrong").onclick = () => { const w = mode === "exam" ? reviewIdx().map(i => S.list[i]) : S.list.filter(q => (S.picks[q.id] != null && !q.accept.includes(S.picks[q.id])) || (stars.has(q.id) && S.picks[q.id] != null)); if (mode === "exam") setMode("prac"); S = { list: shuffle(w), i: 0, picks: {}, done: false }; render(); window.scrollTo({ top: 0 }); });
}
function welcome() {
  const by = LAWS.map((l, i) => `<li>${esc(l)}：${DATA.filter(q => q.g === l).length} 題${i === 4 ? "　<span class=\"hint\">— 以上為 5 部</span>" : i === 7 ? "　<span class=\"hint\">— 以上為 8 部</span>" : ""}</li>`).join("");
  return `<div class="card" data-welcome><p class="stem" style="font-size:17px">選好題庫、法規與模式後按「開始」。</p>
  <p style="margin:0 0 6px">常用法規（含章節分類；可選前 5、前 8 或全部 10 部）：</p>
  <ul style="margin:0 0 12px;padding-left:20px">${by}</ul>
  <p style="margin:0 0 12px">「所有法規」收錄 102–113 年全部 ${DATA.length} 題、${GROUPS.length - 1} 部常考法規與其他法規。</p>
  <p class="hint">「練習」每題作答後立即顯示答案與解析，隨時可按「結束練習」看本次結果；「錯題＋★」出你最近一次答錯的題目和標了 ★ 的題目（作答時按題目右上角「☆ 標記」或鍵盤 S）；「模擬考」交卷後才計分。法規選「○法混合出題」（或「所有法規混合出題」）時，練習和模擬考都會依各法規歷年出題比例混合抽題（例如建築技術規則約占四分之一）。</p></div>`;
}
document.addEventListener("keydown", e => {
  if (!S || e.target.tagName === "SELECT") return;
  const map = { "1": "A", "2": "B", "3": "C", "4": "D", a: "A", b: "B", c: "C", d: "D" };
  const k = map[e.key.toLowerCase?.() ?? e.key];
  if (k) { const btn = document.querySelector(`.opt[data-k="${k}"]:not(:disabled)`); if (btn) { btn.click(); e.preventDefault(); } }
  else if ((e.key === "s" || e.key === "S") && $("star")) { toggleStar(); e.preventDefault(); }
  else if (e.key === "Enter" && $("rnext")) { rnext(); e.preventDefault(); }
  else if (e.key === "Enter" && $("next") && !$("next").disabled) { next(); e.preventDefault(); }
});
// ---------- 分數預測（貝氏 Beta–二項＋多項抽題＋蒙地卡羅） ----------
function randGamma(k) { // Marsaglia–Tsang
  if (k < 1) return randGamma(k + 1) * Math.pow(Math.random(), 1 / k);
  const d = k - 1 / 3, c = 1 / Math.sqrt(9 * d);
  for (;;) { let x, v; do { const u1 = Math.random() || 1e-12, u2 = Math.random(); x = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2); v = 1 + c * x; } while (v <= 0);
    v = v * v * v; const u = Math.random(); if (u < 1 - 0.0331 * x ** 4 || Math.log(u) < 0.5 * x * x + d * (1 - v + Math.log(v))) return d * v; }
}
const randBeta = (a, b) => { const x = randGamma(a), y = randGamma(b); return x / (x + y); };
const randNorm = () => { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
// ---------- 歷屆出題組成：各法規每年題數、近年加權比例、趨勢 ----------
const YEARS = [...new Set(DATA.map(q => q.year))].sort((a, b) => a - b);
const HALF = 4; // 半衰期（年）：越近的年度權重越大
const COMPO = (() => {
  const last = YEARS[YEARS.length - 1], wy = YEARS.map(y => Math.pow(0.5, (last - y) / HALF)), sw = wy.reduce((a, b) => a + b, 0);
  const per = {}; GROUPS.forEach(g => per[g] = YEARS.map(y => DATA.filter(q => q.g === g && q.year === y).length));
  const out = {};
  GROUPS.forEach(g => {
    const c = per[g], tot = YEARS.map(y => DATA.filter(q => q.year === y).length);
    const avg = c.reduce((a, b) => a + b, 0) / YEARS.length;
    const rec = c.reduce((a, x, i) => a + wy[i] * x / tot[i], 0) / sw; // 近年加權比例
    const xm = YEARS.reduce((a, b) => a + b, 0) / YEARS.length;
    const slope = c.reduce((a, x, i) => a + (YEARS[i] - xm) * (x - avg), 0) / YEARS.reduce((a, y) => a + (y - xm) ** 2, 0);
    out[g] = { c, avg, rec, slope, min: Math.min(...c), max: Math.max(...c) };
  });
  const sr = GROUPS.reduce((a, g) => a + out[g].rec, 0); GROUPS.forEach(g => out[g].rec /= sr);
  // 每年和「其他年度平均」相比，有幾題換了法規（總變異距離 × 80）
  const shift = YEARS.map((y, i) => GROUPS.reduce((a, g) => { const c = out[g].c; return a + Math.abs(c[i] - (c.reduce((s, x) => s + x, 0) - c[i]) / (YEARS.length - 1)); }, 0) / 2);
  return { per: out, shift };
})();
// 二項分配分位數（某法規在 80 題中出現幾題的範圍）
function binomQ(n, p, pr) { let c = 0, f = Math.pow(1 - p, n); for (let k = 0; k <= n; k++) { c += f; if (c >= pr) return k; f = f * (n - k) / (k + 1) * p / (1 - p); } return n; }
// ---------- 考題內容：條文重複、舊題改寫、高頻條文（第一次開預測頁時才計算） ----------
let CONTENT = null;
function contentStats() {
  if (CONTENT) return CONTENT;
  const CN = { 零: 0, 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
  const cn = s => { if (/^\d/.test(s)) return s; let n = 0, t = 0; for (const c of s) { if (c === "十") { n += (t || 1) * 10; t = 0; } else if (c === "百") { n += (t || 1) * 100; t = 0; } else t = CN[c] ?? 0; } return String(n + t); };
  const PART = /(總則|設計施工|構造|設備)/;
  const arts = q => {
    const src = q.art || q.note || "", out = new Set(), re = /(?:([^\s，。、；（）「」]{0,8}?編))?第\s*([0-9一二三四五六七八九十百]+(?:之\s*[0-9一二三四五六七八九十]+|-[0-9]+)?)\s*條/g;
    let r; while ((r = re.exec(src))) {
      const a = r[2].replace(/\s/g, "").replace("之", "-").split("-").map(cn).join("-");
      let part = ""; if (q.g === "建築技術規則") { const m = (r[1] || "").match(PART) || (q.h1 || "").match(PART); part = m ? m[1] : ""; }
      out.add(q.law + "|" + part + "|" + a);
      if (q.art) break; // 有標註條號者只取第一條；沒有的才從解析抓
    }
    return out;
  };
  const big = s => { s = (s || "").replace(/[^\u4e00-\u9fff0-9A-Za-z]/g, ""); const b = new Set(); for (let i = 0; i < s.length - 1; i++) b.add(s.slice(i, i + 2)); return b; };
  const jac = (a, b) => { let i = 0; a.forEach(x => { if (b.has(x)) i++; }); return i / (a.size + b.size - i || 1); };
  const A = new Map(), B = new Map(); DATA.forEach(q => { A.set(q.id, arts(q)); B.set(q.id, big(q.q + Object.values(q.opts).join(""))); });
  const rows = YEARS.slice(3).map(y => {
    const cur = DATA.filter(q => q.year === y), prev = DATA.filter(q => q.year < y), seen = new Set();
    prev.forEach(q => A.get(q.id).forEach(a => seen.add(a)));
    const known = cur.filter(q => A.get(q.id).size), rep = known.filter(q => [...A.get(q.id)].some(a => seen.has(a))).length;
    const near = cur.filter(q => prev.some(p => p.g === q.g && jac(B.get(q.id), B.get(p.id)) >= 0.5)).length;
    return { y, n: cur.length, known: known.length, rep, near, rate: known.length ? rep / known.length : 0 };
  });
  const yrs = {}, qs = {}; DATA.forEach(q => A.get(q.id).forEach(a => { (yrs[a] = yrs[a] || new Set()).add(q.year); (qs[a] = qs[a] || []).push(q); }));
  const hot = Object.keys(yrs).filter(a => yrs[a].size >= 4).map(a => { const [law, part, no] = a.split("|"); return { a, law, part, no: no.replace("-", "之"), years: [...yrs[a]].sort((x, y) => x - y), qs: qs[a] }; }).sort((x, y) => y.years.length - x.years.length || y.qs.length - x.qs.length);
  const recent = rows.slice(-5), avg = f => recent.reduce((s, r) => s + f(r), 0) / recent.length;
  CONTENT = { rows, hot, distinct: Object.keys(yrs).length, repRate: avg(r => r.rate), repLo: Math.min(...recent.map(r => r.rate)), repHi: Math.max(...recent.map(r => r.rate)), near: avg(r => r.near), nearLo: Math.min(...recent.map(r => r.near)), nearHi: Math.max(...recent.map(r => r.near)), hotIds: new Set(hot.flatMap(h => h.qs.map(q => q.id))) };
  return CONTENT;
}
function betaQuantiles(a, b, ps, n = 4000) { const s = Array.from({ length: n }, () => randBeta(a, b)).sort((x, y) => x - y); return ps.map(p => s[Math.min(n - 1, Math.floor(p * n))]); }
function predict(src) {
  const N = 80, PASS = 48, SIMS = 20000, KAPPA = 4;
  const sess = src === "session" && S && S.done ? new Map(S.list.filter(q => S.picks[q.id] != null).map(q => [q.id, q.accept.includes(S.picks[q.id])])) : null;
  const res = q => sess ? sess.get(q.id) : (rec[q.id] && rec[q.id].first != null ? rec[q.id].first : undefined);
  // 各法規在歷屆考試的出題比例（以 102–113 年 960 題為準）
  const strata = GROUPS.map(g => {
    const qs = DATA.filter(q => q.g === g);
    const tried = qs.filter(q => res(q) !== undefined);
    return { g, w: qs.length / DATA.length, n: tried.length, k: tried.filter(q => res(q)).length };
  });
  const totN = strata.reduce((a, s) => a + s.n, 0), totK = strata.reduce((a, s) => a + s.k, 0);
  if (totN < 10) {
    $("main").innerHTML = `${backBar()}<div class="card"><div class="meta"><span class="tag law">分數預測</span></div><p class="stem" style="font-size:17px">資料還不夠預測。</p><p>${sess ? `以單次考試預測，需要那次至少 10 題，這次只有 ${totN} 題。` : `預測需要至少 10 題「第一次作答」的紀錄，目前有 ${totN} 題。建議先做一次 80 題模擬考，再回來看預測。`}</p></div>`; bindBack(); return;
  }
  // 經驗貝氏先驗：以整體答對率為中心（下限為猜題機率 0.25），強度相當於 κ 題
  const m = Math.max(0.25, (totK + 1) / (totN + 2));
  strata.forEach(s => { s.w = COMPO.per[s.g].rec; if (!s.n) { s.fixed = true; s.guess = !CORE().has(s.g); s.mean = s.guess ? 0.25 : 0; return; } s.a = m * KAPPA + s.k; s.b = (1 - m) * KAPPA + (s.n - s.k); s.mean = s.a / (s.a + s.b); });
  // 年度難度差異：用你在各年度考題上的表現，扣掉法規組成的影響後，看年與年之間的落差是否大於抽樣誤差
  const byYear = {}; DATA.forEach(q => { const r = res(q); if (r === undefined) return; const st = strata.find(s => s.g === q.g); const y = byYear[q.year] || (byYear[q.year] = { n: 0, k: 0, e: 0, v: 0 }); y.n++; y.k += r ? 1 : 0; y.e += st.mean; y.v += st.mean * (1 - st.mean); });
  const yrs = Object.keys(byYear).filter(y => byYear[y].n >= 8).map(y => ({ y: +y, ...byYear[y], d: (byYear[y].k - byYear[y].e) / byYear[y].n }));
  let tau = 0.05, tauFrom = "default";
  if (yrs.length >= 3) {
    const wsum = yrs.reduce((a, y) => a + y.n, 0), dm = yrs.reduce((a, y) => a + y.n * y.d, 0) / wsum;
    const obs = yrs.reduce((a, y) => a + y.n * (y.d - dm) ** 2, 0) / wsum, samp = yrs.reduce((a, y) => a + y.v / y.n, 0) / wsum;
    tau = Math.min(0.15, Math.sqrt(Math.max(0, obs - samp))); tauFrom = "data";
  }
  const cum = []; strata.reduce((acc, s, i) => (cum[i] = acc + s.w), 0);
  const hist = new Array(N + 1).fill(0);
  for (let t = 0; t < SIMS; t++) {
    // ① 共同實力 g：所有法規共用，讓各法規的掌握度一起偏高或偏低（法規之間的相關性）
    const g = Math.max(0.25, randBeta(totK + 1, totN - totK + 1));
    // ② 年度難度 δ：當年考題整體偏難或偏易，同一份考卷的每一題一起受影響
    const delta = randNorm() * tau;
    const p = strata.map(s => s.fixed ? s.mean : Math.min(0.99, Math.max(0.01, randBeta(g * KAPPA + s.k, (1 - g) * KAPPA + s.n - s.k) + delta)));
    let correct = 0;
    for (let j = 0; j < N; j++) { // ③ 依近年出題比例抽法規，再依掌握度判定答對
      const u = Math.random() * cum[cum.length - 1]; let i = 0; while (cum[i] < u) i++;
      if (Math.random() < p[i]) correct++;
    }
    hist[correct]++;
  }
  const q = pct => { let c = 0; for (let x = 0; x <= N; x++) { c += hist[x]; if (c / SIMS >= pct) return x; } return N; };
  const mean = hist.reduce((a, h, x) => a + h * x, 0) / SIMS;
  const pass = hist.slice(PASS).reduce((a, b) => a + b, 0) / SIMS;
  const pts = x => (x * 1.25).toFixed(1);
  const CT = contentStats(); let hotN = 0, hotK = 0, otherN = 0, otherK = 0;
  DATA.forEach(q => { const r = res(q); if (r === undefined) return; if (CT.hotIds.has(q.id)) { hotN++; if (r) hotK++; } else { otherN++; if (r) otherK++; } });
  // 每提升該法規 10 個百分點掌握度，預期增加的分數 = 80 × 權重 × 0.1 × 1.25
  const gain = strata.map(s => ({ ...s, gain10: N * s.w * Math.min(0.1, 1 - s.mean) * 1.25, lost: N * s.w * (1 - s.mean) * 1.25 }));
  const top = gain.slice().sort((a, b) => b.lost - a.lost).slice(0, 5);
  const maxH = Math.max(...hist);
  const W = 640, H = 170, bw = W / (N + 1);
  const bars = hist.map((h, x) => `<rect x="${(x * bw).toFixed(1)}" y="${(H - 20 - h / maxH * (H - 34)).toFixed(1)}" width="${(bw - 1).toFixed(1)}" height="${(h / maxH * (H - 34)).toFixed(1)}" fill="${x >= PASS ? "var(--ok)" : "var(--accent)"}" opacity="${x >= PASS ? 0.9 : 0.6}"/>`).join("");
  const ticks = [0, 20, 40, 48, 60, 80].map(x => `<text x="${(x * bw + bw / 2).toFixed(1)}" y="${H - 4}" font-size="11" text-anchor="middle" fill="var(--muted)">${x}</text>`).join("");
  const passLine = `<line x1="${PASS * bw}" x2="${PASS * bw}" y1="8" y2="${H - 20}" stroke="var(--bad)" stroke-dasharray="4 3"/><text x="${PASS * bw + 4}" y="18" font-size="11" fill="var(--bad)">及格線 48 題</text>`;
  const rows = strata.slice().sort((a, b) => b.w - a.w).map(s => {
    if (s.fixed) return `<tr style="color:${s.guess ? "var(--muted)" : "var(--bad)"}"><td>${esc(s.g)}</td><td class="num">${(s.w * 100).toFixed(1)}%</td><td class="num">0/0</td><td class="num">${Math.round(s.mean * 100)}%</td><td>${s.guess ? "未練習，以猜題期望值 25% 計" : "題庫內法規未作答，以 0% 計"}</td><td class="num">${(N * s.w * s.mean * 1.25).toFixed(1)}</td></tr>`;
    const [lo, hi] = betaQuantiles(s.a, s.b, [0.025, 0.975], 1500);
    return `<tr><td>${esc(s.g)}</td><td class="num">${(s.w * 100).toFixed(1)}%</td><td class="num">${s.k}/${s.n}</td><td class="num">${Math.round(s.mean * 100)}%</td><td class="num">${Math.round(lo * 100)}–${Math.round(hi * 100)}%</td><td class="num">${(N * s.w * s.mean * 1.25).toFixed(1)}</td></tr>`;
  }).join("");
  $("main").innerHTML = `${backBar()}
  <div class="card">
    <div class="meta"><span class="tag law">分數預測</span><span class="tag">${sess ? `只依本次模擬考 ${totN} 題（答對 ${totK}）` : `依全部紀錄 ${totN} 題第一次作答`}・模擬 ${SIMS.toLocaleString()} 次</span></div>
    <div style="display:flex;flex-wrap:wrap;gap:24px;align-items:flex-end">
      <div><div class="hint">預測分數（期望值）</div><p class="score">${pts(mean)} 分</p></div>
      <div><div class="hint">80% 區間</div><p style="font-family:var(--mono);font-size:20px;margin:0">${pts(q(0.1))}–${pts(q(0.9))}</p></div>
      <div><div class="hint">95% 區間</div><p style="font-family:var(--mono);font-size:20px;margin:0">${pts(q(0.025))}–${pts(q(0.975))}</p></div>
      <div><div class="hint">及格機率（≥ 60 分）</div><p style="font-family:var(--mono);font-size:28px;margin:0;color:${pass >= 0.5 ? "var(--ok)" : "var(--bad)"}">${Math.round(pass * 100)}%</p></div>
    </div>
    <div style="overflow-x:auto;margin-top:14px"><svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="模擬考答對題數分布">${bars}${passLine}${ticks}</svg></div>
    <p class="hint">橫軸為 80 題中答對的題數；綠色部分落在及格線以上。分布的寬度同時反映抽題運氣、「你的掌握度還不確定」、各法規實力一起偏高偏低，以及當年考題難易四種變異。</p>
  </div>
  <div class="card">
    <div class="meta"><span class="tag law">最值得加強的法規</span></div>
    <ol style="margin:0;padding-left:22px">${top.map(s => `<li>${esc(s.g)}：目前掌握度約 <b>${Math.round(s.mean * 100)}%</b>${s.fixed ? "" : `（作答 ${s.n} 題、答對 ${s.k} 題）`}；預期在這部失分約 <b>${s.lost.toFixed(1)}</b> 分；掌握度每提升 10 個百分點，約可多拿 <b>${s.gain10.toFixed(1)}</b> 分${s.fixed ? (s.guess ? "（未練習，以猜題 25% 計）" : "（還沒作答，目前以 0% 計）") : s.n < 5 ? "（練習題數少，估計誤差大，建議先多練）" : ""}</li>`).join("")}</ol>
    <p class="hint" style="margin-top:8px">掌握度＝預估這部法規的答對率。題數少時會往你的整體答對率拉近一些（例如 4 題對 2 題不會直接算 50%），避免少數幾題的運氣讓估計大起大落；練得越多越接近實際答對率。</p>
  </div>
  <div class="card" style="overflow-x:auto">
    <div class="meta"><span class="tag law">各法規掌握度估計</span></div>
    <table class="tbl"><thead><tr><th>法規</th><th>近年出題比例</th><th>初答對/題數</th><th>掌握度估計</th><th>95% 可信區間</th><th>預期得分</th></tr></thead><tbody>${rows}</tbody></table>
  </div>
  <div class="card" style="overflow-x:auto">
    <div class="meta"><span class="tag law">新一年考題會差多少</span><span class="tag">依 ${YEARS[0]}–${YEARS[YEARS.length - 1]} 年 ${YEARS.length} 屆</span></div>
    <p><b>出題組成</b>：每一屆和其他年度的平均相比，約有 <b>${Math.min(...COMPO.shift).toFixed(0)}–${Math.max(...COMPO.shift).toFixed(0)} 題</b>（平均 ${(COMPO.shift.reduce((a, b) => a + b, 0) / COMPO.shift.length).toFixed(0)} 題，約全卷 ${Math.round(COMPO.shift.reduce((a, b) => a + b, 0) / COMPO.shift.length / 80 * 100)}%）換到不同法規。各法規每年題數的起伏大致等於隨機抽題的程度，但有明顯的<b>長期趨勢</b>（下表 ↑↓），所以預測改用近年加權比例（半衰期 ${HALF} 年），不再用 12 年平均。</p>
    <p><b>難度</b>：${tauFrom === "data" ? `從你在 ${yrs.length} 個年度（每年至少 8 題）的表現估計，扣掉法規組成的影響後，年度之間的答對率落差約 <b>±${Math.round(tau * 100)} 個百分點</b>（約 ±${(tau * 80 * 1.25).toFixed(1)} 分）${tau < 0.01 ? "，看不出超過抽樣誤差的年度難度差異" : ""}。` : `你作答過的年度還不夠（需要至少 3 個年度、每年 8 題以上），暫以 <b>±5 個百分點</b>（約 ±5 分）估計年度難度起伏。`}這個起伏已放進上面的分數分布。</p>
    <table class="tbl"><thead><tr><th>法規</th><th>歷年題數</th><th>12 年平均</th><th>新一年預估</th><th>80% 範圍</th><th>趨勢</th></tr></thead><tbody>${GROUPS.map(g => ({ g, ...COMPO.per[g] })).sort((a, b) => b.rec - a.rec).filter(r => r.avg >= 1 || r.rec * 80 >= 1).map(r => `<tr><td>${esc(r.g)}</td><td class="num" style="font-size:12px;color:var(--muted)">${r.c.join(" ")}</td><td class="num">${r.avg.toFixed(1)}</td><td class="num"><b>${(r.rec * 80).toFixed(1)}</b></td><td class="num">${binomQ(80, r.rec, 0.1)}–${binomQ(80, r.rec, 0.9)}</td><td>${r.slope * 5 >= 1.5 ? `<span style="color:var(--ok)">↑ 增加</span>` : r.slope * 5 <= -1.5 ? `<span style="color:var(--bad)">↓ 減少</span>` : "—"}</td></tr>`).join("")}</tbody></table>
    <p class="hint" style="margin-top:8px">「歷年題數」依序為 ${YEARS[0]}–${YEARS[YEARS.length - 1]} 年；平均每年不到 1 題的小法規未列出（合計仍計入預測）。趨勢＝依線性回歸，5 年內增減 1.5 題以上。80% 範圍＝新一年題數有八成機率落在這個區間。</p>
  </div>
  <div class="card" style="overflow-x:auto">
    <div class="meta"><span class="tag law">新一年考題內容會差多少</span><span class="tag">依條號與題目文字比對</span></div>
    <p><b>考過的條文還會再考</b>：近 5 屆，每屆約 <b>${Math.round(CT.repLo * 100)}–${Math.round(CT.repHi * 100)}%</b> 的題目考的是以前出過的條文（平均 ${Math.round(CT.repRate * 100)}%）${CT.rows[CT.rows.length - 1].rate - CT.rows[0].rate > 0.1 ? "，而且比例逐年上升" : ""}。換算新一年約 <b>${Math.round(CT.repRate * 80)} 題</b>考舊條文、約 <b>${80 - Math.round(CT.repRate * 80)} 題</b>考歷屆沒出過的條文——後者刷題刷不到，要靠讀法條本身。</p>
    <p><b>幾乎是舊題改寫</b>：每屆約 <b>${CT.nearLo}–${CT.nearHi} 題</b>的題幹和選項跟以前某一題高度相似（同法規、文字重疊一半以上），多半是同一條文換個問法或換個錯誤選項。</p>
    ${hotN ? `<p><b>你在高頻條文題的表現</b>：第一次作答 ${hotN} 題、答對 ${Math.round(hotK / hotN * 100)}%${otherN ? `；其他題目答對 ${Math.round(otherK / otherN * 100)}%` : ""}。</p>` : ""}
    <table class="tbl"><thead><tr><th>年度</th><th>有條號的題數</th><th>考舊條文</th><th>比例</th><th>舊題改寫</th></tr></thead><tbody>${CT.rows.map(r => `<tr><td class="num">${r.y}</td><td class="num">${r.known}</td><td class="num">${r.rep}</td><td class="num">${Math.round(r.rate * 100)}%</td><td class="num">${r.near}</td></tr>`).join("")}</tbody></table>
    <p class="hint" style="margin-top:8px">「考舊條文」＝該題條號在更早的年度出現過（102–104 年當作起始資料，不列）；條號取自解析的標註，沒有標註的題目不計。</p>
    <div class="meta" style="margin-top:14px"><span class="tag law">高頻條文</span><span class="tag">12 屆中考過 4 屆以上：${CT.hot.length} 條、${CT.hotIds.size} 題</span></div>
    <table class="tbl"><thead><tr><th>法規</th><th>條文</th><th>考過幾屆</th><th>年度</th></tr></thead><tbody>${CT.hot.slice(0, 20).map(h => `<tr><td>${esc(h.law)}</td><td>${h.part ? h.part + "編" : ""}第 ${h.no} 條</td><td class="num"><b>${h.years.length}</b></td><td class="num" style="font-size:12px;color:var(--muted)">${h.years.join(" ")}</td></tr>`).join("")}</tbody></table>
    <div class="row-btns"><button class="btn" id="hotPrac">練習高頻條文的 ${CT.hotIds.size} 題</button></div>
    <p class="hint" style="margin-top:8px">表中只列前 20 條；按鈕會用練習模式出全部 ${CT.hot.length} 條高頻條文的題目（每題作答後立即顯示解析）。</p>
  </div>
  <div class="card">
    <div class="meta"><span class="tag law">方法說明</span></div>
    <ol class="note" style="white-space:normal;padding-left:20px;margin:0">
      ${sess ? `<li><b>只用本次考試</b>：這個預測只採計這一次模擬考作答的 ${totN} 題（未作答不計），不混入其他練習紀錄。單次考試題數少，各法規的估計誤差會比較大，區間也會比較寬。</li>` : `<li><b>只用第一次作答</b>：同一題重複作答會因為記得答案而高估實力，所以每題只採計第一次的對錯。</li>`}
      <li><b>貝氏 Beta–二項模型</b>：每部法規的掌握度 p 以 Beta 分布描述。先驗以你的整體答對率 ${Math.round(m * 100)}% 為中心（不低於猜題機率 25%），強度相當於 ${KAPPA} 題，再加上該法規的作答結果得到後驗。練得少的法規會向整體水準收縮，避免答 1 題對 1 題就被估成 100%。</li>
      <li><b>沒練過的法規怎麼算</b>：目前題庫選的${bank === "oth" ? "非十部法規 " + CORE().size + " 部" : "常用 " + CORE().size + " 部法規"}（約占出題 ${(strata.filter(s => CORE().has(s.g)).reduce((a, s) => a + s.w, 0) * 100).toFixed(0)}%）依你的作答結果、按出題比例推算；其餘法規若沒練過，以四選一的猜題期望值 25% 計（目前 ${strata.filter(s => s.guess).length} 部，占 ${(strata.filter(s => s.guess).reduce((a, s) => a + s.w, 0) * 100).toFixed(1)}%）。題庫內的法規若完全沒作答則以 0% 計（目前 ${strata.filter(s => s.fixed && !s.guess).length} 部）。</li>
      <li><b>法規之間的相關性</b>：每次模擬先抽一個「共同實力」（依你的整體答對率 ${totK}/${totN} 的不確定性），各法規的掌握度都以它為中心再加上該法規的作答結果，所以各法規會一起偏高或偏低，不再假設彼此獨立；這會讓分數區間比獨立假設時寬一些、也更誠實。</li>
      <li><b>年度難度</b>：每次模擬再抽一個當年難度 δ（標準差 ${Math.round(tau * 100)} 個百分點，${tauFrom === "data" ? "由你在各年度考題上的表現估計" : "作答年度不足時的預設值"}），同一份考卷的所有已練法規一起加減。</li>
      <li><b>出題組成</b>：正式考試 80 題依近年加權比例（${YEARS[0]}–${YEARS[YEARS.length - 1]} 年，半衰期 ${HALF} 年）以多項分配抽出；歷屆資料顯示各法規題數的年度起伏與多項分配相當，主要差異來自長期趨勢。</li>
      <li><b>模擬 ${SIMS.toLocaleString()} 次考試（蒙地卡羅法）</b>：電腦依你的掌握度「假裝考試」很多次，每次依比例出 80 題、逐題判定對錯，再統計這些模擬成績：平均即預測分數，有幾成落在及格線以上即及格機率。每題 1.25 分，答對 48 題（60 分）及格。</li>
      <li><b>限制</b>：歷屆題目會重複出現觀念，練習題與正式考題的難度未必相同；年度難度與共同實力的估計需要較多、跨年度的作答紀錄。練習題數越多、越分散在各法規，預測越可靠。</li>
    </ol>
  </div>`;
  bindBack(); window.scrollTo({ top: 0 });
  $("hotPrac").onclick = () => { setMode("prac"); S = { list: shuffle(DATA.filter(q => CT.hotIds.has(q.id))), i: 0, picks: {}, done: false }; render(); window.scrollTo({ top: 0 }); };
}
$("predict").onclick = () => predict();
$("history").onclick = showHist;
// ---------- 手機：作答時收起設定欄 ----------
function mInfo() { $("mInfo").textContent = BANKNAME[bank] + "・" + (MODE_NAME[mode] || "") + ($("law").value ? "・" + $("law").value : ""); }
new MutationObserver(() => {
  if (!S && $("main").querySelector("[data-welcome]")) return; // 還在首頁說明，不收起
  document.body.classList.add("m-run"); document.body.classList.remove("m-open"); $("mOpen").setAttribute("aria-expanded", "false"); mInfo();
}).observe($("main"), { childList: true });
$("mOpen").onclick = () => { const on = document.body.classList.toggle("m-open"); $("mOpen").setAttribute("aria-expanded", String(on)); $("mOpen").textContent = on ? "✕ 收起設定" : "☰ 題庫設定"; if (on) window.scrollTo({ top: 0 }); };
new MutationObserver(() => { if (!document.body.classList.contains("m-open")) $("mOpen").textContent = "☰ 題庫設定"; }).observe(document.body, { attributes: true, attributeFilter: ["class"] });
// ---------- 備份／還原（存成 .json 檔，換瀏覽器、換使用者也能帶著走） ----------
const BKEY = "lawquiz-backup-t";
function backupMsg(extra) {
  let t = null; try { t = +localStorage.getItem(BKEY) || null; } catch (e) {}
  $("backupMsg").textContent = (extra ? extra + " " : "") + (t ? "上次備份：" + fmtT(t) : "還沒有備份過。");
}
function doBackup() {
  const data = { app: "營建法規題庫", ver: 1, t: Date.now(), rec, hist, stars: [...stars] };
  const d = new Date(), p = n => String(n).padStart(2, "0");
  const name = `營建法規題庫_答題紀錄_${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}.json`;
  const url = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: "application/json" }));
  const a = document.createElement("a"); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  try { localStorage.setItem(BKEY, String(data.t)); } catch (e) {}
  backupMsg(`已存成「${name}」（在 Chrome 的下載資料夾）。`);
}
function mergeBackup(data) {
  if (!data || data.app !== "營建法規題庫" || typeof data.rec !== "object") throw new Error("不是本題庫的備份檔");
  let nr = 0, nh = 0, ns = 0;
  for (const id in data.rec) { const a = rec[id], b = data.rec[id]; if (!BYID.has(id) || !b) continue; if (!a || (b.n || 0) > (a.n || 0)) { rec[id] = b; nr++; } }
  const have = new Set(hist.map(h => h.t));
  (data.hist || []).forEach(h => { if (h && h.t && !have.has(h.t)) { hist.push(h); have.add(h.t); nh++; } });
  hist.sort((x, y) => y.t - x.t); if (hist.length > 200) hist.length = 200;
  (data.stars || []).forEach(id => { if (BYID.has(id) && !stars.has(id)) { stars.add(id); ns++; } });
  save(); saveHist(); saveStars(); stats();
  return `已還原：題目紀錄 ${nr} 題、歷次紀錄 ${nh} 次、★ ${ns} 題（原有的紀錄都保留，同一題取作答次數較多的那份）。`;
}
$("backup").onclick = doBackup;
$("restoreBtn").onclick = () => $("restoreFile").click();
$("restoreFile").onchange = e => {
  const f = e.target.files[0]; if (!f) return;
  const fr = new FileReader();
  fr.onload = () => { try { backupMsg(mergeBackup(JSON.parse(fr.result))); } catch (err) { backupMsg("還原失敗：" + (err.message || err)); } e.target.value = ""; };
  fr.onerror = () => { backupMsg("還原失敗：讀不到檔案"); e.target.value = ""; };
  fr.readAsText(f);
};
backupMsg();
refreshFilters(); syncN(); stats(); render();
