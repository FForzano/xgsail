# Piano B: gamification (app + E1)

Stato: **proposta rivista il 10/12/2026; fatto solo B0**.
Backend e app in `xgsail`; la parte live in `xgsail-e1`. **Priorità attuale.**

Pubblico: amatori con barca propria (470, FJ, 420, Tornado, F18, Hobie, Dart),
regate al più nazionali, spesso senza scuola né allenatore. Modello: Duolingo
senza quiz (percorso, obiettivi, medaglie, progressi).

## 1. Principi

- Tutto si ricava **dai dati**, senza inserimento manuale.
- Tre riferimenti: **soglie uguali per tutti** (per categoria di barca),
  **confronto con la comunità** e **miglioramento personale**. Qualità confrontata
  solo a parità di categoria e vento; mai velocità massima né vento forte.
- **Un obiettivo per uscita**, pochi numeri.
- In barca: **un numero grande, un suono, niente testa bassa**. Nessun gioco
  richiede di toccare l'unità mentre si naviga, oltre all'avvio.
- Conta senza fare nulla di speciale: ogni uscita o regata alimenta i progressi;
  gli esercizi sono un di più (live solo nel modo Full del Piano A).
- Monoscafi e catamarani hanno basi personali separate (manovre e sbandamento non
  sono confrontabili): chiave utente × classe di barca.
- Funziona da qualunque traccia; E1 aggiunge il riscontro immediato.

## 2. Il sistema

| Elemento | Come funziona |
|---|---|
| **Percorso** | abilità: Virata, Abbattuta, Bolina, Poppa, Partenza; 8 livelli a soglie fisse per categoria, su più anni, mai persi |
| **Obiettivo dell'uscita** | uno, sull'abilità più indietro |
| **XP e grado** | presenza + obiettivo + record, con tetto per uscita; Mozzo → Marinaio → Gabbiere → Nostromo → Capitano → Ammiraglio |
| **Medaglie** | prime volte, volume, qualità (serie di manovre pulite), versatilità; mai per vento forte o velocità massima |
| **Serie** | in **settimane**, con pause automatiche concesse: nessuna spinta a uscire col brutto |
| **Debrief** | a fine uscita: cosa è migliorato, XP, medaglie, prossimo obiettivo |
| **Stagione** | riepilogo di fine anno |
| **Confronto** | "nell'ultimo mese sei uscito più del 90% degli altri", mostrato solo all'interessato |
| **Classifiche** | solo per chi aderisce: mensili, per gruppo/circolo o istanza |

**Percentuali:** aggregati anonimi, solo con un gruppo minimo (proposta: 20 utenti
attivi); sotto, restano le soglie fisse. L'istanza self-hosted è la comunità.
Attività (uscite, miglia, manovre): tutti insieme; qualità: per categoria e vento.

**Classifiche:** adesione esplicita (per i minorenni serve il consenso di chi ne è
responsabile), soprannome ammesso. Voci: più in acqua, miglior manovratore, più
migliorato; mai velocità. Leghe settimanali solo con molti utenti.

**Equipaggio (proposta):** stesso risultato a entrambi, sommato nel profilo di
ciascuno; in più medaglie di coppia (uscite e serie con lo stesso compagno) e
contatori per ruolo, senza punteggi diversi.

