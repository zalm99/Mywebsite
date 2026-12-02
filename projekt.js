// Projektraum Frühlingsfest: Aufgaben, Material, Ideen, Protokolle (mit KI).
const root = document.documentElement;
const CLIENTS = ['Klient:in A', 'Klient:in B', 'Klient:in C', 'Klient:in D', 'Klient:in E'];
const PHASES = [
    ['idee', '1. Projektidee', ['Bedarf erkennen', 'Ideen entwickeln', 'Ziele formulieren']],
    ['planung', '2. Projektplanung', ['Ziele konkretisieren', 'Aufgaben verteilen', 'Zeitplan erstellen', 'Material und Kosten planen']],
    ['durchfuehrung', '3. Durchführung', ['Geplante Maßnahmen umsetzen', 'Beteiligte koordinieren', 'Probleme lösen']],
    ['abschluss', '4. Projektabschluss', ['Ergebnisse präsentieren', 'Projekt beenden']],
    ['auswertung', '5. Auswertung', ['Zielerreichung überprüfen', 'Erfahrungen reflektieren', 'Verbesserungsvorschläge sammeln']],
];
const STATUS = ['open', 'doing', 'done'];
const DEFAULT_TEAM = ['Charlie', 'Silvia', 'Yusril', 'Aya']; // bisa diubah di Übersicht

let password = '';
let data = { settings: {}, tasks: [], budget: [], ideas: [], notes: [], presentation: null };
let presDirty = false; // ada edit presentasi yang belum disimpan

const $ = id => document.getElementById(id);
function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}
const store = {
    get(area, key) { try { return window[area].getItem(key); } catch (e) { return null; } },
    set(area, key, v) { try { window[area].setItem(key, v); } catch (e) { /* ignorieren */ } },
    remove(area, key) { try { window[area].removeItem(key); } catch (e) { /* ignorieren */ } },
};

// ===== Toast & Theme =====
let toastTimer = null;
function showToast(msg) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
}
function currentTheme() {
    return root.dataset.theme || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
}
function updateThemeIcon() { $('theme-toggle').querySelector('i').className = 'bx ' + (currentTheme() === 'dark' ? 'bx-sun' : 'bx-moon'); }
$('theme-toggle').addEventListener('click', () => {
    const next = currentTheme() === 'dark' ? 'light' : 'dark';
    root.dataset.theme = next;
    store.set('localStorage', 'theme', next);
    updateThemeIcon();
});
updateThemeIcon();

// ===== API =====
async function api(payload) {
    const res = await fetch('/api/projekt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password, ...payload }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || json.error) {
        const err = new Error(json.error || 'Fehler ' + res.status);
        err.status = res.status;
        throw err;
    }
    return json;
}

async function load(silent) {
    try {
        data = await api({ action: 'load' });
        renderAll();
    } catch (err) {
        if (err.status === 401) return logout();
        if (!silent) showToast(err.message);
    }
}

async function saveItem(collection, item) {
    const res = await api({ action: 'save', collection, item });
    const list = data[collection];
    const i = list.findIndex(x => x.id === res.item.id);
    if (i >= 0) list[i] = res.item; else list.push(res.item);
    renderAll();
    return res.item;
}
async function removeItem(collection, id) {
    await api({ action: 'remove', collection, id });
    data[collection] = data[collection].filter(x => x.id !== id);
    renderAll();
}
async function saveSettings(patch) {
    const settings = { ...data.settings, ...patch };
    const res = await api({ action: 'settings', settings });
    data.settings = res.settings;
    renderAll();
}

// ===== Login =====
function showApp(show) {
    $('login-view').hidden = show;
    $('app').hidden = !show;
    $('logout').hidden = !show;
    $('me-wrap').hidden = !show;
}
function logout() {
    password = '';
    store.remove('sessionStorage', 'pj-pw');
    showApp(false);
}
$('login-form').addEventListener('submit', async e => {
    e.preventDefault();
    password = $('password').value;
    $('login-status').className = 'form-status';
    $('login-status').textContent = 'Prüfe …';
    try {
        data = await api({ action: 'load' });
        store.set('sessionStorage', 'pj-pw', password);
        $('password').value = '';
        $('login-status').textContent = '';
        showApp(true);
        renderAll();
    } catch (err) {
        password = '';
        $('login-status').className = 'form-status error';
        $('login-status').textContent = err.message;
    }
});
$('logout').addEventListener('click', logout);

