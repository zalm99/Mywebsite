// Kantor Konten: tim AI untuk akun Instagram baru. Semua konten dari AI dirender dengan textContent.
const root = document.documentElement;

// ===== Tema =====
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
    try { localStorage.setItem('theme', next); } catch (e) { /* abaikan */ }
    updateThemeIcon();
});
updateThemeIcon();

const store = {
    get(key) { try { return sessionStorage.getItem(key); } catch (e) { return null; } },
    set(key, value) { try { sessionStorage.setItem(key, value); } catch (e) { /* abaikan */ } },
    remove(key) { try { sessionStorage.removeItem(key); } catch (e) { /* abaikan */ } },
};

// ===== Toast =====
const toast = document.getElementById('toast');
let toastTimer = null;
function showToast(message) {
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 2200);
}

// ===== Helper DOM =====
function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
}
function fmtDate(iso) {
    if (!iso) return '';
    return new Date(iso).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}
function fmtNum(n) {
    return Number(n || 0).toLocaleString('id-ID');
}
async function copyText(text) {
    try { await navigator.clipboard.writeText(text); showToast('Disalin!'); }
    catch (e) { showToast('Gagal menyalin, blok teksnya secara manual.'); }
}

// ===== API =====
let password = store.get('studio-pw') || '';
async function api(payload) {
    const res = await fetch('/api/konten', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password, ...payload }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) { logout(); }
    if (!res.ok || data.error) throw new Error(data.error || 'Terjadi kesalahan (' + res.status + ')');
    return data;
}

// Tombol yang memanggil AI: nonaktif + pesan status selama bekerja
async function busy(button, statusBox, message, fn) {
    button.disabled = true;
    if (statusBox) {
        statusBox.hidden = false;
        statusBox.className = 'studio-output loading';
        statusBox.textContent = message;
    }
    try {
        await fn();
        if (statusBox) statusBox.hidden = true;
    } catch (err) {
        if (statusBox) {
            statusBox.className = 'studio-output error';
            statusBox.textContent = err.message;
        } else {
            showToast(err.message);
        }
    } finally {
        button.disabled = false;
    }
}

// ===== Login =====
const loginView = document.getElementById('login-view');
const dashboard = document.getElementById('dashboard');
const loginForm = document.getElementById('login-form');
const loginStatus = document.getElementById('login-status');
const passwordInput = document.getElementById('password');
const logoutBtn = document.getElementById('logout');

function showDashboard(show) {
    loginView.hidden = show;
    dashboard.hidden = !show;
    logoutBtn.hidden = !show;
}
function logout() {
    password = '';
    store.remove('studio-pw');
    showDashboard(false);
}

loginForm.addEventListener('submit', async e => {
    e.preventDefault();
    loginStatus.className = 'form-status';
    loginStatus.textContent = 'Memeriksa...';
    const candidate = passwordInput.value;
    try {
        const res = await fetch('/api/konten', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ password: candidate, check: true }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Terjadi kesalahan (' + res.status + ')');
        password = candidate;
        store.set('studio-pw', password);
        passwordInput.value = '';
        loginStatus.textContent = '';
        showDashboard(true);
        loadState();
    } catch (err) {
        loginStatus.className = 'form-status error';
        loginStatus.textContent = err.message;
    }
});
logoutBtn.addEventListener('click', logout);

// ===== Tab =====
const tabs = document.querySelectorAll('.team-tab');
const panels = document.querySelectorAll('.role-panel');
function openTab(role) {
    tabs.forEach(t => {
        const active = t.dataset.role === role;
        t.classList.toggle('active', active);
        t.setAttribute('aria-selected', active);
    });
    panels.forEach(p => { p.hidden = p.dataset.panel !== role; });
}
tabs.forEach(tab => tab.addEventListener('click', () => openTab(tab.dataset.role)));

// ===== State =====
let state = { settings: {}, ideas: [], items: [], niches: {} };
let queueFilter = 'open';

async function loadState() {
    try {
        state = await api({ action: 'state' });
        renderAll();
    } catch (err) {
        showToast(err.message);
    }
}

function renderAll() {
    renderIntro();
    renderKpis();
    renderBrief();
    renderToday();
    renderIdeas();
    renderQueue();
    renderStats();
    renderSaved('analysis-box', state.analysis);
    renderSaved('money-box', state.money);
    renderSettings();
    if (window.refreshEditorPicker) window.refreshEditorPicker();
}

