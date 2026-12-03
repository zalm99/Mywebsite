// HEP25 Spiele: Fachbegriff-Bingo, Quiz-Duell live, Tagesquiz.
// Server: /api/hep25-spiele (ruang sementara di Redis). File ini memakai helper dari hep25.js
// (el, iconButton, showToast, setStatus, ai, data, save, newCard, renderLearn, selectedMaterial, uid).
// Semua teks dari pemain atau AI dirender dengan textContent.
const SP_CATS = ['teilhabe', 'recht', 'kommunikation', 'pflege', 'paedagogik'];
const SP_SHAPES = ['▲', '◆', '●', '■'];
const spStage = document.getElementById('sp-stage');
const spBody = document.getElementById('sp-body');
const spCodeEl = document.getElementById('sp-code');
const spBadge = document.getElementById('sp-badge');
const spTitle = document.getElementById('sp-stage-title');
const spPCount = document.getElementById('sp-pcount');
const spShare = document.getElementById('sp-share');
const spJoinForm = document.getElementById('sp-join-form');
const spJoinStatus = document.getElementById('sp-join-status');
const spResume = document.getElementById('sp-resume');
const spNick = document.getElementById('sp-nick');
const spBingoForm = document.getElementById('sp-bingo-form');
const spQuizForm = document.getElementById('sp-quiz-form');
const spDailyTopic = document.getElementById('sp-daily-topic');
const spDailyOpen = document.getElementById('sp-daily-open');
const spDailyMini = document.getElementById('sp-daily-mini');
const spStreakEl = document.getElementById('sp-streak');

function lsGet(key, fallback) {
    try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch (e) { return fallback; }
}
function lsSet(key, value) {
    try { if (value == null) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* abaikan */ }
}
const spDid = (() => {
    let d = lsGet('hep25-did', '');
    if (!/^[a-zA-Z0-9-]{8,64}$/.test(d)) { d = uid(); lsSet('hep25-did', d); }
    return d;
})();
spNick.value = lsGet('hep25-nick', '');
spNick.addEventListener('input', () => lsSet('hep25-nick', spNick.value.trim()));
const nick = () => spNick.value.trim();
const fmtNum = n => Number(n || 0).toLocaleString(hepLang === 'id' ? 'id-ID' : 'de-DE');

// ===== Server =====
let spOffset = 0;
let spBestRtt = Infinity;
async function spApi(payload) {
    const t0 = Date.now();
    let res;
    let json = {};
    try {
        res = await fetch('/api/hep25-spiele', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...payload, ui: hepLang }),
        });
        json = await res.json();
    } catch (e) {
        const err = new Error(t('sp.offline'));
        err.status = 0;
        throw err;
    }
    const t1 = Date.now();
    const s = json.state || json;
    // Jam server: pakai sampel dengan waktu tempuh paling singkat
    if (s && typeof s.serverNow === 'number' && t1 - t0 <= spBestRtt + 40) {
        spBestRtt = Math.min(spBestRtt, t1 - t0);
        spOffset = s.serverNow - (t0 + t1) / 2;
    }
    if (!res.ok || json.error) {
        const err = new Error(json.error || t('sp.offline'));
        err.status = res.status;
        err.code = json.code;
        throw err;
    }
    return json;
}
const spNow = () => Date.now() + spOffset;

// ===== Kategorie-Auswahl =====
function fillCatSelects() {
    document.querySelectorAll('[data-sp-cats]').forEach(sel => {
        const value = sel.value;
        sel.textContent = '';
        const add = (v, label) => { const o = el('option', '', label); o.value = v; sel.appendChild(o); };
        add('', t('sp.cat.all'));
        SP_CATS.forEach(c => add(c, t('sp.cat.' + c)));
        if (sel.dataset.custom) add('custom', t('sp.cat.custom'));
        if (sel.dataset.ai) add('ai', t('sp.cat.ai'));
        sel.value = value || '';
    });
}
function toggleFormExtras() {
    spBingoForm.querySelector('.sp-custom').hidden = spBingoForm.cat.value !== 'custom';
    spQuizForm.querySelector('.sp-ai-topic').hidden = spQuizForm.source.value !== 'ai';
}
spBingoForm.cat.addEventListener('change', toggleFormExtras);
spQuizForm.source.addEventListener('change', toggleFormExtras);

// ===== Bühne =====
let spGame = null; // { code, pid, host, type, state, answers, lastPoll, polling, key }
let spDaily = null; // { data, idx, mode }
let spTimer = null;

function openStage() {
    spStage.hidden = false;
    document.body.classList.add('sp-open');
    spBody.scrollTop = 0;
}
function closeStage() {
    spStage.hidden = true;
    document.body.classList.remove('sp-open');
    clearInterval(spTimer);
    spTimer = null;
    spBody.textContent = '';
    spGame = null;
    spDaily = null;
    updateResume();
    if (dailyLoaded) loadDailySummary();
}
document.getElementById('sp-close').addEventListener('click', closeStage);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !spStage.hidden) closeStage(); });

function setHeader({ code = '', title = '', players = null } = {}) {
    spBadge.hidden = !code;
    spShare.hidden = !code;
    spCodeEl.textContent = code;
    spTitle.textContent = title;
    spPCount.hidden = players === null;
    if (players !== null) spPCount.querySelector('b').textContent = players;
}