// ===== Tabs =====
document.querySelectorAll('.pj-tabs .team-tab').forEach(tab => tab.addEventListener('click', () => {
    document.querySelectorAll('.pj-tabs .team-tab').forEach(t => t.classList.toggle('active', t === tab));
    document.querySelectorAll('.pj-panel').forEach(p => { p.hidden = p.dataset.panel !== tab.dataset.tab; });
    store.set('sessionStorage', 'pj-tab', tab.dataset.tab);
}));
const savedTab = store.get('sessionStorage', 'pj-tab');
if (savedTab) document.querySelector(`.pj-tabs .team-tab[data-tab="${savedTab}"]`)?.click();

// ===== Helfer =====
function team() {
    const saved = (data.settings.team || []).filter(Boolean);
    return saved.length ? saved : DEFAULT_TEAM;
}
function me() { return $('me').value; }
function fillSelect(select, options, placeholder) {
    const current = select.value;
    select.textContent = '';
    if (placeholder) select.appendChild(new Option(placeholder, ''));
    options.forEach(o => select.appendChild(new Option(o, o)));
    if ([...select.options].some(o => o.value === current)) select.value = current;
}
function euro(n) { return (Number(n) || 0).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' }); }
function fmtDate(iso) {
    if (!iso) return '';
    const d = new Date(iso + (iso.length === 10 ? 'T12:00:00' : ''));
    return isNaN(d) ? '' : d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' });
}
function today() { return new Date().toISOString().slice(0, 10); }

// ===== Render =====
function renderAll() {
    renderSelects();
    renderOverview();
    renderTasks();
    renderBudget();
    renderIdeas();
    renderNotes();
    if (!presDirty) renderPresentation();
}

function renderSelects() {
    const members = team();
    fillSelect($('me'), members, 'wählen …');
    const savedMe = store.get('localStorage', 'pj-me');
    if (savedMe && members.includes(savedMe)) $('me').value = savedMe;
    fillSelect(document.querySelector('#task-form [name=who]'), members, 'Wer?');
    fillSelect(document.querySelector('#task-form [name=phase]'), PHASES.map(p => p[1]));
    fillSelect(document.querySelector('#budget-form [name=who]'), members, 'Wer besorgt?');
    fillSelect(document.querySelector('#idea-form [name=from]'), [...members, ...CLIENTS], 'Von wem?');
}
$('me').addEventListener('change', () => store.set('localStorage', 'pj-me', me()));

function renderOverview() {
    const s = data.settings;
    // Countdown
    if (s.festDate) {
        const days = Math.ceil((new Date(s.festDate + 'T12:00:00') - new Date()) / 86400000);
        $('cd-days').textContent = days > 0 ? days : days === 0 ? '🎉' : '✔';
        $('cd-label').textContent = days > 0 ? (days === 1 ? 'Tag bis zum Fest' : 'Tage bis zum Fest') : days === 0 ? 'Heute ist das Fest!' : 'Fest ist vorbei';
        $('hero-title-sub').textContent = new Date(s.festDate + 'T12:00:00').getFullYear();
    } else {
        $('cd-days').textContent = '–';
        $('cd-label').textContent = 'Datum festlegen';
    }
    $('hero-meta').textContent = (s.place ? s.place + ' · ' : '') + 'Gemeinsam mit fünf Klient:innen geplant.';

    // Formular (nicht überschreiben, während jemand tippt)
    const form = $('settings-form');
    if (!form.contains(document.activeElement)) {
        form.festDate.value = s.festDate || '';
        form.place.value = s.place || '';
        form.budget.value = s.budget ?? '';
        form.goal.value = s.goal || '';
        [0, 1, 2, 3].forEach(i => { form['team' + i].value = ((s.team || []).some(Boolean) ? s.team[i] : DEFAULT_TEAM[i]) || ''; });
    }

    // Stand
    const open = data.tasks.filter(t => t.status !== 'done').length;
    $('st-open').textContent = open;
    $('st-done').textContent = data.tasks.length - open;
    $('st-budget').textContent = euro(data.budget.filter(b => b.bought).reduce((sum, b) => sum + b.qty * b.price, 0));
    const badge = $('badge-tasks');
    badge.textContent = open;
    badge.hidden = open === 0;

    // Phasen
    const checks = s.phases || {};
    const box = $('phases');
    box.textContent = '';
    let total = 0, done = 0;
    PHASES.forEach(([key, title, steps]) => {
        const card = el('div', 'phase');
        card.appendChild(el('h3', '', title));
        let phaseDone = 0;
        steps.forEach((step, i) => {
            const id = key + '-' + i;
            total++;
            const label = el('label');
            const cb = el('input');
            cb.type = 'checkbox';
            cb.checked = Boolean(checks[id]);
            if (cb.checked) { done++; phaseDone++; }
            cb.addEventListener('change', () => saveSettings({ phases: { ...(data.settings.phases || {}), [id]: cb.checked } }).catch(err => showToast(err.message)));
            label.append(cb, step);
            card.appendChild(label);
        });
        card.classList.toggle('complete', phaseDone === steps.length);
        box.appendChild(card);
    });
    const pct = Math.round((done / total) * 100);
    $('phase-progress').style.width = pct + '%';
    $('phase-progress-label').textContent = pct + ' % der Projektphasen erledigt';
}

$('settings-form').addEventListener('submit', async e => {
    e.preventDefault();
    const f = e.target;
    try {
        await saveSettings({
            festDate: f.festDate.value,
            place: f.place.value.trim(),
            budget: f.budget.value === '' ? null : Number(f.budget.value),
            goal: f.goal.value.trim(),
            team: [0, 1, 2, 3].map(i => f['team' + i].value.trim()),
        });
        showToast('Gespeichert ✓');
    } catch (err) { showToast(err.message); }
});

// ----- Aufgaben -----
function renderTasks() {
    document.querySelectorAll('.board-cols .col').forEach(col => {
        const status = col.dataset.status;
        const list = col.querySelector('.col-list');
        list.textContent = '';
        const tasks = data.tasks.filter(t => (t.status || 'open') === status)
            .sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999'));
        col.querySelector('.count').textContent = '(' + tasks.length + ')';
        if (!tasks.length) list.appendChild(el('p', 'empty-col', status === 'done' ? 'Noch nichts erledigt' : 'Keine Aufgaben'));
        tasks.forEach(task => {
            const late = task.due && task.due < today() && status !== 'done';
            const card = el('article', 'task' + (late ? ' overdue' : ''));
            card.appendChild(el('h4', '', task.title));
            const meta = el('div', 'meta');
            if (task.who) meta.appendChild(el('span', 'tag who', '👤 ' + task.who));
            if (task.due) meta.appendChild(el('span', 'tag due' + (late ? ' late' : ''), '📅 ' + fmtDate(task.due)));
            if (task.phase) meta.appendChild(el('span', 'tag', task.phase));
            if (task.withClients) meta.appendChild(el('span', 'tag part', '🤝 mit Klient:innen'));
            card.appendChild(meta);
            const actions = el('div', 'task-actions');
            const idx = STATUS.indexOf(status);
            if (idx > 0) actions.appendChild(iconBtn('bx-left-arrow-alt', 'Zurück', () => saveItem('tasks', { ...task, status: STATUS[idx - 1] })));
            if (idx < 2) actions.appendChild(iconBtn('bx-right-arrow-alt', 'Weiter', () => saveItem('tasks', { ...task, status: STATUS[idx + 1] })));
            actions.appendChild(iconBtn('bx-trash', 'Löschen', () => { if (confirm('Aufgabe löschen?')) removeItem('tasks', task.id); }, true));
            card.appendChild(actions);
            list.appendChild(card);
        });
    });
}
function iconBtn(icon, label, onClick, danger) {
    const b = el('button', 'icon-btn' + (danger ? ' danger' : ''));
    b.type = 'button';
    b.title = label;
    b.setAttribute('aria-label', label);
    b.innerHTML = `<i class='bx ${icon}'></i>`;
    b.addEventListener('click', () => Promise.resolve(onClick()).catch(err => showToast(err.message)));
    return b;
}
$('task-form').addEventListener('submit', async e => {
    e.preventDefault();
    const f = e.target;
    try {
        await saveItem('tasks', { title: f.title.value.trim(), who: f.who.value, due: f.due.value, phase: f.phase.value, withClients: f.withClients.checked, status: 'open', by: me() });
        f.reset();
        showToast('Aufgabe hinzugefügt');
    } catch (err) { showToast(err.message); }
});

// ----- Material & Budget -----
function renderBudget() {
    const items = data.budget;
    const planned = items.reduce((s, b) => s + b.qty * b.price, 0);
    const spent = items.filter(b => b.bought).reduce((s, b) => s + b.qty * b.price, 0);
    const limit = Number(data.settings.budget) || 0;
    const sum = $('budget-summary');
    sum.textContent = '';
    [['Geplant', euro(planned), limit && planned > limit], ['Gekauft', euro(spent)], ['Budget übrig', limit ? euro(limit - planned) : '–', limit && planned > limit]]
        .forEach(([label, value, over]) => {
            const box = el('div', 'mini-stat' + (over ? ' over' : ''));
            box.append(el('strong', '', value), el('span', '', label));
            sum.appendChild(box);
        });
    const list = $('budget-list');
    list.textContent = '';
    if (!items.length) list.appendChild(el('p', 'empty-col', 'Noch kein Material eingetragen'));
    items.forEach(item => {
        const row = el('div', 'budget-row' + (item.bought ? ' bought' : ''));
        const cb = el('input');
        cb.type = 'checkbox';
        cb.checked = Boolean(item.bought);
        cb.title = 'Gekauft';
        cb.addEventListener('change', () => saveItem('budget', { ...item, bought: cb.checked }).catch(err => showToast(err.message)));
        row.append(cb, el('span', 'name', `${item.qty} × ${item.name}`), el('span', 'tag who', item.who ? '👤 ' + item.who : '–'), el('span', 'sum', euro(item.qty * item.price)));
        row.appendChild(iconBtn('bx-trash', 'Löschen', () => { if (confirm('Eintrag löschen?')) removeItem('budget', item.id); }, true));
        list.appendChild(row);
    });
}
$('budget-form').addEventListener('submit', async e => {
    e.preventDefault();
    const f = e.target;
    try {
        await saveItem('budget', { name: f.name.value.trim(), qty: Math.max(1, Number(f.qty.value) || 1), price: Math.max(0, Number(f.price.value) || 0), who: f.who.value, bought: false });
        f.reset();
        f.qty.value = 1;
    } catch (err) { showToast(err.message); }
});

// ----- Ideen -----
function renderIdeas() {
    const list = $('idea-list');
    list.textContent = '';
    const ideas = [...data.ideas].sort((a, b) => (b.votes || []).length - (a.votes || []).length);
    if (!ideas.length) list.appendChild(el('p', 'empty-col', 'Noch keine Ideen. Was wünschen sich die Klient:innen?'));
    ideas.forEach(idea => {
        const isClient = CLIENTS.includes(idea.from);
        const card = el('article', 'idea' + (isClient ? ' client' : ''));
        if (isClient) card.appendChild(el('span', 'tag part', '🤝 Wunsch von ' + idea.from));
        else if (idea.from) card.appendChild(el('span', 'tag who', '👤 ' + idea.from));
        card.appendChild(el('p', '', idea.text));
        const votes = idea.votes || [];
        const foot = el('div', 'idea-foot');
        const mine = me() && votes.includes(me());
        const btn = el('button', 'vote' + (mine ? ' on' : ''), (mine ? '★ ' : '☆ ') + votes.length);
        btn.type = 'button';
        btn.addEventListener('click', () => {
            if (!me()) { showToast('Bitte oben auswählen, wer du bist.'); return; }
            const next = votes.includes(me()) ? votes.filter(v => v !== me()) : [...votes, me()];
            saveItem('ideas', { ...idea, votes: next }).catch(err => showToast(err.message));
        });
        foot.append(btn, el('span', 'voters', votes.join(', ')));
        foot.appendChild(iconBtn('bx-trash', 'Löschen', () => { if (confirm('Idee löschen?')) removeItem('ideas', idea.id); }, true));
        card.appendChild(foot);
        list.appendChild(card);
    });
}
$('idea-form').addEventListener('submit', async e => {
    e.preventDefault();
    const f = e.target;
    try {
        await saveItem('ideas', { text: f.text.value.trim(), from: f.from.value, votes: [] });
        f.reset();
    } catch (err) { showToast(err.message); }
});

// ----- Protokolle -----
function renderNotes() {
    const list = $('note-list');
    list.textContent = '';
    [...data.notes].reverse().forEach(note => {
        const card = el('article', 'studio-card note-card');
        const when = new Date(note.createdAt).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' });
        card.appendChild(el('h3', '', '🗓️ ' + when + (note.author ? ' · ' + note.author : '') + (note.plain ? '' : ' · KI-Zusammenfassung')));
        card.appendChild(el('p', 'summary', note.summary));
        [['✅ Beschlüsse', note.decisions], ['❓ Offene Fragen', note.openQuestions]].forEach(([title, items]) => {
            if (!items || !items.length) return;
            card.appendChild(el('h4', '', title));
            const ul = el('ul');
            items.forEach(i => ul.appendChild(el('li', '', i)));
            card.appendChild(ul);
        });
        if (note.tasks && note.tasks.length) {
            card.appendChild(el('h4', '', '📌 Aufgaben aus der Besprechung'));
            note.tasks.forEach((t, i) => {
                const added = (note.added || []).includes(i);
                const row = el('div', 'note-task' + (added ? ' added' : ''));
                row.appendChild(el('span', '', t.title + (t.who ? ' (' + t.who + ')' : '') + (t.due ? ' · bis ' + fmtDate(t.due) : '')));
                if (!added) {
                    const b = el('button', 'btn btn-ghost btn-sm', '+ Übernehmen');
                    b.type = 'button';
                    b.addEventListener('click', async () => {
                        try {
                            await saveItem('tasks', { title: t.title, who: team().includes(t.who) ? t.who : '', due: t.due, status: 'open', phase: PHASES[2][1], by: me() });
                            await saveItem('notes', { ...note, added: [...(note.added || []), i] });
                            showToast('Als Aufgabe übernommen');
                        } catch (err) { showToast(err.message); }
                    });
                    row.appendChild(b);
                } else {
                    row.appendChild(el('span', 'tag', 'übernommen'));
                }
                card.appendChild(row);
            });
        }
        card.appendChild(iconBtn('bx-trash', 'Protokoll löschen', () => { if (confirm('Protokoll löschen?')) removeItem('notes', note.id); }, true));
        list.appendChild(card);
    });
}

$('summarize').addEventListener('click', async () => {
    const text = $('note-input').value.trim();
    const status = $('note-status');
    if (text.length < 20) { showToast('Bitte mehr Text einfügen.'); return; }
    $('summarize').disabled = true;
    status.className = 'form-status';
    status.textContent = 'Die KI liest mit … (ca. 10–30 Sekunden)';
    try {
        const res = await api({ action: 'summarize', text, author: me() });
        data.notes.push(res.note);
        $('note-input').value = '';
        status.className = 'form-status success';
        status.textContent = 'Fertig! Prüft die Aufgaben unten und übernehmt sie.';
        renderAll();
    } catch (err) {
        status.className = 'form-status error';
        status.textContent = err.message;
    } finally {
        $('summarize').disabled = false;
    }
});
$('save-plain').addEventListener('click', async () => {
    const text = $('note-input').value.trim();
    if (!text) { showToast('Bitte Text eingeben.'); return; }
    try {
        await saveItem('notes', { summary: text.slice(0, 2000), decisions: [], openQuestions: [], tasks: [], author: me(), plain: true });
        $('note-input').value = '';
        showToast('Notiz gespeichert');
    } catch (err) { showToast(err.message); }
});

// ===== Start & automatisch aktualisieren =====
password = store.get('sessionStorage', 'pj-pw') || '';
if (password) { showApp(true); load(); }
setInterval(() => {
    const typing = document.activeElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName);
    if (password && !document.hidden && !typing) load(true);
}, 20000);

