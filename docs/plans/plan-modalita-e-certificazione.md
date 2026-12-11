# Piano A: profili del firmware E1 e uso in regata

Stato: **rivisto il 10/12/2026: due modi, Full e Regata; nessuna riga di codice scritta**.
Il codice vive in `xgsail-e1`; le parti che toccano `xgsail` sono marcate [xgsail].

## 1. Obiettivo e limite

Un dispositivo utile in allenamento e usabile in buona parte delle regate non
professionali (zonali e simili), con le sole informazioni concesse. Barche del
pubblico: 470, FJ, 420, Tornado, F18, Hobie, Dart e simili. Non si punta a
olimpiadi o grandi regate, dove l'organizzatore dà i propri apparati.

Il limite: anche alle zonali valgono le regole di classe, che di norma vietano la
**capacità** di registrare la posizione, non solo il mostrarla. Il modo Regata è il
minimo comune; non rende l'unità ammessa da sé dove la classe la esclude.

RRS 87: il bando cambia una regola di classe solo se la classe lo consente o con
permesso scritto della classe esposto all'albo.

## 2. Cosa dicono le regole

| Classe | Testo letto | Personale: bussola/timer | GPS che registra | Via possibile |
|---|---|---|---|---|
| ILCA 4/6/7 | 10/08/2026 | Bussola solo input magnetico, senza posizione/velocità/vento (C.5.2.a) | Solo se "positioning device" richiesto da NoR/SI (C.5.1.a) | 1, 3 |
| 470 | 01/09/2025 | Fino a 2 bussole magnetiche o 1 elettronica (rotta, rotta ± virata, ora, tempi); nessun altro elettronico (C.5.1.a) | Solo se richiesto da organizzatore **e** ICA | 1, 3 |
| Nacra 17 | 26/03/2026 | Direzione solo magnetica; ammette memoria di rotta, salti di vento e timer; caratteri ≤ 30 mm (C.5.2) | Solo tracker **fornito dall'organizzatore** e richiesto da NoR/SI (C.5.1) | 1 (unità dell'organizzatore), 3 |
| 420 | 31/03/2026 | Bussola su staffa: rotta, memoria, timer | NoR/SI possono richiedere **o permettere** altra elettronica | 1, **2** |
| iQFOiL | 01/01/2025 | Timer | GPS personale se NoR/SI lo permettono; tracker dell'organizzatore | 1, **2** |
| Formula Kite | 01/07/2020 (**verificare il corrente**) | Bussola elettronica o meccanica, timer | "Any GPS tracking device", modificabile da NoR/SI | 1, 2 |
| 49er / FX | 22/04/2016 (**verificare il corrente**) | Max 2 bussole; vietate funzioni oltre rotta e tempo | Tracker GPS se permesso da ICA/NoR/SI, rimovibile per la pesa | 1; 2 da chiedere |
| Snipe (non olimpica) | comunicato TC 18/03/2026 | Bussola multifunzione senza memoria/trasmissione | Solo con NoR + unità prestate dall'organizzatore + ok del TC; "anche se disattivate" non basta | 1/2 con le tre condizioni |

Via possibile: 1 = unità richiesta dal bando come tracker; 2 = modo Regata
permesso dal bando; 3 = hardware senza GNSS (fuori scope). "Verificare il
corrente" = conclusione non usabile ufficialmente. **Non ancora lette: FJ,
Tornado, F18, Hobie 14/16, Dart 16/18.** Per tutte: conferma scritta della classe;
dove non è permesso, è vietato.

## 3. Due modi

| Modo | Schermo | GNSS + registrazione | Radio | Pulsante |
|---|---|---|---|---|
| **Full** | tutto, compresi i giochi (Piano B) | come oggi | sì | come oggi |
| **Regata** | rotta, scarto dalla rotta memorizzata, ora, countdown | automatica, mai mostrata | mai inizializzate (BLE, WiFi, ESP-NOW, RTK, telnet, OTA) | countdown e memoria rotta |

- Allenamenti e regate senza restrizioni sugli strumenti: Full, senza dati da
  altre barche in regata (RRS 41).
- Cambio modo **solo all'accensione** tenendo premuto il pulsante; resta fino allo
  spegnimento, con "REGATA" ben visibile. `config.txt` non riattiva nulla.
- Un pulsante: prima dello sparo avvia e sincronizza il countdown, dopo memorizza
  la rotta. La registrazione parte da sola e non si ferma dal pulsante.
- La traccia si vede e si scarica tornando in Full.
- Rotta: dove la regola chiede il solo input magnetico (ILCA, Nacra 17) il
  rotation vector del BNO085 (usa il giroscopio) non va bene; per le barche del
  pubblico non risulta richiesto, da riverificare classe per classe.
- Il countdown registra l'istante dello sparo: serve al Piano B.
- Ogni sessione riporta modo, versione e impronta del firmware.

Struttura: modulo `modes.{h,cpp}` che possiede il modo attivo; `display`,
`recording`, `gnss`, `ble_relay`, `upload`, `mesh` chiedono a lui.
`sailframes_edge.ino` resta composizione.

## 4. Hardware necessario in `xgsail-e1`

| Priorità | Cosa | Perché |
|---|---|---|
| Alta | Cicalino udibile con vento | countdown e giochi senza guardare lo schermo; oggi non c'è |
| Alta | Leggibilità al sole, prova reale | limita ogni funzione live |
| Alta | Montaggio (staffa, sgancio rapido, IP67) | su deriva la scatola è grande; verticale o piana cambia antenna e bussola |
| Alta | File integri se manca corrente, autonomia misurata | non perdere la giornata |
| Bassa | Secondo pulsante | solo se uno non basta alla prova |

## 5. Certificazione del firmware

Un firmware modificabile può dichiarare qualsiasi impronta. Si fa ora solo la
**fase 1**: build riproducibile, impronta firmata per ogni release, riportata via
BLE e scritta nella sessione (audit, non protezione da un firmware che mente).
Rinviate: fase 2 Secure Boot V2 (l'ESP32 lo supporta solo da rev. 3.0, controllare
con `espefuse summary`) ed eFuse; fase 3 secure element I²C, sessioni firmate e
verificate dal backend [xgsail], nuovo PCB.

## 6. Scheda per il comitato e clausola di bando

Una pagina che dice cosa fa il modo Regata, più la riga da inserire:

> Le imbarcazioni possono portare l'unità XGSail E1 in modo Regata: mostra rotta,
> ora e countdown, registra la posizione senza mostrarla, non trasmette né riceve.
> [Modifica alla regola di classe … autorizzata dalla classe il …, RRS 87.]

## 7. Unità di lavoro

| # | Unità | Modello | Contenuto |
|---|---|---|---|
| A0 | Leggere le regole di FJ, Tornado, F18, Hobie, Dart; quesito scritto alle classi | sonnet + utente | tabella sopra completata |
| A1 | Contratto: dove viaggiano modo, impronta, sparo (`docs/device-protocol.md` [xgsail]) | sonnet, sola lettura | proposta con file e campi |
| A2 | `modes.{h,cpp}`, scelta all'accensione | opus | niente logica duplicata |
| A3 | Modo Regata: schermo, radio spente, registrazione automatica | sonnet | test di avvio |
| A4 | Countdown con sync e cicalino | sonnet | |
| A5 | Modo e impronta nella sessione | sonnet | fase 1 |
| A6 | Prove: sole, spruzzi, batteria, spegnimento brusco, montaggio | utente + haiku | `docs/` |

## 8. Decisioni aperte

1. Chi chiede il permesso alle classi e a nome di chi?
2. Dove si monta sulle derive e sui catamarani?