function shareLink(code) {
    return `${location.origin}/hep25?spiel=${code}`;
}
spShare.addEventListener('click', async () => {
    if (!spGame) return;
    const url = shareLink(spGame.code);
    try {
        if (navigator.share) {
            await navigator.share({ title: 'HEP25', text: `HEP25 · ${t('sp.codeShort')} ${spGame.code}`, url });
            return;
        }
    } catch (e) {
        if (e.name === 'AbortError') return;
    }
    try {
        await navigator.clipboard.writeText(url);
        showToast(t('sp.linkCopied'));
    } catch (e) {
        showToast(url);
    }
});

function confetti() {
    if (reduceMotion) return;
    const box = el('div', 'sp-confetti');
    box.setAttribute('aria-hidden', 'true');
    const colors = ['#0f766e', '#ea580c', '#0369a1', '#facc15', '#db2777', '#16a34a'];
    for (let i = 0; i < 60; i++) {
        const p = el('span');
        p.style.left = Math.random() * 100 + '%';
        p.style.background = colors[i % colors.length];
        p.style.animationDelay = (Math.random() * 0.6) + 's';
        p.style.animationDuration = (1.8 + Math.random() * 1.4) + 's';
        p.style.transform = `rotate(${Math.random() * 360}deg)`;
        box.appendChild(p);
    }
    document.body.appendChild(box);
    setTimeout(() => box.remove(), 3800);
}

function rankingList(players, limit, className = 'sp-rank') {
    const ol = el('ol', className);
    let shown = players.slice(0, limit);
    const meIdx = players.findIndex(p => p.me);
    players.forEach((p, i) => { p._rank = i + 1; });
    if (meIdx >= limit) shown = [...shown, players[meIdx]];
    shown.forEach(p => {
        const li = el('li', p.me ? 'me' : '');
        li.appendChild(el('span', 'sp-rank-n', String(p._rank)));
        li.appendChild(el('span', 'sp-rank-name', p.name));
        li.appendChild(el('span', 'sp-rank-score', t('sp.pts', { p: fmtNum(p.score) })));
        ol.appendChild(li);
    });
    return ol;
}

// Soal yang salah -> Lernkarten
function wrongToCards(items) {
    if (!items.length) return showToast(t('sp.noWrong'));
    if (!data.topics.includes('Spiele')) data.topics.push('Spiele');
    items.forEach(q => data.cards.push(newCard('Spiele', q.question, `${q.options[q.correct]}${q.explanation ? '\n' + q.explanation : ''}`)));
    save();
    renderLearn();
    showToast(t('sp.cardsSaved', { n: items.length }));
}

// ===== Räume: erstellen, beitreten =====
function needNick(statusNode) {
    if (nick()) return false;
    setStatus(statusNode, t('sp.needNick'), 'error');
    spNick.focus();
    return true;
}
function enterRoom(res) {
    const s = res.state;
    const saved = lsGet('hep25-game', null);
    spDaily = null;
    spGame = {
        code: s.code,
        pid: res.pid,
        host: res.host || (saved && saved.code === s.code ? saved.host : null),
        type: s.type,
        state: null,
        answers: lsGet('hep25-ans:' + s.code, {}),
        lastPoll: Date.now(),
        polling: false,
        key: '',
        winnersSeen: null,
        round: null,
    };
    lsSet('hep25-game', { code: spGame.code, pid: spGame.pid, host: spGame.host, type: spGame.type });
    openStage();
    applyState(s);
    clearInterval(spTimer);
    spTimer = setInterval(tick, 250);
}
function updateResume() {
    const saved = lsGet('hep25-game', null);
    spResume.hidden = !saved || !spStage.hidden;
    if (saved) spResume.querySelector('span').textContent = t('sp.resume', { code: saved.code });
}
async function joinRoom(code, statusNode) {
    const saved = lsGet('hep25-game', null);
    const res = await spApi({ action: 'join', code, name: nick(), pid: saved && saved.code === code ? saved.pid : undefined });
    setStatus(statusNode, '');
    enterRoom(res);
}

spJoinForm.code.addEventListener('input', () => {
    spJoinForm.code.value = spJoinForm.code.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
});
spJoinForm.addEventListener('submit', async e => {
    e.preventDefault();
    if (needNick(spJoinStatus)) return;
    const code = spJoinForm.code.value.trim().toUpperCase();
    if (code.length !== 4) { setStatus(spJoinStatus, t('sp.needCode'), 'error'); spJoinForm.code.focus(); return; }
    const btn = spJoinForm.querySelector('button[type="submit"]');
    btn.disabled = true;
    setStatus(spJoinStatus, t('sp.working'), 'busy');
    try { await joinRoom(code, spJoinStatus); }
    catch (err) { setStatus(spJoinStatus, err.message, 'error'); }
    finally { btn.disabled = false; }
});
spResume.addEventListener('click', async () => {
    const saved = lsGet('hep25-game', null);
    if (!saved) return updateResume();
    if (needNick(spJoinStatus)) return;
    spResume.disabled = true;
    try { await joinRoom(saved.code, spJoinStatus); }
    catch (err) {
        if (err.status === 404) { lsSet('hep25-game', null); updateResume(); }
        setStatus(spJoinStatus, err.message, 'error');
    } finally { spResume.disabled = false; }
});

