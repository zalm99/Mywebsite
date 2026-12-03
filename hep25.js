// HEP25 (DE/ID): Lernkarten & Quiz, Berichtsheft, Lern-Podcast, Termine, Glossar.
// Semua isian hanya disimpan di localStorage browser ini. Server hanya dipakai untuk fitur AI
// (/api/hep25) dan tidak menyimpan teks apa pun. Teks antarmuka ada di hep25-i18n.js.
const root = document.documentElement;
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ===== Grunddaten =====
const DEFAULT_TOPICS = ['Allgemein', 'Teilhabe & Inklusion', 'Kommunikation', 'Pflege & Gesundheit', 'Recht (SGB IX, BTHG)', 'Pädagogik & Methoden'];
const STARTER_CARDS = [
    ['Teilhabe & Inklusion', 'Was beschreibt die ICF mit „Teilhabe“?', 'Das Einbezogensein in eine Lebenssituation, z. B. Arbeit, Freizeit, Wohnen oder Beziehungen.'],
    ['Teilhabe & Inklusion', 'Worin unterscheiden sich Integration und Inklusion?', 'Integration holt Menschen in ein bestehendes System. Inklusion gestaltet das System von Anfang an so, dass alle dazugehören.'],
    ['Kommunikation', 'Nenne drei Hilfsmittel der Unterstützten Kommunikation.', 'Zum Beispiel Gebärden, Bildkarten bzw. Symboltafeln und elektronische Sprachausgabegeräte (Talker).'],
    ['Pädagogik & Methoden', 'Wofür steht SMART bei Zielen?', 'Spezifisch, messbar, attraktiv bzw. akzeptiert, realistisch, terminiert.'],
];
const KINDS = ['tagesbericht', 'wochenbericht', 'reflexion', 'beobachtung'];
const EVENT_TYPES = ['abgabe', 'pruefung', 'schule', 'praxis', 'sonstiges'];
const LEITNER_DAYS = [0, 1, 3, 7, 16, 35]; // Abstand je Box (1–5)
const POD_LANGS = { de: 'pod.langDe', id: 'pod.langId', mix: 'pod.langMix' };

// Glossar-Grundbestand (allgemeines Fachwissen, ohne Bezug zu realen Personen)
const GLOSSAR_BASE = [
    ['die Teilhabe', 'Nach der ICF das Einbezogensein in eine Lebenssituation. Ziel der Unterstützung nach SGB IX ist die volle, wirksame und gleichberechtigte Teilhabe am Leben in der Gesellschaft.', 'Klient:in A fährt mit Assistenz zum Fußballtraining im Sportverein.', 'Partisipasi: ikut terlibat secara penuh dan setara dalam kehidupan bermasyarakat.', ['Inklusion', 'ICF', 'SGB IX']],
    ['die Inklusion', 'Die Gesellschaft wird so gestaltet, dass alle Menschen von Anfang an selbstverständlich dazugehören und Barrieren abgebaut werden. Grundlage ist u. a. die UN-Behindertenrechtskonvention.', 'Ein Stadtteilfest wird barrierefrei geplant, mit Leichter Sprache und rollstuhlgerechten Wegen.', 'Inklusi: semua orang menjadi bagian masyarakat sejak awal, hambatan dihilangkan.', ['Teilhabe', 'UN-BRK', 'Barrierefreiheit']],
    ['die Selbstbestimmung', 'Menschen entscheiden selbst über ihr Leben, ihren Alltag und ihre Unterstützung. Sie ist in § 1 SGB IX als Ziel genannt.', 'Klient:in B wählt selbst aus, was sie zum Frühstück essen möchte.', 'Penentuan diri: orang memutuskan sendiri tentang hidup dan bantuan yang ia terima.', ['Empowerment', 'Assistenz', 'Partizipation']],
    ['das Empowerment', 'Selbstbefähigung: Menschen werden darin gestärkt, eigene Stärken zu erkennen und ihre Interessen selbst zu vertreten.', 'Eine Bewohnerversammlung, in der die Bewohner:innen selbst über Freizeitangebote abstimmen.', 'Pemberdayaan: menguatkan orang agar mampu memakai kekuatannya sendiri.', ['Selbstbestimmung', 'Ressourcenorientierung']],
    ['die ICF', 'Internationale Klassifikation der Funktionsfähigkeit, Behinderung und Gesundheit (WHO, 2001). Sie beschreibt Gesundheit bio-psycho-sozial: Körperfunktionen und -strukturen, Aktivitäten, Teilhabe sowie Umwelt- und personbezogene Faktoren.', 'In der Planung für den Praxisbesuch werden fördernde und hemmende Umweltfaktoren nach ICF beschrieben.', 'Klasifikasi WHO tentang fungsi, disabilitas, dan kesehatan dengan model bio-psiko-sosial.', ['Teilhabe', 'Umweltfaktoren']],
    ['die UN-Behindertenrechtskonvention (UN-BRK)', 'Völkerrechtlicher Vertrag über die Rechte von Menschen mit Behinderungen. In Deutschland gilt sie seit 2009.', 'Das Recht, den Wohnort selbst zu wählen (Art. 19 UN-BRK).', 'Konvensi PBB tentang hak penyandang disabilitas, berlaku di Jerman sejak 2009.', ['Inklusion', 'BTHG']],
    ['das Bundesteilhabegesetz (BTHG)', 'Reform, mit der die Eingliederungshilfe in das SGB IX überführt wurde (stufenweise ab 2017, seit 2020 Teil 2 SGB IX). Leistungen sollen sich stärker an der Person statt an der Wohnform orientieren.', 'Fachleistungen und Leistungen zum Lebensunterhalt werden seit 2020 getrennt.', 'Undang-undang federal tentang partisipasi; bantuan berfokus pada orangnya, bukan jenis tempat tinggal.', ['Eingliederungshilfe', 'SGB IX', 'Gesamtplanverfahren']],
    ['die Eingliederungshilfe', 'Leistungen für Menschen mit einer (drohenden) wesentlichen Behinderung, damit sie gleichberechtigt teilhaben können, z. B. Assistenz im Alltag oder Hilfen zur Arbeit.', 'Assistenzleistungen in einer besonderen Wohnform.', 'Bantuan integrasi: layanan agar penyandang disabilitas dapat berpartisipasi setara.', ['BTHG', 'Assistenz']],
    ['das Gesamtplanverfahren', 'Verfahren des Trägers der Eingliederungshilfe, in dem gemeinsam mit der Person ihr Bedarf ermittelt und die Leistungen geplant werden (§§ 117 ff. SGB IX).', 'Klient:in C bringt ihre Wünsche zur Freizeitgestaltung in die Gesamtplankonferenz ein.', 'Proses perencanaan bersama untuk menentukan kebutuhan dan layanan seseorang.', ['BTHG', 'Personenzentrierung']],
    ['die Assistenz', 'Unterstützung, bei der die Person bestimmt, was, wann und wie etwas getan wird. Man unterscheidet z. B. übernehmende und befähigende Assistenz.', 'Statt die Wäsche zu machen, zeigt die Fachkraft Schritt für Schritt, wie die Waschmaschine funktioniert.', 'Asistensi: bantuan yang arahnya ditentukan oleh orang yang dibantu.', ['Selbstbestimmung', 'Eingliederungshilfe']],
    ['die Personenzentrierung', 'Die Unterstützung richtet sich nach den Wünschen, Zielen und dem Bedarf der einzelnen Person, nicht nach den vorhandenen Angeboten der Einrichtung.', 'Eine persönliche Zukunftsplanung mit Unterstützerkreis.', 'Berpusat pada orang: bantuan disesuaikan dengan keinginan dan kebutuhan individu.', ['Gesamtplanverfahren', 'Biografiearbeit']],
    ['das Normalisierungsprinzip', 'Menschen mit Behinderung sollen ein Leben führen können, das so normal wie möglich ist, z. B. mit normalem Tages-, Wochen- und Jahresrhythmus (Bank-Mikkelsen, Nirje).', 'Wohnen und Arbeiten finden an verschiedenen Orten statt, wie bei anderen Erwachsenen auch.', 'Prinsip normalisasi: hidup senormal mungkin seperti orang lain.', ['Inklusion', 'Teilhabe']],
    ['die Unterstützte Kommunikation (UK)', 'Methoden und Hilfsmittel, die Lautsprache ergänzen oder ersetzen: Gebärden, Bildkarten, Symboltafeln oder Sprachausgabegeräte.', 'Klient:in D zeigt auf der Symboltafel, dass sie lieber spazieren gehen möchte.', 'Komunikasi pendukung: cara selain bicara, misalnya isyarat, kartu gambar, atau alat bicara.', ['Leichte Sprache', 'Basale Stimulation']],
    ['die Leichte Sprache', 'Regelbasierte, besonders verständliche Sprache: kurze Sätze, bekannte Wörter, eine Aussage pro Satz, oft mit Bildern. Texte werden von Prüfer:innen aus der Zielgruppe geprüft.', 'Ein Wochenplan mit kurzen Sätzen und Bildern.', 'Bahasa mudah: kalimat pendek, kata yang dikenal, sering dengan gambar.', ['Unterstützte Kommunikation', 'Barrierefreiheit']],
    ['die Basale Stimulation', 'Pflegerisch-pädagogisches Konzept (Andreas Fröhlich), das Wahrnehmung, Kommunikation und Bewegung bei Menschen mit schweren Beeinträchtigungen fördert, z. B. über Berührung und Vibration.', 'Eine beruhigende Waschung mit klarer Initialberührung an der Schulter.', 'Stimulasi dasar: merangsang persepsi tubuh lewat sentuhan, gerakan, dan getaran.', ['Unterstützte Kommunikation', 'Wahrnehmung']],
    ['die Prophylaxe', 'Vorbeugende Maßnahmen gegen gesundheitliche Risiken, z. B. Dekubitus-, Sturz-, Kontrakturen- oder Pneumonieprophylaxe.', 'Stolperfallen im Zimmer werden entfernt (Sturzprophylaxe).', 'Pencegahan: tindakan untuk mencegah risiko kesehatan.', ['Dekubitus', 'Sturzprophylaxe']],
    ['der Dekubitus', 'Druckgeschwür: Schädigung von Haut und Gewebe durch länger anhaltenden Druck. Vorbeugung durch Positionswechsel, Hautbeobachtung, Hautpflege und Mobilisation.', 'Regelmäßiger Positionswechsel nach Plan bei einer bettlägerigen Person.', 'Luka tekan (dekubitus) karena tekanan lama pada kulit.', ['Prophylaxe', 'Mobilisation']],
    ['die Biografiearbeit', 'Die Lebensgeschichte eines Menschen wird einbezogen, um Gewohnheiten, Vorlieben und Verhalten besser zu verstehen und die Begleitung daran auszurichten.', 'Ein gemeinsam gestaltetes Erinnerungsbuch mit Fotos und Lieblingsmusik.', 'Kerja biografi: memahami riwayat hidup seseorang untuk pendampingan yang lebih baik.', ['Personenzentrierung']],
    ['das herausfordernde Verhalten', 'Verhalten, das für die Person selbst oder ihr Umfeld eine Herausforderung ist. Es wird als Form von Kommunikation verstanden: Welches Bedürfnis steckt dahinter?', 'Lautes Rufen wird beobachtet und es zeigt sich, dass es vor allem bei Lärm im Speisesaal auftritt.', 'Perilaku yang menantang; dipahami sebagai bentuk komunikasi kebutuhan.', ['Beobachtung', 'Deeskalation']],
    ['die SMART-Ziele', 'Ziele, die spezifisch, messbar, attraktiv bzw. akzeptiert, realistisch und terminiert formuliert sind.', '„Klient:in E kauft bis Ende März zweimal pro Woche selbstständig Brötchen beim Bäcker.“', 'Tujuan SMART: spesifik, terukur, diterima, realistis, dan berbatas waktu.', ['Zielplanung', 'Pädagogische Planung']],
].map(([term, definition, example, indonesian, related]) => ({ term, definition, example, indonesian, related }));