// ===== Präsentation =====
// Teks dengan [ergänzen: …] ditandai kuning (dibuat lewat DOM, tanpa innerHTML)
function fillText(node, text) {
    node.textContent = '';
    String(text || '').split(/(\[[^\]]*\])/).forEach(part => {
        if (!part) return;
        if (part.startsWith('[') && part.endsWith(']')) node.appendChild(el('span', 'placeholder', part));
        else node.appendChild(document.createTextNode(part));
    });
}

function slideElement(slide, index, pres, editable) {
    const box = el('div', 'slide' + (index === 0 ? ' title-slide' : ''));
    const edit = (node, onChange) => {
        if (!editable) return node;
        node.contentEditable = 'true';
        node.spellcheck = true;
        node.addEventListener('input', () => { onChange(node.textContent); presDirty = true; });
        return node;
    };
    box.appendChild(el('div', 's-emoji', slide.emoji || '🌷'));
    const h = el('h3');
    fillText(h, slide.title);
    box.appendChild(edit(h, v => { slide.title = v; }));
    if (index === 0 && pres.subtitle) {
        const sub = el('p', 's-sub');
        fillText(sub, pres.subtitle);
        box.appendChild(edit(sub, v => { pres.subtitle = v; }));
    }
    if (slide.bullets && slide.bullets.length) {
        const ul = el('ul');
        slide.bullets.forEach((b, i) => {
            const li = el('li');
            fillText(li, b);
            ul.appendChild(edit(li, v => { slide.bullets[i] = v; }));
        });
        box.appendChild(ul);
    }
    if (slide.speaker) box.appendChild(el('span', 's-speaker', '🎤 ' + slide.speaker));
    return box;
}

