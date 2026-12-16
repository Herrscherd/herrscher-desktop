# Banc de fidélité

Le banc compare chaque écran de l'app à sa maquette dans `design/maquettes/`. Il mesure
les blocs marqués `data-fid` (position, taille, styles calculés) et la différence de pixels.

## Lancer le banc

```sh
node --test fidelity/diff.test.ts fidelity/fonts.test.ts fidelity/viewport.test.ts
pnpm vite build --mode fidelity
pnpm vite preview --port 4173 --strictPort
node fidelity/compare.ts
```

Le rapport est écrit dans `fidelity/report/` (`summary.md`, captures, écarts par écran).

## Écrans

`fidelity/screens.json` liste les écrans. Chaque écran porte un `status` :

- `conforme` : aucun écart structurel et au plus `maxPixelsDiffering` pixels différents. Tout
  écart fait échouer le job.
- `en-cours` : les écarts sont mesurés et affichés dans le rapport, sans faire échouer le job.
