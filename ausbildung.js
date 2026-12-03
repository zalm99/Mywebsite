// Ausbildungsraum (Deutsch): Lernkarten & Quiz, Berichtsheft, Termine, Glossar.
// Semua isian hanya disimpan di localStorage browser ini. Server hanya dipakai untuk fitur AI
// (/api/ausbildung) dan tidak menyimpan teks apa pun.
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
const KIND_LABELS = { tagesbericht: 'Tagesbericht', wochenbericht: 'Wochenbericht', reflexion: 'Reflexion', beobachtung: 'Beobachtung' };
const EVENT_TYPES = { abgabe: '📄 Abgabe', pruefung: '🎓 Prüfung', schule: '🏫 Schule', praxis: '🤝 Praxis', sonstiges: '📌 Sonstiges' };
const LEITNER_DAYS = [0, 1, 3, 7, 16, 35]; // Abstand je Box (1–5)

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
const STORE_KEY = 'ausbildung-v1';
function blank() {
    return {
        version: 1,
        settings: { start: '2025-08-01', end: '2028-07-31' },
        topics: [...DEFAULT_TOPICS],
        cards: [],
        reports: [],
        events: [],
        glossary: [],
    };
}
function normalize(d) {
    const b = blank();
    if (!d || typeof d !== 'object') return b;
    const arr = v => (Array.isArray(v) ? v.filter(x => x && typeof x === 'object') : []);
    return {
        version: 1,
        settings: { ...b.settings, ...(d.settings || {}) },
        topics: Array.isArray(d.topics) && d.topics.length ? d.topics.filter(t => typeof t === 'string').slice(0, 30) : b.topics,
        cards: arr(d.cards),
        reports: arr(d.reports),
        events: arr(d.events),
        glossary: arr(d.glossary),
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
    catch (e) { showToast('Speicher voll. Bitte ein Backup speichern und alte Einträge löschen.'); }
    renderStats();
}

// ===== Hilfsfunktionen =====
function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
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
    return new Date(iso + 'T12:00:00').toLocaleDateString('de-DE', opts);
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

async function ai(payload) {
    const res = await fetch('/api/ausbildung', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
    });
    let json = {};
    try { json = await res.json(); } catch (e) { /* abaikan */ }
    if (!res.ok || json.error) throw new Error(json.error || 'Die KI ist gerade nicht erreichbar.');
    return json;
}

