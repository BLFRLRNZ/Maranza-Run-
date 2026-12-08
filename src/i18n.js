// Lingue del gioco: italiano (l'originale) e inglese.
// Le chiavi del dizionario sono le frasi italiane: t('...') restituisce la frase nella lingua scelta.
// I maranza in inglese parlano come i "roadman" di Londra; "Zebbi" e le TN restano come sono.
let lang = 'it';

const EN = {
  // --- interfaccia ---
  'Salta ›': 'Skip ›',
  'Piazza del Duomo, un pomeriggio qualunque. Guarda dove metti i piedi.': 'Piazza del Duomo, just another afternoon. Watch where you step.',
  'Record': 'Best',
  'CORRI!': 'RUN!',
  'Negozio': 'Shop',
  'Missioni': 'Missions',
  'Impostazioni': 'Settings',
  'Opzioni': 'Settings',
  'Personaggi': 'Characters',
  'Potenziamenti': 'Upgrades',
  'Indietro': 'Back',
  'Pausa': 'Paused',
  'RIPRENDI': 'RESUME',
  'Torna al menu': 'Back to menu',
  'Nuovo record!': 'New record!',
  'Monete': 'Coins',
  'RIGIOCA': 'PLAY AGAIN',
  'Menu': 'Menu',
  'Sto costruendo Milano…': 'Building Milan…',
  'Audio': 'Audio',
  'Lingua': 'Language',
  'Base': 'Music',
  'Alterna': 'Mix',
  'Acceso': 'On',
  'Spento': 'Off',
  'Audio: sì': 'Audio: on',
  'Audio: no': 'Audio: off',
  'In gioco': 'Selected',
  'Scegli': 'Choose',
  'Al massimo': 'Maxed out',
  'Dura {a} → {b}': 'Lasts {a} → {b}',
  'Dura {a}': 'Lasts {a}',
  'in una corsa': 'in one run',
  'Missioni completate: {n}': 'Missions completed: {n}',
  'Missione completata: {m}': 'Mission completed: {m}',
  'Missione: +{n} monete': 'Mission: +{n} coins',
  // --- personaggi ---
  'Il Rider': 'The Rider',
  'Consegna anche mentre scappa.': 'Still delivering while running for his life.',
  'Lo Studente': 'The Student',
  'Felpa, zaino e una tesi da finire.': 'Hoodie, backpack and a thesis to finish.',
  'Il Bauscia': 'The Bauscia',
  'Giacca, cravatta e ventiquattrore.': 'Milanese show-off: suit, tie and briefcase.',
  'La Sciura': 'The Sciura',
  'Pelliccia, perle e zero paura.': 'Milanese lady: fur coat, pearls and zero fear.',
  // --- bonus e potenziamenti ---
  'TURBO MONOPATTINO': 'TURBO SCOOTER',
  'SCUDO PANETTONE': 'PANETTONE SHIELD',
  'ABBONAMENTO CALAMITA': 'MAGNET PASS',
  'VIRALE ×2': 'VIRAL ×2',
  'Turbo': 'Turbo',
  'Panettone': 'Panettone',
  'Calamita': 'Magnet',
  'Virale ×2': 'Viral ×2',
  'Turbo monopattino': 'Turbo scooter',
  'Scudo panettone': 'Panettone shield',
  'Abbonamento calamita': 'Magnet pass',
  // --- zone e scritte in corsa ---
  'Centro · Duomo': 'City centre · Duomo',
  'NEBBIA!': 'FOG!',
  'SCAPPA!': 'RUN!',
  'TRAM IN ARRIVO!': 'TRAM INCOMING!',
  'SEI VIRALE! MONETE ×2': 'YOU WENT VIRAL! COINS ×2',
  '«Ehi! Il mio video!»': '“Hey! My video!”',
  'Il panettone ti ha salvato!': 'The panettone saved you!',
  // --- suggerimenti ---
  'Un maranza col coltello! Cambia corsia!': 'A maranza with a knife! Switch lanes!',
  'Scorri ← → per cambiare corsia': 'Swipe ← → to switch lanes',
  'Incrocio! Scorri ← o → per girare': 'Junction! Swipe ← or → to turn',
  'Incrocio! Scorri ← per girare': 'Junction! Swipe ← to turn',
  'Incrocio! Scorri → per girare': 'Junction! Swipe → to turn',
  'Scorri ↑ per saltare': 'Swipe ↑ to jump',
  'Scorri ↓ per scivolare': 'Swipe ↓ to slide',
  // --- fine corsa ---
  'Fine corsa!': 'Run over!',
  'Ti hanno pestato!': 'They beat you up!',
  'Hai sbattuto contro un palazzo!': 'You ran into a building!',
  'Sei finito nello scavo!': 'You fell into the roadworks!',
  'Sei finito nel Naviglio!': 'You fell into the Naviglio!',
  'Hai preso in pieno il tram!': 'You got flattened by the tram!',
  'Ti sei schiantato nel cantiere!': 'You crashed into the building site!',
  'Hai preso il ponteggio in testa!': 'You headbutted the scaffolding!',
  'Hai preso la saracinesca in testa!': 'You headbutted the shutter!',
  'Hai sbattuto contro i lavori!': 'You ran into the roadworks!',
  'Il maranza col coltello ti ha beccato!': 'The maranza with the knife got you!',
  // --- scenetta iniziale ---
  'CA**O!!': 'SH*T!!',
  'LE MIE TN, INFAME!!': 'MY TNs, YOU SNITCH!!',
  'Ops… erano tarocche?': 'Oops… were they fakes?',
  'ZEBBI!! Apriamolo!!': 'ZEBBI!! Let’s get him!!',
  'Raga, apriamolo!!': 'Lads, let’s get him!!',
  // --- maranza all'inseguimento ---
  'Fermo lì, infame!': 'Stop right there, snitch!',
  'Ti apro, fra!': 'I’m gonna wreck you, bruv!',
  'Dove c***o scappi?': 'Where the f**k you running?',
  'Le mie TN, co****ne!': 'My TNs, you d**khead!',
  'Sei morto, zio!': 'You’re dead, fam!',
  'Corri corri, tanto ti becco!': 'Run, run, I’ll catch you anyway!',
  'Ti sfondo, giuro!': 'I’ll smash you, I swear!',
  'Torna qua, sfigato!': 'Get back here, wasteman!',
  'Fra, ti faccio nero!': 'Bruv, I’ll mash you up!',
  // --- maranza col coltello ---
  'Dove c***o vai?': 'Where the f**k you going?',
  'Oh! Vieni qua, sfigato!': 'Oi! Come here, wasteman!',
  'Ti buco, fra!': 'I’ll stick you, bruv!',
  'Mo’ ti sistemo!': 'Now I’ll sort you out!',
  // --- quando ti prendono ---
  '«Le TN non si toccano, infame!»': '“Nobody touches the TNs, snitch!”',
  '«Mo’ le pulisci con la lingua, fra!»': '“Now lick ’em clean, bruv!”',
  '«Te l’avevo detto: sei morto!»': '“Told you: you’re dead!”',
  '«Bro, ti abbiamo aperto!»': '“Bro, we wrecked you!”',
  '«Così impari, sfigato!»': '“That’ll teach you, wasteman!”',
  '«Erano nuove, co****ne!»': '“They were brand new, you d**khead!”',
  // --- il riccio che dice Zebbi ---
  'ZEBBI!!': 'ZEBBI!!',
  'Zebbi, fermo lì!': 'Zebbi, stop right there!',
  'Zebbi, ti apro!': 'Zebbi, I’m gonna wreck you!',
  'Zebbi, sei morto!': 'Zebbi, you’re dead!',
  'Corri, zebbi!': 'Run, zebbi!',
  'Zebbi, le TN!!': 'Zebbi, the TNs!!',
  '«Zebbi, così impari!»': '“Zebbi, that’ll teach you!”',
  '«Zebbi, ti abbiamo aperto!»': '“Zebbi, we wrecked you!”',
  '«Zebbi… le TN non si toccano!»': '“Zebbi… nobody touches the TNs!”',
  // --- soldati della postazione ---
  'Che bravi questi ragazzi, fanno jogging!': 'Look at these good kids, out for a jog!',
  'Bravi ragazzi, tenetevi in forma!': 'Good job, kids, keep fit!',
  'Guarda che bravi, tutti a correre!': 'Look at that, everyone’s jogging!',
  'Ah, la corsetta della sera!': 'Ah, the evening jog!',
  'Aspetta gli amici, dai!': 'Wait for your mates, come on!',
  'Che fiato, questi ragazzi!': 'These kids have got some lungs!',
  'Bravi! Allenamento di gruppo?': 'Nice! Group training?',
  'Mens sana in corpore sano!': 'Mens sana in corpore sano!',
  'Ehi, piano col jogging!': 'Hey, easy with the jogging!',
  'Occhio, campione!': 'Watch it, champ!',
  'Tutto a posto? Bevi un goccio d’acqua!': 'All good? Have a sip of water!',
  // --- missioni ---
  'Raccogli 150 monete in una corsa': 'Collect 150 coins in one run',
  'Corri 800 m in una corsa': 'Run 800 m in one run',
  'Salta 25 volte': 'Jump 25 times',
  'Scivola 15 volte': 'Slide 15 times',
  'Schiva 3 tram': 'Dodge 3 trams',
  'Diventa virale 2 volte': 'Go viral 2 times',
  'Arriva ai Navigli': 'Reach the Navigli',
  'Fai volare 4 stormi di piccioni': 'Scare off 4 flocks of pigeons',
  'Usa 2 turbo in monopattino': 'Use 2 scooter turbos',
  'Schiva 3 maranza col coltello': 'Dodge 3 maranza with knives',
  'Corri 500 m senza inciampare': 'Run 500 m without tripping',
  'Salta 6 scavi o conche': 'Jump over 6 holes or locks',
  'Entra nella metro': 'Get into the metro',
  'Fatti salvare 2 volte dal panettone': 'Get saved by the panettone 2 times',
  'Raccogli 400 monete in una corsa': 'Collect 400 coins in one run',
  'Arriva a Porta Nuova': 'Reach Porta Nuova',
  'Corri 2500 m in una corsa': 'Run 2500 m in one run',
  'Raccogli 2000 monete in totale': 'Collect 2000 coins in total',
  'Gira a 20 incroci in una corsa': 'Turn at 20 junctions in one run',
};

