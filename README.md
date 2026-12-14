# Maranza Run

Corsa infinita in 3D per le strade di Milano, nello stile di Temple Run, con una grafica cartoon alla Subway Surfers.
In piazza del Duomo pesti per sbaglio le TN nuove a un maranza: lui e i suoi amici si agitano e da lì parte l'inseguimento.

![La scenetta iniziale](docs/scena.png)

## Come si gioca

| Comando | Telefono | Tastiera |
| --- | --- | --- |
| Cambiare corsia | scorri ← → | frecce ← → oppure A / D |
| Girare all'incrocio | scorri verso la strada libera | frecce ← → |
| Saltare | scorri ↑ | freccia ↑, W o spazio |
| Scivolare | scorri ↓ | freccia ↓ o S |
| Pausa | tasto in alto a destra | Esc o P |

- Se inciampi, i maranza ti arrivano addosso e la loro musica trap si sente più forte. Se inciampi di nuovo mentre sono vicini, ti prendono e ti riempiono di botte in una nuvola da cartone animato (succede anche quando ti schianti e ti raggiungono).
- I maranza parlano, ognuno a modo suo: il Capo si lamenta delle TN da duecento euro che gli hai pestato, il DJ con la cassa Bluetooth minaccia dissing e corse a tempo di drill, il Riccio infila "Zebbi" dappertutto. Se riesci a seminarli li prendi in giro e loro ti urlano dietro; quando ti prendono, uno dei tre ha l'ultima parola (che resta anche sul cartellino di fine corsa). Anche tiktoker, passanti e soldati hanno le loro battute, e le frasi non si ripetono finché non sono uscite tutte.
- Se passi accanto a un tiktoker senza toccarlo diventi virale: per qualche secondo le monete valgono doppio.
- I tram escono dalle gallerie in fondo alle vie e ti vengono incontro sui binari: quando senti la campanella, spostati di corsia. Vicino al Duomo le rotaie partono da un capolinea.
- Occhio alle edicole: dietro può nascondersi un maranza col coltello che salta nella tua corsia. La corsia dalla parte opposta all'edicola è sempre libera. Se lo prendi a piedi ti svuota le tasche (le monete della corsa gli volano in mano) e perdi tempo, come quando inciampi. Se lo prendi in monopattino fai un capitombolo a terra e lui ti supera col tuo monopattino; i maranza ti raggiungono, e se erano già vicini ti prendono. Se lo prendi saltando col monopattino lo stendi: appena il gioco capisce che lo prenderai la scena va al rallentatore e la telecamera comincia a girarti intorno, così quando il monopattino lo colpisce la vedi di lato; poi completa il giro di 360° e si rimette dietro di te prima di ripartire. Il panettone ti protegge anche da lui.
- Sulle corsie laterali ogni tanto c'è una postazione dei soldati: un gazebo mimetico con lo stemma e due soldati che applaudono e salutano, convinti che tu e i maranza stiate facendo jogging. Se ci sbatti contro inciampi.
- Bonus: monopattino (turbo, salta gli ostacoli e gira da solo), panettone (scudo), abbonamento (calamita per le monete).
- Con le monete, in **Omie e Drip**, si sbloccano lo Studente (1500), il Bauscia (7500), la Sciura (15.000), la Baddie (20.000) e il Fattone (25.000) e si potenziano i bonus. Nella scheda Omie toccando un personaggio lo vedi in 3D prima di comprarlo, e ogni personaggio non ancora comprato si può provare per una corsa ("Prova una corsa"); nella scheda **Drip Store** si comprano capi e accessori (cappellini, occhiali, catene, borselli, tute e scarpe, da 100 a 2500 monete) che si provano addosso al tuo personaggio prima di comprarli: un capo comprato vale per tutti, e ogni personaggio si ricorda cosa indossa. Si vedono anche nella scenetta e in corsa. Nei menu la freccia in alto a sinistra torna indietro. Il potenziamento dei bonus: cinque livelli per turbo, panettone, calamita e virale, ognuno li fa durare di più (da 300 a 6000 monete a livello). Ci sono missioni (tre alla volta, al massimo una da corsa lunga) e record.
- La Baddie: coda alta tirata col gel, ciglia finte ed eyeliner, maxi cerchi d'oro, top corto a costine, cargo nero, zeppe bianche, unghie lunghe rosa, mini borsa trapuntata e telefono sempre in mano. Corre filmandosi col braccio alzato, e ha le sue battute (nella scenetta si scusa con un «Amo… erano tarocche?», quando semini i maranza li saluta con un «Ciao povery!»).
- Il Fattone: felpona XXL tie-dye col cappuccio tirato su e i ciuffi che escono sulla fronte, palpebre a mezz'asta e sorrisone beato, barba di qualche giorno, tuta grigia larga con l'elastico a metà polpaccio, calzini bianchi a righe nelle ciabatte, una busta di patatine nella destra e una patatina nella sinistra. Corre con calma olimpica (passo corto, braccia molli, testa che ciondola) e ogni tanto si porta una patatina alla bocca, anche nel menu e nella scenetta, dove al posto del telefono ha le patatine. Ha le sue battute («Ops… pensavo fosse un tappeto», «Bro… ma perché corriamo?»). Con i capi del Drip Store il cappellino va sopra il cappuccio, e con una tuta anche il cappuccio prende il colore della tuta.
- Le buche e le conche vanno saltate: se ci entri non ne esci più in avanti. Se salti appena in ritardo hai ancora un istante per saltare, e se atterri proprio sul bordo ti aggrappi ma inciampi.

