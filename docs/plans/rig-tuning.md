# Regolazioni: registro di rig tuning per barca

Fasi 1 e 2 implementate (scheda **Regolazioni** nel quaderno della barca e
"Regolazioni usate" nella pagina dell'uscita); le altre sono da fare. Spunto: l'app
[Rig-Sense di Spinlock](https://apps.apple.com/us/app/spinlock-rig-sense/id1002143905),
che ha due concetti, i **template** (quali controlli e quali fasce di vento) e i **log**
(i valori messi quel giorno, con vento, mare e vele), più confronto storico, un
convertitore di tensione e guide di regolazione precaricate.

## Cosa abbiamo già

- `boat_notes`: quaderno di testo libero per barca (lettura ai membri, scrittura a chi gestisce).
- `sessions.notes`: diario per uscita, dell'equipaggio.
- `session_legs` e `session_stats`: VMG, TWA, sbandamento, velocità, % polare.
- Vento stimato per ogni sessione, senza che nessuno lo scriva a mano.

Manca il dato strutturato: oggi "sartie a 28, rake 6,42" sta in un testo, e non si può
cercare né confrontare. Il vantaggio su Rig-Sense è che noi sappiamo **com'è andata**:
un log legato a un'uscita ha il vento misurato e le prestazioni.

## Come funziona Rig-Sense

Dal [manuale](https://www.rssailingstore.com/files//9ce12a50-80a7-49fc-a566-a85f00f3ca8e/3425-Spinlock_Rig-Sense_App_Instructions.pdf)
(versione vecchia, l'app attuale può differire):

- Una **tabella**: in colonna le fasce di vento (TWS in nodi), in riga le regolazioni
  (sartie, basse, alte, outhaul...). Le celle sono testo libero (`230kg`, `3`, `Tight`).
- Una colonna è marcata come **base**, il punto di partenza.
- Il **template** è la tabella vuota (righe e fasce). Un **file** è una sua copia compilata,
  con data, nota e fino a 3 foto. Cambiare il template non tocca i file già creati.
- Si condividono sia template sia file.

## Modello

| Cosa | Dove |
|---|---|
| `rig_sheets` (+ `rig_sheet_photos`) | tabella di una barca: righe e fasce, celle, colonna base, nota, foto, data |
| template di classe | `frontend/src/components/rig/templates.ts`: solo nomi delle regolazioni e fasce |

I template sono testo dell'interfaccia, quindi non stanno nel database. Un template di
barca non serve: si copia una tabella esistente. Una scheda con `session_id` registra
cosa si è usato in quell'uscita: è una copia, quindi cambiare la tabella di partenza non
riscrive lo storico.

Righe, fasce e celle stanno in colonne JSON validate dai DTO. Vele e fiocchi non sono un
concetto a parte: sono una riga della tabella, o una scheda in più.

## Classi

Template forniti, in quest'ordine:

1. Olimpiche con un rig da regolare: ILCA 6, ILCA 7, 470, 49er, 49erFX, Nacra 17.
2. Diffuse: 420, 29er, Tornado, Formula 18, Hobie, Dart.

iQFOiL e Formula Kite restano fuori. Forniamo i **nomi** delle regolazioni e le fasce,
non i valori: le guide sono di velerie e classi, e si pubblicano solo col loro permesso.

## Permessi

Tutti i membri della barca leggono e creano schede, e modificano le proprie. Chi gestisce
la barca modifica ed elimina tutto e sceglie la scheda di riferimento. Niente di tutto
questo entra nel payload pubblico della barca.

## Interfaccia

- Nel quaderno della barca una terza scheda, **Regolazioni**: la scheda di riferimento in
  alto, le altre sotto per data.
- "Nuova scheda" parte da un template o copiando una scheda esistente.
- Nella pagina dell'uscita, "Regolazioni usate", con la colonna del vento stimato evidenziata.
- In acqua (app nativa) la tabella si legge offline (da fare).

## Fasi

1. **Tabelle**: template di classe, schede per barca, nota e foto.
2. **Uscite**: scheda collegata all'uscita, vento proposto dalla sessione.
3. **Confronto**: a parità di fascia, VMG di bolina e % polare per ogni regolazione.
   Indicazione, non verdetto: equipaggio, mare e corrente pesano quanto il rig.
4. **Condivisione** di schede e template tra barche.

Dopo: convertitore di tensione Loos (le tabelle dipendono da strumento e diametro del cavo).