function renderPresentation() {
    const pres = data.presentation;
    $('pres-area').hidden = !pres;
    if (!pres) return;
    $('pres-meta').textContent = `${pres.slides.length} Folien · ca. ${pres.minutes || 15} Min. · erstellt ${new Date(pres.createdAt).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' })}`;
    const list = $('slide-list');
    list.textContent = '';
    pres.slides.forEach((slide, i) => {
        const wrap = el('div', 'slide-wrap');
        wrap.appendChild(slideElement(slide, i, pres, true));
        const notes = el('div', 'slide-notes');
        notes.appendChild(el('b', '', `Folie ${i + 1}${slide.speaker ? ' · ' + slide.speaker : ''}: `));
        const span = el('span');
        fillText(span, slide.notes);
        span.contentEditable = 'true';
        span.addEventListener('input', () => { slide.notes = span.textContent; presDirty = true; });
        notes.appendChild(span);
        wrap.appendChild(notes);
        list.appendChild(wrap);
    });
}

$('pres-generate').addEventListener('click', async () => {
    if (data.presentation && !confirm('Die bestehende Präsentation wird ersetzt. Fortfahren?')) return;
    const status = $('pres-status');
    $('pres-generate').disabled = true;
    status.className = 'form-status';
    status.textContent = 'Die KI erstellt eure Präsentation … (ca. 30–60 Sekunden)';
    try {
        const res = await api({ action: 'presentation', minutes: Number($('pres-minutes').value) });
        data.presentation = res.presentation;
        presDirty = false;
        renderPresentation();
        status.className = 'form-status success';
        status.textContent = 'Fertig! Gelb markierte [ergänzen: …]-Stellen bitte noch ausfüllen.';
    } catch (err) {
        status.className = 'form-status error';
        status.textContent = err.message;
    } finally {
        $('pres-generate').disabled = false;
    }
});