// ===== Speicher =====
const STORE_KEY = 'hep25-v1';
function blank() {
    return {
        version: 1,
        settings: { start: '2025-08-01', end: '2028-07-31' },
        topics: [...DEFAULT_TOPICS],
        cards: [],
        reports: [],
        events: [],
        glossary: [],
        podcasts: [],
    };
}
function normalize(d) {
    const b = blank();
    if (!d || typeof d !== 'object') return b;
    const arr = v => (Array.isArray(v) ? v.filter(x => x && typeof x === 'object') : []);
    return {
        version: 1,
        settings: { ...b.settings, ...(d.settings || {}) },
        topics: Array.isArray(d.topics) && d.topics.length ? d.topics.filter(x => typeof x === 'string').slice(0, 30) : b.topics,
        cards: arr(d.cards),
        reports: arr(d.reports),
        events: arr(d.events),
        glossary: arr(d.glossary),
        podcasts: arr(d.podcasts).filter(p => Array.isArray(p.lines)),
    };
}
function loadData() {
    try {
        const raw = localStorage.getItem(STORE_KEY);
        if (raw) return normalize(JSON.parse(raw));
    } catch (e) { /* abaikan */ }
    const d = blank();
    STARTER_CARDS.forEach(([topic, front, back]) => d.cards.push(newCard(topic, front, back)));
    return d;
}
let data;
function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(data)); }
    catch (e) { showToast(t('storage.full')); }
    renderStats();
}

// ===== Hilfsfunktionen =====
function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}
function iconButton(icon, label, onClick, className = 'icon-btn') {
    const b = el('button', className);
    b.type = 'button';
    b.setAttribute('aria-label', label);
    b.title = label;
    const i = el('i', 'bx ' + icon);
    b.appendChild(i);
    b.addEventListener('click', onClick);
    return b;
}
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
function isoDate(d) {
    const z = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
}
const today = () => isoDate(new Date());
function addDays(iso, n) {
    const d = new Date(iso + 'T12:00:00');
    d.setDate(d.getDate() + n);
    return isoDate(d);
}
function daysBetween(a, b) {
    return Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 86400000);
}
function formatDate(iso, opts = { day: '2-digit', month: '2-digit', year: 'numeric' }) {
    if (!iso) return '';
    return new Date(iso + 'T12:00:00').toLocaleDateString(hepLang === 'id' ? 'id-ID' : 'de-DE', opts);
}
function newCard(topic, front, back) {
    return { id: uid(), topic, front, back, box: 1, due: today(), createdAt: new Date().toISOString() };
}

const toast = document.getElementById('toast');
let toastTimer = null;
function showToast(message) {
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 2600);
}
function setStatus(node, text, kind = '') {
    node.className = 'form-status' + (kind ? ' ' + kind : '');
    node.textContent = text;
}
function scrollToEl(node, block = 'start') {
    node.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block });
}

async function ai(payload) {
    const res = await fetch('/api/hep25', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, ui: hepLang }),
    });
    let json = {};
    try { json = await res.json(); } catch (e) { /* abaikan */ }
    if (!res.ok || json.error) throw new Error(json.error || t('common.aiDown'));
    return json;
}

function printPages(title, blocks) {
    document.querySelector('.print-only')?.remove();
    const wrap = el('div', 'print-only');
    wrap.appendChild(el('h1', '', title));
    blocks.forEach(([heading, text]) => {
        const art = el('article');
        if (heading) art.appendChild(el('h2', '', heading));
        art.appendChild(el('p', '', text));
        wrap.appendChild(art);
    });
    document.body.appendChild(wrap);
    window.print();
}

