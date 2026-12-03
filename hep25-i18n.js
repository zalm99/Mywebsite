// Terjemahan halaman HEP25 (Deutsch / Bahasa Indonesia).
// Teks di sini milik website sendiri, jadi boleh dirender dengan innerHTML.
// Konten belajar (Lernkarten, Bericht) tetap berbahasa Jerman karena ujiannya berbahasa Jerman.
const HEP25_TR = {
    'meta.title': { de: 'HEP25 · Lernraum Heilerziehungspflege', id: 'HEP25 · Ruang Belajar Heilerziehungspflege' },
    'theme.toggle': { de: 'Dunkelmodus umschalten', id: 'Ganti mode gelap' },
    'nav.lernen': { de: 'Lernen', id: 'Belajar' },
    'nav.bericht': { de: 'Berichtsheft', id: 'Berichtsheft' },
    'nav.podcast': { de: 'Podcast', id: 'Podcast' },
    'nav.termine': { de: 'Termine', id: 'Jadwal' },
    'nav.glossar': { de: 'Glossar', id: 'Glosarium' },

    'hero.eyebrow': { de: 'Heilerziehungspflege · Lernen · Berichte · Podcast', id: 'Heilerziehungspflege · Belajar · Laporan · Podcast' },
    'hero.text': {
        de: 'Lernraum für die Ausbildung zur Heilerziehungspflege, offen für alle Mitschüler*innen. Deine Einträge bleiben <strong>nur in diesem Browser</strong>. Mit einem Backup nimmst du sie auf ein anderes Gerät mit.',
        id: 'Ruang belajar untuk Ausbildung Heilerziehungspflege, terbuka untuk semua teman sekelas. Semua isianmu tersimpan <strong>hanya di browser ini</strong>. Dengan backup kamu bisa memindahkannya ke perangkat lain.',
    },
    'hero.learn': { de: 'Jetzt lernen', id: 'Mulai belajar' },
    'hero.backupSave': { de: 'Backup speichern', id: 'Simpan backup' },
    'hero.backupLoad': { de: 'Backup laden', id: 'Muat backup' },

    'dash.progress': { de: 'Ausbildungsfortschritt', id: 'Progres Ausbildung' },
    'dash.period': { de: 'Zeitraum', id: 'Periode' },
    'dash.due': { de: 'Lernkarten fällig', id: 'kartu perlu diulang' },
    'dash.reports': { de: 'Berichte diese Woche', id: 'laporan minggu ini' },
    'dash.open': { de: 'offene Termine &amp; Aufgaben', id: 'jadwal &amp; tugas terbuka' },
    'dash.next': { de: 'Als Nächstes', id: 'Berikutnya' },
    'dash.nothing': { de: 'Nichts geplant', id: 'Belum ada rencana' },
    'dash.before': { de: 'Beginn am {date}', id: 'Mulai pada {date}' },
    'dash.after': { de: 'Geschafft! Ende am {date} 🎉', id: 'Selesai! Berakhir pada {date} 🎉' },
    'dash.running': { de: 'Jahr {year} von {years} · {pct} % · noch {days} Tage bis {date}', id: 'Tahun {year} dari {years} · {pct} % · {days} hari lagi sampai {date}' },

    'learn.title': { de: 'Lern<span>karten</span> &amp; Quiz', id: 'Kartu <span>Belajar</span> &amp; Kuis' },
    'learn.lead': { de: 'Wiederhole mit Karteikarten nach dem Leitner-System oder lass dir von der KI ein Übungsquiz erstellen.', id: 'Ulangi materi dengan kartu belajar (sistem Leitner) atau minta AI membuat kuis latihan. Isi kartu tetap berbahasa Jerman, karena ujiannya juga berbahasa Jerman.' },
    'learn.review': { de: '🗂️ Wiederholen', id: '🗂️ Mengulang' },
    'learn.again': { de: 'Nochmal', id: 'Ulangi' },
    'learn.known': { de: 'Gewusst', id: 'Sudah tahu' },
    'learn.manage': { de: 'Alle Karten dieses Themas verwalten', id: 'Kelola semua kartu di tema ini' },
    'learn.add': { de: '➕ Karten hinzufügen', id: '➕ Tambah kartu' },
    'learn.front': { de: 'Vorderseite (Frage / Begriff)', id: 'Depan (pertanyaan / istilah)' },
    'learn.frontPh': { de: 'z. B. Was bedeutet Teilhabe nach der ICF?', id: 'mis. Was bedeutet Teilhabe nach der ICF?' },
    'learn.back': { de: 'Rückseite (Antwort)', id: 'Belakang (jawaban)' },
    'learn.backPh': { de: 'Kurze Antwort', id: 'Jawaban singkat' },
    'learn.saveCard': { de: 'Karte speichern', id: 'Simpan kartu' },
    'learn.ai': { de: '✨ Mit KI erstellen', id: '✨ Buat dengan AI' },
    'learn.notes': { de: 'Notizen aus dem Unterricht (optional)', id: 'Catatan dari kelas (opsional)' },
    'learn.notesPh': { de: 'Füge hier deine Mitschrift ein. Ohne Notizen nutzt die KI das gewählte Thema.', id: 'Tempel catatanmu di sini. Tanpa catatan, AI memakai tema yang dipilih.' },
    'learn.count': { de: 'Anzahl', id: 'Jumlah' },
    'learn.aiCards': { de: 'Lernkarten', id: 'Kartu belajar' },
    'learn.aiQuiz': { de: 'Quiz starten', id: 'Mulai kuis' },
    'learn.newTopic': { de: 'Thema', id: 'Tema' },
    'learn.newTopicPrompt': { de: 'Name des neuen Themas (z. B. ein Lernfeld):', id: 'Nama tema baru (mis. sebuah Lernfeld):' },
    'learn.question': { de: 'Frage', id: 'Pertanyaan' },
    'learn.answer': { de: 'Antwort', id: 'Jawaban' },
    'learn.tapFlip': { de: 'Tippen zum Umdrehen', id: 'Ketuk untuk membalik' },
    'learn.didYouKnow': { de: 'Wusstest du es?', id: 'Apakah kamu tahu jawabannya?' },
    'learn.deckInfo': { de: '{due} fällig · {total} Karten', id: '{due} perlu diulang · {total} kartu' },
    'learn.allDone': { de: 'Alles wiederholt! Die nächsten Karten sind später wieder fällig.', id: 'Semua sudah diulang! Kartu berikutnya muncul lagi nanti.' },
    'learn.noCards': { de: 'Noch keine Karten in diesem Thema. Füge welche hinzu oder lass die KI welche erstellen.', id: 'Belum ada kartu di tema ini. Tambahkan sendiri atau minta AI membuatnya.' },
    'learn.dueShort': { de: 'fällig', id: 'diulang' },
    'learn.deleteCard': { de: 'Diese Karte löschen?', id: 'Hapus kartu ini?' },
    'learn.deleteTopic': { de: 'Thema mit allen Karten entfernen', id: 'Hapus tema beserta semua kartunya' },
    'learn.deleteTopicConfirm': { de: 'Thema „{topic}“ und {n} Karten löschen?', id: 'Hapus tema „{topic}“ dan {n} kartu?' },
    'learn.saved': { de: 'Karte gespeichert.', id: 'Kartu disimpan.' },
    'learn.busyQuiz': { de: 'Die KI erstellt dein Quiz …', id: 'AI sedang membuat kuismu …' },
    'learn.busyCards': { de: 'Die KI erstellt Lernkarten …', id: 'AI sedang membuat kartu belajar …' },
    'learn.noQuestions': { de: 'Keine Fragen erhalten. Bitte erneut versuchen.', id: 'Tidak ada soal. Silakan coba lagi.' },
    'learn.noCardsAi': { de: 'Keine Karten erhalten. Bitte erneut versuchen.', id: 'Tidak ada kartu. Silakan coba lagi.' },
    'learn.cardsCreated': { de: '{n} neue Karte(n) in „{topic}“ gespeichert.', id: '{n} kartu baru disimpan di „{topic}“.' },

    'quiz.title': { de: '📝 Quiz:', id: '📝 Kuis:' },
    'quiz.toCards': { de: 'Falsche Fragen als Karten speichern', id: 'Simpan soal yang salah sebagai kartu' },
    'quiz.score': { de: '{right} / {answered} richtig', id: '{right} / {answered} benar' },
    'quiz.right': { de: '✅ Richtig! ', id: '✅ Benar! ' },
    'quiz.wrong': { de: '❌ Leider falsch. ', id: '❌ Sayang, salah. ' },
    'quiz.noWrong': { de: 'Keine falschen Antworten. Super! 🎉', id: 'Tidak ada jawaban salah. Hebat! 🎉' },
    'quiz.savedCards': { de: '{n} Karte(n) gespeichert.', id: '{n} kartu disimpan.' },

    'report.title': { de: 'Berichts<span>heft</span>', id: 'Berichts<span>heft</span>' },
    'report.lead': { de: 'Tages- und Wochenberichte, Reflexionen und Beobachtungen schreiben. Die KI hilft beim Formulieren auf Deutsch.', id: 'Tulis laporan harian dan mingguan, refleksi, dan observasi dalam bahasa Jerman. AI membantu merapikan bahasanya dan memberi masukan dalam bahasa Indonesia.' },
    'report.kind': { de: 'Art', id: 'Jenis' },
    'report.place': { de: 'Lernort', id: 'Tempat belajar' },
    'report.titleLabel': { de: 'Titel', id: 'Judul' },
    'report.titlePh': { de: 'z. B. Begleitung beim Einkaufen', id: 'mis. Begleitung beim Einkaufen' },
    'report.text': { de: 'Text (auf Deutsch)', id: 'Teks (dalam bahasa Jerman)' },
    'report.textPh': { de: 'Was habe ich gemacht? Was habe ich beobachtet? Was habe ich gelernt? Personen nur mit Kürzel (z. B. Klient:in A).', id: 'Apa yang saya kerjakan, amati, dan pelajari? Tulis orang hanya dengan kode (mis. Klient:in A).' },
    'report.consent': { de: 'Mein Text enthält <strong>keine Namen oder persönlichen Daten von Klient*innen</strong> (nur Kürzel). Pflicht für die KI-Hilfe.', id: 'Teksku <strong>tidak berisi nama atau data pribadi klien</strong> (hanya kode). Wajib dicentang untuk bantuan AI.' },
    'report.ai': { de: 'KI: überarbeiten', id: 'AI: rapikan' },
    'report.new': { de: 'Neu', id: 'Baru' },
    'report.suggestion': { de: '✨ Vorschlag der KI', id: '✨ Usulan AI' },
    'report.apply': { de: 'Vorschlag übernehmen', id: 'Pakai usulan ini' },
    'report.hints': { de: 'Hinweise', id: 'Masukan' },
    'report.think': { de: 'Zum Weiterdenken', id: 'Bahan refleksi' },
    'report.mine': { de: '📚 Meine Einträge', id: '📚 Catatanku' },
    'report.empty': { de: 'Noch keine Einträge.', id: 'Belum ada catatan.' },
    'report.chars': { de: '{n} Zeichen', id: '{n} karakter' },
    'report.saved': { de: 'Gespeichert ✓', id: 'Tersimpan ✓' },
    'report.more': { de: 'Bitte schreibe zuerst etwas mehr Text.', id: 'Tulis teks yang sedikit lebih panjang dulu.' },
    'report.needConsent': { de: 'Bitte bestätige zuerst, dass keine Namen oder Daten von Klient*innen enthalten sind.', id: 'Centang dulu bahwa tidak ada nama atau data klien di dalam teks.' },
    'report.busy': { de: 'Die KI liest deinen Text …', id: 'AI sedang membaca teksmu …' },
    'report.applied': { de: 'Vorschlag übernommen. Platzhalter in [eckigen Klammern] ergänzen und dann speichern.', id: 'Usulan dipakai. Lengkapi bagian dalam [kurung siku], lalu simpan.' },
    'report.untitled': { de: 'Ohne Titel', id: 'Tanpa judul' },
    'report.delete': { de: 'Diesen Eintrag löschen?', id: 'Hapus catatan ini?' },
    'report.nothingToPrint': { de: 'Noch keine Einträge zum Drucken.', id: 'Belum ada catatan untuk dicetak.' },
    'kind.tagesbericht': { de: 'Tagesbericht', id: 'Laporan harian' },
    'kind.wochenbericht': { de: 'Wochenbericht', id: 'Laporan mingguan' },
    'kind.reflexion': { de: 'Reflexion', id: 'Refleksi' },
    'kind.beobachtung': { de: 'Beobachtung', id: 'Observasi' },
    'place.Praxis': { de: 'Praxis', id: 'Praktik' },
    'place.Schule': { de: 'Schule', id: 'Sekolah' },

    'pod.title': { de: 'Lern-<span>Podcast</span>', id: 'Podcast <span>Belajar</span>' },
    'pod.lead': { de: 'Die KI schreibt aus einem Thema oder deinen Notizen eine Podcast-Folge mit zwei Stimmen. Anhören direkt im Browser, zum Beispiel unterwegs, oder als Skript für eure eigene Aufnahme nutzen.', id: 'AI menulis satu episode podcast dengan dua suara dari sebuah tema atau catatanmu. Dengarkan langsung di browser, misalnya di perjalanan, atau pakai naskahnya untuk rekaman kalian sendiri.' },
    'pod.new': { de: '🎙️ Neue Folge', id: '🎙️ Episode baru' },
    'pod.topic': { de: 'Thema', id: 'Tema' },
    'pod.topicPh': { de: 'z. B. Das Bundesteilhabegesetz einfach erklärt', id: 'mis. Bundesteilhabegesetz dijelaskan dengan mudah' },
    'pod.notesPh': { de: 'Mitschrift oder Stichpunkte einfügen. Die Folge stützt sich dann darauf.', id: 'Tempel catatan atau poin-poin. Episode akan berdasarkan isinya.' },
    'pod.length': { de: 'Länge', id: 'Durasi' },
    'pod.lang': { de: 'Sprache der Folge', id: 'Bahasa episode' },
    'pod.langDe': { de: 'Deutsch', id: 'Jerman' },
    'pod.langMix': { de: 'Deutsch + Indonesisch', id: 'Jerman + Indonesia' },
    'pod.langId': { de: 'Indonesisch', id: 'Indonesia' },
    'pod.style': { de: 'Stil', id: 'Gaya' },
    'pod.styleLoose': { de: 'Locker erklärt', id: 'Santai' },
    'pod.styleExam': { de: 'Prüfungsvorbereitung', id: 'Persiapan ujian' },
    'pod.stylePraxis': { de: 'Fallbeispiel aus der Praxis', id: 'Contoh kasus praktik' },
    'pod.host1': { de: 'Stimme 1', id: 'Suara 1' },
    'pod.host2': { de: 'Stimme 2', id: 'Suara 2' },
    'pod.create': { de: 'Folge erstellen', id: 'Buat episode' },
    'pod.episodes': { de: '📻 Meine Folgen', id: '📻 Episodeku' },
    'pod.empty': { de: 'Noch keine Folgen.', id: 'Belum ada episode.' },
    'pod.play': { de: 'Abspielen', id: 'Putar' },
    'pod.pause': { de: 'Pause', id: 'Jeda' },
    'pod.resume': { de: 'Weiter', id: 'Lanjut' },
    'pod.stop': { de: 'Stopp', id: 'Stop' },
    'pod.speed': { de: 'Tempo', id: 'Kecepatan' },
    'pod.copy': { de: 'Skript kopieren', id: 'Salin naskah' },
    'pod.copied': { de: 'Skript kopiert!', id: 'Naskah disalin!' },
    'pod.busy': { de: 'Die KI schreibt deine Folge. Das dauert etwa 1 Minute …', id: 'AI sedang menulis episodemu. Kira-kira 1 menit …' },
    'pod.done': { de: 'Folge fertig! 🎧', id: 'Episode siap! 🎧' },
    'pod.delete': { de: 'Diese Folge löschen?', id: 'Hapus episode ini?' },
    'pod.meta': { de: '{date} · ca. {min} Min. · {lang}', id: '{date} · sekitar {min} menit · {lang}' },
    'pod.noVoice': { de: 'Dieser Browser kann nicht vorlesen. Du kannst das Skript aber lesen, kopieren oder selbst aufnehmen.', id: 'Browser ini tidak bisa membacakan teks. Naskahnya tetap bisa dibaca, disalin, atau direkam sendiri.' },
    'pod.voiceInfo': { de: 'Vorlesen mit den Stimmen deines Geräts. Tipp: Auf eine Zeile tippen, um dort zu starten.', id: 'Dibacakan dengan suara bawaan perangkatmu. Tips: ketuk satu baris untuk mulai dari sana.' },
    'pod.missingVoice': { de: 'Für {lang} ist auf diesem Gerät keine Stimme installiert. Es wird eine andere Stimme verwendet.', id: 'Perangkat ini tidak punya suara untuk {lang}. Suara lain akan dipakai.' },

    'ev.title': { de: 'Termine &amp; <span>Aufgaben</span>', id: 'Jadwal &amp; <span>Tugas</span>' },
    'ev.lead': { de: 'Schulblöcke, Praxiseinsätze, Abgaben und Prüfungen im Blick behalten.', id: 'Pantau blok sekolah, masa praktik, tenggat tugas, dan ujian.' },
    'ev.abgabe': { de: '📄 Abgabe', id: '📄 Pengumpulan' },
    'ev.pruefung': { de: '🎓 Prüfung', id: '🎓 Ujian' },
    'ev.schule': { de: '🏫 Schule', id: '🏫 Sekolah' },
    'ev.praxis': { de: '🤝 Praxis', id: '🤝 Praktik' },
    'ev.sonstiges': { de: '📌 Sonstiges', id: '📌 Lainnya' },
    'ev.what': { de: 'Was?', id: 'Apa?' },
    'ev.whatPh': { de: 'z. B. Praxisbericht abgeben', id: 'mis. kumpulkan Praxisbericht' },
    'ev.add': { de: 'Hinzufügen', id: 'Tambah' },
    'ev.fOpen': { de: 'Offen', id: 'Terbuka' },
    'ev.fDone': { de: 'Erledigt', id: 'Selesai' },
    'ev.fAll': { de: 'Alle', id: 'Semua' },
    'ev.empty': { de: 'Keine Einträge.', id: 'Tidak ada isian.' },
    'ev.saved': { de: 'Termin gespeichert.', id: 'Jadwal disimpan.' },
    'ev.done': { de: 'erledigt', id: 'selesai' },
    'ev.today': { de: 'heute', id: 'hari ini' },
    'ev.tomorrow': { de: 'morgen', id: 'besok' },
    'ev.yesterday': { de: 'überfällig seit gestern', id: 'lewat tenggat sejak kemarin' },
    'ev.overdue': { de: 'überfällig seit {n} Tagen', id: 'lewat tenggat {n} hari' },
    'ev.inDays': { de: 'in {n} Tagen', id: '{n} hari lagi' },

    'gl.title': { de: 'Fach<span>begriffe</span>', id: 'Istilah <span>Fachlich</span>' },
    'gl.lead': { de: 'Wichtige Begriffe der Heilerziehungspflege, kurz erklärt, mit Übersetzung ins Indonesische. Fehlt ein Begriff? Die KI erklärt ihn dir.', id: 'Istilah penting Heilerziehungspflege dengan penjelasan singkat dalam bahasa Jerman dan terjemahan Indonesia. Istilahnya belum ada? AI akan menjelaskannya.' },
    'gl.search': { de: 'Begriff suchen', id: 'Cari istilah' },
    'gl.searchPh': { de: 'Begriff suchen oder neu erklären lassen …', id: 'Cari istilah atau minta penjelasan baru …' },
    'gl.ai': { de: 'KI erklären lassen', id: 'Minta AI menjelaskan' },
    'gl.empty': { de: 'Kein Treffer. Drücke „KI erklären lassen“.', id: 'Tidak ditemukan. Tekan „Minta AI menjelaskan“.' },
    'gl.example': { de: 'Beispiel: ', id: 'Contoh: ' },
    'gl.toCard': { de: 'Als Lernkarte', id: 'Jadikan kartu' },
    'gl.cardSaved': { de: 'Lernkarte im Thema „Fachbegriffe“ gespeichert.', id: 'Kartu disimpan di tema „Fachbegriffe“.' },
    'gl.enterTerm': { de: 'Bitte einen Begriff eingeben.', id: 'Masukkan sebuah istilah.' },
    'gl.exists': { de: 'Dieser Begriff ist schon im Glossar.', id: 'Istilah ini sudah ada di glosarium.' },
    'gl.busy': { de: 'Die KI erklärt den Begriff …', id: 'AI sedang menjelaskan istilahnya …' },
    'gl.added': { de: '„{term}“ wurde in dein Glossar aufgenommen. Bitte mit deinen Unterlagen vergleichen.', id: '„{term}“ ditambahkan ke glosariummu. Cocokkan dengan materi sekolahmu.' },

    'dates.title': { de: '📆 Ausbildungszeitraum', id: '📆 Periode Ausbildung' },
    'dates.start': { de: 'Beginn', id: 'Mulai' },
    'dates.end': { de: 'Ende', id: 'Selesai' },
    'dates.invalid': { de: 'Das Ende muss nach dem Beginn liegen.', id: 'Tanggal selesai harus setelah tanggal mulai.' },

    'backup.saved': { de: 'Backup gespeichert.', id: 'Backup disimpan.' },
    'backup.confirm': { de: 'Backup laden? Die aktuellen Einträge in diesem Browser werden ersetzt.', id: 'Muat backup? Isian di browser ini akan diganti.' },
    'backup.loaded': { de: 'Backup geladen.', id: 'Backup dimuat.' },
    'backup.invalid': { de: 'Diese Datei ist kein gültiges Backup.', id: 'File ini bukan backup yang valid.' },
    'storage.full': { de: 'Speicher voll. Bitte ein Backup speichern und alte Einträge löschen.', id: 'Penyimpanan penuh. Simpan backup lalu hapus isian lama.' },

    'common.date': { de: 'Datum', id: 'Tanggal' },
    'common.save': { de: 'Speichern', id: 'Simpan' },
    'common.print': { de: 'Drucken', id: 'Cetak' },
    'common.close': { de: 'Schließen', id: 'Tutup' },
    'common.delete': { de: 'Löschen', id: 'Hapus' },
    'common.aiDown': { de: 'Die KI ist gerade nicht erreichbar.', id: 'AI sedang tidak bisa dihubungi.' },
    'ai.note': { de: 'Der Text wird zur Verarbeitung an die KI (Anthropic) gesendet und nicht gespeichert. Keine Daten von Klient*innen eingeben. <a href="/datenschutz#hep25">Datenschutz</a>', id: 'Teks dikirim ke AI (Anthropic) untuk diproses dan tidak disimpan. Jangan masukkan data klien. <a href="/datenschutz#hep25">Datenschutz</a>' },
    'footer.note': { de: 'Alle Einträge bleiben in deinem Browser. Nur für KI-Funktionen wird der jeweilige Text an Anthropic gesendet und nicht gespeichert. KI-Antworten können Fehler enthalten: Bitte mit Unterrichtsunterlagen vergleichen.', id: 'Semua isian tetap di browsermu. Hanya untuk fitur AI, teksnya dikirim ke Anthropic dan tidak disimpan. Jawaban AI bisa keliru: cocokkan dengan materi sekolah.' },
};

