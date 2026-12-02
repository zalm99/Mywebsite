let menuIcon = document.querySelector('#menu-icon');
let navbar = document.querySelector('.navbar');
let sections = document.querySelectorAll('section');
let navLinks = document.querySelectorAll('header nav a');

window.onscroll = () => {
    sections.forEach(sec => {
        let top = window.scrollY;
        let offset = sec.offsetTop - 150;
        let height = sec.offsetHeight;
        let id = sec.getAttribute('id');

        if(top >= offset && top < offset + height){
            navLinks.forEach(links => {
                links.classList.remove('active');
                document.querySelector('header nav a [href*=' + id + ' ]').classList.add
                ('active')
            })
        
        }
    })
}
function myFunction() {
    navbar = document.getElementById("navbar")
    if (navbar.style.display != "block") {
        document.getElementById("navbar").style.display = "block";
    }
    else {
        document.getElementById("navbar").style.display = "none";

    }}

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
