// Studio: kantor AI pribadi Yusril.
const root = document.documentElement;

// ===== Tema terang/gelap (sama dengan halaman utama) =====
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

// ===== Penyimpanan aman (bisa gagal di mode privat) =====
const store = {
    get(area, key) { try { return window[area].getItem(key); } catch (e) { return null; } },
    set(area, key, value) { try { window[area].setItem(key, value); } catch (e) { /* abaikan */ } },
    remove(area, key) { try { window[area].removeItem(key); } catch (e) { /* abaikan */ } },
};

// ===== Toast =====
const toast = document.getElementById('toast');
let toastTimer = null;
function showToast(message) {
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 2000);
}

// ===== Panggil tim AI =====
async function callStudio(payload) {
    const res = await fetch('/api/studio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
        const err = new Error(data.error || 'Terjadi kesalahan (' + res.status + ')');
        err.status = res.status;
        throw err;
    }
    return data;
}

// ===== Login =====
const loginView = document.getElementById('login-view');
const dashboard = document.getElementById('dashboard');
const loginForm = document.getElementById('login-form');
const loginStatus = document.getElementById('login-status');
const passwordInput = document.getElementById('password');
const logoutBtn = document.getElementById('logout');
let password = store.get('sessionStorage', 'studio-pw') || '';

function showDashboard(show) {
    loginView.hidden = show;
    dashboard.hidden = !show;
    logoutBtn.hidden = !show;
}

loginForm.addEventListener('submit', async e => {
    e.preventDefault();
    loginStatus.className = 'form-status';
    loginStatus.textContent = 'Memeriksa...';
    try {
        await callStudio({ password: passwordInput.value, check: true });
        password = passwordInput.value;
        store.set('sessionStorage', 'studio-pw', password);
        passwordInput.value = '';
        loginStatus.textContent = '';
        showDashboard(true);
    } catch (err) {
        loginStatus.className = 'form-status error';
        loginStatus.textContent = err.message;
    }
});

logoutBtn.addEventListener('click', () => {
    password = '';
    store.remove('sessionStorage', 'studio-pw');
    showDashboard(false);
});

showDashboard(Boolean(password));

// ===== Tab anggota tim =====
const tabs = document.querySelectorAll('.team-tab');
const panels = document.querySelectorAll('.role-panel');
tabs.forEach(tab => tab.addEventListener('click', () => {
    tabs.forEach(t => {
        const active = t === tab;
        t.classList.toggle('active', active);
        t.setAttribute('aria-selected', active);
    });
    panels.forEach(p => { p.hidden = p.dataset.panel !== tab.dataset.role; });
}));

// ===== Simpan isian di browser ini saja =====
['manager', 'director', 'assistant'].forEach(role => {
    const input = document.getElementById('input-' + role);
    const saved = store.get('localStorage', 'studio-input-' + role);
    if (saved) input.value = saved;
    input.addEventListener('input', () => store.set('localStorage', 'studio-input-' + role, input.value));
});

// ===== Jalankan tugas =====
function renderOutput(box, text, truncated) {
    box.className = 'studio-output';
    box.textContent = '';
    const copy = document.createElement('button');
    copy.type = 'button';
    copy.className = 'btn btn-ghost btn-sm output-copy';
    copy.innerHTML = "<i class='bx bx-copy'></i> Salin";
    copy.addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(text); showToast('Disalin!'); }
        catch (e) { showToast('Gagal menyalin, blok teksnya secara manual.'); }
    });
    box.appendChild(copy);
    box.appendChild(document.createTextNode(text)); // teks biasa: aman dari HTML injection
    if (truncated) box.appendChild(document.createTextNode('\n\n(Jawaban terpotong karena terlalu panjang. Coba minta bagian yang lebih kecil.)'));
}

document.querySelectorAll('[data-run]').forEach(button => {
    button.addEventListener('click', async () => {
        const role = button.dataset.run;
        const input = document.getElementById('input-' + role).value.trim();
        const box = document.getElementById('output-' + role);
        if (!input) { showToast('Isi dulu tugasnya ya.'); return; }

        button.disabled = true;
        box.hidden = false;
        box.className = 'studio-output loading';
        box.textContent = 'Tim AI sedang bekerja... (biasanya 10–40 detik)';
        try {
            const data = await callStudio({ password, role, input });
            renderOutput(box, data.output, data.truncated);
        } catch (err) {
            box.className = 'studio-output error';
            box.textContent = err.message;
            if (err.status === 401) { store.remove('sessionStorage', 'studio-pw'); showDashboard(false); }
        } finally {
            button.disabled = false;
        }
    });
});
