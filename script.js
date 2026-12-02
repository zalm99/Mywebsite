// Interaksi website. Membutuhkan i18n.js (fungsi t() dan event 'langchange').
const root = document.documentElement;
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ===== Mode terang / gelap =====
const themeToggle = document.getElementById('theme-toggle');
function currentTheme() {
    if (root.dataset.theme) return root.dataset.theme;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}
function updateThemeIcon() {
    const icon = themeToggle.querySelector('i');
    const dark = currentTheme() === 'dark';
    icon.className = 'bx ' + (dark ? 'bx-sun' : 'bx-moon');
}
themeToggle.addEventListener('click', () => {
    const next = currentTheme() === 'dark' ? 'light' : 'dark';
    root.dataset.theme = next;
    try { localStorage.setItem('theme', next); } catch (e) { /* abaikan */ }
    updateThemeIcon();
});
updateThemeIcon();

// ===== Header, progress bar, tombol ke atas, menu aktif =====
const header = document.querySelector('.header');
const progress = document.getElementById('scroll-progress');
const toTop = document.getElementById('to-top');
const sections = document.querySelectorAll('section[id]');
const navLinks = document.querySelectorAll('#navbar a');

function onScroll() {
    const y = window.scrollY;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    progress.style.transform = 'scaleX(' + (max > 0 ? y / max : 0) + ')';
    header.classList.toggle('scrolled', y > 20);
    toTop.classList.toggle('show', y > 600);

    sections.forEach(sec => {
        const top = sec.offsetTop - 160;
        if (y >= top && y < top + sec.offsetHeight) {
            navLinks.forEach(link => {
                link.classList.toggle('active', link.getAttribute('href') === '#' + sec.id);
            });
        }
    });
}
window.addEventListener('scroll', onScroll, { passive: true });
onScroll();
toTop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' }));

// ===== Menu HP =====
const menuIcon = document.querySelector('#menu-icon');
const navbar = document.querySelector('#navbar');
function setMenu(open) {
    navbar.classList.toggle('active', open);
    menuIcon.classList.toggle('bx-menu', !open);
    menuIcon.classList.toggle('bx-x', open);
    menuIcon.setAttribute('aria-label', t(open ? 'menu.close' : 'menu.open'));
}
menuIcon.addEventListener('click', () => setMenu(!navbar.classList.contains('active')));
navLinks.forEach(link => link.addEventListener('click', () => setMenu(false)));
document.addEventListener('click', e => {
    if (navbar.classList.contains('active') && !navbar.contains(e.target) && e.target !== menuIcon) setMenu(false);
});

// ===== Animasi mengetik peran ("I'm a ...") =====
const typedEl = document.getElementById('typed');
let typeTimer = null;
function startTyping() {
    clearTimeout(typeTimer);
    const roles = t('home.roles').split('|');
    let roleIndex = 0;
    let charIndex = 0;
    let deleting = false;

    if (reduceMotion) {
        typedEl.textContent = roles[0];
        typeTimer = setInterval(() => {
            roleIndex = (roleIndex + 1) % roles.length;
            typedEl.textContent = roles[roleIndex];
        }, 3000);
        return;
    }
    function tick() {
        const word = roles[roleIndex];
        charIndex += deleting ? -1 : 1;
        typedEl.textContent = word.slice(0, charIndex);
        let delay = deleting ? 45 : 90;
        if (!deleting && charIndex === word.length) { deleting = true; delay = 1800; }
        else if (deleting && charIndex === 0) { deleting = false; roleIndex = (roleIndex + 1) % roles.length; delay = 350; }
        typeTimer = setTimeout(tick, delay);
    }
    typedEl.textContent = '';
    tick();
}
document.addEventListener('langchange', () => { clearInterval(typeTimer); startTyping(); });
startTyping();

// ===== Muncul saat scroll + penghitung angka =====
const revealTargets = document.querySelectorAll(
    '.heading, .about-content > p, .about-card, .timeline-item, .services-box, .ws-banner, .pj-banner, .office-inner, .contact-info, .contact form, .stat'
);
revealTargets.forEach(el => el.classList.add('reveal'));

function countUp(el) {
    const target = Number(el.dataset.count);
    if (reduceMotion || !target) { el.textContent = target; return; }
    const start = performance.now();
    const duration = 1200;
    function frame(now) {
        const p = Math.min((now - start) / duration, 1);
        el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));
        if (p < 1) requestAnimationFrame(frame);
    }
    el.textContent = '0';
    requestAnimationFrame(frame);
}

if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            if (!entry.isIntersecting) return;
            entry.target.classList.add('visible');
            const counter = entry.target.querySelector('[data-count]');
            if (counter) countUp(counter);
            observer.unobserve(entry.target);
        });
    }, { threshold: 0.15, rootMargin: '0px 0px -40px 0px' });
    revealTargets.forEach(el => observer.observe(el));
} else {
    revealTargets.forEach(el => el.classList.add('visible'));
}