function renderIntro() {
    const s = state.settings;
    const niche = s.niche === 'custom' ? 'Tema sendiri' : (state.niches[s.niche] || {}).label || '';
    document.getElementById('intro-line').textContent =
        (s.accountName || 'Akun baru') + ' · ' + niche + ' · ' + (s.autopilot === false ? 'autopilot mati' : 'autopilot aktif');
}

function renderKpis() {
    const items = state.items;
    const open = items.filter(i => i.status !== 'posted').length;
    const posted = items.filter(i => i.status === 'posted');
    const weekAgo = Date.now() - 7 * 864e5;
    const thisWeek = posted.filter(i => new Date(i.postedAt || i.createdAt).getTime() > weekAgo).length;
    const sum = (k) => posted.reduce((a, i) => a + Number((i.stats || {})[k] || 0), 0);
    const kpis = [
        [fmtNum(state.settings.followers), 'Follower'],
        [thisWeek + ' / ' + (state.settings.postsPerWeek || 5), 'Posting minggu ini'],
        [fmtNum(sum('views')), 'Total views'],
        [fmtNum(sum('shares')), 'Total kiriman'],
    ];
    const row = document.getElementById('kpis');
    row.textContent = '';
    kpis.forEach(([value, label]) => {
        const box = el('div', 'kpi');
        box.appendChild(el('b', '', value));
        box.appendChild(el('span', '', label));
        row.appendChild(box);
    });
    const badge = document.getElementById('queue-badge');
    badge.hidden = open === 0;
    badge.textContent = open;
}

function renderSaved(id, saved) {
    const box = document.getElementById(id);
    if (!saved || !saved.text) { box.hidden = true; return; }
    box.hidden = false;
    box.className = 'studio-output';
    box.textContent = '';
    const copy = el('button', 'btn btn-ghost btn-sm output-copy');
    copy.type = 'button';
    copy.appendChild(el('i', 'bx bx-copy'));
    copy.appendChild(document.createTextNode(' Salin'));
    copy.addEventListener('click', () => copyText(saved.text));
    box.appendChild(copy);
    box.appendChild(document.createTextNode(saved.text));
    box.appendChild(el('div', 'muted small', '\n' + fmtDate(saved.createdAt) + (saved.by ? ' · ' + saved.by : '')));
}

function renderBrief() {
    const brief = state.brief;
    if (!brief) {
        renderSaved('brief-box', { text: 'Belum ada brief. Atur akunmu di tab "Akun", lalu tekan "Jalankan tim sekarang" untuk mulai.' });
        return;
    }
    renderSaved('brief-box', { ...brief, by: brief.by === 'otomatis' ? 'dibuat otomatis' : 'dijalankan manual' });
}

function renderToday() {
    const list = document.getElementById('today-list');
    list.textContent = '';
    // Yang paling lama menunggu diposting lebih dulu
    const oldest = state.items.filter(i => i.status !== 'posted').slice().reverse().slice(0, 2);
    oldest.forEach(item => list.appendChild(packageCard(item)));
    if (!oldest.length) list.appendChild(el('p', 'muted small', 'Antrean kosong. Jalankan tim atau buat paket di tab Produksi.'));
}

// ===== Ide =====
function renderIdeas() {
    const list = document.getElementById('idea-list');
    list.textContent = '';
    if (!state.ideas.length) {
        list.appendChild(el('p', 'muted small', 'Belum ada ide. Tekan "Cari 10 ide".'));
        return;
    }
    state.ideas.forEach(idea => {
        const box = el('article', 'idea');
        const tags = el('div');
        tags.appendChild(el('span', 'tag', idea.format === 'carousel' ? '🖼️ Carousel' : '🎞️ Reels'));
        tags.appendChild(el('span', 'tag', idea.pillar));
        box.appendChild(tags);
        box.appendChild(el('h4', '', idea.title));
        box.appendChild(el('div', 'hook', '“' + idea.hook + '”'));
        box.appendChild(el('p', '', idea.why));
        const actions = el('div', 'mod-actions');
        const go = el('button', 'btn btn-sm', '🎬 Produksi');
        go.type = 'button';
        go.addEventListener('click', () => busy(go, null, '', async () => {
            go.textContent = 'Produser bekerja…';
            const { item } = await api({ action: 'produce', ideaId: idea.id });
            state.ideas = state.ideas.filter(i => i.id !== idea.id);
            state.items.unshift(item);
            renderAll();
            showToast('Paket konten siap di tab Produksi.');
        }).finally(() => { go.textContent = '🎬 Produksi'; }));
        const del = el('button', 'btn btn-ghost btn-sm', 'Hapus');
        del.type = 'button';
        del.addEventListener('click', async () => {
            try {
                await api({ action: 'idea-delete', id: idea.id });
                state.ideas = state.ideas.filter(i => i.id !== idea.id);
                renderIdeas();
            } catch (err) { showToast(err.message); }
        });
        actions.append(go, del);
        box.appendChild(actions);
        list.appendChild(box);
    });
}

