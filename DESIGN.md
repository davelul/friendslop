# Siste hal: byggenotat

Roguelite fiske-friendslop i nettleseren. Førsteperson, 1–4 spillere, verten er fasit. Tonen er bare vas, men grafikken er flott.
All tekst i spillet er på norsk (bokmål), tørr og dum humor, ingen lange tankestreker. Stemmer og mikrofon finnes ikke (gjengen sitter på Discord).

## Lag
| Mappe | Ansvar |
|---|---|
| `src/sim/` | Regler og fysikk uten DOM/three. Kjører hos verten og i tester |
| `src/net/` | WebRTC via PeerJS |
| `src/client/` | Interpolasjon, eget kamera og bevegelse, kobler alt sammen |
| `src/render/` | Three.js. `environment.ts` (vann, himmel, øyer, partikler, etterbehandling), `models/` (alt som er ting) |
| `src/ui/`, `src/audio/` | HTML/CSS-grensesnitt og prosedyrelyd |

Kontrakter: `src/sim/types.ts`, `src/render/api.ts`, `src/ui/api.ts`. Mål og hindringer: `src/sim/boats.ts`. Innhold: `src/sim/content.ts`.

## Koordinater
Meter. Verden: y opp, vannflaten rundt 0. Båtrom: x styrbord, y opp, z akterover, baug mot -z. Yaw 0 ser mot -z, positiv yaw dreier mot venstre (three-standard).
Quat er [x,y,z,w].

## Tegnerekkefølge for vann inni båten
Alt ugjennomsiktig tegnes først. Båtmodellen har et usynlig lokk ved ripa (`colorWrite=false, depthWrite=true, transparent=true, renderOrder=2`), og havet er `transparent=true, renderOrder=3, depthWrite=true`. Slik forkastes hav under ripa inni båten. Vann i båten (slagvann) er `renderOrder=1`. Partikler er `renderOrder>=4`. Lokket skjules når båten er kantret eller synker.

## Et forløp
Lobby, så tre farvann. Hvert farvann: dag (ca. 4 min), kveld (1 min: hjem eller bli ute), natt (3,5 min, dobbel pris, storm, Draugen), havn (salg, kvote, 1 av 3 oppgraderinger, butikk, rute). Ikke nok penger til kvoten betyr at inkassoen tar båten.
Etter seier kan man fortsette på overtid i det uendelige.

## Brygga (starten)
Fase `brygge` ligger mellom lobbyen og første tur, og etter et tap. Spillerne har modus `land` og går i verdenskoordinater på plankene i `sim/kai.ts`. Ting på planken har ramme `k`. `sim/selmer.ts` styrer Selmer, selen som eier kaia: replikker, svarvalg, øvelser og avgang. Verten bestemmer alt han sier, så gruppa hører det samme. Øvelsene er å klubbe en torsk, legge den i kassa hans og fange en fisk fra kanten. Ingenting er påbudt: når alle er i båten, kaster han loss, og `R` i båten drar uten å vente. Slår du ham fem ganger, slår han tilbake. `World.brygge` er av i tester og bak menyen. `?rett` i adressen hopper over brygga.

## Hendelser til sjøs
`World.storsjo` sender en lav, ufarlig `Rogue` (under 1,3 m, `hit: true` fra start) i dønningsretningen med jevne mellomrom. Den gir de bratte veggene i vannet og rykk i kniven, men ikke vann i båten i seg selv.

`World.stepEvents` trekker en hendelse hvert halve minutt: brottsjø, tyvmåke, stim eller lekkasje. Den venter hvis noen er grepet av Draugen eller en ensom spiller kjemper med fisk. Brottsjøen er en `Rogue` som henger på bølgelista, så båt, vannhøyde og shader bruker samme formel (`rogueY`). Den treffer nøyaktig en gang. Baugen gir penger, siden og hekken gir vann.

## Kvote
Mannskapet telles ved avgang og låses for turen. Hver person etter den første legger på 60 %. Inkassoen legger på 40 % av det som er spart, med tak.

Prisen på en fisk flater ut (logaritmisk) når den passerer en fjerdedel av kvoten, så én drømmefisk monner, men betaler ikke hele husleia. Yngel under 0,3 kg teller ikke i seriebonusen.

## Stemmer om bord
`sim/radio.ts` eier `GameState.rop`: Selmer som roper resten av leksa etter båten når dere drar for tidlig, Roy fra Kyst Inkasso som presenterer seg, og Kystradioen når det er langt å kjøre. Radioen tier når noe farlig skjer. Den stenger for kvelden, og det som snakker om natta, er noe annet.

## Fra krok til kasse (versjon 2)

Fangsten går gjennom fem ledd, og hvert ledd kan gå galt på sin egen måte: kamp, klubb, sløy, bær, is.

- **Kamp:** Alt går gjennom sveivefarten `rv`, så ingenting hopper. Fisken løper til en side i rykket. Legger man stanga mot, slites den ut og snøret får fred. Tilstandene `inn` (løftes over ripa) og `hjem` (tomt snøre) binder sammen resten.
- Første rykk er hardt hos all fisk over én kilo, så det holder ikke å bare holde inne knappen.
- **Klubb:** 1 til 5 slag etter vekt. Treff i lufta teller dobbelt og øker verdien. Drapsslaget sender fisken i blikkretningen, rett i hylla om man sikter. Fire slag på en død fisk gir pudding: 65 % verdi, men tre deler plass.
- **Sløying:** `sim/sloy.ts`. Kniven eies av den som holder den. Krengning, motor, støt og folk i nærheten dytter. Karakteren ganger prisen med 0,8 til 1,8. Innvollene lokker fisk hvis de går på sjøen.
- **Is:** Fisk på dekk mister inntil halve verdien. Levende fisk i hylla rømmer og tar med seg de døde. Hylla sendes som `kjol` i GameState.
- **Gir:** `World.gear` står når roret slippes. Er ingen på dekk, stopper motoren.

## Når det går galt

Første gang kvoten ryker, tar inkassoen kassa, halve mangelen blir gjeld, og Inkasso (`sim/inkasso.ts`) blir med i samme farvann en gang til. Han veier 95 kilo, beslaglegger den dyreste fisken og kan slås på sjøen for 40 kr. Halve verdien av det han tar, går av gjelda. Ryker kvoten igjen, er det slutt.

## Langt ute

`sim/dypet.ts`. Fra 185 til 330 meter fra havna stiger `dyp` fra 0 til 1: tåke, bedre fisk, 35 % bedre pris. Én ting om gangen kommer: blekksprutarmer (klubb), falsk kai (gass, avledning eller kiling), hval (tre tut), sjøorm (mat den) og en telefon (svar).