// ===== Toast =====
const toast = document.getElementById('toast');
let toastTimer = null;
function showToast(message) {
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 2200);
}

// ===== Salin email =====
const copyBtn = document.getElementById('copy-email');
copyBtn.addEventListener('click', async () => {
    const email = copyBtn.dataset.email;
    try {
        await navigator.clipboard.writeText(email);
    } catch (e) {
        const tmp = document.createElement('textarea');
        tmp.value = email;
        document.body.appendChild(tmp);
        tmp.select();
        document.execCommand('copy');
        tmp.remove();
    }
    showToast(t('toast.copied'));
});

// ===== Form kontak tanpa pindah halaman =====
const contactForm = document.getElementById('contact-form');
const formStatus = document.getElementById('form-status');
contactForm.addEventListener('submit', async e => {
    e.preventDefault();
    const submit = contactForm.querySelector('[type="submit"]');
    submit.disabled = true;
    formStatus.className = 'form-status';
    formStatus.textContent = t('form.sending');
    try {
        const res = await fetch(contactForm.action, {
            method: 'POST',
            headers: { Accept: 'application/json' },
            body: new FormData(contactForm),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || data.success === false) throw new Error(data.message || res.status);
        formStatus.classList.add('success');
        formStatus.textContent = t('form.success');
        contactForm.reset();
    } catch (err) {
        formStatus.classList.add('error');
        formStatus.textContent = t('form.error');
    } finally {
        submit.disabled = false;
    }
});

// ===== Asisten AI (Claude) =====
const chatToggle = document.getElementById('chat-toggle');
const chatBox = document.getElementById('chat-box');
const chatClose = document.getElementById('chat-close');
const chatForm = document.getElementById('chat-form');
const chatInput = document.getElementById('chat-input');
const chatMessages = document.getElementById('chat-messages');
const chatChips = document.getElementById('chat-chips');
const chatHistory = [];
let chatBusy = false;

function addChatMessage(role, text) {
    const div = document.createElement('div');
    div.className = 'chat-msg ' + role;
    div.textContent = text; // textContent: aman dari HTML injection
    chatMessages.appendChild(div);
    chatMessages.scrollTop = chatMessages.scrollHeight;
    return div;
}

function openChat() {
    chatBox.hidden = false;
    chatInput.focus();
}
chatToggle.addEventListener('click', () => {
    if (chatBox.hidden) openChat(); else chatBox.hidden = true;
});
chatClose.addEventListener('click', () => { chatBox.hidden = true; });
document.querySelectorAll('[data-open-chat]').forEach(btn => btn.addEventListener('click', openChat));
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !chatBox.hidden) chatBox.hidden = true; });

async function sendChat(text) {
    if (chatBusy || !text) return;
    chatBusy = true;
    chatChips.hidden = true;
    addChatMessage('user', text);
    chatHistory.push({ role: 'user', content: text });
    chatInput.value = '';
    chatInput.disabled = true;
    const loading = addChatMessage('assistant loading', t('chat.loading'));

    try {
        const res = await fetch('/api/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ messages: chatHistory }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Server error');
        loading.remove();
        addChatMessage('assistant', data.reply);
        chatHistory.push({ role: 'assistant', content: data.reply });
    } catch (err) {
        loading.remove();
        chatHistory.pop(); // buang pesan yang gagal supaya riwayat tetap valid
        addChatMessage('assistant error', t('chat.error') + err.message);
    } finally {
        chatBusy = false;
        chatInput.disabled = false;
        chatInput.focus();
    }
}

chatForm.addEventListener('submit', e => {
    e.preventDefault();
    sendChat(chatInput.value.trim());
});
chatChips.querySelectorAll('.chip').forEach(chip => {
    chip.addEventListener('click', () => sendChat(chip.textContent.trim()));
});

// ===== Foto hero bergantian =====
(function () {
    const photos = document.querySelectorAll('#hero-photos .hero-photo');
    const place = document.getElementById('photo-place');
    if (photos.length < 2) return;
    let index = 0;
    function show(next) {
        photos[index].classList.remove('active');
        index = next;
        photos[index].classList.add('active');
        place.style.opacity = '0';
        setTimeout(() => { place.textContent = '📍 ' + photos[index].dataset.place; place.style.opacity = '1'; }, 300);
    }
    let timer = null;
    function start() { if (!timer) timer = setInterval(() => { if (!document.hidden) show((index + 1) % photos.length); }, 5000); }
    function stop() { clearInterval(timer); timer = null; }
    // Pengguna yang ingin sedikit gerakan tetap bisa mengganti foto dengan mengetuknya
    if (!reduceMotion) start();
    document.getElementById('hero-photos').addEventListener('click', () => { stop(); show((index + 1) % photos.length); if (!reduceMotion) start(); });
})();