// ===== Übersicht =====
function renderStats() {
    const t = today();
    document.getElementById('stat-due').textContent = data.cards.filter(c => c.due <= t).length;

    const now = new Date();
    const monday = new Date(now);
    monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
    const weekStart = isoDate(monday);
    const weekEnd = addDays(weekStart, 6);
    document.getElementById('stat-reports').textContent = data.reports.filter(r => r.date >= weekStart && r.date <= weekEnd).length;

    const open = data.events.filter(e => !e.done);
    document.getElementById('stat-open').textContent = open.length;
    const next = open.filter(e => e.date >= t).sort((a, b) => a.date.localeCompare(b.date))[0];
    document.getElementById('stat-next').textContent = next
        ? `${formatDate(next.date, { day: '2-digit', month: 'short' })} · ${next.title}`
        : 'Nichts geplant';

    const { start, end } = data.settings;
    const total = Math.max(1, daysBetween(start, end));
    const done = Math.min(total, Math.max(0, daysBetween(start, t)));
    const pct = Math.round((done / total) * 100);
    const years = Math.max(1, Math.round(total / 365));
    const year = Math.min(years, Math.floor(done / 365) + 1);
    document.getElementById('progress-bar').style.width = pct + '%';
    document.getElementById('progress-text').textContent = t < start
        ? `Beginn am ${formatDate(start)}`
        : t > end
            ? `Geschafft! Ende am ${formatDate(end)} 🎉`
            : `Jahr ${year} von ${years} · ${pct} % · noch ${total - done} Tage bis ${formatDate(end)}`;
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
        showToast('Das Ende muss nach dem Beginn liegen.');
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
    a.download = `ausbildungsraum-backup-${today()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    showToast('Backup gespeichert.');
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
        if (!confirm('Backup laden? Die aktuellen Einträge in diesem Browser werden ersetzt.')) return;
        data = normalize(parsed);
        save();
        renderAll();
        showToast('Backup geladen.');
    } catch (e) {
        showToast('Diese Datei ist kein gültiges Backup.');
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
    const t = today();
    data.topics.forEach(topic => {
        const btn = el('button', 'topic' + (topic === currentTopic ? ' active' : ''));
        btn.type = 'button';
        btn.appendChild(el('span', '', topic));
        const due = data.cards.filter(c => c.topic === topic && c.due <= t).length;
        if (due) btn.appendChild(el('span', 'badge', String(due)));
        btn.setAttribute('aria-pressed', topic === currentTopic ? 'true' : 'false');
        btn.addEventListener('click', () => { currentTopic = topic; renderLearn(); });
        topicsBox.appendChild(btn);
    });
    const add = el('button', 'topic topic-add');
    add.type = 'button';
    add.innerHTML = "<i class='bx bx-plus'></i> Thema";
    add.addEventListener('click', () => {
        const name = (prompt('Name des neuen Themas (z. B. ein Lernfeld):') || '').trim().slice(0, 60);
        if (!name) return;
        if (!data.topics.includes(name)) data.topics.push(name);
        currentTopic = name;
        save();
        renderLearn();
    });
    topicsBox.appendChild(add);
}

function buildQueue() {
    const t = today();
    queue = data.cards
        .filter(c => c.topic === currentTopic && c.due <= t)
        .sort((a, b) => a.box - b.box || a.due.localeCompare(b.due));
}

function showCard(animate) {
    const card = queue[0];
    const total = data.cards.filter(c => c.topic === currentTopic).length;
    document.getElementById('deck-info').textContent = `${queue.length} fällig · ${total} Karten`;
    if (!card) {
        flashBox.hidden = true;
        flashEmpty.hidden = false;
        document.getElementById('flash-empty-text').textContent = total
            ? 'Alles wiederholt! Die nächsten Karten sind später wieder fällig.'
            : 'Noch keine Karten in diesem Thema. Füge welche hinzu oder lass die KI welche erstellen.';
        return;
    }
    flashBox.hidden = false;
    flashEmpty.hidden = true;
    flashSide.textContent = showingBack ? `Antwort · Box ${card.box}` : `Frage · Box ${card.box}`;
    flashText.textContent = showingBack ? card.back : card.front;
    flashHint.textContent = showingBack ? 'Wusstest du es?' : 'Tippen zum Umdrehen';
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
        li.appendChild(el('span', 'box-pill', `Box ${card.box} · ${card.due <= today() ? 'fällig' : formatDate(card.due, { day: '2-digit', month: '2-digit' })}`));
        const del = el('button', 'icon-btn');
        del.type = 'button';
        del.setAttribute('aria-label', 'Karte löschen');
        del.innerHTML = "<i class='bx bx-trash'></i>";
        del.addEventListener('click', () => {
            if (!confirm('Diese Karte löschen?')) return;
            data.cards = data.cards.filter(c => c.id !== card.id);
            save();
            renderLearn();
        });
        li.appendChild(del);
        list.appendChild(li);
    });
    if (currentTopic !== DEFAULT_TOPICS[0]) {
        const li = el('li');
        const btn = el('button', 'link-btn');
        btn.type = 'button';
        btn.innerHTML = "<i class='bx bx-trash'></i> Thema mit allen Karten entfernen";
        btn.addEventListener('click', () => {
            if (!confirm(`Thema „${currentTopic}“ und ${cards.length} Karten löschen?`)) return;
            data.cards = data.cards.filter(c => c.topic !== currentTopic);
            data.topics = data.topics.filter(t => t !== currentTopic);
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
    showToast('Karte gespeichert.');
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
    setStatus(aiStatus, mode === 'quiz' ? 'Die KI erstellt dein Quiz …' : 'Die KI erstellt Lernkarten …', 'busy');
    try {
        const topic = currentTopic === 'Allgemein' ? 'Heilerziehungspflege allgemein' : currentTopic;
        const res = await ai({ action: mode, topic, notes: aiForm.notes.value, count: Number(aiForm.count.value) });
        if (mode === 'quiz') {
            if (!res.questions?.length) throw new Error('Keine Fragen erhalten. Bitte erneut versuchen.');
            setStatus(aiStatus, '');
            renderQuiz(res.questions);
        } else {
            if (!res.cards?.length) throw new Error('Keine Karten erhalten. Bitte erneut versuchen.');
            res.cards.forEach(c => data.cards.push(newCard(currentTopic, c.front, c.back)));
            save();
            renderLearn();
            setStatus(aiStatus, `${res.cards.length === 1 ? '1 neue Karte' : res.cards.length + ' neue Karten'} in „${currentTopic}“ gespeichert.`, 'success');
        }
    } catch (err) {
        setStatus(aiStatus, err.message, 'error');
    } finally {
        buttons.forEach(b => (b.disabled = false));
    }
});

const quizBox = document.getElementById('quiz');
function renderQuiz(questions) {
    lastQuiz = { topic: currentTopic, questions, answers: [] };
    document.getElementById('quiz-topic').textContent = currentTopic;
    const list = document.getElementById('quiz-list');
    list.textContent = '';
    const score = document.getElementById('quiz-score');
    const updateScore = () => {
        const answered = lastQuiz.answers.filter(a => a !== undefined).length;
        const right = lastQuiz.answers.filter((a, i) => a === questions[i].correct).length;
        score.textContent = `${right} / ${answered} richtig` + (answered === questions.length ? (right === questions.length ? ' 🎉' : '') : '');
    };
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
                li.appendChild(el('p', 'quiz-expl', (oi === q.correct ? '✅ Richtig! ' : '❌ Leider falsch. ') + q.explanation));
                updateScore();
            });
            opts.appendChild(b);
            return b;
        });
        li.appendChild(opts);
        list.appendChild(li);
    });
    updateScore();
    quizBox.hidden = false;
    quizBox.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
}
document.getElementById('quiz-close').addEventListener('click', () => { quizBox.hidden = true; });
document.getElementById('quiz-to-cards').addEventListener('click', () => {
    if (!lastQuiz) return;
    const wrong = lastQuiz.questions.filter((q, i) => lastQuiz.answers[i] !== undefined && lastQuiz.answers[i] !== q.correct);
    if (!wrong.length) return showToast('Keine falschen Antworten. Super! 🎉');
    if (!data.topics.includes(lastQuiz.topic)) data.topics.push(lastQuiz.topic);
    wrong.forEach(q => data.cards.push(newCard(lastQuiz.topic, q.question, `${q.options[q.correct]}\n\n${q.explanation}`)));
    save();
    renderLearn();
    showToast(wrong.length === 1 ? '1 Karte gespeichert.' : `${wrong.length} Karten gespeichert.`);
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
    const n = reportForm.text.value.length;
    reportCount.textContent = `${n} Zeichen`;
}
reportForm.text.addEventListener('input', updateCount);
document.getElementById('report-new').addEventListener('click', resetReportForm);

reportForm.addEventListener('submit', e => {
    e.preventDefault();
    const f = reportForm;
    const entry = {
        id: f.id.value || uid(),
        date: f.date.value || today(),
        kind: KIND_LABELS[f.kind.value] ? f.kind.value : 'tagesbericht',
        place: f.place.value,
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
    setStatus(reportStatus, 'Gespeichert ✓', 'success');
});

document.getElementById('report-ai').addEventListener('click', async e => {
    const btn = e.currentTarget;
    const text = reportForm.text.value.trim();
    if (text.length < 30) return setStatus(reportStatus, 'Bitte schreibe zuerst etwas mehr Text.', 'error');
    if (!reportForm.noClientData.checked) {
        return setStatus(reportStatus, 'Bitte bestätige zuerst, dass keine Namen oder Daten von Klient*innen enthalten sind.', 'error');
    }
    btn.disabled = true;
    setStatus(reportStatus, 'Die KI liest deinen Text …', 'busy');
    try {
        const res = await ai({ action: 'bericht', text, kind: reportForm.kind.value, noClientData: true });
        lastImproved = res.improved || '';
        document.getElementById('report-improved').textContent = lastImproved;
        const fill = (id, items) => {
            const ul = document.getElementById(id);
            ul.textContent = '';
            (items || []).forEach(t => ul.appendChild(el('li', '', t)));
        };
        fill('report-feedback', res.feedback);
        fill('report-questions', res.reflectionQuestions);
        reportResult.hidden = false;
        setStatus(reportStatus, '');
        reportResult.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'nearest' });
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
    setStatus(reportStatus, 'Vorschlag übernommen. Platzhalter in [eckigen Klammern] ergänzen und dann speichern.', 'success');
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
        meta.appendChild(el('span', 'kind-pill', KIND_LABELS[r.kind] || 'Bericht'));
        meta.appendChild(document.createTextNode(`${formatDate(r.date)} · ${r.place || ''}`));
        body.appendChild(meta);
        body.appendChild(el('strong', '', r.title || 'Ohne Titel'));
        body.appendChild(el('p', '', r.text));
        li.appendChild(body);
        const del = el('button', 'icon-btn');
        del.type = 'button';
        del.setAttribute('aria-label', 'Eintrag löschen');
        del.innerHTML = "<i class='bx bx-trash'></i>";
        del.addEventListener('click', ev => {
            ev.stopPropagation();
            if (!confirm('Diesen Eintrag löschen?')) return;
            data.reports = data.reports.filter(x => x.id !== r.id);
            save();
            if (reportForm.id.value === r.id) resetReportForm();
            else renderReports();
        });
        li.appendChild(del);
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
            reportForm.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
        };
        li.addEventListener('click', open);
        li.addEventListener('keydown', ev => { if (ev.key === 'Enter') open(); });
        list.appendChild(li);
    });
}

document.getElementById('report-print').addEventListener('click', () => {
    if (!data.reports.length) return showToast('Noch keine Einträge zum Drucken.');
    document.querySelector('.print-only')?.remove();
    const wrap = el('div', 'print-only');
    wrap.appendChild(el('h1', '', 'Berichtsheft · Heilerziehungspflege'));
    [...data.reports].sort((a, b) => a.date.localeCompare(b.date)).forEach(r => {
        const art = el('article');
        art.appendChild(el('h2', '', `${formatDate(r.date)} · ${KIND_LABELS[r.kind] || 'Bericht'} (${r.place || ''})${r.title ? ' · ' + r.title : ''}`));
        art.appendChild(el('p', '', r.text));
        wrap.appendChild(art);
    });
    document.body.appendChild(wrap);
    window.print();
});

// ===== Termine & Aufgaben =====
let eventFilter = 'open';
const eventForm = document.getElementById('event-form');
eventForm.date.value = today();
eventForm.addEventListener('submit', e => {
    e.preventDefault();
    const title = eventForm.title.value.trim();
    if (!title) return;
    data.events.push({ id: uid(), date: eventForm.date.value || today(), type: EVENT_TYPES[eventForm.type.value] ? eventForm.type.value : 'sonstiges', title, done: false });
    save();
    eventForm.title.value = '';
    renderEvents();
    showToast('Termin gespeichert.');
});
document.querySelectorAll('#event-filters .filter').forEach(btn => btn.addEventListener('click', () => {
    eventFilter = btn.dataset.filter;
    document.querySelectorAll('#event-filters .filter').forEach(b => b.classList.toggle('active', b === btn));
    renderEvents();
}));

function relative(date) {
    const d = daysBetween(today(), date);
    if (d === 0) return 'heute';
    if (d === 1) return 'morgen';
    if (d === -1) return 'überfällig seit gestern';
    if (d < 0) return `überfällig seit ${-d} Tagen`;
    return `in ${d} Tagen`;
}
function renderEvents() {
    const list = document.getElementById('event-list');
    list.textContent = '';
    const t = today();
    const items = data.events
        .filter(e => (eventFilter === 'all' ? true : eventFilter === 'done' ? e.done : !e.done))
        .sort((a, b) => (eventFilter === 'done' ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date)));
    document.getElementById('event-empty').hidden = items.length > 0;
    items.forEach(ev => {
        const overdue = !ev.done && ev.date < t;
        const soon = !ev.done && !overdue && daysBetween(t, ev.date) <= 3;
        const li = el('li', 'event' + (ev.done ? ' done' : '') + (overdue ? ' overdue' : '') + (soon ? ' soon' : ''));
        const check = el('input');
        check.type = 'checkbox';
        check.checked = !!ev.done;
        check.setAttribute('aria-label', 'Erledigt');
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
        body.appendChild(el('small', '', `${EVENT_TYPES[ev.type] || '📌'} · ${ev.done ? 'erledigt' : relative(ev.date)}`));
        li.appendChild(body);
        const del = el('button', 'icon-btn');
        del.type = 'button';
        del.setAttribute('aria-label', 'Termin löschen');
        del.innerHTML = "<i class='bx bx-trash'></i>";
        del.addEventListener('click', () => {
            data.events = data.events.filter(x => x.id !== ev.id);
            save();
            renderEvents();
        });
        li.appendChild(del);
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
            const del = el('button', 'icon-btn');
            del.type = 'button';
            del.setAttribute('aria-label', 'Begriff löschen');
            del.innerHTML = "<i class='bx bx-trash'></i>";
            del.addEventListener('click', () => {
                data.glossary = data.glossary.filter(x => x.id !== g.id);
                save();
                renderGlossary();
            });
            head.appendChild(del);
        }
        card.appendChild(head);
        card.appendChild(el('p', '', g.definition));
        if (g.example) card.appendChild(el('p', 'ex', 'Beispiel: ' + g.example));
        if (g.indonesian) {
            const id = el('p', 'id');
            id.appendChild(el('b', '', '🇮🇩 '));
            id.appendChild(document.createTextNode(g.indonesian));
            card.appendChild(id);
        }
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
        toCard.innerHTML = "<i class='bx bx-layer-plus'></i> Als Lernkarte";
        toCard.addEventListener('click', () => {
            const topic = data.topics.includes('Fachbegriffe') ? 'Fachbegriffe' : (data.topics.push('Fachbegriffe'), 'Fachbegriffe');
            data.cards.push(newCard(topic, `Was bedeutet „${g.term}“?`, g.definition));
            save();
            renderLearn();
            showToast('Lernkarte im Thema „Fachbegriffe“ gespeichert.');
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
    if (term.length < 2) return setStatus(glossarStatus, 'Bitte einen Begriff eingeben.', 'error');
    const exists = [...data.glossary, ...GLOSSAR_BASE].find(g => plain(g.term) === plain(term));
    if (exists) {
        renderGlossary();
        return setStatus(glossarStatus, 'Dieser Begriff ist schon im Glossar.', 'success');
    }
    const btn = glossarForm.querySelector('button');
    btn.disabled = true;
    setStatus(glossarStatus, 'Die KI erklärt den Begriff …', 'busy');
    try {
        const res = await ai({ action: 'begriff', term });
        data.glossary.unshift({ id: uid(), term: res.term, definition: res.definition, example: res.example, indonesian: res.indonesian, related: res.related || [] });
        data.glossary = data.glossary.slice(0, 200);
        save();
        glossarForm.q.value = '';
        renderGlossary();
        setStatus(glossarStatus, `„${res.term}“ wurde in dein Glossar aufgenommen. Bitte mit deinen Unterlagen vergleichen.`, 'success');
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

// ===== Start =====
function renderAll() {
    renderStats();
    renderLearn();
    resetReportForm();
    renderEvents();
    renderGlossary();
}
data = loadData();
renderAll();