$('pres-save').addEventListener('click', async () => {
    try {
        await api({ action: 'savePresentation', presentation: data.presentation });
        presDirty = false;
        showToast('Präsentation gespeichert ✓');
    } catch (err) { showToast(err.message); }
});

$('pres-print').addEventListener('click', () => {
    document.body.classList.toggle('print-notes', $('pres-print-notes').checked);
    window.print();
});

// Vollbild-Modus
let current = 0;
function showSlide(i) {
    const slides = data.presentation.slides;
    current = Math.max(0, Math.min(slides.length - 1, i));
    const holder = $('presenter-slide');
    holder.textContent = '';
    holder.appendChild(slideElement(slides[current], current, data.presentation, false));
    $('pr-count').textContent = `${current + 1} / ${slides.length}`;
    const notes = $('presenter-notes');
    fillText(notes, (slides[current].speaker ? '🎤 ' + slides[current].speaker + ': ' : '') + (slides[current].notes || ''));
}
function openPresenter() {
    $('presenter').hidden = false;
    showSlide(0);
    $('presenter').requestFullscreen?.().catch(() => {});
}
function closePresenter() {
    $('presenter').hidden = true;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
}
$('pres-play').addEventListener('click', openPresenter);
$('pr-prev').addEventListener('click', () => showSlide(current - 1));
$('pr-next').addEventListener('click', () => showSlide(current + 1));
$('pr-close').addEventListener('click', closePresenter);
$('pr-notes').addEventListener('click', () => { $('presenter-notes').hidden = !$('presenter-notes').hidden; });
$('presenter-slide').addEventListener('click', () => showSlide(current + 1));
document.addEventListener('keydown', e => {
    if ($('presenter').hidden) return;
    if (['ArrowRight', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); showSlide(current + 1); }
    if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); showSlide(current - 1); }
    if (e.key === 'Escape') closePresenter();
    if (e.key.toLowerCase() === 'n') $('presenter-notes').hidden = !$('presenter-notes').hidden;
});
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && !$('presenter').hidden) closePresenter(); });
