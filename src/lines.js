// Tutte le battute del gioco, in italiano. L'inglese è in i18n.js, con la frase italiana come chiave.
// I maranza sono una parodia dello stile: tute, TN da duecento euro, borselli, casse Bluetooth,
// TikTok e cugini che fanno MMA. Le parolacce sono sempre censurate con gli asterischi.

// mazzo mescolato: una frase non torna finché non sono uscite tutte le altre, e mai due volte di fila
export function deck(lines) {
  let q = [], last = null;
  return () => {
    if (!q.length) {
      q = lines.slice();
      for (let i = q.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [q[i], q[j]] = [q[j], q[i]]; }
      if (q.length > 1 && q[q.length - 1] === last) q.unshift(q.pop());
    }
    return (last = q.pop());
  };
}

// --- scenetta iniziale: il Capo urla, tu ti scusi (male), il Riccio carica ---
export const SHOUT = ['LE MIE TN, INFAME!!', 'LE MIE TN NUOVE!!', 'MI HAI PESTATO LE TN!!', 'DUECENTO EURO DI TN!!', 'C’È L’IMPRONTA, FRA!!', 'ERANO NUOVE, INFAME!!'];
export const OOPS = ['Ops… erano tarocche?', 'Ops… stavo su TikTok', 'Scusa… le lavi?', 'Ehm… ora sono vintage!', 'Ops… ma erano Nike?', 'Tranquillo, porta fortuna!', 'Ehm… le hai prese su Temu?'];
export const M3 = ['Raga, apriamolo!!', 'Raga, prendiamolo!!'];
export const M3_ZEBBI = ['ZEBBI!! Apriamolo!!', 'ZEBBI!! Prendiamolo!!', 'ZEBBI!! È morto!!', 'ZEBBI!! Le TN!!'];

// --- all'inseguimento: frasi di tutti, poi quelle del Capo (le TN), del DJ (la cassa) e del Riccio ---
export const CHASE = [
  'Fermo lì, infame!', 'Ti apro, fra!', 'Dove c***o scappi?', 'Sei morto, zio!', 'Corri corri, tanto ti becco!',
  'Ti sfondo, giuro!', 'Torna qua, sfigato!', 'Fra, ti faccio nero!', 'Lo sai chi sono io?', 'Chiamo mio cugino, fra!',
  'Mio cugino fa MMA!', 'Fermati che parliamo!', 'Vogliamo solo parlare, fra!', 'Ti metto su TikTok, infame!',
  'Wewe! Dove vai?', 'Questa è zona nostra!', 'Ti faccio la storia, fra!', 'Giuro su mia mamma che ti prendo!',
  'Sei finito, bro!', 'Hai problemi, fra?',
];
export const CAPO = [
  'Le mie TN, co****ne!', 'Duecento euro di TN, fra!', 'C’è l’impronta! L’IMPRONTA!', 'Le avevo tolte ora dalla scatola!',
  'Me le ha prese mia mamma!', 'Edizione limitata, infame!', 'Mi paghi pure il lavaggio!', 'Le pulivo con lo spazzolino!',
  'Sai quanta fila ho fatto?', 'Le TN non si pestano, fra!', 'Adesso sembrano tarocche!',
];
export const DJ = [
  'Alza la cassa, raga!', 'Metti la drill, che lo prendiamo!', 'Corri a tempo, infame!', 'Sei fuori tempo, fra!',
  'Ti faccio un dissing!', 'Bassi a palla, fra!', 'Questa la dedico a te, infame!', 'La cassa è al 3%, sbrigati!',
  'Fra, aspetta il drop!', 'Ti metto nel pezzo nuovo!',
];
export const ZEBBI = [
  'ZEBBI!!', 'Zebbi, fermo lì!', 'Zebbi, ti apro!', 'Zebbi, sei morto!', 'Corri, zebbi!', 'Zebbi, le TN!!',
  'Zebbi, ti trovo!', 'Zebbi, vieni qua!', 'Zebbi, ti faccio il video!', 'Zebbi zebbi zebbi!!', 'Zebbi, mio cugino ti apre!',
  'Zebbi, ho perso il borsello!', 'Zebbi, aspettatemi!',
];

// --- quando riesci a seminarli: una battuta tua e la risposta di uno di loro ---
export const YOU_ESCAPE = ['Ciao ciao, raga!', 'Troppo lenti!', 'Le TN pesano, eh?', 'Allenatevi un po’!', 'Prendete il 90!', 'Scusate, ho fretta!'];
export const ESCAPE = ['Ci rivediamo, infame!', 'Ti becco domani in piazza!', 'Tanto ti trovo su Instagram!', 'Fra… il fiato… aspetta…', 'Ti ho fatto lo screen, fra!', 'Scappa scappa, codardo!'];
export const ZEBBI_ESCAPE = ['Zebbi, è troppo veloce!', 'Zebbi… aspettatemi!', 'Zebbi, ci rivediamo!'];

