// Praxis-Werkstatt (Deutsch): Werkzeuge, Gliederung, Projekte & Pinnwand.
const root = document.documentElement;
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const CATEGORIES = ['Praxisbesuch', 'Material & Bildkarten', 'Methode & Aktivität', 'Sonstiges'];
const TOPICS = ['Werkstatt allgemein', 'Bildkarten-Generator', 'Gliederung Praxisbesuch'];
const EMOJIS = ['👍', '❤️', '💡'];

// ===== Gliederung (allgemein, ohne Daten von Klient*innen) =====
const OUTLINE = [
    ['Einleitung: Hintergrund und Zielsetzung', ['Wo, wann und in welchem Rahmen findet der Praxisbesuch statt?', 'Wer ist die Person (anonymisiert, z. B. „Herr X.“) und was ist ihr Wunsch?', 'O-Ton der Person, wenn möglich.']],
    ['Vorbereitung des konkreten Vorhabens', ['Welche Materialien wurden vorbereitet (z. B. Bildkarten, Ampelkarten)?', 'Was wurde mit dem Team, dem Ort und ggf. Externen abgesprochen?', 'Wie war die Person an der Vorbereitung beteiligt?']],
    ['Konkretes Vorhaben', ['Ablauf in wenigen Sätzen.', 'Pädagogische Unterstützung: Hilfestufen, Leichte Sprache, Bilder, Vormachen, Pausen.']],
    ['ICF-Analyse', ['Personbezogene Faktoren', 'Gesundheitsfaktoren (nur soweit für das Vorhaben relevant)', 'Körperfunktionen und -strukturen', 'Aktivitäten', 'Teilhabe', 'Umweltfaktoren (fördernd / hemmend)']],
    ['Ressourcen und Barrieren', ['Fördernde Faktoren / Ressourcen der Person und der Umwelt.', 'Passende Unterstützung und Anpassungen der Umwelt.']],
    ['Hypothesen', ['Mögliche Schwierigkeit („Eine Überforderung könnte entstehen, wenn …“).', 'Gegenhypothese („Wenn ich …, dann kann die Person …“).']],
    ['Zusammenfassung und Konsequenzen', ['Was bedeutet die Analyse konkret für den Praxisbesuch?']],
    ['Pädagogische Begründung', ['Theoriebezug, z. B. Carl Rogers (personzentrierte Haltung), Albert Bandura (Selbstwirksamkeit), § 1 SGB IX (Selbstbestimmung und Teilhabe).', 'Eigene Begründung: Warum passt das Vorhaben zu dieser Person?']],
    ['Ziel und SMART-Ziel', ['Grobziel und Begründung.', 'SMART: spezifisch, messbar, attraktiv/akzeptiert, realistisch, terminiert (gerne als Tabelle).']],
    ['Rahmenbedingungen', ['Teilnehmende Personen (Rollen statt Namen, wenn möglich).', 'Zeit-, Raum- und Materialplanung.', 'Sicherheit und Plan B (z. B. Wetter, Tagesform).']],
    ['Ablaufplanung', ['Tabelle: Zeit · Handlung · Rolle der Person · Meine Unterstützung.', 'Konkrete Durchführung in Fließtext.']],
    ['Anhang', ['Bildkarten-Checkliste, Ampelkarten, Auftragskarte (→ Bildkarten-Generator).']],
    ['Quellen', ['Fachliteratur, Gesetze, Schulunterlagen.']],
];

function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

const outlineBox = document.getElementById('outline');
OUTLINE.forEach(([title, points], i) => {
    const details = el('details');
    const summary = el('summary');
    summary.appendChild(el('span', 'num', String(i + 1)));
    summary.appendChild(el('span', '', title));
    details.appendChild(summary);
    const ul = el('ul');
    points.forEach(p => ul.appendChild(el('li', '', p)));
    details.appendChild(ul);
    outlineBox.appendChild(details);
});

// ===== Toast =====
const toast = document.getElementById('toast');
let toastTimer = null;
function showToast(message) {
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 2400);
}

document.getElementById('copy-outline').addEventListener('click', async () => {
    const text = OUTLINE.map(([t, pts], i) => `${i + 1} ${t}\n` + pts.map(p => `   - ${p}`).join('\n')).join('\n\n');
    try { await navigator.clipboard.writeText(text); showToast('Gliederung kopiert!'); }
    catch (e) { showToast('Kopieren nicht möglich.'); }
});

// ===== Tema & tombol ke atas =====
const themeToggle = document.getElementById('theme-toggle');
function currentTheme() {
    if (root.dataset.theme) return root.dataset.theme;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}
function updateThemeIcon() {
    themeToggle.querySelector('i').className = 'bx ' + (currentTheme() === 'dark' ? 'bx-sun' : 'bx-moon');
}
themeToggle.addEventListener('click', () => {
    const next = currentTheme() === 'dark' ? 'light' : 'dark';
    root.dataset.theme = next;
    try { localStorage.setItem('theme', next); } catch (e) { /* ignorieren */ }
    updateThemeIcon();
});
updateThemeIcon();

const header = document.querySelector('.header');
const toTop = document.getElementById('to-top');
window.addEventListener('scroll', () => {
    header.classList.toggle('scrolled', window.scrollY > 20);
    toTop.classList.toggle('show', window.scrollY > 600);
}, { passive: true });
toTop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' }));

// ===== API =====
async function api(payload) {
    const res = await fetch('/api/werkstatt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Fehler ' + res.status);
    return data;
}

