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

## Pièges déjà corrigés (v2.1), à ne pas réintroduire
- Menu de statut ouvert pendant une synchro : le rendu attend sa fermeture, sinon le choix est perdu.
- Saisie en cours gardée si l'iPhone ferme l'app (`lecture.brouillon.v1`).
- Clavier fermé avant d'afficher les résultats de l'ajout express ; Entrée lance la recherche.
- Emojis affichés seulement : ils ne font jamais partie des valeurs enregistrées.
- Lien personnel `#livres=...` (`Store.depuisLien`) : les livres sont dans le lien, jamais dans le dépôt. Ne pas l'écrire ici.
- iPhone : l'icône de l'écran d'accueil perd la partie `#` du lien et n'a pas la mémoire de Safari (essai v2.3 raté). Passage par le presse-papiers : « Copier » dans Safari, « Coller » dans l'app.
