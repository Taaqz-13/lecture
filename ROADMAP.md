# Lecture

App iPhone (PWA) de suivi de lecture. Statique, zéro build, zéro dépendance.

- Ce dépôt est public et ne contient QUE l'app vide : jamais de livre, d'avis ni de donnée personnelle ici, tests et historique compris.
- Données : `localStorage` + `data.json` dans un dépôt privé, via un jeton fine-grained collé dans Réglages.
- Tests : `node tests/run.js`. Icônes : `node tools/make-icons.js`.
- À chaque mise en ligne : changer `CACHE` (sw.js) et `VERSION` (app.js).

## Choix
- Avant lecture, les étoiles = l'envie ; ensuite, la note. Deux livres en cours au plus.
- « Je lis quoi maintenant » : envie, humeur, longueur, livre déjà possédé (`Store.proposer`).
- Idées à retenir remontrées 7 puis 30 jours après leur écriture, à l'ouverture de l'app (pas de notification).
- Ajout express : analyse locale de la phrase + recherche Open Library (pas d'IA dans une page statique).