// --- quando ti prendono: l'ultima parola dopo la rissa (resta anche sul cartellino di fine corsa) ---
export const QUIPS_CAPO = [
  '«Le TN non si toccano, infame!»', '«Mo’ le pulisci con la lingua, fra!»', '«Te l’avevo detto: sei morto!»', '«Bro, ti abbiamo aperto!»',
  '«Così impari, sfigato!»', '«Erano nuove, co****ne!»', '«Duecento euro, fra. DUECENTO.»', '«Ti mando l’IBAN per il lavaggio!»',
  '«La prossima volta guarda dove cammini!»', '«Lo sai chi sono io? Adesso sì!»', '«E adesso mi ricompri le TN. Due paia.»',
  '«Saluta i follower, infame!»', '«Mia mamma me le aveva appena prese!»',
];
export const QUIPS_DJ = [
  '«Ti ho registrato: esce stasera!»', '«Il dissing è pronto, infame!»', '«Bassi a palla e botte a tempo!»',
  '«Fra, per colpa tua la cassa è morta!»', '«Questa si chiama ‘Infame sul monopattino’!»',
];
export const QUIPS_ZEBBI = [
  '«Zebbi, così impari!»', '«Zebbi, ti abbiamo aperto!»', '«Zebbi… le TN non si toccano!»',
  '«Zebbi, la prossima volta ti apro di più!»', '«Zebbi… erano nuove!»', '«Zebbi, ti metto su TikTok!»', '«Zebbi, hai visto chi siamo?»',
];

// --- il maranza col coltello che salta fuori da dietro l'edicola ---
export const AMBUSH = [
  'Fermo lì, infame!', 'Dove c***o vai?', 'Oh! Vieni qua, sfigato!', 'Ti buco, fra!', 'Mo’ ti sistemo!',
  'Hai una paglia, fra?', 'Hai da accendere?', 'Che c***o guardi?', 'Sorpresa, infame!', 'Questa è zona mia, fra!',
  'Bella zio… dove corri?', 'Fermati, parliamo da uomini!', 'Ehi tu! Sì, proprio tu!',
];

// --- il maranza col coltello se lo investi: ti frega il monopattino, ti svuota le tasche, oppure lo stendi al volo ---
export const THIEF_SCOOTER = ['Grazie del passaggio, fra!', 'Bello il monopattino, lo prendo io!', 'Ciao fra, ci vediamo!', 'Questo adesso è mio, zio!', 'Bella corsa, infame!'];
export const THIEF_COINS = ['Grazie della mancia, fra!', 'Pedaggio, zio!', 'Queste le prendo io!', 'Offri tu, fra!', 'Tassa di quartiere!', 'Grazie, infame!'];
export const THIEF_BROKE = ['Neanche una moneta? Sfigato!', 'Tasche vuote, fra? Che tristezza!'];
export const STRIKE = ['AHIAAA!!', 'NOOO!!', 'MAMMAAA!!', 'IL MIO COLTELLO!!'];

// --- i soldati della postazione: pensano che tu e i maranza stiate facendo jogging (la prima è sempre questa) ---
export const SOLDIER = [
  'Che bravi questi ragazzi, fanno jogging!', 'Bravi ragazzi, tenetevi in forma!', 'Guarda che bravi, tutti a correre!',
  'Ah, la corsetta della sera!', 'Aspetta gli amici, dai!', 'Che fiato, questi ragazzi!', 'Bravi! Allenamento di gruppo?',
  'Mens sana in corpore sano!', 'Forza ragazzi, domenica c’è la Stramilano!', 'Che bello vedere i giovani fare sport!',
  'Guarda, gli amici gli fanno pure il tifo!', 'Più veloci, che vi cronometro!', 'Respirate col diaframma, ragazzi!',
  'Ah, la staffetta! Che spirito di squadra!', 'Ai miei tempi, in caserma, correvamo così!', 'Bravi! E dopo, tutti a fare merenda!',
];
export const SOLDIER_OOPS = [
  'Ehi, piano col jogging!', 'Occhio, campione!', 'Tutto a posto? Bevi un goccio d’acqua!', 'Calma, Usain Bolt!',
  'Guarda avanti quando corri, ragazzo!', 'Prima si fa stretching!', 'Il gazebo è della Repubblica, eh!',
];

// --- battute di un personaggio giocabile, al posto di quelle di tutti (oops: scenetta; you: quando li semini) ---
export const HERO_LINES = {
  baddie: {
    oops: ['Amo… erano tarocche?', 'Ops… stavo in live', 'Ew… le mie zeppe!', 'Sorry amo, ero in story', 'Tranquillo amo, ti tagghio'],
    you: ['Ciao povery!', 'Byeee, raga!', 'Non siete il mio tipo!', 'Vi blocco tutti!', 'Seguitemi su IG!'],
  },
  // il Fattone: lento, gentile, sempre con un po' di fame
  fattone: {
    oops: ['Bro… erano tue?', 'Ops… pensavo fosse un tappeto', 'Scusa fra… sono un po’ lento', 'Tranqui bro… tranqui', 'Uh… che morbide', 'Fra… le scarpe… respirano?'],
    you: ['Bro… ma perché corriamo?', 'Raga… facciamo pace?', 'Patatina, qualcuno?', 'Calma, fra… calma', 'Ci vediamo… forse', 'Ho fame, raga…'],
  },
};

// --- chi ti urla dietro quando gli vai addosso ---
export const TIKTOK_OOPS = ['«Ehi! Il mio video!»', '«Mi hai rovinato la live!»', '«Era il take perfetto!»', '«Lo posto lo stesso, eh!»', '«Ti tagghiamo, sai?»', '«Mille like persi!»'];
export const BALLETTO_OOPS = ['«Ehi! Il mio video!»', '«Il balletto! Da capo!»', '«Era il trend del giorno!»', '«Cinque, sei, sette, otto… NO!»'];
export const PASSANTE_OOPS = ['«Maleducato!»', '«Il mio trolley!»', '«Ma va’ a ciapà i ratt!»', '«Uè, ma sei matto?»', '«Che gioventù!»', '«Ho il treno tra due minuti!»', '«Ai miei tempi si chiedeva permesso!»'];