document.getElementById('make-ideas').addEventListener('click', e => {
    const button = e.currentTarget;
    busy(button, document.getElementById('ideas-status'), 'Periset sedang mencari ide... (biasanya 15–40 detik)', async () => {
        const { ideas } = await api({ action: 'ideas', topic: document.getElementById('ideas-topic').value });
        state.ideas = [...ideas, ...state.ideas];
        renderIdeas();
    });
});

// ===== Paket konten =====
const STATUS = { siap: '🟠 Siap direkam', direkam: '🎥 Sudah direkam', posted: '✅ Sudah diposting' };

function packageText(item) {
    const lines = [item.title, '', 'HOOK: ' + item.hook, 'Durasi: ' + item.duration, ''];
    (item.scenes || []).forEach(s => {
        lines.push(s.time + ' | Teks: ' + s.text);
        lines.push('   Visual: ' + s.visual);
        if (s.voice) lines.push('   Suara: ' + s.voice);
    });
    lines.push('', 'Audio: ' + item.audio, 'Cover: ' + item.cover, '', 'CAPTION:', captionText(item), '', 'Jam posting: ' + item.postTime, 'Cek dulu: ' + item.check, '', 'EDIT CAPCUT:', item.editing);
    return lines.join('\n');
}
function captionText(item) {
    const tags = (item.hashtags || []).map(t => (t.startsWith('#') ? t : '#' + t)).join(' ');
    return item.caption + (tags ? '\n\n' + tags : '');
}

function section(parent, title, text, className) {
    if (!text) return;
    parent.appendChild(el('h5', '', title));
    parent.appendChild(el('p', className || '', text));
}

function packageCard(item) {
    const card = el('details', 'pkg');
    const sum = el('summary');
    const tags = el('div');
    tags.appendChild(el('span', 'tag st-' + item.status, STATUS[item.status] || item.status));
    tags.appendChild(el('span', 'tag', item.format === 'carousel' ? '🖼️ Carousel' : '🎞️ Reels'));
    if (item.pillar) tags.appendChild(el('span', 'tag', item.pillar));
    sum.appendChild(tags);
    sum.appendChild(el('h4', '', item.title));
    sum.appendChild(el('div', 'hook', '“' + item.hook + '”'));
    sum.appendChild(el('div', 'muted small', (item.duration || '') + ' · posting ' + (item.postTime || '-') + ' · ' + fmtDate(item.createdAt) + (item.source === 'otomatis' ? ' · dibuat otomatis' : '')));
    card.appendChild(sum);

    const body = el('div', 'pkg-body');
    body.appendChild(el('h5', '', item.format === 'carousel' ? 'Slide' : 'Adegan'));
    (item.scenes || []).forEach(s => {
        const row = el('div', 'scene');
        row.appendChild(el('div', 'time', s.time));
        const col = el('div');
        col.appendChild(el('div', 'onscreen', s.text));
        col.appendChild(el('div', 'visual', '🎞️ ' + s.visual));
        if (s.voice) col.appendChild(el('div', 'voice', '🎙️ ' + s.voice));
        row.appendChild(col);
        body.appendChild(row);
    });
    section(body, 'Audio', item.audio);
    section(body, 'Cover', item.cover);
    section(body, 'Caption', captionText(item));
    section(body, 'Cek sebelum posting', item.check, 'check-box');
    section(body, 'Edit di CapCut', item.editing);

    const copyRow = el('div', 'copy-row');
    const addBtn = (label, cls, fn) => {
        const b = el('button', 'btn btn-sm ' + cls, label);
        b.type = 'button';
        b.addEventListener('click', fn);
        copyRow.appendChild(b);
        return b;
    };
    addBtn('📋 Salin caption', 'btn-outline', () => copyText(captionText(item)));
    addBtn('📋 Salin semua', 'btn-outline', () => copyText(packageText(item)));
    addBtn(item.format === 'carousel' ? '🖼️ Buat slide' : '✂️ Edit video', '', () => window.openEditor && window.openEditor(item));
    if (item.status === 'siap') addBtn('🎥 Sudah direkam', '', () => setStatus(item, 'direkam'));
    if (item.status !== 'posted') addBtn('✅ Sudah diposting', '', () => setStatus(item, 'posted'));
    if (item.status === 'posted') addBtn('↩️ Belum diposting', 'btn-ghost', () => setStatus(item, 'siap'));
    addBtn('Hapus', 'btn-danger', async () => {
        if (!confirm('Hapus paket "' + item.title + '"?')) return;
        try {
            await api({ action: 'item-delete', id: item.id });
            state.items = state.items.filter(i => i.id !== item.id);
            renderAll();
        } catch (err) { showToast(err.message); }
    });
    body.appendChild(copyRow);
    card.appendChild(body);
    return card;
}

