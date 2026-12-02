// Halaman cetak Bildkarten. Isi teks & foto hanya disimpan di localStorage browser ini.
// Tidak ada data klien di dalam kode: semua isian kartu bersifat umum.

const DEFAULT = {
    parts: [
        { emoji: '🖥️', title: 'Im Büro', steps: [
            ['Ich schalte meinen Laptop an.', 'Einschalt-Knopf'],
            ['Word geht von selbst auf. Ich schaue.', 'Word-Fenster'],
            ['Ich schreibe meine Büroarbeit.', 'Ich an meiner Tastatur'],
            ['Ich speichere meine Büroarbeit in meinem Ordner.', 'Mein Ordner mit buntem Bild'],
            ['Ich stecke meinen USB-Stick in den Laptop.', 'Mein USB-Stick'],
            ['Ich kopiere meine Büroarbeit auf den USB-Stick.', 'Büroarbeit zum Stick'],
            ['Ich schaue: Ist meine Büroarbeit auf dem USB-Stick?', 'Stick offen mit meiner Büroarbeit'],
            ['Ich zeige auf meiner Auftragskarte, was ich möchte.', 'Meine Auftragskarte'],
            ['Ich übe meinen Satz.', 'Ich spreche'],
        ]},
        { emoji: '🚶', title: 'Auf dem Weg', steps: [
            ['Ich stecke USB-Stick und Auftragskarte in meine Tasche.', 'Meine Rollator-Tasche'],
            ['Ich gehe mit meinem Rollator zum Copyshop.', 'Mein Rollator'],
            ['Wenn ich Bekannte sehe, sage ich Hallo. Dann gehe ich weiter.', 'Hallo sagen'],
        ]},
        { emoji: '🏪', title: 'Im Copyshop', steps: [
            ['Ich sage meinen Satz: „Ich möchte meine Büroarbeit ausdrucken.“', 'Copyshop-Theke'],
            ['Ich gebe den USB-Stick ab.', 'Stick in der Hand'],
            ['Ich nehme meinen Ausdruck.', 'Mein Ausdruck'],
            ['Ich nehme meinen USB-Stick wieder mit.', 'Stick zurück in die Tasche'],
        ]},
        { emoji: '🏠', title: 'Zurück', steps: [
            ['Ich gehe zurück zur Wohneinrichtung.', 'Wohneinrichtung'],
            ['Ich bin stolz: Meine Büroarbeit ist gedruckt! Danach trinken wir Kaffee.', 'Kaffee und mein Ausdruck'],
        ]},
    ],
    ampel: [
        ['ampel-green', '„Ich mache das allein.“'],
        ['ampel-yellow', '„Ich möchte einen Tipp.“'],
        ['ampel-red', '„Bitte zeig es mir mit.“'],
    ],
};

const STORE_KEY = 'karten-v1';
const store = {
    load() { try { return JSON.parse(localStorage.getItem(STORE_KEY)) || {}; } catch (e) { return {}; } },
    save(data) {
        try { localStorage.setItem(STORE_KEY, JSON.stringify(data)); return true; }
        catch (e) { alert('Der Browser-Speicher ist voll. Bitte weniger Fotos verwenden oder jetzt drucken, ohne zu speichern.'); return false; }
    },
    clear() { try { localStorage.removeItem(STORE_KEY); } catch (e) { /* abaikan */ } },
};
let saved = store.load(); // { text: {id: string}, photo: {id: dataURL} }
saved.text = saved.text || {};
saved.photo = saved.photo || {};

const sheets = document.getElementById('sheets');
const photoInput = document.getElementById('photo-input');
let photoTarget = null;

function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

// Teks yang bisa diedit dan otomatis tersimpan
function editable(tag, className, id, fallback) {
    const node = el(tag, className, saved.text[id] ?? fallback);
    node.contentEditable = 'true';
    node.spellcheck = false;
    node.dataset.id = id;
    node.addEventListener('input', () => { saved.text[id] = node.textContent; store.save(saved); });
    return node;
}

// Kotak foto: klik untuk memilih gambar dari perangkat
function photoBox(id, hint, className = 'photo') {
    const box = el('div', className);
    box.dataset.id = id;
    box.title = 'Klicken, um ein Foto auszuwählen';
    function render() {
        box.textContent = '';
        if (saved.photo[id]) {
            const img = el('img');
            img.src = saved.photo[id];
            img.alt = hint;
            box.appendChild(img);
            box.classList.add('has-img');
        } else {
            box.appendChild(el('span', '', '📷 ' + hint));
            box.classList.remove('has-img');
        }
    }
    box.render = render;
    box.addEventListener('click', () => { photoTarget = box; photoInput.value = ''; photoInput.click(); });
    render();
    return box;
}