spBingoForm.addEventListener('submit', async e => {
    e.preventDefault();
    const status = spBingoForm.querySelector('.form-status');
    if (needNick(status)) return;
    const size = Number(spBingoForm.size.value);
    const payload = { action: 'create', type: 'bingo', name: nick(), size };
    if (spBingoForm.cat.value === 'custom') {
        const terms = [...new Set(spBingoForm.terms.value.split('\n').map(x => x.trim()).filter(Boolean))];
        const need = size === 5 ? 24 : 16;
        if (terms.length < need) return setStatus(status, t('sp.needTerms', { n: need }), 'error');
        payload.terms = terms;
    } else payload.cat = spBingoForm.cat.value;
    const btn = spBingoForm.querySelector('button[type="submit"]');
    btn.disabled = true;
    setStatus(status, t('sp.working'), 'busy');
    try {
        enterRoom(await spApi(payload));
        setStatus(status, '');
    } catch (err) { setStatus(status, err.message, 'error'); }
    finally { btn.disabled = false; }
});

spQuizForm.addEventListener('submit', async e => {
    e.preventDefault();
    const status = spQuizForm.querySelector('.form-status');
    if (needNick(status)) return;
    const payload = { action: 'create', type: 'quiz', name: nick(), qTime: Number(spQuizForm.qTime.value) };
    const count = Number(spQuizForm.count.value);
    const btn = spQuizForm.querySelector('button[type="submit"]');
    btn.disabled = true;
    try {
        if (spQuizForm.source.value === 'ai') {
            const topic = spQuizForm.topic.value.trim();
            if (!topic && !selectedMaterial) { setStatus(status, t('sp.needTopic'), 'error'); spQuizForm.topic.focus(); return; }
            setStatus(status, t('sp.aiBusy'), 'busy');
            const res = await ai({ action: 'quiz', topic, count: Math.min(10, count), materialId: selectedMaterial?.id });
            payload.questions = res.questions || [];
            payload.title = topic || selectedMaterial?.title || '';
        } else {
            setStatus(status, t('sp.working'), 'busy');
            payload.cat = spQuizForm.source.value;
            payload.count = count;
        }
        enterRoom(await spApi(payload));
        setStatus(status, '');
    } catch (err) { setStatus(status, err.message, 'error'); }
    finally { btn.disabled = false; }
});

// ===== Polling & Takt =====
function applyState(s) {
    if (!spGame) return;
    const prev = spGame.state;
    spGame.state = s;
    if (!s.joined) {
        // Pemain tidak dikenal lagi (mis. ruangan dibuat ulang): keluar
        lsSet('hep25-game', null);
        showToast(t('sp.gone'));
        closeStage();
        return;
    }
    const typeLabel = s.type === 'bingo' ? t('sp.bingoTitle') : t('sp.quizTitle');
    setHeader({ code: s.code, title: `${typeLabel}${s.title ? ' · ' + s.title : ''}`, players: s.players.length });
    if (s.type === 'bingo') bingoNotify(prev, s);
    render(false); // hanya digambar ulang bila isinya berubah (kunci layar)
}
async function poll() {
    if (!spGame || spGame.polling) return;
    const game = spGame;
    game.polling = true;
    game.lastPoll = Date.now();
    try {
        const s = await spApi({ action: 'state', code: game.code, pid: game.pid });
        if (spGame === game) applyState(s);
    } catch (err) {
        if (err.status === 404 && spGame === game) {
            lsSet('hep25-game', null);
            showToast(t('sp.gone'));
            closeStage();
        }
    } finally {
        game.polling = false;
    }
}
function pollInterval() {
    const s = spGame.state;
    if (s.type === 'bingo') return s.status === 'done' ? 0 : 4000;
    const ph = quizPhase(s);
    if (ph.kind === 'done') return 0;
    if (ph.kind === 'lobby') return 2500;
    if (ph.kind === 'over') return 1000;
    if (ph.kind === 'reveal' && !revealOf(s, ph.i)) return 700;
    return 20000;
}
function tick() {
    if (!spGame || !spGame.state || document.hidden) return;
    const every = pollInterval();
    if (every && Date.now() - spGame.lastPoll >= every) poll();
    render(false);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && spGame) poll(); });
function render(force) {
    if (!spGame || !spGame.state) return;
    if (spGame.type === 'bingo') renderBingo(force);
    else renderQuiz(force);
}

// ===== Quiz-Duell =====
function quizPhase(s) {
    if (s.status === 'done') return { kind: 'done' };
    if (!s.startAt) return { kind: 'lobby' };
    const now = spNow();
    if (now < s.startAt) return { kind: 'countdown', left: Math.ceil((s.startAt - now) / 1000) };
    const slot = (s.qTime + s.reveal) * 1000;
    const i = Math.floor((now - s.startAt) / slot);
    if (i >= s.count) return { kind: 'over' };
    const within = now - s.startAt - i * slot;
    if (within < s.qTime * 1000) return { kind: 'question', i, left: s.qTime - within / 1000 };
    return { kind: 'reveal', i, left: (slot - within) / 1000 };
}
const revealOf = (s, i) => (s.revealed || []).find(r => r.i === i);

