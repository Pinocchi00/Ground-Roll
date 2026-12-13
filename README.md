# Ground and Roll

Une carrière de MMA aux dés, dans l’univers de Cage Legacy. Pensé pour le téléphone.

**Jouer : https://pinocchi00.github.io/Ground-Roll/**

Pour l’avoir comme une application, même sans réseau :

- **iPhone** : ouvre le lien dans Safari, touche Partager, puis « Sur l’écran d’accueil ».
- **Android** : ouvre le lien dans Chrome, touche le menu ⋮, puis « Ajouter à l’écran d’accueil ».

La carrière est gardée sur l’appareil. Elle ne passe pas d’un téléphone à l’autre.

## Travailler sur le jeu

Il faut Node 22.12 ou plus récent.

```sh
npm ci
npm run dev      # le jeu, rechargé à chaque changement
npm test         # les tests
npm run build    # le site, dans dist/
npm run sim      # des carrières entières jouées par des robots
```

Chaque envoi sur `main` lance les tests, puis met le site à jour.

## Crédits

- Sons : enregistrements CC0 de Shane Vincent, Versilian Studios et Kenney. Le détail est dans [LICENCES.md](src/assets/sons/LICENCES.md).
- Polices : Saira, d’Omnibus-Type, sous licence [OFL 1.1](src/assets/OFL-Saira.txt).
