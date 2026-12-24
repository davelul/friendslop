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

## Hendelser til sjøs
`World.stepEvents` trekker en hendelse hvert halve minutt: brottsjø, tyvmåke, stim eller lekkasje. Den venter hvis noen er grepet av Draugen eller en ensom spiller kjemper med fisk. Brottsjøen er en `Rogue` som henger på bølgelista, så båt, vannhøyde og shader bruker samme formel (`rogueY`). Den treffer nøyaktig en gang. Baugen gir penger, siden og hekken gir vann.

## Kvote
Mannskapet telles ved avgang og låses for turen. Inkassoen legger på 40 % av det som er spart, med tak.