function hostBar(actions) {
    if (!spGame.host) return null;
    const bar = el('div', 'sp-hostbar');
    actions.forEach(([icon, label, onClick, cls]) => {
        const b = el('button', 'btn btn-sm ' + (cls || 'btn-ghost'));
        b.type = 'button';
        b.appendChild(el('i', 'bx ' + icon));
        b.append(' ', label);
        b.addEventListener('click', () => onClick(b));
        bar.appendChild(b);
    });
    return bar;
}
async function hostCall(action, btn) {
    if (btn) btn.disabled = true;
    try {
        const s = await spApi({ action, code: spGame.code, host: spGame.host, pid: spGame.pid });
        applyState(s);
    } catch (err) { showToast(err.message); }
    finally { if (btn) btn.disabled = false; }
}
const endGameAction = () => ['bx-stop-circle', t('sp.endGame'), b => { if (confirm(t('sp.endConfirm'))) hostCall('end', b); }];

function renderQuiz(force) {
    const s = spGame.state;
    const ph = quizPhase(s);
    let key = ph.kind + ':' + (ph.i ?? '');
    if (ph.kind === 'lobby') key += ':' + s.players.map(p => p.name).join('|');
    if (ph.kind === 'reveal') key += ':' + (revealOf(s, ph.i) ? 'y' : 'n');
    if (force || key !== spGame.key) {
        spGame.key = key;
        spBody.textContent = '';
        const box = el('div', 'sp-screen sp-' + ph.kind);
        if (ph.kind === 'lobby') quizLobby(box, s);
        else if (ph.kind === 'countdown') {
            box.appendChild(el('p', 'sp-big-label', t('sp.getReady')));
            box.appendChild(el('div', 'sp-count', String(ph.left)));
        } else if (ph.kind === 'question') quizQuestion(box, s, ph.i);
        else if (ph.kind === 'reveal') quizReveal(box, s, ph.i);
        else if (ph.kind === 'over') box.appendChild(el('p', 'sp-big-label', t('sp.loadingReveal')));
        else quizDone(box, s);
        spBody.appendChild(box);
    }
    // Bagian yang berubah tiap detik
    if (ph.kind === 'countdown') {
        const c = spBody.querySelector('.sp-count');
        if (c) c.textContent = String(ph.left);
    }
    if (ph.kind === 'question') {
        const bar = spBody.querySelector('.sp-timer span');
        if (bar) bar.style.width = Math.max(0, (ph.left / s.qTime) * 100) + '%';
        const sec = spBody.querySelector('.sp-timer-sec');
        if (sec) sec.textContent = Math.ceil(ph.left) + ' s';
    }
    if (ph.kind === 'reveal') {
        const next = spBody.querySelector('.sp-next');
        if (next) next.textContent = ph.i + 1 < s.count ? t('sp.nextIn', { s: Math.max(0, Math.ceil(ph.left)) }) : '';
    }
}

function quizLobby(box, s) {
    box.appendChild(el('p', 'sp-big-label', spGame.host ? t('sp.lobbyHost') : t('sp.lobbyWait', { name: s.hostName })));
    const code = el('div', 'sp-bigcode', s.code);
    code.setAttribute('aria-label', `${t('sp.codeShort')} ${s.code.split('').join(' ')}`);
    box.appendChild(code);
    box.appendChild(el('p', 'muted small', t('sp.joinHow', { url: location.host + '/hep25' })));
    const share = el('button', 'btn btn-outline btn-sm');
    share.type = 'button';
    share.appendChild(el('i', 'bx bx-share-alt'));
    share.append(' ', t('sp.share'));
    share.addEventListener('click', () => spShare.click());
    box.appendChild(share);
    box.appendChild(el('p', 'sp-players-label', t('sp.players', { n: s.players.length })));
    const chips = el('div', 'sp-chips');
    s.players.forEach(p => chips.appendChild(el('span', 'sp-chip' + (p.me ? ' me' : ''), p.name)));
    box.appendChild(chips);
    const bar = hostBar([['bx-play', t('sp.start'), b => hostCall('start', b), 'sp-start']]);
    if (bar) box.appendChild(bar);
}

function optionButton(text, idx) {
    const b = el('button', `sp-opt o${idx}`);
    b.type = 'button';
    b.appendChild(el('span', 'sp-shape', SP_SHAPES[idx]));
    b.appendChild(el('span', 'sp-opt-text', text));
    return b;
}

function quizQuestion(box, s, i) {
    const q = s.questions[i];
    const head = el('div', 'sp-q-head');
    head.appendChild(el('span', 'sp-q-meta', t('sp.qOf', { i: i + 1, n: s.count })));
    head.appendChild(el('span', 'sp-timer-sec', ''));
    box.appendChild(head);
    const timer = el('div', 'sp-timer');
    timer.appendChild(el('span'));
    box.appendChild(timer);
    box.appendChild(el('h3', 'sp-q-text', q.question));
    const opts = el('div', 'sp-opts');
    const status = el('p', 'sp-q-status');
    status.setAttribute('aria-live', 'polite');
    const mine = spGame.answers[i];
    q.options.forEach((o, idx) => {
        const b = optionButton(o, idx);
        if (mine !== undefined) {
            b.disabled = true;
            if (mine === idx) b.classList.add('picked');
        }
        b.addEventListener('click', async () => {
            if (spGame.answers[i] !== undefined) return;
            spGame.answers[i] = idx;
            lsSet('hep25-ans:' + spGame.code, spGame.answers);
            opts.querySelectorAll('.sp-opt').forEach(x => { x.disabled = true; });
            b.classList.add('picked');
            status.textContent = t('sp.saved');
            try {
                await spApi({ action: 'answer', code: spGame.code, pid: spGame.pid, i, choice: idx });
            } catch (err) {
                status.textContent = err.message;
                if (err.code === 'late') { delete spGame.answers[i]; lsSet('hep25-ans:' + spGame.code, spGame.answers); }
            }
        });
        opts.appendChild(b);
    });
    box.appendChild(opts);
    if (mine !== undefined) status.textContent = t('sp.saved');
    box.appendChild(status);
    const bar = hostBar([endGameAction()]);
    if (bar) box.appendChild(bar);
}