## Lingue

Il gioco è in italiano e in inglese: si cambia da **Opzioni → Lingua**. In inglese i maranza parlano come i "roadman" di Londra, mentre "Zebbi" e le TN restano come sono. La prima volta il gioco sceglie la lingua del telefono. Le battute dei personaggi sono in `src/lines.js` (quelle dei personaggi giocabili in `HERO_LINES`); le traduzioni di tutte le frasi sono in `src/i18n.js`, dove la chiave è la frase italiana e il valore la traduzione.

## Le zone di Milano

Le zone arrivano sempre nello stesso ordine e durano parecchio (5–7 vie ciascuna), come un vero giro di Milano:

1. **Centro e Duomo**: pavé, tram arancioni che escono dalle gallerie, Castello Sforzesco e, a metà zona, sempre la Galleria Vittorio Emanuele.
2. **Navigli**: canale, ringhiere, lampioni in ghisa con la lanterna, dehors e conche da saltare, al tramonto. L'ultima via finisce dritta contro un isolato: sotto il cartello **PORTA GENOVA** una scalinata larga quanto la strada scende sottoterra, e lo schermo si fa buio.
3. **Metro M2**: 12 metri sotto la strada, una fermata per tratto, in ordine: Porta Genova, Sant'Agostino, Sant'Ambrogio, Cadorna, Lanza, Moscova, Garibaldi. Pareti piastrellate con la striscia verde e il nome della fermata ripetuto, cartelli appesi al soffitto, saracinesche da superare in scivolata, viaggiatori con il trolley. A Garibaldi la galleria si alza in un atrio con il cartello USCITA e si risale verso la luce.
4. **Porta Nuova**: si esce in mezzo a grattacieli di vetro, Bosco Verticale, torre UniCredit, torre storta di CityLife; poi si torna verso il Duomo e il giro ricomincia.

La nebbia arriva al massimo una volta per zona (mai in metro) e quando arriva resta per circa 26 secondi.

![Galleria](docs/galleria.png)

## Giocare dal telefono

Il gioco è un'unica pagina `index.html`, pubblicata con GitHub Pages.
Dal telefono apri il link del sito e scegli **Aggiungi a schermata Home**: si installa come un'app e funziona anche senza connessione dopo la prima apertura.

Per attivare il sito (una volta sola): **Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: `main`, cartella `/ (root)` → Save**.
Dopo un paio di minuti il gioco è su `https://blfrlrnz.github.io/Maranza-Run-/`.

## Come è fatto

Tutto è generato nel codice, senza immagini o modelli esterni: palazzi, monumenti, personaggi, texture delle facciate e delle insegne, musica ed effetti sonori.