export const getLang = () => lang;
// lingua del telefono: italiano se è impostato l'italiano, altrimenti inglese
export function detectLang() {
  const n = (navigator.languages && navigator.languages[0]) || navigator.language || 'it';
  return /^it\b/i.test(n) ? 'it' : 'en';
}
export function setLang(l) {
  lang = l === 'en' ? 'en' : 'it';
  document.documentElement.lang = lang;
  applyStatic();
}
export const t = (s) => (lang === 'en' && EN[s] != null ? EN[s] : s);
// frase con dei segnaposto: tf('Missione: +{n} monete', { n: 120 })
export const tf = (s, v) => t(s).replace(/\{(\w+)\}/g, (_, k) => (v[k] != null ? v[k] : ''));
const loc = () => (lang === 'en' ? 'en-GB' : 'it-IT');
export const nf = (n) => Math.floor(n).toLocaleString(loc());
export const num1 = (v) => (Math.round(v * 10) / 10).toLocaleString(loc());
// testi fissi della pagina: gli elementi con data-t tengono la frase italiana e mostrano la traduzione
export function applyStatic(root = document) {
  for (const el of root.querySelectorAll('[data-t]')) {
    if (el.dataset.it == null) el.dataset.it = el.textContent.trim();
    el.textContent = t(el.dataset.it);
  }
}
// per i controlli: le frasi italiane che non hanno una traduzione
export const missingEN = (list) => list.filter((s) => EN[s] == null);