// ===== Übersicht =====
function renderStats() {
    const today_ = today();
    document.getElementById('stat-due').textContent = data.cards.filter(c => c.due <= today_).length;

    const now = new Date();
    const monday = new Date(now);
    monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
    const weekStart = isoDate(monday);
    const weekEnd = addDays(weekStart, 6);
    document.getElementById('stat-reports').textContent = data.reports.filter(r => r.date >= weekStart && r.date <= weekEnd).length;

    const open = data.events.filter(e => !e.done);
    document.getElementById('stat-open').textContent = open.length;
    const next = open.filter(e => e.date >= today_).sort((a, b) => a.date.localeCompare(b.date))[0];
    document.getElementById('stat-next').textContent = next
        ? `${formatDate(next.date, { day: '2-digit', month: 'short' })} · ${next.title}`
        : t('dash.nothing');

    const { start, end } = data.settings;
    const total = Math.max(1, daysBetween(start, end));
    const done = Math.min(total, Math.max(0, daysBetween(start, today_)));
    const pct = Math.round((done / total) * 100);
    const years = Math.max(1, Math.round(total / 365));
    const year = Math.min(years, Math.floor(done / 365) + 1);
    document.getElementById('progress-bar').style.width = pct + '%';
    document.getElementById('progress-text').textContent = today_ < start
        ? t('dash.before', { date: formatDate(start) })
        : today_ > end
            ? t('dash.after', { date: formatDate(end) })
            : t('dash.running', { year, years, pct, days: total - done, date: formatDate(end) });
}

const dlgDates = document.getElementById('dlg-dates');
const datesForm = document.getElementById('dates-form');
document.getElementById('edit-dates').addEventListener('click', () => {
    datesForm.start.value = data.settings.start;
    datesForm.end.value = data.settings.end;
    dlgDates.showModal();
});
datesForm.addEventListener('submit', e => {
    if (datesForm.end.value <= datesForm.start.value) {
        e.preventDefault();
        showToast(t('dates.invalid'));
        return;
    }
    data.settings.start = datesForm.start.value;
    data.settings.end = datesForm.end.value;
    save();
});
dlgDates.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => dlgDates.close()));
dlgDates.addEventListener('click', e => { if (e.target === dlgDates) dlgDates.close(); });

