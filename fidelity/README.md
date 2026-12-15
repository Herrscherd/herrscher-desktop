# Banc de fidélité

Le banc compare chaque écran de l'app à sa maquette dans `design/maquettes/`. Il mesure
les blocs marqués `data-fid` (position, taille, styles calculés) et la différence de pixels.

## Lancer le banc

```sh
node --test fidelity/diff.test.ts fidelity/expected.test.ts fidelity/fonts.test.ts fidelity/viewport.test.ts
pnpm vite build --mode fidelity
pnpm vite preview --port 4173 --strictPort
node fidelity/compare.ts
```

Le rapport est écrit dans `fidelity/report/` (`summary.md`, captures, écarts par écran).

## Écrans

`fidelity/screens.json` liste les écrans. Chaque écran porte un `status` :

- `conforme` : aucun écart structurel et au plus `maxPixelsDiffering` pixels différents. Tout
  écart fait échouer le job.
- `en-cours` : les écarts sont connus. Ils sont gelés dans `fidelity/expected.json`.

## Écarts gelés

`fidelity/expected.json` contient, pour chaque écran `en-cours`, la liste exacte des écarts
mesurés (fid, propriété, valeur de la maquette, valeur de l'app). Le job échoue si l'ensemble
mesuré diffère de cette liste, dans les deux sens :

- un écart absent du fichier est une régression ;
- un écart gelé qui ne se mesure plus oblige à mettre le fichier à jour, pour que la
  correction soit consignée.

Une entrée sans écran `en-cours` correspondant fait aussi échouer le job.

Pour régénérer le fichier après une correction ou un changement de maquette :

```sh
pnpm vite build --mode fidelity
pnpm vite preview --port 4173 --strictPort
node fidelity/compare.ts --update-expected
```

Relire le diff de `expected.json` avant de le committer : chaque ligne retirée est une
correction, chaque ligne ajoutée est un écart nouveau qu'il faut justifier dans la PR.

## Tests du comparateur

`diff.test.ts` couvre la comparaison des instantanés, `expected.test.ts` la dérive par rapport
à `expected.json` (ensemble identique, écart ajouté, écart disparu).