async function setStatus(item, status) {
    try {
        const data = await api({ action: 'item-update', id: item.id, status });
        Object.assign(item, data.item);
        renderAll();
        showToast(status === 'posted' ? 'Mantap! Isi angkanya di tab Performa 2–3 hari lagi.' : 'Status diperbarui.');
    } catch (err) { showToast(err.message); }
}

function renderQueue() {
    const list = document.getElementById('queue-list');
    list.textContent = '';
    const items = state.items.filter(i =>
        queueFilter === 'all' ? true : queueFilter === 'posted' ? i.status === 'posted' : i.status !== 'posted');
    if (!items.length) list.appendChild(el('p', 'muted small', 'Tidak ada konten di sini.'));
    items.forEach(item => list.appendChild(packageCard(item)));
}
document.querySelectorAll('[data-filter]').forEach(chip => chip.addEventListener('click', () => {
    queueFilter = chip.dataset.filter;
    document.querySelectorAll('[data-filter]').forEach(c => c.classList.toggle('active', c === chip));
    renderQueue();
}));

document.getElementById('produce-own').addEventListener('click', e => {
    const topic = document.getElementById('produce-topic').value.trim();
    if (!topic) { showToast('Tulis idenya dulu ya.'); return; }
    busy(e.currentTarget, document.getElementById('produce-status'), 'Produser sedang menulis paket... (biasanya 30–90 detik)', async () => {
        const { item } = await api({ action: 'produce', topic });
        state.items.unshift(item);
        document.getElementById('produce-topic').value = '';
        renderAll();
        showToast('Paket konten siap!');
    });
});

document.getElementById('run-team').addEventListener('click', e => {
    busy(e.currentTarget, document.getElementById('brief-box'), 'Manajer dan Produser sedang bekerja... (bisa 1–2 menit)', async () => {
        const data = await api({ action: 'run' });
        await loadState();
        showToast(data.made ? data.made + ' paket konten baru siap!' : 'Brief baru siap. Antrean penuh, jadi tidak ada paket baru.');
    });
});

// ===== Performa =====
const STAT_KEYS = ['views', 'likes', 'comments', 'shares', 'saves', 'follows'];
function renderStats() {
    const tbody = document.querySelector('#stats-table tbody');
    tbody.textContent = '';
    const posted = state.items.filter(i => i.status === 'posted');
    document.getElementById('stats-empty').hidden = posted.length > 0;
    document.getElementById('stats-table').hidden = posted.length === 0;
    posted.forEach(item => {
        const tr = el('tr');
        const title = el('td', '', item.title);
        title.appendChild(el('div', 'muted small', fmtDate(item.postedAt)));
        tr.appendChild(title);
        const inputs = {};
        STAT_KEYS.forEach(k => {
            const td = el('td');
            const input = el('input');
            input.type = 'number';
            input.min = '0';
            input.inputMode = 'numeric';
            input.value = (item.stats || {})[k] ?? '';
            input.setAttribute('aria-label', k + ' untuk ' + item.title);
            inputs[k] = input;
            td.appendChild(input);
            tr.appendChild(td);
        });
        const td = el('td');
        const save = el('button', 'btn btn-sm', '💾');
        save.title = 'Simpan';
        save.setAttribute('aria-label', 'Simpan angka ' + item.title);
        save.type = 'button';
        save.addEventListener('click', async () => {
            const stats = {};
            STAT_KEYS.forEach(k => { stats[k] = inputs[k].value; });
            try {
                const data = await api({ action: 'item-update', id: item.id, stats });
                Object.assign(item, data.item);
                renderKpis();
                showToast('Tersimpan.');
            } catch (err) { showToast(err.message); }
        });
        td.appendChild(save);
        tr.appendChild(td);
        tbody.appendChild(tr);
    });
}