function quizReveal(box, s, i) {
    const q = s.questions[i];
    const r = revealOf(s, i);
    box.appendChild(el('p', 'sp-q-meta', t('sp.qOf', { i: i + 1, n: s.count })));
    box.appendChild(el('h3', 'sp-q-text', q.question));
    if (!r) {
        box.appendChild(el('p', 'sp-big-label', t('sp.loadingReveal')));
        return;
    }
    const mine = spGame.answers[i];
    const verdict = mine === undefined ? 'none' : mine === r.correct ? 'right' : 'wrong';
    const total = Math.max(1, r.counts.reduce((a, b) => a + b, 0));
    const opts = el('div', 'sp-opts revealed');
    q.options.forEach((o, idx) => {
        const b = optionButton(o, idx);
        b.disabled = true;
        if (idx === r.correct) b.classList.add('right');
        else if (idx === mine) b.classList.add('wrong');
        else b.classList.add('dim');
        const c = el('span', 'sp-opt-count', String(r.counts[idx]));
        const fill = el('span', 'sp-opt-fill');
        fill.style.width = (r.counts[idx] / total) * 100 + '%';
        b.appendChild(fill);
        b.appendChild(c);
        opts.appendChild(b);
    });
    box.appendChild(el('p', 'sp-verdict ' + verdict, verdict === 'right' ? '✅ ' + t('sp.right') : verdict === 'wrong' ? '❌ ' + t('sp.wrong') : '⏱️ ' + t('sp.noAnswer')));
    box.appendChild(opts);
    if (r.explanation) box.appendChild(el('p', 'sp-expl', r.explanation));
    const meIdx = s.players.findIndex(p => p.me);
    if (meIdx >= 0) box.appendChild(el('p', 'sp-place', t('sp.yourPlace', { r: meIdx + 1, n: s.players.length, p: fmtNum(s.players[meIdx].score) })));
    box.appendChild(rankingList(s.players, 5));
    box.appendChild(el('p', 'sp-next muted small', ''));
}

function quizDone(box, s) {
    box.appendChild(el('h3', 'sp-done-title', '🏆 ' + t('sp.finished')));
    const podium = el('div', 'sp-podium');
    [1, 0, 2].forEach(n => {
        const p = s.players[n];
        if (!p) return;
        const step = el('div', `sp-step p${n + 1}` + (p.me ? ' me' : ''));
        step.appendChild(el('span', 'sp-medal', ['🥇', '🥈', '🥉'][n]));
        step.appendChild(el('b', '', p.name));
        step.appendChild(el('small', '', t('sp.pts', { p: fmtNum(p.score) })));
        podium.appendChild(step);
    });
    box.appendChild(podium);
    if (s.players[0]?.me && !spGame.cheered) { spGame.cheered = true; confetti(); }
    box.appendChild(el('h4', 'sp-sub', t('sp.ranking')));
    box.appendChild(rankingList(s.players, 60));
    const wrong = (s.revealed || [])
        .filter(r => spGame.answers[r.i] !== r.correct)
        .map(r => ({ ...s.questions[r.i], correct: r.correct, explanation: r.explanation }));
    const actions = el('div', 'btn-group sp-actions');
    const toCards = el('button', 'btn btn-sm');
    toCards.type = 'button';
    toCards.appendChild(el('i', 'bx bx-layer-plus'));
    toCards.append(' ', t('sp.toCards'));
    toCards.addEventListener('click', () => { wrongToCards(wrong); toCards.disabled = true; });
    const back = el('button', 'btn btn-ghost btn-sm');
    back.type = 'button';
    back.appendChild(el('i', 'bx bx-arrow-back'));
    back.append(' ', t('sp.back'));
    back.addEventListener('click', () => { lsSet('hep25-game', null); closeStage(); });
    actions.append(toCards, back);
    box.appendChild(actions);
}