// Perkecil foto (maks 700px, JPEG) agar muat di penyimpanan browser
function downscale(file) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
            const scale = Math.min(1, 700 / Math.max(img.width, img.height));
            const canvas = document.createElement('canvas');
            canvas.width = Math.round(img.width * scale);
            canvas.height = Math.round(img.height * scale);
            canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
            URL.revokeObjectURL(img.src);
            resolve(canvas.toDataURL('image/jpeg', 0.8));
        };
        img.onerror = reject;
        img.src = URL.createObjectURL(file);
    });
}

photoInput.addEventListener('change', async () => {
    const file = photoInput.files[0];
    if (!file || !photoTarget) return;
    try {
        const dataUrl = await downscale(file);
        const id = photoTarget.dataset.id;
        saved.photo[id] = dataUrl;
        if (!store.save(saved)) delete saved.photo[id];
        // Perbarui semua kotak dengan id yang sama
        document.querySelectorAll(`.photo[data-id="${id}"]`).forEach(b => b.render());
    } catch (e) {
        alert('Das Foto konnte nicht geöffnet werden. Bitte JPG oder PNG verwenden.');
    }
});

function build() {
    sheets.textContent = '';

    // 1. Checkliste: satu lembar per bagian
    DEFAULT.parts.forEach((part, p) => {
        const sheet = el('section', 'sheet section-checklist');
        const title = el('div', 'sheet-title');
        title.appendChild(el('span', 'emoji', part.emoji));
        title.appendChild(editable('span', '', `part-${p}`, part.title));
        sheet.appendChild(title);
        part.steps.forEach(([text, hint], s) => {
            const row = el('div', 'step');
            row.appendChild(el('div', 'tick'));
            row.appendChild(photoBox(`step-${p}-${s}`, hint));
            row.appendChild(editable('div', 'step-text', `step-${p}-${s}`, text));
            sheet.appendChild(row);
        });
        sheets.appendChild(sheet);
    });

    // 2. Ampelkarten
    const ampel = el('section', 'sheet section-ampel');
    DEFAULT.ampel.forEach(([cls, text], i) => {
        const card = el('div', 'ampel-card ' + cls);
        card.appendChild(el('div', 'ampel-dot'));
        card.appendChild(editable('div', 'ampel-text', `ampel-${i}`, text));
        ampel.appendChild(card);
    });
    ampel.appendChild(el('p', 'cut-hint', '✂️ Ausschneiden und laminieren'));
    sheets.appendChild(ampel);

    // 3. Auftragskarte (A5 di tengah lembar A4)
    const auftragSheet = el('section', 'sheet section-auftrag');
    const card = el('div', 'auftrag');
    card.appendChild(editable('h2', '', 'auftrag-title', 'Meine Büroarbeit'));
    card.appendChild(editable('div', 'auftrag-label', 'auftrag-foto-label', 'Ich:'));
    card.appendChild(photoBox('auftrag-person', 'Mein Foto'));
    card.appendChild(editable('div', 'auftrag-label', 'auftrag-arbeit-label', 'Meine Büroarbeit:'));
    card.appendChild(photoBox('auftrag-arbeit', 'Bild vom Bildschirm'));
    const choice = el('div', 'choice');
    choice.appendChild(editable('div', 'grau', 'auftrag-grau', 'grau'));
    choice.appendChild(editable('div', 'bunt', 'auftrag-bunt', 'bunt'));
    card.appendChild(choice);
    const einmal = el('div', 'einmal');
    einmal.appendChild(el('div', 'tick'));
    einmal.appendChild(editable('span', '', 'auftrag-einmal', 'Einmal ausdrucken'));
    card.appendChild(einmal);
    auftragSheet.appendChild(card);
    auftragSheet.appendChild(el('p', 'cut-hint', '✂️ DIN A5: ausschneiden und laminieren'));
    sheets.appendChild(auftragSheet);

    applyOptions();
}

// Pilih bagian yang ikut dicetak
const options = {
    checklist: document.getElementById('opt-checklist'),
    ampel: document.getElementById('opt-ampel'),
    auftrag: document.getElementById('opt-auftrag'),
};
function applyOptions() {
    Object.entries(options).forEach(([name, input]) => {
        document.querySelectorAll('.section-' + name).forEach(s => s.classList.toggle('hidden-section', !input.checked));
    });
}
Object.values(options).forEach(input => input.addEventListener('change', applyOptions));

document.getElementById('print').addEventListener('click', () => window.print());
document.getElementById('reset').addEventListener('click', () => {
    if (!confirm('Alle Fotos und geänderten Texte aus diesem Browser löschen?')) return;
    store.clear();
    saved = { text: {}, photo: {} };
    build();
});

build();