document.getElementById('run-analyze').addEventListener('click', e => {
    const box = document.getElementById('analysis-box');
    busy(e.currentTarget, null, '', async () => {
        box.hidden = false;
        box.className = 'studio-output loading';
        box.textContent = 'Analis sedang membaca angka... (biasanya 20–60 detik)';
        try {
            const { analysis } = await api({ action: 'analyze', note: document.getElementById('analyze-note').value });
            state.analysis = analysis;
            renderSaved('analysis-box', analysis);
        } catch (err) {
            box.className = 'studio-output error';
            box.textContent = err.message;
        }
    });
});

document.getElementById('run-money').addEventListener('click', e => {
    const box = document.getElementById('money-box');
    busy(e.currentTarget, null, '', async () => {
        box.hidden = false;
        box.className = 'studio-output loading';
        box.textContent = 'Manajer Monetisasi sedang menyusun rencana... (biasanya 20–60 detik)';
        try {
            const { money } = await api({ action: 'money', note: document.getElementById('money-note').value });
            state.money = money;
            renderSaved('money-box', money);
        } catch (err) {
            box.className = 'studio-output error';
            box.textContent = err.message;
        }
    });
});

document.getElementById('run-reply').addEventListener('click', e => {
    const input = document.getElementById('reply-input').value.trim();
    if (!input) { showToast('Tempel komentar atau DM-nya dulu.'); return; }
    const box = document.getElementById('reply-box');
    busy(e.currentTarget, null, '', async () => {
        box.hidden = false;
        box.className = 'studio-output loading';
        box.textContent = 'Admin sedang menulis balasan...';
        try {
            const { output } = await api({ action: 'reply', input });
            renderSaved('reply-box', { text: output });
        } catch (err) {
            box.className = 'studio-output error';
            box.textContent = err.message;
        }
    });
});

// ===== Pengaturan =====
const form = document.getElementById('settings-form');
const nicheSelect = document.getElementById('niche-select');

function updateNicheHint() {
    const custom = nicheSelect.value === 'custom';
    document.getElementById('custom-niche-wrap').hidden = !custom;
    const n = state.niches[nicheSelect.value];
    document.getElementById('niche-pillars').textContent = n ? 'Pilar konten: ' + n.pillars.join(' · ') : '';
}
nicheSelect.addEventListener('change', updateNicheHint);

function renderSettings() {
    const s = state.settings;
    nicheSelect.textContent = '';
    Object.entries(state.niches).forEach(([key, n], i) => {
        const opt = el('option', '', n.label + (i === 0 ? ' (rekomendasi)' : ''));
        opt.value = key;
        nicheSelect.appendChild(opt);
    });
    const custom = el('option', '', 'Tema sendiri…');
    custom.value = 'custom';
    nicheSelect.appendChild(custom);
    form.accountName.value = s.accountName || '';
    form.followers.value = s.followers || 0;
    nicheSelect.value = s.niche || 'psikologi';
    form.customNiche.value = s.customNiche || '';
    form.style.value = s.style || 'faceless-teks';
    form.postsPerWeek.value = s.postsPerWeek || 5;
    form.notes.value = s.notes || '';
    form.autopilot.checked = s.autopilot !== false;
    updateNicheHint();
}

form.addEventListener('submit', async e => {
    e.preventDefault();
    const settings = {
        accountName: form.accountName.value,
        followers: form.followers.value,
        niche: nicheSelect.value,
        customNiche: form.customNiche.value,
        style: form.style.value,
        postsPerWeek: form.postsPerWeek.value,
        notes: form.notes.value,
        autopilot: form.autopilot.checked,
    };
    try {
        const data = await api({ action: 'settings', settings });
        state.settings = data.settings;
        renderAll();
        showToast('Tersimpan. Tim akan memakai strategi baru.');
    } catch (err) { showToast(err.message); }
});

// ===== Mulai =====
showDashboard(Boolean(password));
if (password) loadState();