// ===== Fachbegriff-Bingo =====
function bingoMarksKey() { return `hep25-bingo:${spGame.code}:${spGame.state.round}`; }
function bingoMarks() { return new Set(lsGet(bingoMarksKey(), [])); }
function bingoHasLine(card, marks, size) {
    const on = idx => card[idx] === null || marks.has(idx);
    const lines = [];
    for (let r = 0; r < size; r++) lines.push([...Array(size)].map((_, c) => r * size + c));
    for (let c = 0; c < size; c++) lines.push([...Array(size)].map((_, r) => r * size + c));
    lines.push([...Array(size)].map((_, k) => k * size + k));
    lines.push([...Array(size)].map((_, k) => k * size + (size - 1 - k)));
    return lines.some(l => l.every(on));
}
function bingoNotify(prev, s) {
    if (spGame.winnersSeen === null || spGame.round !== s.round) {
        if (spGame.round !== null && spGame.round !== s.round) showToast(t('sp.newRoundStarted'));
        spGame.round = s.round;
        spGame.winnersSeen = s.winners.length;
        return;
    }
    const fresh = s.winners.slice(spGame.winnersSeen);
    spGame.winnersSeen = s.winners.length;
    fresh.forEach(w => {
        if (w.me) { showToast(t('sp.youBingo', { n: w.place })); confetti(); }
        else { showToast(t('sp.someoneBingo', { name: w.name })); }
    });
    if (prev && prev.status !== 'done' && s.status === 'done') showToast(t('sp.ended'));
}
function renderBingo(force) {
    const s = spGame.state;
    const key = ['b', s.round, s.status, s.winners.map(w => w.name).join('|'), s.players.length].join(':');
    if (!force && key === spGame.key) return;
    spGame.key = key;
    spBody.textContent = '';
    const box = el('div', 'sp-screen sp-bingo');
    const head = el('div', 'sp-q-head');
    head.appendChild(el('span', 'sp-q-meta', s.status === 'done' ? t('sp.ended') : t('sp.bingoHint')));
    head.appendChild(el('span', 'sp-round', t('sp.round', { n: s.round })));
    box.appendChild(head);

    const marks = bingoMarks();
    const won = s.winners.some(w => w.me);
    const grid = el('div', `sp-grid-bingo s${s.size}`);
    grid.lang = 'de'; // Fachbegriffe sind deutsch (Silbentrennung)
    const def = el('p', 'sp-def');
    def.setAttribute('aria-live', 'polite');
    const claim = el('button', 'btn sp-bingo-btn');
    claim.type = 'button';
    const updateClaim = () => {
        const ready = !won && s.status !== 'done' && bingoHasLine(s.card, marks, s.size);
        claim.disabled = !ready;
        claim.classList.toggle('ready', ready);
        claim.textContent = won ? t('sp.youBingo', { n: s.winners.find(w => w.me).place }) : ready ? t('sp.bingoBtn') : t('sp.bingoNeed');
    };
    s.card.forEach((term, idx) => {
        const cell = el('button', 'sp-cell');
        cell.type = 'button';
        if (term === null) {
            cell.classList.add('joker', 'on');
            cell.textContent = '★ ' + t('sp.joker');
            cell.disabled = true;
        } else {
            cell.textContent = term;
            cell.classList.toggle('on', marks.has(idx));
            cell.setAttribute('aria-pressed', marks.has(idx));
            cell.disabled = s.status === 'done';
            cell.addEventListener('click', () => {
                if (marks.has(idx)) marks.delete(idx); else marks.add(idx);
                lsSet(bingoMarksKey(), [...marks]);
                cell.classList.toggle('on', marks.has(idx));
                cell.setAttribute('aria-pressed', marks.has(idx));
                def.textContent = '';
                if (marks.has(idx) && s.defs && s.defs[term]) {
                    def.appendChild(el('b', '', term + ': '));
                    def.append(s.defs[term]);
                }
                updateClaim();
            });
        }
        grid.appendChild(cell);
    });
    box.appendChild(grid);
    box.appendChild(def);
    claim.addEventListener('click', async () => {
        claim.disabled = true;
        try {
            const st = await spApi({ action: 'bingo', code: spGame.code, pid: spGame.pid, marked: [...marks] });
            applyState(st);
        } catch (err) {
            showToast(err.message);
            updateClaim();
        }
    });
    updateClaim();
    box.appendChild(claim);

    box.appendChild(el('h4', 'sp-sub', t('sp.winners')));
    if (!s.winners.length) box.appendChild(el('p', 'muted small', t('sp.noWinner')));
    else {
        const ol = el('ol', 'sp-winners');
        s.winners.forEach(w => {
            const li = el('li', w.me ? 'me' : '');
            li.appendChild(el('span', 'sp-medal', ['🥇', '🥈', '🥉'][w.place - 1] || `${w.place}.`));
            li.appendChild(el('b', '', w.name));
            li.appendChild(el('small', '', w.terms.join(' · ')));
            ol.appendChild(li);
        });
        box.appendChild(ol);
    }
    const chips = el('div', 'sp-chips small');
    s.players.forEach(p => chips.appendChild(el('span', 'sp-chip' + (p.me ? ' me' : ''), p.name)));
    box.appendChild(chips);
    const bar = hostBar(s.status === 'done'
        ? [['bx-revision', t('sp.newRound'), b => hostCall('reset', b), 'btn-outline']]
        : [['bx-revision', t('sp.newRound'), b => { if (confirm(t('sp.newRoundConfirm'))) hostCall('reset', b); }, 'btn-outline'], endGameAction()]);
    if (bar) box.appendChild(bar);
    spBody.appendChild(box);
}

