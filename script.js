const menuIcon = document.querySelector('#menu-icon');
const navbar = document.querySelector('#navbar');
const sections = document.querySelectorAll('section');
const navLinks = document.querySelectorAll('#navbar a');

// Tandai menu yang sesuai dengan bagian yang sedang dilihat
function updateActiveLink() {
    const top = window.scrollY;
    sections.forEach(sec => {
        const offset = sec.offsetTop - 150;
        const height = sec.offsetHeight;
        const id = sec.getAttribute('id');
        if (top >= offset && top < offset + height) {
            navLinks.forEach(link => link.classList.remove('active'));
            const current = document.querySelector('#navbar a[href="#' + id + '"]');
            if (current) current.classList.add('active');
        }
    });
}
window.addEventListener('scroll', updateActiveLink);
updateActiveLink();

// Menu HP: buka/tutup, dan tutup otomatis setelah link diklik
function setMenu(open) {
    navbar.classList.toggle('active', open);
    menuIcon.classList.toggle('bx-menu', !open);
    menuIcon.classList.toggle('bx-x', open);
    menuIcon.setAttribute('aria-label', open ? 'Tutup menu' : 'Buka menu');
}
menuIcon.addEventListener('click', () => setMenu(!navbar.classList.contains('active')));
navLinks.forEach(link => link.addEventListener('click', () => setMenu(false)));

// ===== Asisten AI (Claude) =====
const chatToggle = document.getElementById('chat-toggle');
const chatBox = document.getElementById('chat-box');
const chatClose = document.getElementById('chat-close');
const chatForm = document.getElementById('chat-form');
const chatInput = document.getElementById('chat-input');
const chatMessages = document.getElementById('chat-messages');
const chatHistory = [];

function addChatMessage(role, text) {
    const div = document.createElement('div');
    div.className = 'chat-msg ' + role;
    div.textContent = text; // textContent: aman dari HTML injection
    chatMessages.appendChild(div);
    chatMessages.scrollTop = chatMessages.scrollHeight;
    return div;
}

chatToggle.addEventListener('click', () => {
    chatBox.hidden = !chatBox.hidden;
    if (!chatBox.hidden) chatInput.focus();
});
chatClose.addEventListener('click', () => { chatBox.hidden = true; });

chatForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = chatInput.value.trim();
    if (!text) return;

    addChatMessage('user', text);
    chatHistory.push({ role: 'user', content: text });
    chatInput.value = '';
    chatInput.disabled = true;
    const loading = addChatMessage('assistant loading', 'Sedang mengetik...');

    try {
        const res = await fetch('/api/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ messages: chatHistory }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Gagal menghubungi server');
        loading.remove();
        addChatMessage('assistant', data.reply);
        chatHistory.push({ role: 'assistant', content: data.reply });
    } catch (err) {
        loading.remove();
        chatHistory.pop(); // buang pesan yang gagal supaya riwayat tetap valid
        addChatMessage('assistant error', 'Maaf, terjadi kesalahan: ' + err.message);
    } finally {
        chatInput.disabled = false;
        chatInput.focus();
    }
});