- [Three.js](https://threejs.org) per la grafica 3D, [esbuild](https://esbuild.github.io) per creare il file unico.
- Tutte le persone del gioco sono scolpite nel codice come argilla, con le funzioni di distanza (SDF), e diventano mesh all'avvio, in parallelo nei worker: i protagonisti (Rider, Studente, Bauscia, Sciura), i maranza (il Capo con le TN, il DJ con la cassa, il Riccio e quelli col coltello), i tiktoker con il telefono in cima all'asta (che fanno anche i balletti), i passanti col trolley e i soldati della postazione, con mimetica vegetata, basco e anfibi. Hanno tutti lo stesso corpo da cartone e cambiano vestiti, faccia, capelli, scarpe e accessori; l'orlo di maglie, giacche e cappotti segue le cosce come un tessuto. Chi è lontano più di 14 metri usa una versione un po' più leggera, che a quella distanza non si nota. Il protagonista, visto da meno di 6 metri (negozio, scena iniziale), ne usa invece una più fitta. Dove due colori si toccano (una riga, una cinghia, un sopracciglio) la mesh viene tagliata nel punto esatto del confine, così i bordi restano netti invece di seguire la griglia a scalini (`cutColors` in `src/toon/sdf.js`); le ombre usano una copia leggera di ogni parte e la luce di contorno segue solo la sagoma, senza schiarire ogni piega (`macroNormals`). Catene, perle e la cinghia della macchina fotografica sono tubi tondi lungo un filo tracciato sul corpo, che gira dietro il collo (`neckPath` in `src/toon/chars.js`). Le righe ondulate, le bolle d'aria e il bordo della suola delle sneaker dei maranza sono disegnati pixel per pixel nello shader (`src/materials.js`), così restano nitidi anche nel primo piano della scena iniziale; lo sporco sulla scarpa è un'impronta di fango con le colature sui lati, appoggiata sulla forma della scarpa (`makeShoeDirt` in `src/toon/toon.js`).
- Titolo e scritte sono in stile tag di strada: "MARANZA" a spray che cola con la corona, "RUN" come un adesivo attaccato col nastro, pulsanti e avvisi a pennarello (font Rubik Wet Paint, Permanent Marker e Rubik di Google Fonts). L'icona dell'app (`icon.svg`, da cui escono i PNG) è una sneaker inventata, pestata e sporca, su una macchia di spray rosa.
- Movimenti registrati da persone vere (motion capture): corsa, salto, camminata, attesa e tutta la scenetta iniziale (il maranza che si dispera e urla, gli amici che sobbalzano e litigano, il protagonista che alza le spalle) vengono dal [CMU Graphics Lab Motion Capture Database](http://mocap.cs.cmu.edu) (creato con il finanziamento NSF EIA-0196217), nella conversione BVH di Bruce Hahne, e sono adattati ai nostri personaggi da `tools/mocap` (dati in `src/mocap-data.js`, lettura in `src/mocap.js`). Sopra le clip restano solo piccoli ritocchi: il telefono in mano, il piede con le scarpe nuove, lo sguardo verso chi parla. Il protagonista e i maranza che inseguono hanno anche le caviglie (`src/feet.js`): nella scenetta le scarpe appoggiano sui sampietrini senza entrarci, e il pestone è vero: il Capo posa la TN sulla punta, il piede del protagonista ci arriva sopra (una piccola IK della gamba), la punta si schiaccia sotto il peso e quando il piede si alza torna su con un rimbalzo. I passaggi da un movimento all'altro si fondono (`Blend` in `src/characters.js`) e i maranza saltano dove hai saltato tu.
- L'immagine parte alla risoluzione piena del telefono (fino a 2x) e scende da sola solo se il telefono fatica; gli oggetti piccoli hanno spigoli smussati e gli alberi chiome morbide.
- Il mondo è curvo: le cose lontane scendono sotto l'orizzonte (lo fa lo shader di tutti i materiali, in `src/materials.js`). Per questo le superfici lunghe vengono suddivise in pezzi di 8 m.
- Colori vivi con un tone mapping un po' più saturo, luce di sole calda e ombre azzurrine, antialiasing sempre attivo.
- Ombre vere del sole: palazzi, tram e personaggi proiettano ombre sulla strada (anche loro seguono la curvatura del mondo). Se il telefono fatica, la qualità delle ombre scende da sola e al limite tornano le ombre semplici.
- Facciate con davanzali, cornici, comignoli, antenne, vasi sui balconi e graffiti al piano terra; cielo con nuvole che cambiano colore con la zona e aloni attorno ai lampioni (più forti al tramonto dei Navigli e in metro).
- Monumenti in 3D vero, costruiti una volta sola e rimessi in scena con una matrice (`Buckets.place`): il Duomo ha la facciata a capanna con i portali barocchi e le porte di bronzo, le finestre e le vetrate gotiche nelle strombature, i sei contrafforti con nicchie, statue e guglie, la foresta di guglie sul tetto, il tiburio e la Madonnina dorata; il Castello ha la torre del Filarete con l'orologio a sole, i merli a coda di rondine sui beccatelli e i due torrioni tondi. La facciata del Duomo è divisa in campate: con triangoli lunghi e sottili il mondo curvo aprirebbe delle fessure.
- Tram da cartone (`src/tram.js`): carrozzeria a saponetta con angoli e tetto tondi, fari tondi, indicatore di linea, specchietti, pantografo, carrelli con le ruote. La livrea arancione con finestrini, porte e parabrezza panoramico è dipinta su una texture "srotolata" lungo il contorno del tram.
- In Galleria il pavimento è un mosaico a riquadri con i rosoni e le fasce a greca; i dehors hanno gli ombrelloni a spicchi.
- Effetti in corsa: polvere quando atterri, scivoli, cambi corsia o inciampi, scintille sulle monete, scia luminosa del monopattino e righe di velocità quando vai fortissimo.
- La base trap è suonata da sintetizzatori nel codice: 808 con il sub pulito e una parte saturata che si sente anche dalle casse del telefono, cassa, clap e charleston preparati all'avvio, campanella con eco a ping-pong, pad che segue gli accordi, riverbero e "pompa" sulla cassa. Quando i maranza sono lontani la musica arriva ovattata e con più eco, quando ti sono addosso si apre del tutto.
- Le basi sono due, sempre a 140 BPM: la trap (in la minore) e la drill (in do# minore armonico, 8 battute: 808 che scivolano, charleston a terzine, rullante in ritardo, pianoforte scuro e coro). In **Opzioni → Base** si sceglie Trap, Drill o Alterna: con Alterna la base cambia a ogni corsa e circa ogni minuto, sempre all'inizio di un giro.
- Il percorso è fatto di tratti dritti uniti da incroci (a destra, a sinistra o a T) generati all'infinito, con un controllo che evita che le strade si sovrappongano. Le scale della metro sono tratti che finiscono dritti: il giocatore ha un'altezza del terreno (`gy`) che scende o sale lungo i gradini, e al cambio di tratto una dissolvenza nasconde il salto fino alla quota della metro.
- I salvataggi restano sul dispositivo; nella versione pubblicata su Claude si sincronizzano anche con il profilo.

| File | Contenuto |
| --- | --- |
| `src/main.js` | avvio, ciclo di gioco, telecamera, stati (menu, scenetta, corsa, fine) |
| `src/intro.js` | la scenetta iniziale del pestone |
| `src/track.js` | generazione infinita del percorso e delle zone |
| `src/city.js` | palazzi, marciapiedi, lampioni, canale, metro, incroci |
| `src/landmarks.js` | Duomo, Galleria, Castello, Bosco Verticale, UniCredit, CityLife, piazza del Duomo |
| `src/obstacles.js` | ostacoli e righe di ostacoli per zona |
| `src/tram.js` | il tram da cartone (forma, livrea, pantografo) |
| `src/characters.js` | personaggi, pose e animazioni, piccioni |
| `src/toon/` | personaggi scolpiti: forme e colori (`chars.js`), capi del Drip Store (`drip.js`: un personaggio vestito rifà solo le parti che i capi toccano), dalle SDF alle mesh (`sdf.js`, `build.js`), worker e scheletro di gioco (`toon.js`) |
| `src/player.js`, `src/chase.js` | il giocatore e i maranza che lo inseguono |
| `src/feet.js` | caviglie: scarpe appoggiate a terra e sulle scarpe degli altri, IK della gamba |
| `src/brawl.js` | la rissa a fumetto quando ti prendono |
| `src/sky.js`, `src/fx.js` | nuvole, polvere, scintille, scia del monopattino e righe di velocità |
| `src/pickups.js` | monete e bonus |
| `src/textures.js`, `src/materials.js` | texture disegnate su canvas e materiali |
| `src/audio.js` | base trap e suoni generati con Web Audio |
| `src/ui.js`, `index.template.html` | interfaccia e grafica dei menu |
| `src/missions.js`, `src/save.js` | missioni e salvataggi |
| `src/i18n.js` | traduzioni in inglese e scelta della lingua |

## Modificare il gioco

```bash
npm install
npm run build
```

`npm run build` crea:

- `index.html` e `sw.js` nella cartella principale: la versione installabile per GitHub Pages;
- `dist/index.html`: la versione per la pagina pubblicata su Claude.

![Navigli](docs/navigli.png)

## Vetrina dei personaggi

`node tools/vetrina/build.mjs` crea `tools/vetrina/vetrina.html`: una pagina che mostra un personaggio scolpito da vicino (davanti, dietro, di lato, faccia, mani, scarpe), da usare mentre se ne costruisce uno nuovo. Nella console: `shoot('baddie', ['front', 'back', 'q3', 'side'], 'run')`; funziona anche con un personaggio vestito (`shoot('fattone~cap-rosso', ['q3'], 'still')`). Al posto del nome di una vista si può dare una telecamera `[x, y, z, dove guarda x, y, z, apertura]`; un quinto argomento `true` (`shoot('rider', ['face'], 'still', 0.3, true)`) mostra il dettaglio da primo piano del protagonista.
