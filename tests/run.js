'use strict';
const assert = require('assert');
const fs = require('fs'), path = require('path');
const S = require('../js/store.js'), X = require('../js/express.js');
const J = 86400000;
S.load();
assert.equal(S.all().length, 0, 'le code public ne contient aucun livre');
S.applyDoc({ books: {
  a: { titre: 'A', note: 4, statut: 'commencer', humeur: 'Rire', duree: 'court', updatedAt: 1 },
  b: { titre: 'B', statut: 'acheter', humeur: 'Apprendre', duree: 'long', updatedAt: 1 },
  c: { titre: 'C', note: 9, statut: 'zzz', updatedAt: 1 } } });
assert.equal(S.get('a').envie, 4); assert.equal(S.get('a').note, 0); /* reprise v1.0 */
assert.equal(S.get('c').envie, 5); assert.equal(S.get('c').statut, 'acheter');
/* proposition */
assert.equal(S.proposer('court', 'Rire')[0].b.id, 'a');
S.save('c', { statut: 'jete' });
assert.equal(S.proposer('long', 'Apprendre')[0].b.id, 'b');
assert.equal(S.proposer().length, 2);
/* rappels 7 et 30 jours */
S.save('a', { statut: 'lu', idee1: 'x', note: 5 });
const t = S.get('a').retenuLe;
assert.equal(S.aRevoir(t + 6 * J).length, 0); assert.equal(S.aRevoir(t + 7 * J).length, 1);
S.revu('a', t + 8 * J);
assert.equal(S.aRevoir(t + 29 * J).length, 0); assert.equal(S.aRevoir(t + 30 * J).length, 1);
S.revu('a', t + 31 * J); assert.equal(S.aRevoir(t + 99 * J).length, 0);
S.save('a', { idee2: 'y' }); assert.equal(S.get('a').rappels, 2);
S.save('a', { action: 'un', actionFaite: true }); S.save('a', { action: 'deux' }); assert.equal(S.get('a').actionFaite, false);
/* fusion : l'ancien n'ecrase pas, un supprime ne revient pas */
S.applyDoc({ books: { a: { titre: 'vieux', updatedAt: 2 } } }); assert.equal(S.get('a').titre, 'A');
S.remove('b'); S.applyDoc({ books: { b: { titre: 'B', updatedAt: 1 } } }); assert.equal(S.get('b'), null);
['a', null, { books: [] }, { books: { z: 3 } }].forEach(d => S.merge(S.doc, d));
assert.equal(S.stable(S.merge(S.doc, S.doc)), S.stable(S.doc));
/* lien personnel : ajoute, n'ecrase pas, ne ressuscite pas, refuse le reste */
const lien = l => 'https://x/#livres=' + Buffer.from(JSON.stringify(l)).toString('base64url');
const L = lien([['l1', 'Été', 'Moi', 'Ma liste', 'court', 'Rire'], ['l2', 'Deux', '', '', '', '']]);
assert.equal(S.depuisLien(L), 2); assert.equal(S.get('l1').titre, 'Été');
S.save('l1', { note: 3 }); S.remove('l2');
assert.equal(S.depuisLien(L), 0); assert.equal(S.get('l1').note, 3); assert.equal(S.get('l2'), null);
assert.equal(S.depuisLien('bonjour'), -1); assert.equal(S.depuisLien('#livres=abc'), -1); assert.equal(S.depuisLien(lien([null, ['<b>', 'x']])), 0);
/* ajout express */
const e = (s, q, r, d) => assert.deepEqual(X.analyser(s), { q, reco: r, recoDetail: d }, s);
e('Sapiens de Harari, vu sur YouTube chez untel', 'Sapiens de Harari', 'YouTube', 'chez untel');
e('le livre Atomic Habits recommandé par un pote', 'Atomic Habits', 'Ami', '');
e('Dune (podcast Génération X)', 'Dune', 'Podcast', 'Génération X');
e('Dune de Frank Herbert, reco d\'un pote', 'Dune de Frank Herbert', 'Ami', '');
e('L\'ami retrouvé', 'L\'ami retrouvé', '', '');
e('Mon bel ami', 'Mon bel ami', '', '');
assert.equal(X.duree(150), 'court'); assert.equal(X.duree(0), '');
console.log('OK');