// Reaksi yang sudah diberi pengunjung ini (agar tidak dobel klik)
const REACTED_KEY = 'ws-reacted';
let reacted = {};
try { reacted = JSON.parse(localStorage.getItem(REACTED_KEY)) || {}; } catch (e) { reacted = {}; }

function reactionBar(item) {
    const bar = el('div', 'reactions');
    EMOJIS.forEach(emoji => {
        const key = item.id + emoji;
        const btn = el('button', 'react' + (reacted[key] ? ' done' : ''));
        btn.type = 'button';
        btn.setAttribute('aria-label', 'Reaktion ' + emoji);
        const count = el('span', '', String(item.reactions?.[emoji] || 0));
        btn.append(emoji, count);
        btn.addEventListener('click', async () => {
            if (reacted[key]) { showToast('Du hast schon reagiert 😊'); return; }
            btn.classList.add('bump');
            setTimeout(() => btn.classList.remove('bump'), 400);
            try {
                const data = await api({ action: 'react', id: item.id, emoji });
                count.textContent = String(data.count);
                reacted[key] = true;
                btn.classList.add('done');
                try { localStorage.setItem(REACTED_KEY, JSON.stringify(reacted)); } catch (e) { /* ignorieren */ }
            } catch (err) {
                showToast(err.message);
            }
        });
        bar.appendChild(btn);
    });
    return bar;
}

function formatDate(iso) {
    try { return new Date(iso).toLocaleDateString('de-DE', { day: '2-digit', month: 'long', year: 'numeric' }); }
    catch (e) { return ''; }
}

// ===== Proyek & Pinnwand =====
const grid = document.getElementById('project-grid');
const board = document.getElementById('board');
const filters = document.getElementById('filters');
let items = [];
let activeFilter = 'Alle';

['Alle', ...CATEGORIES].forEach(cat => {
    const btn = el('button', 'filter' + (cat === 'Alle' ? ' active' : ''), cat);
    btn.type = 'button';
    btn.addEventListener('click', () => {
        activeFilter = cat;
        filters.querySelectorAll('.filter').forEach(b => b.classList.toggle('active', b === btn));
        renderProjects();
    });
    filters.appendChild(btn);
});

function renderProjects() {
    grid.textContent = '';
    const projects = items.filter(i => i.type === 'project' && (activeFilter === 'Alle' || i.category === activeFilter));
    projects.forEach((item, idx) => {
        const card = el('article', 'project');
        card.style.animationDelay = (idx * 60) + 'ms';
        card.appendChild(el('span', 'chip-cat', item.category));
        card.appendChild(el('h3', '', item.title));
        card.appendChild(el('p', '', item.description));
        card.appendChild(el('div', 'meta', (item.name ? 'von ' + item.name + ' · ' : '') + formatDate(item.createdAt)));
        const foot = el('div', 'project-foot');
        foot.appendChild(reactionBar(item));
        if (item.link) {
            const a = el('a', 'btn btn-outline btn-sm', 'Ansehen ↗');
            a.href = item.link;
            a.target = '_blank';
            a.rel = 'noopener noreferrer nofollow ugc';
            foot.appendChild(a);
        }
        card.appendChild(foot);
        grid.appendChild(card);
    });
    document.getElementById('projects-empty').hidden = projects.length > 0;
}

function renderBoard() {
    board.textContent = '';
    const notes = items.filter(i => i.type === 'feedback');
    notes.forEach((item, idx) => {
        const note = el('article', 'note');
        note.style.animationDelay = (idx * 60) + 'ms';
        note.appendChild(el('div', 'topic', item.topic));
        note.appendChild(el('p', '', item.message));
        note.appendChild(el('div', 'who', '— ' + (item.name || 'Anonym')));
        note.appendChild(reactionBar(item));
        board.appendChild(note);
    });
    document.getElementById('board-empty').hidden = notes.length > 0;
}

async function load() {
    try {
        const data = await api({ action: 'list' });
        items = data.items || [];
    } catch (err) {
        items = [];
        showToast(err.message);
    }
    renderProjects();
    renderBoard();
}
load();

// ===== Dialog & formulir =====
const categorySelect = document.getElementById('category-select');
CATEGORIES.forEach(c => categorySelect.appendChild(el('option', '', c)));
const topicSelect = document.getElementById('topic-select');
TOPICS.forEach(t => topicSelect.appendChild(el('option', '', t)));

document.querySelectorAll('[data-open]').forEach(btn => btn.addEventListener('click', () => {
    const dlg = document.getElementById(btn.dataset.open);
    dlg.showModal();
}));
document.querySelectorAll('.ws-dialog').forEach(dlg => {
    dlg.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => dlg.close()));
    // Klik di luar kotak dialog menutupnya
    dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
});

document.querySelectorAll('.ws-form').forEach(form => {
    form.addEventListener('submit', async e => {
        e.preventDefault();
        const status = form.querySelector('.form-status');
        const submit = form.querySelector('[type="submit"]');
        const fd = new FormData(form);
        const payload = { action: 'submit', type: form.dataset.type, noClientData: fd.get('noClientData') === 'on' };
        for (const [k, v] of fd.entries()) if (k !== 'noClientData') payload[k] = v;

        submit.disabled = true;
        status.className = 'form-status';
        status.textContent = 'Wird gesendet …';
        try {
            await api(payload);
            form.reset();
            status.className = 'form-status success';
            status.textContent = 'Danke! 🎉 Dein Beitrag wird geprüft und erscheint bald.';
            setTimeout(() => { form.closest('dialog').close(); status.textContent = ''; }, 2200);
        } catch (err) {
            status.className = 'form-status error';
            status.textContent = err.message;
        } finally {
            submit.disabled = false;
        }
    });
});
