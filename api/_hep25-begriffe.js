// Bank istilah HEP25 untuk game (Bingo, Quiz-Duell, Tagesquiz cadangan).
// Pengetahuan umum Heilerziehungspflege, tanpa hubungan dengan orang sungguhan.
// File diawali "_" sehingga Vercel tidak menjadikannya endpoint.
// Aturan: definisi tidak boleh memuat istilahnya sendiri (dicek oleh tes kecil saat development).

export const KATEGORIEN = {
  teilhabe: "Teilhabe & Inklusion",
  recht: "Recht (SGB IX, BTHG)",
  kommunikation: "Kommunikation",
  pflege: "Pflege & Gesundheit",
  paedagogik: "Pädagogik & Psychologie",
};

const RAW = {
  teilhabe: [
    ["Teilhabe", "Nach der ICF das Einbezogensein in eine Lebenssituation, z. B. Arbeit, Wohnen oder Freizeit."],
    ["Inklusion", "Die Gesellschaft wird so gestaltet, dass alle Menschen von Anfang an selbstverständlich dazugehören."],
    ["Integration", "Menschen werden in ein bestehendes System hineingeholt, das sich selbst dabei kaum verändert."],
    ["Exklusion", "Menschen sind von gesellschaftlichen Bereichen ausgeschlossen."],
    ["Separation", "Menschen mit Behinderung leben, lernen oder arbeiten getrennt in Sondereinrichtungen."],
    ["Normalisierungsprinzip", "Ein Leben so normal wie möglich, mit üblichem Tages-, Wochen- und Jahresrhythmus (Bank-Mikkelsen, Nirje)."],
    ["Empowerment", "Selbstbefähigung: Menschen werden gestärkt, eigene Stärken zu nutzen und ihre Interessen selbst zu vertreten."],
    ["Selbstbestimmung", "Menschen entscheiden selbst über ihr Leben, ihren Alltag und ihre Unterstützung."],
    ["Barrierefreiheit", "Gebäude, Informationen und Angebote sind für alle ohne fremde Hilfe auffindbar, zugänglich und nutzbar."],
    ["Personenzentrierung", "Die Unterstützung richtet sich nach Wünschen, Zielen und Bedarf des einzelnen Menschen, nicht nach dem Angebot der Einrichtung."],
    ["Sozialraumorientierung", "Ressourcen des Wohnumfelds wie Nachbarschaft, Vereine und Geschäfte werden für Unterstützung und Teilhabe genutzt."],
    ["Partizipation", "Beteiligung: Menschen wirken bei Entscheidungen, die sie betreffen, aktiv mit."],
    ["Peer-Beratung", "Menschen mit Behinderung werden von Menschen beraten, die selbst eine Behinderung haben."],
    ["Persönliche Zukunftsplanung", "Methode, bei der ein Mensch mit einem Unterstützerkreis seine Wünsche und Ziele für das weitere Leben plant."],
    ["Stigmatisierung", "Menschen werden wegen eines Merkmals abgewertet und mit negativen Zuschreibungen versehen."],
    ["Ableismus", "Diskriminierung und Abwertung von Menschen aufgrund einer Behinderung."],
    ["Nachteilsausgleich", "Ausgleich behinderungsbedingter Nachteile, z. B. mehr Zeit in einer Prüfung."],
    ["Assistenz", "Unterstützung, bei der die Person selbst bestimmt, was, wann und wie etwas getan wird."],
  ],
  recht: [
    ["ICF", "Klassifikation der WHO, die Gesundheit bio-psycho-sozial beschreibt: Körperfunktionen, Aktivitäten, Teilhabe und Kontextfaktoren."],
    ["UN-BRK", "Völkerrechtlicher Vertrag über die Rechte von Menschen mit Behinderungen, in Deutschland seit 2009 gültig."],
    ["BTHG", "Reform, mit der die Eingliederungshilfe ins SGB IX überführt wurde; Leistungen orientieren sich an der Person statt an der Wohnform."],
    ["SGB IX", "Sozialgesetzbuch zur Rehabilitation und Teilhabe von Menschen mit Behinderungen."],
    ["Eingliederungshilfe", "Leistungen für Menschen mit (drohender) wesentlicher Behinderung, damit sie gleichberechtigt am Leben in der Gesellschaft teilhaben können."],
    ["Gesamtplanverfahren", "Verfahren, in dem der Leistungsträger gemeinsam mit der Person den Bedarf ermittelt und die Leistungen plant."],
    ["Persönliches Budget", "Geldleistung statt Sachleistung, mit der Menschen ihre Unterstützung selbst einkaufen und organisieren."],
    ["Rechtliche Betreuung", "Vom Gericht bestellte Unterstützung für Volljährige, die bestimmte Angelegenheiten nicht selbst regeln können."],
    ["Pflegegrad", "Einstufung von 1 bis 5 in der Pflegeversicherung, die zeigt, wie stark die Selbstständigkeit beeinträchtigt ist."],
    ["Schwerbehindertenausweis", "Nachweis über einen Grad der Behinderung von mindestens 50 und eventuelle Merkzeichen."],
    ["Grad der Behinderung", "Maß für die Schwere der Auswirkungen einer Beeinträchtigung, in Zehnerschritten von 20 bis 100."],
    ["Schweigepflicht", "Pflicht, anvertraute private Informationen über betreute Menschen nicht unbefugt weiterzugeben."],
    ["Freiheitsentziehende Maßnahme", "Einschränkung der Bewegungsfreiheit, z. B. Bettgitter oder Fixierung; nur mit wirksamer Einwilligung oder richterlicher Genehmigung erlaubt."],
    ["Aufsichtspflicht", "Pflicht, z. B. Minderjährige so zu beaufsichtigen, dass sie selbst und andere nicht zu Schaden kommen."],
    ["DSGVO", "EU-Verordnung zum Schutz personenbezogener Daten."],
    ["WfbM", "Einrichtung zur Teilhabe am Arbeitsleben für Menschen, die (noch) nicht auf dem allgemeinen Arbeitsmarkt arbeiten können."],
    ["Budget für Arbeit", "Lohnkostenzuschuss und Anleitung, damit Menschen mit Anspruch auf einen Werkstattplatz in einem regulären Betrieb beschäftigt werden können."],
  ],
  kommunikation: [
    ["Unterstützte Kommunikation", "Methoden und Hilfsmittel, die Lautsprache ergänzen oder ersetzen, z. B. Gebärden, Bildkarten oder Talker."],
    ["Leichte Sprache", "Regelbasierte, besonders verständliche Ausdrucksweise mit kurzen Sätzen und bekannten Wörtern, geprüft von der Zielgruppe."],
    ["Basale Stimulation", "Konzept nach Andreas Fröhlich, das Wahrnehmung, Kommunikation und Bewegung bei schwer beeinträchtigten Menschen über Berührung fördert."],
    ["Aktives Zuhören", "Aufmerksam sein, nachfragen und das Gehörte mit eigenen Worten zurückmelden."],
    ["Ich-Botschaft", "Eine Aussage über die eigenen Gefühle und Wahrnehmungen statt eines Vorwurfs an das Gegenüber."],
    ["Vier-Seiten-Modell", "Ansatz nach Schulz von Thun: Jede Nachricht hat Sachinhalt, Selbstkundgabe, Beziehungsebene und Appell."],
    ["Metakommunikation", "Gespräch über die Art, wie man miteinander spricht, z. B. „Wie reden wir gerade miteinander?“"],
    ["Empathie", "Die Fähigkeit, sich in Gedanken und Gefühle eines anderen Menschen einzufühlen."],
    ["Kongruenz", "Echtheit: Inneres Erleben und äußeres Verhalten stimmen überein (Carl Rogers)."],
    ["Validation", "Methode nach Naomi Feil, bei der die Gefühle von Menschen mit Demenz ernst genommen und nicht korrigiert werden."],
    ["GuK", "Gebärden-unterstützte Kommunikation: Schlüsselwörter werden beim Sprechen mit Gebärden begleitet."],
    ["Talker", "Elektronisches Kommunikationsgerät mit Sprachausgabe."],
    ["Feedback", "Rückmeldung an eine Person darüber, wie ihr Verhalten wahrgenommen wurde."],
    ["Paraphrasieren", "Das Gesagte des Gegenübers sinngemäß mit eigenen Worten wiederholen."],
    ["Nonverbale Kommunikation", "Verständigung ohne Worte, z. B. durch Mimik, Gestik, Blickkontakt und Körperhaltung."],
    ["Wertschätzung", "Bedingungslose positive Haltung gegenüber einem Menschen, unabhängig von seinem Verhalten (Carl Rogers)."],
  ],
  pflege: [
    ["Prophylaxe", "Vorbeugende Maßnahme gegen gesundheitliche Risiken."],
    ["Dekubitus", "Druckgeschwür: Schädigung von Haut und Gewebe durch länger anhaltenden Druck."],
    ["Kontraktur", "Dauerhafte Bewegungseinschränkung eines Gelenks, z. B. durch fehlende Bewegung."],
    ["Thrombose", "Blutgerinnsel in einem Blutgefäß, häufig in den Beinvenen bei Bewegungsmangel."],
    ["Pneumonie", "Lungenentzündung; erhöhtes Risiko z. B. bei Bettlägerigkeit oder Schluckstörungen."],
    ["Aspiration", "Eindringen von Nahrung, Flüssigkeit oder Speichel in die Atemwege."],
    ["Dysphagie", "Störung des Schluckens."],
    ["Vitalzeichen", "Puls, Blutdruck, Atmung und Körpertemperatur, die über lebenswichtige Funktionen Auskunft geben."],
    ["Händedesinfektion", "Wichtigste Einzelmaßnahme gegen die Übertragung von Krankheitserregern in der Pflege."],
    ["Kinästhetik", "Konzept, das Menschen bei Bewegungen so unterstützt, dass ihre eigenen Fähigkeiten genutzt werden."],
    ["Mobilisation", "Förderung der Beweglichkeit, z. B. Aufsetzen an der Bettkante oder Gehübungen."],
    ["Epilepsie", "Erkrankung des Gehirns mit wiederkehrenden Anfällen durch plötzliche, übermäßige Entladung von Nervenzellen."],
    ["Spastik", "Erhöhte Muskelspannung durch eine Schädigung des zentralen Nervensystems."],
    ["Pflegeprozess", "Kreislauf aus Informationssammlung, Planung, Durchführung und Auswertung der Pflege."],
    ["Inkontinenz", "Unfähigkeit, Urin oder Stuhl kontrolliert zurückzuhalten."],
    ["Infantile Zerebralparese", "Bewegungsstörung durch eine frühkindliche Schädigung des Gehirns vor, während oder kurz nach der Geburt."],
    ["Trisomie 21", "Genetische Besonderheit mit drei Kopien eines bestimmten Chromosoms, auch Down-Syndrom genannt."],
    ["Autismus-Spektrum", "Entwicklungsbesonderheit mit Unterschieden in sozialer Interaktion, Kommunikation und Wahrnehmung, oft mit festen Routinen."],
  ],
  paedagogik: [
    ["SMART-Ziele", "Vorhaben, die spezifisch, messbar, attraktiv, realistisch und terminiert formuliert sind."],
    ["Ressourcenorientierung", "Der Blick richtet sich auf Stärken und Fähigkeiten statt auf Defizite."],
    ["Biografiearbeit", "Die Lebensgeschichte eines Menschen wird einbezogen, um Gewohnheiten und Verhalten besser zu verstehen."],
    ["Lebensweltorientierung", "Konzept nach Hans Thiersch, das den Alltag der Menschen in den Mittelpunkt der Unterstützung stellt."],
    ["Halo-Effekt", "Beobachtungsfehler: Ein auffälliges Merkmal überstrahlt die Wahrnehmung anderer Eigenschaften."],
    ["Reflexion", "Das eigene Handeln nachträglich betrachten, bewerten und daraus für die Zukunft lernen."],
    ["Lernen am Modell", "Aneignung von Verhalten durch Beobachten und Nachahmen anderer (Albert Bandura)."],
    ["Operante Konditionierung", "Verhalten wird durch seine Konsequenzen wie Belohnung oder Bestrafung häufiger oder seltener (Skinner)."],
    ["Positive Verstärkung", "Auf ein Verhalten folgt etwas Angenehmes, sodass es häufiger gezeigt wird."],
    ["Bedürfnispyramide", "Modell nach Maslow, das menschliche Bedürfnisse von körperlichen Grundbedürfnissen bis zur Selbstverwirklichung ordnet."],
    ["TEACCH", "Ansatz, der vor allem Menschen im Autismus-Spektrum durch visuelle Pläne und klare Abläufe Orientierung gibt."],
    ["Resilienz", "Psychische Widerstandskraft: die Fähigkeit, Krisen zu bewältigen und daran zu wachsen."],
    ["Bindung", "Enge emotionale Beziehung, vor allem zwischen Kind und Bezugsperson (Bowlby)."],
    ["Sozialisation", "Prozess, in dem ein Mensch Werte, Normen und Verhaltensweisen der Gesellschaft übernimmt."],
    ["Herausforderndes Verhalten", "Handlungen, die für die Person oder ihr Umfeld schwierig sind und als Ausdruck eines Bedürfnisses verstanden werden."],
    ["Deeskalation", "Maßnahmen, die eine angespannte oder aggressive Situation ohne Gewalt beruhigen."],
    ["Krisenintervention", "Kurzfristige, gezielte Hilfe in einer akuten psychischen Notlage."],
    ["Burnout", "Zustand tiefer emotionaler Erschöpfung, oft durch dauerhafte Überlastung im Beruf."],
    ["Nähe und Distanz", "Professionelle Balance zwischen persönlicher Zuwendung und notwendiger Abgrenzung."],
    ["Supervision", "Beratung, in der Fachkräfte ihr berufliches Handeln mit einer externen Fachperson reflektieren."],
    ["Fallbesprechung", "Treffen im Team, in dem eine konkrete Situation strukturiert besprochen und nach Lösungen gesucht wird."],
    ["Tagesstruktur", "Regelmäßiger, verlässlicher Ablauf des Tages, der Orientierung und Sicherheit gibt."],
    ["Gruppendynamik", "Prozesse und Kräfte, die zwischen den Mitgliedern einer Gruppe wirken."],
  ],
};

