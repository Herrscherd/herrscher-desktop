# Banc de fidélité

Le banc compare chaque écran de l'app à sa maquette dans `design/maquettes/`. Il mesure
les blocs marqués `data-fid` (position, taille, styles calculés) et la différence de pixels.

## Lancer le banc

```sh
node --test fidelity/boxes.test.ts fidelity/diff.test.ts fidelity/fonts.test.ts fidelity/measure.test.ts fidelity/settle.test.ts fidelity/viewport.test.ts
pnpm vite build --mode fidelity
pnpm vite preview --port 4173 --strictPort
node fidelity/replies.ts
node fidelity/journeys.ts
node fidelity/compare.ts
```

Variable `FIDELITY_SCREENS` : noms d'écrans séparés par des virgules (ex. `FIDELITY_SCREENS=SubagentsSalon`). Le banc ne mesure que ceux-là et saute les contrôles de boîtes ; un nom inconnu échoue.

Le rapport est écrit dans `fidelity/report/` (`summary.md`, captures, écarts par écran).

## Réponses de démonstration

`fidelity/replies.ts` ouvre tous les écrans de `ui/src/fixture/screens.ts`. Il échoue si un écran
reste vide, lève une erreur, envoie une commande sans réponse ou montre l'anneau de focus sur l'entrée
courante sans que le clavier ait servi. Une commande que l'écran doit voir
refusée se déclare dans `refused`, une commande qui ne doit jamais répondre dans `unanswered`.

## Parcours

`fidelity/journeys.ts` clique dans les écrans de démonstration comme une personne : chaque parcours
passe d'un écran à l'autre et échoue si un bouton manque ou ne mène pas où il doit.

Un parcours peut aussi retenir des réponses pour regarder l'écran pendant le chargement :
`&held=worktree,forge` garde les réponses de ces familles de commandes jusqu'à l'événement
`fixture-release` de la fenêtre. Les boîtes relevées avant et après doivent être les mêmes : rien ne
saute sous la souris quand les données arrivent.

## Écrans

`fidelity/screens.json` liste les écrans. `ready` nomme le `data-fid` à attendre avant de mesurer, ou
la liste de ceux qui prouvent ensemble que toutes les données de l'écran sont arrivées : un bloc
présent dès le chargement ne suffit pas. Chaque écran porte un `status` :

- `conforme` : aucun écart structurel et au plus `maxPixelsDiffering` pixels différents. Tout
  écart, et toute mesure de pixels impossible, fait échouer le job. Un pixel ne compte comme
  différent que si un canal s'écarte de plus de `channelTolerance` niveaux sur 255 : le lissage
  des glyphes varie de quelques niveaux d'une exécution à l'autre.
- `en-cours` : les écarts mesurés sont affichés dans le rapport sans faire échouer le job. Une
  erreur de mesure ou un `data-fid` dupliqué le fait échouer, quel que soit le statut.

Avant chaque capture, le banc coupe les animations, attend la fin de celles qui courent encore, puis
une mise en page immobile. Le texte est lissé en gris des deux côtés : avec le lissage sous-pixel, un
menu en `position: fixed` au-dessus d'une zone défilante reçoit sa propre couche et perd ce lissage,
et la mesure compterait tout son texte alors que l'écran est le même.

## Contrôles de boîtes

`boxChecks` dans `fidelity/screens.json` vérifie des propriétés de boîtes sur l'app seule,
sans maquette ni score de pixels. Chaque contrôle indique :

- `inside` : paires `{ inner, outer }` dont la boîte `inner` doit rester dans la boîte `outer`,
  à au moins `margin` pixels de ses bords quand la paire en donne une, et jusqu'à son bas avec
  `toBottom`.
- `untruncated` : `data-fid` dont le texte ne doit pas être tronqué par une ellipse.
- `apart` : `data-fid` dont les boîtes ne doivent pas se chevaucher deux à deux.
- `oneLine` : `data-fid` dont chaque texte doit tenir sur une ligne.
- `maxHeight` : facultatif, paires `{ fid, px }` donnant la hauteur à ne pas dépasser.

Tout échec fait échouer le job, et les résultats figurent dans la section « Boîtes » du rapport.