// ===== Backup =====
document.getElementById('backup-save').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = el('a');
    a.href = URL.createObjectURL(blob);
    a.download = `hep25-backup-${today()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    showToast(t('backup.saved'));
});
const backupFile = document.getElementById('backup-file');
document.getElementById('backup-load').addEventListener('click', () => backupFile.click());
backupFile.addEventListener('change', async () => {
    const file = backupFile.files[0];
    backupFile.value = '';
    if (!file) return;
    try {
        const parsed = JSON.parse(await file.text());
        if (!parsed || parsed.version !== 1) throw new Error();
        if (!confirm(t('backup.confirm'))) return;
        data = normalize(parsed);
        save();
        renderAll();
        showToast(t('backup.loaded'));
    } catch (e) {
        showToast(t('backup.invalid'));
    }
});

// ===== Lernkarten =====
let currentTopic = DEFAULT_TOPICS[0];
let queue = [];
let showingBack = false;
const topicsBox = document.getElementById('topics');
const flashCard = document.getElementById('flash-card');
const flashText = document.getElementById('flash-text');
const flashSide = document.getElementById('flash-side');
const flashHint = document.getElementById('flash-hint');
const flashActions = document.getElementById('flash-actions');
const flashBox = document.getElementById('flash');
const flashEmpty = document.getElementById('flash-empty');

function renderTopics() {
    topicsBox.textContent = '';
    const today_ = today();
    data.topics.forEach(topic => {
        const btn = el('button', 'topic' + (topic === currentTopic ? ' active' : ''));
        btn.type = 'button';
        btn.appendChild(el('span', '', topic));
        const due = data.cards.filter(c => c.topic === topic && c.due <= today_).length;
        if (due) btn.appendChild(el('span', 'badge', String(due)));
        btn.setAttribute('aria-pressed', topic === currentTopic ? 'true' : 'false');
        btn.addEventListener('click', () => { currentTopic = topic; renderLearn(); });
        topicsBox.appendChild(btn);
    });
    const add = el('button', 'topic topic-add');
    add.type = 'button';
    add.appendChild(el('i', 'bx bx-plus'));
    add.appendChild(document.createTextNode(' ' + t('learn.newTopic')));
    add.addEventListener('click', () => {
        const name = (prompt(t('learn.newTopicPrompt')) || '').trim().slice(0, 60);
        if (!name) return;
        if (!data.topics.includes(name)) data.topics.push(name);
        currentTopic = name;
        save();
        renderLearn();
    });
    topicsBox.appendChild(add);
}

function buildQueue() {
    const today_ = today();
    queue = data.cards
        .filter(c => c.topic === currentTopic && c.due <= today_)
        .sort((a, b) => a.box - b.box || a.due.localeCompare(b.due));
}

function showCard(animate) {
    const card = queue[0];
    const total = data.cards.filter(c => c.topic === currentTopic).length;
    document.getElementById('deck-info').textContent = t('learn.deckInfo', { due: queue.length, total });
    if (!card) {
        flashBox.hidden = true;
        flashEmpty.hidden = false;
        document.getElementById('flash-empty-text').textContent = total ? t('learn.allDone') : t('learn.noCards');
        return;
    }
    flashBox.hidden = false;
    flashEmpty.hidden = true;
    flashSide.textContent = `${showingBack ? t('learn.answer') : t('learn.question')} · Box ${card.box}`;
    flashText.textContent = showingBack ? card.back : card.front;
    flashHint.textContent = showingBack ? t('learn.didYouKnow') : t('learn.tapFlip');
    flashCard.classList.toggle('back', showingBack);
    flashActions.hidden = !showingBack;
    if (animate && !reduceMotion) {
        flashCard.classList.remove('flip');
        void flashCard.offsetWidth;
        flashCard.classList.add('flip');
    }
}

flashCard.addEventListener('click', () => {
    if (!queue[0]) return;
    showingBack = !showingBack;
    showCard(true);
});
function answer(known) {
    const card = queue.shift();
    if (!card) return;
    if (known) {
        card.box = Math.min(5, (card.box || 1) + 1);
        card.due = addDays(today(), LEITNER_DAYS[card.box]);
    } else {
        card.box = 1;
        card.due = today();
        queue.push(card); // heute nochmal
    }
    showingBack = false;
    save();
    renderTopics();
    showCard(true);
    renderCardList();
}
document.getElementById('flash-known').addEventListener('click', () => answer(true));
document.getElementById('flash-again').addEventListener('click', () => answer(false));

function renderCardList() {
    const list = document.getElementById('card-list');
    list.textContent = '';
    const cards = data.cards.filter(c => c.topic === currentTopic);
    cards.forEach(card => {
        const li = el('li');
        const body = el('div');
        body.appendChild(el('span', '', card.front));
        body.appendChild(el('small', '', card.back));
        li.appendChild(body);
        li.appendChild(el('span', 'box-pill', `Box ${card.box} · ${card.due <= today() ? t('learn.dueShort') : formatDate(card.due, { day: '2-digit', month: '2-digit' })}`));
        li.appendChild(iconButton('bx-trash', t('common.delete'), () => {
            if (!confirm(t('learn.deleteCard'))) return;
            data.cards = data.cards.filter(c => c.id !== card.id);
            save();
            renderLearn();
        }));
        list.appendChild(li);
    });
    if (currentTopic !== DEFAULT_TOPICS[0]) {
        const li = el('li');
        const btn = el('button', 'link-btn');
        btn.type = 'button';
        btn.appendChild(el('i', 'bx bx-trash'));
        btn.appendChild(document.createTextNode(' ' + t('learn.deleteTopic')));
        btn.addEventListener('click', () => {
            if (!confirm(t('learn.deleteTopicConfirm', { topic: currentTopic, n: cards.length }))) return;
            data.cards = data.cards.filter(c => c.topic !== currentTopic);
            data.topics = data.topics.filter(x => x !== currentTopic);
            currentTopic = data.topics[0];
            save();
            renderLearn();
        });
        li.appendChild(btn);
        list.appendChild(li);
    }
}

function renderLearn() {
    if (!data.topics.includes(currentTopic)) currentTopic = data.topics[0];
    showingBack = false;
    buildQueue();
    renderTopics();
    showCard(false);
    renderCardList();
}

document.getElementById('card-form').addEventListener('submit', e => {
    e.preventDefault();
    const f = e.target;
    const front = f.front.value.trim();
    const back = f.back.value.trim();
    if (!front || !back) return;
    data.cards.push(newCard(currentTopic, front, back));
    save();
    f.reset();
    renderLearn();
    showToast(t('learn.saved'));
});

// ===== KI: Lernkarten & Quiz =====
const aiForm = document.getElementById('ai-form');
const aiStatus = aiForm.querySelector('.form-status');
let lastQuiz = null;
aiForm.addEventListener('submit', async e => {
    e.preventDefault();
    const mode = e.submitter?.dataset.mode || 'cards';
    const buttons = aiForm.querySelectorAll('button');
    buttons.forEach(b => (b.disabled = true));
    setStatus(aiStatus, mode === 'quiz' ? t('learn.busyQuiz') : t('learn.busyCards'), 'busy');
    try {
        const topic = currentTopic === 'Allgemein' ? 'Heilerziehungspflege allgemein' : currentTopic;
        const res = await ai({ action: mode, topic, notes: aiForm.notes.value, count: Number(aiForm.count.value), materialId: selectedMaterial?.id });
        if (mode === 'quiz') {
            if (!res.questions?.length) throw new Error(t('learn.noQuestions'));
            setStatus(aiStatus, '');
            renderQuiz(res.questions);
        } else {
            if (!res.cards?.length) throw new Error(t('learn.noCardsAi'));
            res.cards.forEach(c => data.cards.push(newCard(currentTopic, c.front, c.back)));
            save();
            renderLearn();
            setStatus(aiStatus, t('learn.cardsCreated', { n: res.cards.length, topic: currentTopic }), 'success');
        }
    } catch (err) {
        setStatus(aiStatus, err.message, 'error');
    } finally {
        buttons.forEach(b => (b.disabled = false));
    }
});

const quizBox = document.getElementById('quiz');
function updateQuizScore() {
    if (!lastQuiz) return;
    const { questions, answers } = lastQuiz;
    const answered = answers.filter(a => a !== undefined).length;
    const right = answers.filter((a, i) => a === questions[i].correct).length;
    document.getElementById('quiz-score').textContent = t('quiz.score', { right, answered }) + (answered === questions.length && right === answered ? ' 🎉' : '');
}
function renderQuiz(questions) {
    lastQuiz = { topic: currentTopic, questions, answers: [] };
    document.getElementById('quiz-topic').textContent = currentTopic;
    const list = document.getElementById('quiz-list');
    list.textContent = '';
    questions.forEach((q, qi) => {
        const li = el('li');
        li.appendChild(el('p', 'quiz-q', q.question));
        const opts = el('div', 'quiz-options');
        const buttons = q.options.map((opt, oi) => {
            const b = el('button', 'quiz-opt', `${'ABCD'[oi]}) ${opt}`);
            b.type = 'button';
            b.addEventListener('click', () => {
                lastQuiz.answers[qi] = oi;
                buttons.forEach((x, xi) => {
                    x.disabled = true;
                    if (xi === q.correct) x.classList.add('right');
                    else if (xi === oi) x.classList.add('wrong');
                });
                li.appendChild(el('p', 'quiz-expl', (oi === q.correct ? t('quiz.right') : t('quiz.wrong')) + q.explanation));
                updateQuizScore();
            });
            opts.appendChild(b);
            return b;
        });
        li.appendChild(opts);
        list.appendChild(li);
    });
    updateQuizScore();
    quizBox.hidden = false;
    scrollToEl(quizBox);
}
document.getElementById('quiz-close').addEventListener('click', () => { quizBox.hidden = true; });
document.getElementById('quiz-to-cards').addEventListener('click', () => {
    if (!lastQuiz) return;
    const wrong = lastQuiz.questions.filter((q, i) => lastQuiz.answers[i] !== undefined && lastQuiz.answers[i] !== q.correct);
    if (!wrong.length) return showToast(t('quiz.noWrong'));
    if (!data.topics.includes(lastQuiz.topic)) data.topics.push(lastQuiz.topic);
    wrong.forEach(q => data.cards.push(newCard(lastQuiz.topic, q.question, `${q.options[q.correct]}\n\n${q.explanation}`)));
    save();
    renderLearn();
    showToast(t('quiz.savedCards', { n: wrong.length }));
});

// ===== Berichtsheft =====
const reportForm = document.getElementById('report-form');
const reportStatus = reportForm.querySelector('.form-status');
const reportResult = document.getElementById('report-result');
const reportCount = document.getElementById('report-count');
let lastImproved = '';

function resetReportForm() {
    reportForm.reset();
    reportForm.id.value = '';
    reportForm.date.value = today();
    reportResult.hidden = true;
    setStatus(reportStatus, '');
    updateCount();
    renderReports();
}
function updateCount() {
    reportCount.textContent = t('report.chars', { n: reportForm.text.value.length });
}
reportForm.text.addEventListener('input', updateCount);
document.getElementById('report-new').addEventListener('click', resetReportForm);

reportForm.addEventListener('submit', e => {
    e.preventDefault();
    const f = reportForm;
    const entry = {
        id: f.id.value || uid(),
        date: f.date.value || today(),
        kind: KINDS.includes(f.kind.value) ? f.kind.value : 'tagesbericht',
        place: f.place.value === 'Schule' ? 'Schule' : 'Praxis',
        title: f.title.value.trim(),
        text: f.text.value.trim(),
        updatedAt: new Date().toISOString(),
    };
    if (!entry.text) return;
    const i = data.reports.findIndex(r => r.id === entry.id);
    if (i >= 0) data.reports[i] = entry;
    else data.reports.push(entry);
    f.id.value = entry.id;
    save();
    renderReports();
    setStatus(reportStatus, t('report.saved'), 'success');
});

document.getElementById('report-ai').addEventListener('click', async e => {
    const btn = e.currentTarget;
    const text = reportForm.text.value.trim();
    if (text.length < 30) return setStatus(reportStatus, t('report.more'), 'error');
    if (!reportForm.noClientData.checked) return setStatus(reportStatus, t('report.needConsent'), 'error');
    btn.disabled = true;
    setStatus(reportStatus, t('report.busy'), 'busy');
    try {
        const res = await ai({ action: 'bericht', text, kind: reportForm.kind.value, noClientData: true });
        lastImproved = res.improved || '';
        document.getElementById('report-improved').textContent = lastImproved;
        const fill = (id, items) => {
            const ul = document.getElementById(id);
            ul.textContent = '';
            (items || []).forEach(x => ul.appendChild(el('li', '', x)));
        };
        fill('report-feedback', res.feedback);
        fill('report-questions', res.reflectionQuestions);
        reportResult.hidden = false;
        setStatus(reportStatus, '');
        scrollToEl(reportResult, 'nearest');
    } catch (err) {
        setStatus(reportStatus, err.message, 'error');
    } finally {
        btn.disabled = false;
    }
});
document.getElementById('report-apply').addEventListener('click', () => {
    if (!lastImproved) return;
    reportForm.text.value = lastImproved;
    updateCount();
    reportResult.hidden = true;
    setStatus(reportStatus, t('report.applied'), 'success');
    reportForm.text.focus();
});

function renderReports() {
    const list = document.getElementById('report-list');
    list.textContent = '';
    const sorted = [...data.reports].sort((a, b) => b.date.localeCompare(a.date) || (b.updatedAt || '').localeCompare(a.updatedAt || ''));
    document.getElementById('report-empty').hidden = sorted.length > 0;
    sorted.forEach(r => {
        const li = el('li', 'report-item' + (r.id === reportForm.id.value ? ' active' : ''));
        li.tabIndex = 0;
        const body = el('div', 'ri-body');
        const meta = el('small');
        meta.appendChild(el('span', 'kind-pill', t('kind.' + r.kind)));
        meta.appendChild(document.createTextNode(`${formatDate(r.date)} · ${t('place.' + (r.place || 'Praxis'))}`));
        body.appendChild(meta);
        body.appendChild(el('strong', '', r.title || t('report.untitled')));
        body.appendChild(el('p', '', r.text));
        li.appendChild(body);
        li.appendChild(iconButton('bx-trash', t('common.delete'), ev => {
            ev.stopPropagation();
            if (!confirm(t('report.delete'))) return;
            data.reports = data.reports.filter(x => x.id !== r.id);
            save();
            if (reportForm.id.value === r.id) resetReportForm();
            else renderReports();
        }));
        const open = () => {
            reportForm.id.value = r.id;
            reportForm.date.value = r.date;
            reportForm.kind.value = r.kind;
            reportForm.place.value = r.place || 'Praxis';
            reportForm.title.value = r.title || '';
            reportForm.text.value = r.text;
            reportResult.hidden = true;
            setStatus(reportStatus, '');
            updateCount();
            renderReports();
            scrollToEl(reportForm);
        };
        li.addEventListener('click', open);
        li.addEventListener('keydown', ev => { if (ev.key === 'Enter') open(); });
        list.appendChild(li);
    });
}

// Berichtsheft wird für die Schule gedruckt, deshalb immer auf Deutsch
const KIND_DE = { tagesbericht: 'Tagesbericht', wochenbericht: 'Wochenbericht', reflexion: 'Reflexion', beobachtung: 'Beobachtung' };
document.getElementById('report-print').addEventListener('click', () => {
    if (!data.reports.length) return showToast(t('report.nothingToPrint'));
    const blocks = [...data.reports]
        .sort((a, b) => a.date.localeCompare(b.date))
        .map(r => [`${new Date(r.date + 'T12:00:00').toLocaleDateString('de-DE')} · ${KIND_DE[r.kind] || 'Bericht'} (${r.place || 'Praxis'})${r.title ? ' · ' + r.title : ''}`, r.text]);
    printPages('Berichtsheft · Heilerziehungspflege', blocks);
});

// ===== Lern-Podcast =====
const podForm = document.getElementById('pod-form');
const podStatus = podForm.querySelector('.form-status');
const podPlayer = document.getElementById('pod-player');
const podScript = document.getElementById('pod-script');
const podPlay = document.getElementById('pod-play');
const podRate = document.getElementById('pod-rate');
const podVoiceNote = document.getElementById('pod-voice-note');
const synth = window.speechSynthesis;
let currentEp = null;
let lineIndex = 0;
let playing = false;
let voices = [];

function loadVoices() { voices = synth ? synth.getVoices() : []; }
if (synth) {
    loadVoices();
    synth.addEventListener?.('voiceschanged', loadVoices);
}
function lineLang(ep, line) {
    if (ep.lang === 'mix') return line.lang === 'id' ? 'id' : 'de';
    return ep.lang === 'id' ? 'id' : 'de';
}
// Utamakan suara yang berjalan di perangkat (localService), supaya teks tidak dikirim ke layanan lain
function voiceFor(lang, speaker) {
    const all = voices.filter(v => v.lang.toLowerCase().replace('_', '-').startsWith(lang));
    const local = all.filter(v => v.localService);
    const list = local.length ? local : all;
    if (!list.length) return null;
    return list[speaker % list.length];
}
function podVoiceInfo(ep) {
    if (!synth) return t('pod.noVoice');
    const missing = [...new Set(ep.lines.map(l => lineLang(ep, l)))].filter(l => voices.length && !voiceFor(l, 0));
    const names = { de: t('pod.langDe'), id: t('pod.langId') };
    return [t('pod.voiceInfo'), ...missing.map(l => t('pod.missingVoice', { lang: names[l] }))].join(' ');
}

function setPlayButton() {
    podPlay.textContent = '';
    podPlay.appendChild(el('i', 'bx ' + (playing ? 'bx-pause' : 'bx-play')));
    podPlay.appendChild(document.createTextNode(' ' + (playing ? t('pod.pause') : lineIndex > 0 ? t('pod.resume') : t('pod.play'))));
}
function highlight() {
    podScript.querySelectorAll('li').forEach((li, i) => li.classList.toggle('speaking', playing && i === lineIndex));
    const active = podScript.children[lineIndex];
    if (playing && active) {
        const top = active.offsetTop - podScript.offsetTop - podScript.clientHeight / 3;
        podScript.scrollTo({ top, behavior: reduceMotion ? 'auto' : 'smooth' });
    }
}
function speakLine() {
    if (!playing || !currentEp) return;
    const line = currentEp.lines[lineIndex];
    if (!line) {
        playing = false;
        lineIndex = 0;
        setPlayButton();
        highlight();
        return;
    }
    const lang = lineLang(currentEp, line);
    const u = new SpeechSynthesisUtterance(line.text);
    u.lang = lang === 'id' ? 'id-ID' : 'de-DE';
    const voice = voiceFor(lang, line.speaker);
    if (voice) u.voice = voice;
    // Kalau hanya ada satu suara, bedakan pembicara lewat tinggi nada
    const sameVoice = voice && voiceFor(lang, 0) === voiceFor(lang, 1);
    u.pitch = sameVoice && line.speaker === 1 ? 0.8 : 1;
    u.rate = Number(podRate.value) || 1;
    u.onend = () => {
        if (!playing) return;
        lineIndex += 1;
        speakLine();
    };
    u.onerror = e => {
        if (e.error === 'interrupted' || e.error === 'canceled') return;
        playing = false;
        setPlayButton();
    };
    highlight();
    synth.speak(u);
}
function stopSpeech(reset) {
    playing = false;
    if (synth) synth.cancel();
    if (reset) lineIndex = 0;
    setPlayButton();
    highlight();
}
podPlay.addEventListener('click', () => {
    if (!synth || !currentEp) return showToast(t('pod.noVoice'));
    if (playing) return stopSpeech(false); // Pause: berhenti di baris ini, lanjut dari awal baris
    playing = true;
    setPlayButton();
    synth.cancel();
    speakLine();
});
document.getElementById('pod-stop').addEventListener('click', () => stopSpeech(true));
podRate.addEventListener('change', () => {
    if (!playing) return;
    synth.cancel();
    speakLine();
});

function scriptText(ep) {
    return `${ep.title}\n\n` + ep.lines.map(l => `${ep.hosts[l.speaker] || '?'}: ${l.text}`).join('\n\n');
}
function openEpisode(ep, scroll = true) {
    stopSpeech(true);
    currentEp = ep;
    podPlayer.hidden = false;
    document.getElementById('pod-ep-title').textContent = ep.title;
    document.getElementById('pod-ep-meta').textContent = t('pod.meta', { date: formatDate(ep.createdAt.slice(0, 10)), min: ep.minutes, lang: t(POD_LANGS[ep.lang] || 'pod.langDe') });
    document.getElementById('pod-ep-summary').textContent = ep.summary || '';
    podScript.textContent = '';
    ep.lines.forEach((line, i) => {
        const li = el('li', 'pod-line s' + (line.speaker === 1 ? '2' : '1'));
        li.appendChild(el('b', '', ep.hosts[line.speaker] || '?'));
        li.appendChild(el('span', '', line.text));
        li.addEventListener('click', () => {
            if (!synth) return;
            lineIndex = i;
            playing = true;
            synth.cancel();
            setPlayButton();
            speakLine();
        });
        podScript.appendChild(li);
    });
    podVoiceNote.textContent = podVoiceInfo(ep);
    renderPodcasts();
    if (scroll && window.innerWidth < 992) scrollToEl(podPlayer);
}
document.getElementById('pod-copy').addEventListener('click', async () => {
    if (!currentEp) return;
    try { await navigator.clipboard.writeText(scriptText(currentEp)); showToast(t('pod.copied')); }
    catch (e) { showToast('—'); }
});
document.getElementById('pod-print').addEventListener('click', () => {
    if (!currentEp) return;
    printPages(currentEp.title, currentEp.lines.map(l => [currentEp.hosts[l.speaker] || '?', l.text]));
});

function renderPodcasts() {
    const list = document.getElementById('pod-list');
    list.textContent = '';
    document.getElementById('pod-empty').hidden = data.podcasts.length > 0;
    data.podcasts.forEach(ep => {
        const li = el('li', 'pod-item' + (currentEp && currentEp.id === ep.id ? ' active' : ''));
        li.tabIndex = 0;
        li.appendChild(el('span', 'pod-icon', '🎧'));
        const body = el('div', 'ri-body');
        body.appendChild(el('strong', '', ep.title));
        body.appendChild(el('small', '', t('pod.meta', { date: formatDate(ep.createdAt.slice(0, 10)), min: ep.minutes, lang: t(POD_LANGS[ep.lang] || 'pod.langDe') })));
        li.appendChild(body);
        li.appendChild(iconButton('bx-trash', t('common.delete'), ev => {
            ev.stopPropagation();
            if (!confirm(t('pod.delete'))) return;
            data.podcasts = data.podcasts.filter(x => x.id !== ep.id);
            if (currentEp && currentEp.id === ep.id) {
                stopSpeech(true);
                currentEp = null;
                podPlayer.hidden = true;
            }
            save();
            renderPodcasts();
        }));
        li.addEventListener('click', () => openEpisode(ep));
        li.addEventListener('keydown', ev => { if (ev.key === 'Enter') openEpisode(ep); });
        list.appendChild(li);
    });
}

podForm.addEventListener('submit', async e => {
    e.preventDefault();
    const btn = podForm.querySelector('button[type=submit]');
    const hosts = [podForm.host1.value.trim() || 'Mia', podForm.host2.value.trim() || 'Jonas'];
    btn.disabled = true;
    setStatus(podStatus, t('pod.busy'), 'busy');
    try {
        const res = await ai({
            action: 'podcast',
            topic: podForm.topic.value,
            notes: podForm.notes.value,
            minutes: Number(podForm.minutes.value),
            lang: podForm.lang.value,
            style: podForm.style.value,
            hosts,
            materialId: selectedMaterial?.id,
        });
        if (!res.lines?.length) throw new Error(t('common.aiDown'));
        const ep = {
            id: uid(),
            title: res.title || podForm.topic.value,
            summary: res.summary || '',
            topic: podForm.topic.value.trim(),
            minutes: Number(podForm.minutes.value),
            lang: POD_LANGS[podForm.lang.value] ? podForm.lang.value : 'de',
            hosts,
            lines: res.lines,
            createdAt: new Date().toISOString(),
        };
        data.podcasts.unshift(ep);
        data.podcasts = data.podcasts.slice(0, 20);
        save();
        setStatus(podStatus, t('pod.done'), 'success');
        openEpisode(ep);
    } catch (err) {
        setStatus(podStatus, err.message, 'error');
    } finally {
        btn.disabled = false;
    }
});
window.addEventListener('pagehide', () => synth && synth.cancel());

// ===== Materialarchiv (gemeinsam, moderiert) =====
const MAX_UPLOAD = 3 * 1024 * 1024;
const matGrid = document.getElementById('mat-grid');
const matStatus = document.getElementById('mat-status');
const matSearch = document.getElementById('mat-search');
const matFilter = document.getElementById('mat-filter');
const matForm = document.getElementById('mat-form');
const matFormStatus = matForm.querySelector('.form-status');
const matFileInfo = document.getElementById('mat-file-info');
const dlgMaterial = document.getElementById('dlg-material');
const dlgRead = document.getElementById('dlg-read');
let materials = [];
let materialsLoaded = false;
let selectedMaterial = null; // { id, title }
let readingMaterial = null;
let preparedFile = null; // { name, type, data, size }

async function matApi(payload) {
    const res = await fetch('/api/hep25-materials', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
    });
    let json = {};
    try { json = await res.json(); } catch (e) { /* abaikan */ }
    if (!res.ok || json.error) throw new Error(json.error || t('common.aiDown'));
    return json;
}
const formatSize = n => (n >= 1048576 ? (n / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB');

function materialTopics() {
    const set = new Set([...data.topics, ...materials.map(m => m.topic)]);
    set.delete('');
    return [...set];
}
function fillTopicSelects() {
    const keep = matFilter.value;
    matFilter.textContent = '';
    const all = el('option', '', t('mat.allTopics'));
    all.value = '';
    matFilter.appendChild(all);
    materialTopics().forEach(topic => matFilter.appendChild(el('option', '', topic)));
    matFilter.value = keep && [...matFilter.options].some(o => o.value === keep) ? keep : '';
    const sel = document.getElementById('mat-topic');
    const keep2 = sel.value || currentTopic;
    sel.textContent = '';
    data.topics.forEach(topic => sel.appendChild(el('option', '', topic)));
    sel.value = data.topics.includes(keep2) ? keep2 : data.topics[0];
}

function renderMaterials() {
    fillTopicSelects();
    matGrid.textContent = '';
    const q = matSearch.value.trim().toLowerCase();
    const topic = matFilter.value;
    const list = materials.filter(m => (!topic || m.topic === topic)
        && (!q || [m.title, m.description, m.topic, m.name, m.file?.name].some(x => String(x || '').toLowerCase().includes(q))));
    const empty = document.getElementById('mat-empty');
    empty.hidden = !materialsLoaded || list.length > 0;
    empty.querySelector('p').textContent = materials.length ? t('mat.noMatch') : t('mat.empty');
    list.forEach(m => {
        const card = el('article', 'mat-card' + (selectedMaterial?.id === m.id ? ' selected' : ''));
        const isPdf = m.file?.type === 'application/pdf';
        const isImg = m.file && !isPdf;
        if (isImg) {
            const img = el('img', 'mat-thumb');
            img.src = m.file.url;
            img.alt = '';
            img.loading = 'lazy';
            card.appendChild(img);
        }
        card.appendChild(el('span', 'chip-cat', m.topic));
        card.appendChild(el('h3', '', m.title));
        if (m.description) card.appendChild(el('p', '', m.description));
        const bits = [];
        if (m.file) bits.push(`${isPdf ? '📄 PDF' : '🖼️'} ${formatSize(m.file.size)}`);
        if (m.hasText) bits.push(t('mat.textInfo'));
        bits.push(formatDate(m.createdAt.slice(0, 10)));
        if (m.name) bits.push(t('mat.by', { name: m.name }));
        card.appendChild(el('p', 'mat-meta', bits.join(' · ')));
        const actions = el('div', 'mat-actions');
        if (m.file) {
            const a = el('a', 'btn btn-ghost btn-sm');
            a.href = m.file.url;
            a.target = '_blank';
            a.rel = 'noopener';
            a.appendChild(el('i', 'bx bx-link-external'));
            a.appendChild(document.createTextNode(' ' + t('mat.open')));
            actions.appendChild(a);
        }
        if (m.hasText) {
            const b = el('button', 'btn btn-ghost btn-sm');
            b.type = 'button';
            b.appendChild(el('i', 'bx bx-book-reader'));
            b.appendChild(document.createTextNode(' ' + t('mat.read')));
            b.addEventListener('click', () => openReader(m));
            actions.appendChild(b);
        }
        const use = el('button', 'btn btn-sm');
        use.type = 'button';
        use.appendChild(el('i', 'bx bx-brain'));
        use.appendChild(document.createTextNode(' ' + t('mat.useAi')));
        use.addEventListener('click', () => selectMaterial(m));
        actions.appendChild(use);
        card.appendChild(actions);
        matGrid.appendChild(card);
    });
}
matSearch.addEventListener('input', renderMaterials);
matFilter.addEventListener('change', renderMaterials);

async function loadMaterials() {
    setStatus(matStatus, t('mat.loading'), 'busy');
    try {
        const res = await matApi({ action: 'list' });
        materials = res.items || [];
        materialsLoaded = true;
        setStatus(matStatus, res.demo ? t('mat.demo') : '');
    } catch (err) {
        materialsLoaded = true;
        setStatus(matStatus, err.message, 'error');
    }
    renderMaterials();
}

function updateMaterialChips() {
    document.querySelectorAll('[data-mat-chip]').forEach(chip => {
        chip.hidden = !selectedMaterial;
        chip.querySelector('b').textContent = selectedMaterial ? selectedMaterial.title : '';
    });
}
function selectMaterial(m) {
    selectedMaterial = { id: m.id, title: m.title };
    if (!podForm.topic.value.trim()) podForm.topic.value = m.title.slice(0, 120);
    if (data.topics.includes(m.topic)) currentTopic = m.topic;
    dlgRead.open && dlgRead.close();
    updateMaterialChips();
    renderLearn();
    renderMaterials();
    showToast(t('mat.selected', { title: m.title }));
    scrollToEl(document.getElementById('ai-form'), 'center');
}
document.querySelectorAll('[data-mat-clear]').forEach(b => b.addEventListener('click', () => {
    selectedMaterial = null;
    updateMaterialChips();
    renderMaterials();
}));

async function openReader(m) {
    readingMaterial = m;
    document.getElementById('read-title').textContent = m.title;
    document.getElementById('read-meta').textContent = `${m.topic} · ${formatDate(m.createdAt.slice(0, 10))}${m.name ? ' · ' + t('mat.by', { name: m.name }) : ''}`;
    const box = document.getElementById('read-text');
    box.textContent = t('mat.loading');
    dlgRead.showModal();
    try {
        const res = await matApi({ action: 'get', id: m.id });
        readingMaterial = { ...m, text: res.item.text };
        box.textContent = res.item.text;
    } catch (err) {
        box.textContent = err.message;
    }
}
document.getElementById('read-use').addEventListener('click', () => readingMaterial && selectMaterial(readingMaterial));
document.getElementById('read-copy').addEventListener('click', async () => {
    if (!readingMaterial?.text) return;
    try { await navigator.clipboard.writeText(readingMaterial.text); showToast(t('mat.copied')); }
    catch (e) { /* abaikan */ }
});

// Foto diperkecil di browser (maks. 2000 px, JPEG) supaya upload cepat dan di bawah 3 MB
function readAsDataUrl(blob) {
    return new Promise((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => resolve(r.result);
        r.onerror = () => reject(r.error);
        r.readAsDataURL(blob);
    });
}
async function shrinkImage(file) {
    const url = URL.createObjectURL(file);
    try {
        const img = await new Promise((resolve, reject) => {
            const i = new Image();
            i.onload = () => resolve(i);
            i.onerror = reject;
            i.src = url;
        });
        const scale = Math.min(1, 2000 / Math.max(img.naturalWidth, img.naturalHeight));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.naturalWidth * scale);
        canvas.height = Math.round(img.naturalHeight * scale);
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        for (const q of [0.85, 0.72, 0.6, 0.45]) {
            const blob = await new Promise(r => canvas.toBlob(r, 'image/jpeg', q));
            if (blob && blob.size <= MAX_UPLOAD) return blob;
        }
        return null;
    } finally {
        URL.revokeObjectURL(url);
    }
}
// Dua tombol terpisah: di iPad, filter campuran (PDF + foto) bisa menyembunyikan PDF di pemilih file
const pdfInput = document.getElementById('mat-pdf');
const photoInput = document.getElementById('mat-photo');
async function handleFile(input) {
    preparedFile = null;
    matFileInfo.textContent = '';
    const file = input.files[0];
    if (!file) return;
    (input === pdfInput ? photoInput : pdfInput).value = '';
    try {
        // Beberapa PDF dari aplikasi Files datang tanpa jenis file, jadi cek juga akhiran nama
        if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) {
            if (file.size > MAX_UPLOAD) throw new Error(t('mat.tooBig'));
            const data = (await readAsDataUrl(file)).replace(/^data:[^,]*,/, 'data:application/pdf;base64,');
            preparedFile = { name: file.name, type: 'application/pdf', data, size: file.size };
            matFileInfo.textContent = t('mat.fileOk', { name: file.name, size: formatSize(file.size) });
        } else if (file.type.startsWith('image/') || /\.(heic|heif)$/i.test(file.name)) {
            const blob = await shrinkImage(file).catch(() => { throw new Error(t('mat.badType')); });
            if (!blob) throw new Error(t('mat.tooBig'));
            const name = file.name.replace(/\.[^.]+$/, '') + '.jpg';
            preparedFile = { name, type: 'image/jpeg', data: await readAsDataUrl(blob), size: blob.size };
            matFileInfo.textContent = t('mat.photoShrunk', { size: formatSize(blob.size) });
        } else {
            throw new Error(t('mat.badType'));
        }
    } catch (err) {
        input.value = '';
        matFileInfo.textContent = err.message;
    }
}
pdfInput.addEventListener('change', () => handleFile(pdfInput));
photoInput.addEventListener('change', () => handleFile(photoInput));

document.getElementById('mat-open-upload').addEventListener('click', () => {
    fillTopicSelects();
    setStatus(matFormStatus, '');
    dlgMaterial.showModal();
});
[dlgMaterial, dlgRead].forEach(dlg => {
    dlg.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => dlg.close()));
    dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
});
matForm.addEventListener('submit', async e => {
    e.preventDefault();
    const f = matForm;
    if (!preparedFile && f.text.value.trim().length < 20) return setStatus(matFormStatus, t('mat.needContent'), 'error');
    const btn = f.querySelector('button[type=submit]');
    btn.disabled = true;
    setStatus(matFormStatus, t('mat.sending'), 'busy');
    try {
        await matApi({
            action: 'submit',
            title: f.title.value,
            topic: f.topic.value,
            description: f.description.value,
            text: f.text.value,
            name: f.name.value,
            website: f.website.value,
            noClientData: f.noClientData.checked,
            rightsOk: f.rightsOk.checked,
            file: preparedFile ? { name: preparedFile.name, type: preparedFile.type, data: preparedFile.data } : null,
        });
        f.reset();
        preparedFile = null;
        matFileInfo.textContent = '';
        setStatus(matFormStatus, t('mat.sent'), 'success');
        setTimeout(() => { if (dlgMaterial.open) dlgMaterial.close(); setStatus(matFormStatus, ''); }, 2600);
    } catch (err) {
        setStatus(matFormStatus, err.message, 'error');
    } finally {
        btn.disabled = false;
    }
});

// ===== Termine & Aufgaben =====
let eventFilter = 'open';
const eventForm = document.getElementById('event-form');
eventForm.date.value = today();
eventForm.addEventListener('submit', e => {
    e.preventDefault();
    const title = eventForm.title.value.trim();
    if (!title) return;
    data.events.push({ id: uid(), date: eventForm.date.value || today(), type: EVENT_TYPES.includes(eventForm.type.value) ? eventForm.type.value : 'sonstiges', title, done: false });
    save();
    eventForm.title.value = '';
    renderEvents();
    showToast(t('ev.saved'));
});
document.querySelectorAll('#event-filters .filter').forEach(btn => btn.addEventListener('click', () => {
    eventFilter = btn.dataset.filter;
    document.querySelectorAll('#event-filters .filter').forEach(b => b.classList.toggle('active', b === btn));
    renderEvents();
}));

function relative(date) {
    const d = daysBetween(today(), date);
    if (d === 0) return t('ev.today');
    if (d === 1) return t('ev.tomorrow');
    if (d === -1) return t('ev.yesterday');
    if (d < 0) return t('ev.overdue', { n: -d });
    return t('ev.inDays', { n: d });
}
function renderEvents() {
    const list = document.getElementById('event-list');
    list.textContent = '';
    const today_ = today();
    const items = data.events
        .filter(e => (eventFilter === 'all' ? true : eventFilter === 'done' ? e.done : !e.done))
        .sort((a, b) => (eventFilter === 'done' ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date)));
    document.getElementById('event-empty').hidden = items.length > 0;
    items.forEach(ev => {
        const overdue = !ev.done && ev.date < today_;
        const soon = !ev.done && !overdue && daysBetween(today_, ev.date) <= 3;
        const li = el('li', 'event' + (ev.done ? ' done' : '') + (overdue ? ' overdue' : '') + (soon ? ' soon' : ''));
        const check = el('input');
        check.type = 'checkbox';
        check.checked = !!ev.done;
        check.setAttribute('aria-label', t('ev.fDone'));
        check.addEventListener('change', () => {
            ev.done = check.checked;
            save();
            renderEvents();
        });
        li.appendChild(check);
        const date = el('div', 'event-date');
        date.appendChild(el('b', '', formatDate(ev.date, { day: '2-digit' })));
        date.appendChild(el('small', '', formatDate(ev.date, { month: 'short' })));
        li.appendChild(date);
        const body = el('div', 'event-body');
        body.appendChild(el('span', '', ev.title));
        body.appendChild(el('small', '', `${t('ev.' + ev.type)} · ${ev.done ? t('ev.done') : relative(ev.date)}`));
        li.appendChild(body);
        li.appendChild(iconButton('bx-trash', t('common.delete'), () => {
            data.events = data.events.filter(x => x.id !== ev.id);
            save();
            renderEvents();
        }));
        list.appendChild(li);
    });
}

// ===== Glossar =====
const glossarForm = document.getElementById('glossar-form');
const glossarStatus = document.getElementById('glossar-status');
const glossarGrid = document.getElementById('glossar-grid');
const plain = s => String(s || '').toLowerCase().replace(/^(der|die|das)\s+/, '').trim();

function renderGlossary() {
    const q = plain(glossarForm.q.value);
    const all = [...data.glossary.map(g => ({ ...g, own: true })), ...GLOSSAR_BASE]
        .filter(g => !q || [g.term, g.definition, g.indonesian, ...(g.related || [])].some(x => plain(x).includes(q)));
    glossarGrid.textContent = '';
    document.getElementById('glossar-empty').hidden = all.length > 0;
    all.forEach(g => {
        const card = el('article', 'term' + (g.own ? ' own' : ''));
        const head = el('div', 'term-head');
        head.appendChild(el('h3', '', g.term));
        if (g.own) {
            head.appendChild(iconButton('bx-trash', t('common.delete'), () => {
                data.glossary = data.glossary.filter(x => x.id !== g.id);
                save();
                renderGlossary();
            }));
        }
        card.appendChild(head);
        const idBox = () => {
            const p = el('p', 'id');
            p.appendChild(el('b', '', '🇮🇩 '));
            p.appendChild(document.createTextNode(g.indonesian));
            return p;
        };
        // Dalam mode Indonesia, terjemahan tampil lebih dulu
        if (hepLang === 'id' && g.indonesian) card.appendChild(idBox());
        card.appendChild(el('p', '', g.definition));
        if (g.example) card.appendChild(el('p', 'ex', t('gl.example') + g.example));
        if (hepLang !== 'id' && g.indonesian) card.appendChild(idBox());
        if (g.related?.length) {
            const rel = el('div', 'rel');
            g.related.forEach(r => {
                const b = el('button', '', r);
                b.type = 'button';
                b.addEventListener('click', () => { glossarForm.q.value = r; renderGlossary(); glossarForm.q.focus(); });
                rel.appendChild(b);
            });
            card.appendChild(rel);
        }
        const actions = el('div', 'term-actions');
        const toCard = el('button', 'link-btn');
        toCard.type = 'button';
        toCard.appendChild(el('i', 'bx bx-layer-plus'));
        toCard.appendChild(document.createTextNode(' ' + t('gl.toCard')));
        toCard.addEventListener('click', () => {
            if (!data.topics.includes('Fachbegriffe')) data.topics.push('Fachbegriffe');
            data.cards.push(newCard('Fachbegriffe', `Was bedeutet „${g.term}“?`, g.definition));
            save();
            renderLearn();
            showToast(t('gl.cardSaved'));
        });
        actions.appendChild(toCard);
        card.appendChild(actions);
        glossarGrid.appendChild(card);
    });
}
glossarForm.q.addEventListener('input', () => { setStatus(glossarStatus, ''); renderGlossary(); });
glossarForm.addEventListener('submit', async e => {
    e.preventDefault();
    const term = glossarForm.q.value.trim();
    if (term.length < 2) return setStatus(glossarStatus, t('gl.enterTerm'), 'error');
    const exists = [...data.glossary, ...GLOSSAR_BASE].find(g => plain(g.term) === plain(term));
    if (exists) {
        renderGlossary();
        return setStatus(glossarStatus, t('gl.exists'), 'success');
    }
    const btn = glossarForm.querySelector('button');
    btn.disabled = true;
    setStatus(glossarStatus, t('gl.busy'), 'busy');
    try {
        const res = await ai({ action: 'begriff', term });
        data.glossary.unshift({ id: uid(), term: res.term, definition: res.definition, example: res.example, indonesian: res.indonesian, related: res.related || [] });
        data.glossary = data.glossary.slice(0, 200);
        save();
        glossarForm.q.value = '';
        renderGlossary();
        setStatus(glossarStatus, t('gl.added', { term: res.term }), 'success');
    } catch (err) {
        setStatus(glossarStatus, err.message, 'error');
    } finally {
        btn.disabled = false;
    }
});

// ===== Theme, Header, nach oben =====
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

// ===== Sprache & Start =====
function renderAll() {
    renderStats();
    renderLearn();
    updateCount();
    renderReports();
    renderPodcasts();
    if (currentEp) openEpisode(currentEp, false);
    renderEvents();
    renderGlossary();
    renderMaterials();
    updateMaterialChips();
    if (lastQuiz && !quizBox.hidden) updateQuizScore();
}
document.querySelectorAll('.lang-switch button').forEach(btn => btn.addEventListener('click', () => applyHepLang(btn.dataset.lang)));
data = loadData();
reportForm.date.value = today();
document.addEventListener('langchange', renderAll);
applyHepLang(detectHepLang()); // memicu renderAll lewat event langchange
loadMaterials();