const HEP25_LANGS = ['de', 'id'];
let hepLang = 'de';

// t('kunci', { n: 3 }) -> teks dengan {n} diganti
function t(key, vars) {
    const entry = HEP25_TR[key];
    let text = entry ? (entry[hepLang] || entry.de) : key;
    if (vars) for (const [k, v] of Object.entries(vars)) text = text.split('{' + k + '}').join(String(v));
    return text;
}

function detectHepLang() {
    try {
        const saved = localStorage.getItem('hep25-lang');
        if (HEP25_LANGS.includes(saved)) return saved;
        if (localStorage.getItem('lang') === 'id') return 'id'; // bahasa yang dipilih di halaman utama
    } catch (e) { /* abaikan */ }
    return (navigator.language || '').toLowerCase().startsWith('id') ? 'id' : 'de';
}

function applyHepLang(lang) {
    hepLang = HEP25_LANGS.includes(lang) ? lang : 'de';
    document.documentElement.lang = hepLang;
    document.title = t('meta.title');
    document.querySelectorAll('[data-i18n]').forEach(el => { el.innerHTML = t(el.dataset.i18n); });
    document.querySelectorAll('[data-i18n-placeholder]').forEach(el => { el.placeholder = t(el.dataset.i18nPlaceholder); });
    document.querySelectorAll('[data-i18n-aria]').forEach(el => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
    document.querySelectorAll('.lang-switch button').forEach(btn => {
        const active = btn.dataset.lang === hepLang;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-pressed', active);
    });
    try { localStorage.setItem('hep25-lang', hepLang); } catch (e) { /* abaikan */ }
    document.dispatchEvent(new CustomEvent('langchange', { detail: hepLang }));
}