Anti-abuso: contano solo manovre vere (velocità minima prima, distanza tra una e
l'altra, non rifiutate), con un massimo per uscita. Al lancio si rielaborano le
uscite esistenti. Il livello non scende se un'analisi viene rifatta.

## 2b. Taratura per tipo di barca

I valori grezzi non si confrontano tra classi (F18 e Hobie compresi). Ogni misura
diventa un **punteggio 0-100 rispetto al riferimento della propria classe**; i
punteggi, non i metri, sono confrontabili in classifica.

- Riferimento cercato in ordine: classe → famiglia (deriva in doppio, singolo,
  catamarano sportivo, catamarano da spiaggia) → tipo di scafo. Barca senza classe
  né scafo: solo medaglie di attività.
- Ogni riferimento è per misura, classe/famiglia e fascia di vento.
- È un file di dati versionato, non codice. All'inizio valori provvisori per
  famiglia; una classe passa ai propri quando ha dati sufficienti (proposta: 200
  manovre da almeno 10 barche), con un comando di ricalibrazione.
- Una ritaratura cambia gli obiettivi futuri, mai medaglie e livelli ottenuti.

**Metri persi:** avanzamento atteso al ritmo assestato (media tra prima e dopo la
manovra) meno quello reale, lungo la bisettrice tra rotta d'entrata e d'uscita, in
una finestra fissa di 30 s. Non richiede una fonte di vento. La singola manovra è
molto dispersa: si giudica la mediana di almeno 5.

## 2c. Valori di partenza (provvisori, 10/12/2026)

**Virata**, metri persi in lunghezze barca (`loa_m` della classe, altrimenti la
tipica della famiglia), vento medio 8-14 nodi, acqua piatta:

| Famiglia | Ottimo (punti 90) | Buono (70) | Base (50) |
|---|---|---|---|
| Deriva, doppio o singolo (420, FJ, 470) | 0,5 | 1 | 2 |
| Catamarano sportivo (F18, Tornado) | 3 | 4,5 | 6 |
| Catamarano da spiaggia (Hobie 16, Dart 18) | 3,5 | 5 | 7 |

**Abbattuta** (stima più debole): deriva 0,5 / 1 / 2; catamarani 1 / 2 / 3,5.
Vento sotto 8 o sopra 14 nodi: valori × 1,3; vento ignoto: valori del medio.
Punteggio interpolato, da 100 (nessuna perdita) a **0 al doppio della base o
oltre**; anche una manovra non chiusa vale 0.

**Progressione su più anni.** Imparare la vela è lungo. Chi esce tutto l'anno
avanza prima; chi esce solo d'estate non deve restare fermo né vedere tutti
uguali. Le richieste si contano in **uscite, non in mesi**.

| Livello | Punteggio (mediana) | Richiede |
|---|---|---|
| 1 | nessuno | 3 uscite con manovre valide |
| 2 | ≥ 30 | 3 uscite |
| 3 | ≥ 45 | 5 uscite |
| 4 | ≥ 60 | 8 uscite |
| 5 | ≥ 70 | 10 uscite, 2 fasce di vento |
| 6 | ≥ 75 | 12 uscite, 3 fasce di vento |
| 7 | ≥ 85 | 20 uscite in 3 fasce, in due anni diversi |
| 8 | ≥ 90 | 30 uscite in 3 fasce, in due anni diversi |

- Il livello resta. La **forma** (punteggio delle ultime uscite) può scendere ed è
  quella usata in classifica; dopo 3 mesi di pausa risulta "a riposo", non cala, e
  le prime 2 uscite di ripresa non contano.
- La frequenza dà XP; **solo la qualità** dà i livelli, così uscire tanto non basta.

**XP** (uscita di almeno 20 min): presenza 20, obiettivo 30, record 20, tetto 70.
**Gradi** (I-II-III): Mozzo 0, Marinaio 150, Gabbiere 800, Nostromo 2500, Capitano
6000, Ammiraglio 12000. Ipotesi a 40 XP per uscita:

| Grado | Solo estate (~15 uscite l'anno) | Tutto l'anno (~35) |
|---|---|---|
| Marinaio | prima estate | primo mese |
| Gabbiere | seconda estate | prima stagione |
| Nostromo | 4-5 anni | 2 anni |
| Capitano | circa 10 anni | 4-5 anni |

Un passo I-II-III vale al massimo un'estate fino a Nostromo. **Obiettivo di
stagione:** lo sceglie l'utente all'inizio (es. 10 uscite, +1 livello in virata),
quindi è raggiungibile al proprio ritmo.

**Fonti e limiti.** Misure del 10/12/2026 su 10 uscite (escluse due Mirror con
manovre male interpretate), con vento Open-Meteo corretto dalle manovre come fa l'app (senza stazioni reali):

| Barca | Uscite | Virate misurate | Mediana persa | Lunghezze | Metà centrale |
|---|---|---|---|---|---|
| 470 | 4 | 40 | circa 3,7 m | 0,8 | 1 – 6,5 m |
| Mirror (3,30 m) | 4 | 33 | 3,4 m | 1,0 | 0 – 6 m |
| Wingfoil | 2 (misure quasi tutte da una) | 25 | 47 m | non ha senso | 30 – 54 m |

Le soglie in lunghezze reggono su due derive diverse. Una virata su cinque (470) o
su quattro (Mirror) risulta in guadagno. Le abbattute di deriva sono poche e molto
disperse: non ancora da punteggio. Il wingfoil è un'altra scala (in virata scende
dal foil): serve una famiglia a sé, in metri, e dati di più rider. Catamarani e
moltiplicatori restano stime mie; per i catamarani Dellenbaugh (Speed & Smarts
#155) dice solo che in virata si fermano quasi. Da ricalibrare (B1) prima del
lancio, mirando a una mediana amatoriale di 50.

## 3. Architettura

**L'E1 arbitra in tempo reale, `xgsail` stabilisce il risultato.** L'unità calcola
un punteggio provvisorio e scrive un marcatore (inizio/fine esercizio, parametri)
nella sessione, sul modello di `watch_race.csv` (`docs/device-protocol.md` §9.3).
Il backend ricalcola dalla traccia: stesso metodo per telefono e orologio,
rielaborabile, un solo posto da correggere.

1. **Registro metriche:** funzioni pure sull'analisi esistente.
2. **Registro giochi e badge:** dati (`id`, metrica, parametri, soglie, strumenti
   richiesti) in `backend/gamification.py`; testi nell'i18n del frontend.
3. **Valutatore:** dopo l'upsert dell'analisi.
4. **Presentazione:** app; sull'E1 una schermata per gioco.

Persistenza: `user_achievements(user_id, achievement_id, tier, unlocked_at,
session_id, seen_at)` con UNIQUE `(user_id, achievement_id, tier)`, mai revocato;
`session_game_results(session_id, game_id, attempt, score, params, wind_band)`,
sostituito a ogni rielaborazione. Destinatari: `session_crew`. Nessuna tabella di
notifiche.

## 4. Cosa c'è già e cosa manca

- Manovre: `recovery_time_sec`, `speed_loss_kts`, durata e angolo ci sono.
  `distance_lost_m`: calcolato dal 10/12/2026 sul branch
  `feat/maneuver-distance-lost` (B0, fatto).
- VMG e vento reale per sessione: ci sono quando c'è una fonte vento.
- **% di polare: non disponibile.** Le colonne esistono ma l'analisi non le
  riempie (manca una polare di riferimento): non va usata nell'MVP.
- `progress.py` dà totali e riepiloghi: estendere. Nessun badge esistente.
- E1: GNSS, IMU, vento BLE opzionale, mesh con OCS di flotta; **niente cicalino,
  un solo pulsante**.

## 5. I giochi

| Gioco | Come si gioca | Punteggio | Serve | Fase |
|---|---|---|---|---|
| **Partenza perfetta** | linea virtuale, countdown 5-4-1-0 | metri dalla linea allo sparo e velocità rispetto alle proprie; in anticipo = 0 | GNSS, A5 | 1 |
| **Virata pulita** | serie di 5 virate (o abbattute) | metri persi, contro la propria mediana in quella fascia di vento | GNSS | 1 |
| **Rotta ferma** | tieni rotta ± 5° | secondi consecutivi | bussola | 1 |
| **Barca piatta** | 60 s di bolina | oscillazione dello sbandamento rispetto al proprio solito | IMU fissata allo scafo | 2 |
| **Colpo d'occhio** | taglia la linea a un tempo scelto | errore in secondi | GNSS | 2 |
| **VMG in serie** | resta sopra la tua mediana | secondi consecutivi | vento (sensore o impostato) | 2 |
| **Il tuo fantasma** | stesso lato tra due boe virtuali | distacco dal proprio record | GNSS | 3 |
| **Partenze di flotta** | più barche, unità giuria arma la linea | classifica e OCS | mesh (in gran parte già scritta) | 2 |
| **Percorso virtuale** | boe condivise, nessun gommone | tempo e ordine di arrivo | nuovo messaggio mesh | 3 |

Fase 1 su un solo E1 (o solo app, a posteriori, per virate e rotta). La mesh non è
cifrata né autenticata: punteggi di flotta solo amichevoli.

## 6. MVP

Solo app, nessun firmware:

1. XP, grado, serie settimanale e percentuali di attività.
2. Tre abilità: Virata, Abbattuta, Costanza.
3. ~12 medaglie (prima uscita, prima serie di 5 virate, 10 e 50 uscite, 100 e 500
   miglia, 50 e 500 virate, 4 e 12 settimane, primo record, prima regata).
4. Obiettivo dell'uscita e debrief.

Stato (10/12/2026): MVP realizzato, regole in `docs/gamification.md`. Differenze
dal piano: tutto calcolato in lettura (nessuna tabella `session_game_results`,
solo gli sblocchi sono salvati) e nessun obiettivo di stagione.

Poi classifiche mensili con adesione, Bolina e Partenza, quindi gli esercizi live
sull'E1.

## 7. Vincoli del repo

- Debrief solo sul dettaglio sessione; in una lista va precaricato in batch.
- Metriche personali mai in payload pubblici; nessuna riesposizione di
  `sessions.notes`.
- Modifiche a `backend/db/models/`: migrazione con `downgrade()` e i tre comandi
  Alembic. Testo libero: tipi `RichText*`.

## 8. Unità di lavoro

| # | Unità | Modello | Contenuto |
|---|---|---|---|
| B0 | Calcolo di `distance_lost_m` nel worker, con test su tracce | opus | definizione di 2b |
| B1 | Inventario metriche e loro copertura reale sulle sessioni esistenti | sonnet, sola lettura | quante hanno vento e `distance_lost_m` |
| B2 | Modelli, registri, migrazione | opus | idempotenza, crew, privacy |
| B3 | Valutatore + test, compresa la rielaborazione senza doppioni | sonnet | |
| B4 | Endpoint e schemi | sonnet | |
| B5 | Debrief in `SessionDetail`, badge in `ProgressPage`, i18n | sonnet | CSS Module |
| B6 | `docs/gamification.md`, gotcha in `.ffcode/context.md` | haiku | |
| B7 | E1: motore esercizi (avvio, stato, punteggio, marcatore) + Virata pulita | opus | dopo A2 e B3 |

Ordine: B0 → B1 → B2 → (B3, B4) → B5 → B6 → B7. "Fatto" = `ff check` e i comandi Alembic.

## 9. Decisioni

- Prese (10/12/2026): XP e gradi sì; soglie fisse e confronti generali accanto al
  miglioramento personale; classifiche per chi aderisce.
- Aperte: equipaggio (vedi proposta); valori dei riferimenti, da fissare dopo B0 e B1.