export const BEGRIFFE = Object.entries(RAW).flatMap(([cat, list]) => list.map(([t, d]) => ({ t, d, cat })));

export function begriffeFor(cat) {
  return KATEGORIEN[cat] ? BEGRIFFE.filter((b) => b.cat === cat) : BEGRIFFE;
}

// ---------- Zufall mit Startwert (gleiches Ergebnis auf jedem Server) ----------
export function seedFrom(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}
export function rng(seed) {
  let a = typeof seed === "number" ? seed : seedFrom(String(seed));
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function shuffle(list, random) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Soal pilihan ganda dari bank istilah: bergantian "istilah mana yang cocok?" dan "apa arti istilah ini?"
export function bankQuestions(random, count, cat) {
  const pool = begriffeFor(cat);
  const picked = shuffle(pool, random).slice(0, Math.min(count, pool.length));
  return picked.map((b, n) => {
    const sameCat = BEGRIFFE.filter((x) => x.cat === b.cat && x.t !== b.t);
    const others = sameCat.length >= 3 ? sameCat : BEGRIFFE.filter((x) => x.t !== b.t);
    const options = shuffle([b, ...shuffle(others, random).slice(0, 3)], random);
    const correct = options.indexOf(b);
    const explanation = `${b.t} – ${b.d}`;
    if (n % 2 === 0) {
      return { question: `Welcher Fachbegriff passt? ${b.d}`, options: options.map((o) => o.t), correct, explanation };
    }
    return { question: `Was beschreibt „${b.t}“?`, options: options.map((o) => o.d), correct, explanation };
  });
}