// ===== Tagesquiz =====
let dailyLoaded = false;
function prevDay(iso) {
    const d = new Date(iso + 'T12:00:00Z');
    d.setUTCDate(d.getUTCDate() - 1);
    return d.toISOString().slice(0, 10);
}
function streakInfo(date) {
    const st = lsGet('hep25-daily-streak', { last: '', n: 0 });
    if (st.last === date || st.last === prevDay(date)) return st.n;
    return 0;
}
function bumpStreak(date) {
    const st = lsGet('hep25-daily-streak', { last: '', n: 0 });
    if (st.last === date) return;
    lsSet('hep25-daily-streak', { last: date, n: st.last === prevDay(date) ? st.n + 1 : 1 });
}
function dailyProgress(d) {
    const answered = Object.keys(d.answered || {}).length;
    if (d.me) return 'done';
    return answered ? 'started' : 'new';
}
function fillMiniBoard(d) {
    spDailyMini.textContent = '';
    if (!d.board.length) { spDailyMini.appendChild(el('li', 'muted', t('sp.boardEmpty'))); return; }
    d.board.slice(0, 5).forEach(r => {
        const li = el('li', r.me ? 'me' : '');
        li.appendChild(el('span', 'sp-rank-name', r.name));
        li.appendChild(el('span', 'sp-rank-score', t('sp.pts', { p: fmtNum(r.score) })));
        spDailyMini.appendChild(li);
    });
}
let dailySummary = null;
async function loadDailySummary() {
    dailyLoaded = true;
    if (!dailySummary) spDailyTopic.textContent = t('sp.dailyLoading');
    try {
        dailySummary = await spApi({ action: 'daily', did: spDid });
        renderDailyCard();
    } catch (err) {
        spDailyTopic.textContent = err.message;
    }
}
function renderDailyCard() {
    const label = spDailyOpen.querySelector('span');
    const d = dailySummary;
    if (!d) { label.textContent = t('sp.dailyStart'); return; }
    spDailyTopic.textContent = t('sp.dailyTopic', { topic: d.topic });
    const prog = dailyProgress(d);
    label.textContent = prog === 'done' ? t('sp.dailyResult') : prog === 'started' ? t('sp.dailyContinue') : t('sp.dailyStart');
    const n = streakInfo(d.date);
    spStreakEl.hidden = n < 1;
    spStreakEl.textContent = t(n === 1 ? 'sp.streak1' : 'sp.streak', { n });
    fillMiniBoard(d);
}
spDailyOpen.addEventListener('click', async () => {
    spGame = null;
    clearInterval(spTimer);
    spDaily = { data: null, idx: 0 };
    setHeader({ title: t('sp.dailyTitle') });
    spBody.textContent = '';
    spBody.appendChild(el('p', 'sp-big-label', t('sp.dailyLoading')));
    openStage();
    try {
        const d = await spApi({ action: 'daily', did: spDid });
        if (!spDaily) return;
        spDaily.data = d;
        dailySummary = d;
        const first = d.questions.findIndex((_, i) => !d.answered[i]);
        if (d.me) dailyResult();
        else if (first === -1) dailyFinish();
        else if (first > 0) { spDaily.idx = first; dailyQuestion(); }
        else dailyIntro();
    } catch (err) {
        spBody.textContent = '';
        spBody.appendChild(el('p', 'sp-big-label', err.message));
    }
});
function dailyScreen(cls) {
    spBody.textContent = '';
    const box = el('div', 'sp-screen ' + cls);
    spBody.appendChild(box);
    spBody.scrollTop = 0;
    return box;
}
function bigButton(icon, label, onClick, cls = 'btn') {
    const b = el('button', cls);
    b.type = 'button';
    b.appendChild(el('i', 'bx ' + icon));
    b.append(' ', label);
    b.addEventListener('click', () => onClick(b));
    return b;
}
function dailyIntro() {
    const d = spDaily.data;
    const box = dailyScreen('sp-daily-intro');
    box.appendChild(el('div', 'sp-card-icon', '📅'));
    box.appendChild(el('h3', 'sp-q-text', t('sp.dailyTopic', { topic: d.topic })));
    box.appendChild(el('p', 'muted', t('sp.dailyIntro', { n: d.questions.length })));
    if (!nick()) {
        const l = el('label', 'sp-inline-nick');
        l.appendChild(el('span', '', t('sp.nick')));
        const inp = el('input');
        inp.maxLength = 20;
        inp.placeholder = t('sp.nickPh');
        inp.addEventListener('input', () => { spNick.value = inp.value; lsSet('hep25-nick', inp.value.trim()); });
        l.appendChild(inp);
        box.appendChild(l);
    }
    box.appendChild(bigButton('bx-play', t('sp.dailyStart'), () => {
        if (!nick()) { showToast(t('sp.needNick')); return; }
        spDaily.idx = 0;
        dailyQuestion();
    }));
}
function dailyQuestion() {
    const d = spDaily.data;
    const i = spDaily.idx;
    const q = d.questions[i];
    const box = dailyScreen('sp-question');
    const head = el('div', 'sp-q-head');
    head.appendChild(el('span', 'sp-q-meta', t('sp.qOf', { i: i + 1, n: d.questions.length })));
    box.appendChild(head);
    const steps = el('div', 'sp-steps');
    d.questions.forEach((_, k) => {
        const a = d.answered[k];
        steps.appendChild(el('span', k === i ? 'now' : a ? (a.choice === a.right ? 'ok' : 'no') : ''));
    });
    box.appendChild(steps);
    box.appendChild(el('h3', 'sp-q-text', q.question));
    const opts = el('div', 'sp-opts');
    const after = el('div', 'sp-after');
    const show = res => {
        opts.querySelectorAll('.sp-opt').forEach((b, idx) => {
            b.disabled = true;
            if (idx === res.right) b.classList.add('right');
            else if (idx === res.choice) b.classList.add('wrong');
            else b.classList.add('dim');
        });
        after.textContent = '';
        after.appendChild(el('p', 'sp-verdict ' + (res.choice === res.right ? 'right' : 'wrong'), res.choice === res.right ? '✅ ' + t('sp.right') : '❌ ' + t('sp.wrong')));
        if (res.explanation) after.appendChild(el('p', 'sp-expl', res.explanation));
        const last = i + 1 >= d.questions.length;
        after.appendChild(bigButton(last ? 'bx-trophy' : 'bx-right-arrow-alt', last ? t('sp.showResult') : t('sp.next'), () => {
            if (last) dailyFinish();
            else { spDaily.idx = i + 1; dailyQuestion(); }
        }));
        after.querySelector('button').focus();
    };
    q.options.forEach((o, idx) => {
        const b = optionButton(o, idx);
        b.addEventListener('click', async () => {
            opts.querySelectorAll('.sp-opt').forEach(x => { x.disabled = true; });
            b.classList.add('picked');
            try {
                const res = await spApi({ action: 'dailyAnswer', did: spDid, i, choice: idx });
                d.answered[i] = { choice: res.choice, right: res.right, explanation: res.explanation };
                show(d.answered[i]);
            } catch (err) {
                showToast(err.message);
                b.classList.remove('picked');
                opts.querySelectorAll('.sp-opt').forEach(x => { x.disabled = false; });
            }
        });
        opts.appendChild(b);
    });
    box.appendChild(opts);
    box.appendChild(after);
    if (d.answered[i]) show(d.answered[i]);
}
async function dailyFinish() {
    const box = dailyScreen('sp-countdown');
    box.appendChild(el('p', 'sp-big-label', t('sp.working')));
    if (!nick()) { dailyIntro(); showToast(t('sp.needNick')); return; }
    try {
        const res = await spApi({ action: 'dailyFinish', did: spDid, name: nick() });
        Object.assign(spDaily.data, res);
        bumpStreak(spDaily.data.date);
        dailySummary = spDaily.data;
        if (res.me && res.me.rank === 1) confetti();
        dailyResult();
    } catch (err) {
        box.textContent = '';
        box.appendChild(el('p', 'sp-big-label', err.message));
    }
}
function dailyResult() {
    const d = spDaily.data;
    const box = dailyScreen('sp-done');
    box.appendChild(el('h3', 'sp-done-title', '🏁 ' + t('sp.dailyTopic', { topic: d.topic })));
    if (d.me) {
        box.appendChild(el('p', 'sp-score-line', t('sp.dailyScore', { c: d.me.correct, n: d.questions.length, s: fmtNum(d.me.score) })));
        box.appendChild(el('p', 'sp-place', t('sp.dailyRank', { r: d.me.rank, n: d.total })));
    }
    const n = streakInfo(d.date);
    if (n) box.appendChild(el('p', 'sp-streak', t(n === 1 ? 'sp.streak1' : 'sp.streak', { n })));
    box.appendChild(el('h4', 'sp-sub', t('sp.ranking')));
    const players = d.board.map(r => ({ name: r.name, score: r.score, me: r.me }));
    if (d.me && !d.board.some(r => r.me)) players.push({ name: d.me.name, score: d.me.score, me: true });
    const list = rankingList(players, 20);
    if (d.me && !d.board.some(r => r.me)) list.lastChild.querySelector('.sp-rank-n').textContent = String(d.me.rank);
    box.appendChild(list);
    const wrong = d.questions
        .map((q, i) => ({ q, a: d.answered[i] }))
        .filter(x => x.a && x.a.choice !== x.a.right)
        .map(x => ({ ...x.q, correct: x.a.right, explanation: x.a.explanation }));
    const actions = el('div', 'btn-group sp-actions');
    const toCards = bigButton('bx-layer-plus', t('sp.toCards'), b => { wrongToCards(wrong); b.disabled = true; }, 'btn btn-sm');
    actions.append(toCards, bigButton('bx-arrow-back', t('sp.back'), closeStage, 'btn btn-ghost btn-sm'));
    box.appendChild(actions);
    box.appendChild(el('p', 'muted small', t('sp.tomorrow')));
}

// ===== Start =====
document.addEventListener('langchange', () => {
    fillCatSelects();
    updateResume();
    renderDailyCard();
    if (spGame) render(true);
});
fillCatSelects();
toggleFormExtras();
updateResume();
renderDailyCard();

// Tagesquiz baru dimuat saat bagian Spiele terlihat (soal hari ini mungkin perlu dibuat dulu)
const spSection = document.getElementById('spiele');
if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(entries => {
        if (entries.some(e => e.isIntersecting)) { io.disconnect(); loadDailySummary(); }
    }, { rootMargin: '300px' });
    io.observe(spSection);
} else loadDailySummary();

// Link undangan: /hep25?spiel=ABCD
(() => {
    const params = new URLSearchParams(location.search);
    const code = (params.get('spiel') || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
    if (!code) return;
    params.delete('spiel');
    history.replaceState(null, '', location.pathname + (params.toString() ? '?' + params : ''));
    spJoinForm.code.value = code;
    if (nick()) { spJoinForm.requestSubmit(); return; }
    setTimeout(() => spSection.scrollIntoView({ block: 'start' }), 50);
    setStatus(spJoinStatus, t('sp.needNick'), 'error');
    spNick.focus({ preventScroll: true });
})();
