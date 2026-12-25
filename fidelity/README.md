# Banc de fidélité

Le banc compare chaque écran de l'app à sa maquette dans `design/maquettes/`. Il mesure
les blocs marqués `data-fid` (position, taille, styles calculés) et la différence de pixels.

## Lancer le banc

```sh
node --test fidelity/boxes.test.ts fidelity/diff.test.ts fidelity/fonts.test.ts fidelity/measure.test.ts fidelity/viewport.test.ts
pnpm vite build --mode fidelity
pnpm vite preview --port 4173 --strictPort
node fidelity/compare.ts
```

Variable `FIDELITY_SCREENS` : noms d'écrans séparés par des virgules (ex. `FIDELITY_SCREENS=SubagentsSalon`). Le banc ne mesure que ceux-là et saute les contrôles de boîtes ; un nom inconnu échoue.

Le rapport est écrit dans `fidelity/report/` (`summary.md`, captures, écarts par écran).

## Écrans

`fidelity/screens.json` liste les écrans. Chaque écran porte un `status` :

- `conforme` : aucun écart structurel et au plus `maxPixelsDiffering` pixels différents. Tout
  écart, et toute mesure de pixels impossible, fait échouer le job. Un pixel ne compte comme
  différent que si un canal s'écarte de plus de `channelTolerance` niveaux sur 255 : le lissage
  des glyphes varie de quelques niveaux d'une exécution à l'autre.
- `en-cours` : les écarts mesurés sont affichés dans le rapport sans faire échouer le job. Une
  erreur de mesure ou un `data-fid` dupliqué le fait échouer, quel que soit le statut.

## Contrôles de boîtes

`boxChecks` dans `fidelity/screens.json` vérifie des propriétés de boîtes sur l'app seule,
sans maquette ni score de pixels. Chaque contrôle indique :

- `inside` : paires `{ inner, outer }` dont la boîte `inner` doit rester dans la boîte `outer`.
- `untruncated` : `data-fid` dont le texte ne doit pas être tronqué par une ellipse.
- `apart` : `data-fid` dont les boîtes ne doivent pas se chevaucher deux à deux.

Tout échec fait échouer le job, et les résultats figurent dans la section « Boîtes » du rapport.
