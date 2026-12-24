# Siste hal

Roguelite fiske-friendslop i nettleseren, for én til fire. Fire voksne, én jolle og en kvote dere ikke klarer.

**Spill:** https://davelul.github.io/friendslop/

Lag en tur, send lenken til vennene, og prat på Discord. Vekt er alt: står alle på samme side, går dere rundt.

## Styring
| Tast | Gjør |
|---|---|
| WASD, mus | Gå og se |
| Mellomrom / Shift | Hopp / løp |
| Venstre museknapp | Kast, krok, sveiv, slå, øs, kast det du bærer |
| E | Motor, plukk opp, legg på is, klatre, dra opp venner |
| W / S ved roret | Gir opp og ned. Giret står når du går |
| R | Legg til kai |
| F / Q / G | Ta roret eller sløy fisk / slipp / tut |
| 1, 2, 3 | Stang, øsekar, klubbe |

**Start:** Dere møtes på brygga. Selmer er en sel, og han eier båten. Snakk med ham, klubb fisken han kaster, og hopp om bord når dere vil. Kan dere spillet, går dere rett i båten.

**Fiske:** Hold for å lade, slipp for å kaste. Klikk når det napper. Hold for å sveive, slipp når fisken rykker, eller legg stanga mot pila. Klubb fisken til den sover, sløy den mens båten ligger i ro, og legg den i kjølehylla. Storfisk må kleppes: hold E, eller la en venn gjøre det.

**Til sjøs:** Møt brottsjøen med baugen. Tut eller klubb tyvmåka før den tar fisken. Kjør til kassa med flagget for gratis utstyr, og velg om dere tar det eller sparker det på sjøen. Nattprisen stiger så lenge dere tør å bli.

## Utvikling
```
npm install
npm run dev      # http://127.0.0.1:5173
npm test         # fysikk, hele turer med roboter, nettverk med lagg
npm run build
```
Push til `main` publiserer automatisk på GitHub Pages.

Se [DESIGN.md](DESIGN.md) for oppbyggingen. Verten er fasit. Lukker verten fanen, er turen over. Noen nett blokkerer direkte forbindelse mellom spillere.
