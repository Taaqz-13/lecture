(function () {
  'use strict';
  const VERSION = '2.5';
  const RECOS = ['YouTube', 'Instagram', 'TikTok', 'Podcast', 'Ami', 'Famille', 'Librairie', 'Article', 'Autre livre'];
  const EMO = {
    'YouTube': '▶️', 'Instagram': '📸', 'TikTok': '🎵', 'Podcast': '🎙️', 'Ami': '👋', 'Famille': '🏠', 'Librairie': '🏪', 'Article': '📰', 'Autre livre': '📕',
    'Réfléchir': '🤔', 'M\'évader': '🏝️', 'Rire': '😂', 'Apprendre': '🧠', 'Être secoué': '🤯'
  };
  const MOTS = {
    envie: ['', '😐 Un jour peut-être', '🙂 Pourquoi pas', '😊 Ça me tente', '🔥 Grosse envie', '🤩 Le prochain !'],
    note: ['', '😴 À éviter', '😕 Bof', '🙂 Sympa', '😍 Très bon', '🏆 Coup de cœur']
  };
  const BROUILLON = 'lecture.brouillon.v1';
  const $ = function (s) { return document.querySelector(s); };
  const ui = { tab: 'livres', vue: 'statut', filtre: 'tout', q: '', edit: null, draft: null, choix: {}, rang: 0, depart: '', focus: null };

  function h(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\'': '&#39;' }[c]; });
  }
  function nomStatut(id) { return Store.STATUTS.find(function (s) { return s.id === id; }).nom; }
  function emoStatut(id) { return Store.STATUTS.find(function (s) { return s.id === id; }).emo; }
  function emo(v, defaut) { return '<span aria-hidden="true">' + (EMO[v] || defaut || '✨') + '</span> '; }
  function uniques(champ, base) {
    const out = base.slice();
    Store.all().forEach(function (b) {
      if (b[champ] && !out.some(function (x) { return Store.sansAccent(x) === Store.sansAccent(b[champ]); })) out.push(b[champ]);
    });
    return out;
  }
  /* Pastille propre a chaque categorie, dans l'ordre de creation. */
  const PASTILLES = ['🟣', '🟠', '🔵', '🟢', '🟡', '🔴', '🟤', '⚪'];
  function pastille(liste) {
    const l = uniques('liste', []).map(function (x) {
      return { x: x, t: Math.max.apply(null, Store.all().filter(function (b) { return b.liste === x; }).map(function (b) { return b.createdAt; })) };
    });
    l.sort(function (a, b) { return (a.t < 1e6 ? 0 : 1) - (b.t < 1e6 ? 0 : 1) || (a.t < 1e6 ? b.t - a.t : a.t - b.t); });
    const i = l.findIndex(function (o) { return Store.sansAccent(o.x) === Store.sansAccent(liste); });
    return PASTILLES[(i < 0 ? 0 : i) % PASTILLES.length];
  }
  function avantLecture(s) { return s === 'acheter' || s === 'commencer'; }
  const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.7 5.8 6.3.8-4.6 4.4 1.2 6.3L12 17.2l-5.6 3.1 1.2-6.3L3 9.6l6.3-.8z"/></svg>';
  function etoiles(n) {
    let s = '';
    for (let i = 1; i <= 5; i++) s += '<i class="' + (i <= n ? 'on' : '') + '">' + STAR + '</i>';
    return '<span class="stars" role="img" aria-label="' + n + ' sur 5">' + s + '</span>';
  }

  /* ---------- Listes ---------- */
  function entete(titre) {
    return '<header class="top"><h1><span aria-hidden="true">' + (titre === 'Livres' ? '📚' : '⭐') + '</span> ' + titre + '</h1><button class="gear" data-act="reglages" aria-label="Réglages">' +
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/></svg>' +
      '<span class="syncdot"' + (Sync.status === 'error' ? '' : ' hidden') + '></span></button></header>';
  }

  function ligne(b, sansListe) {
    const reco = [b.reco, b.recoDetail].filter(Boolean).join(', ');
    return '<li class="book s-' + b.statut + '">' +
      '<button class="b-main" data-act="open" data-id="' + h(b.id) + '">' +
        '<span class="b-t">' + h(b.titre) + '</span>' +
        (b.auteur ? '<span class="b-a">' + h(b.auteur) + '</span>' : '') +
        ((b.liste && !sansListe) || reco ? '<span class="b-m">' + [b.liste && !sansListe && pastille(b.liste) + ' ' + h(b.liste), reco && emo(b.reco, '💬') + h(reco)].filter(Boolean).join(' · ') + '</span>' : '') +
      '</button>' +
      '<div class="b-foot"><span class="pill"><span>' + emoStatut(b.statut) + ' ' + h(nomStatut(b.statut)) + '</span>' +
        '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10l5 5 5-5"/></svg>' +
        '<select data-statut="' + h(b.id) + '" aria-label="Statut de ' + h(b.titre) + '">' +
        Store.STATUTS.map(function (s) { return '<option value="' + s.id + '"' + (s.id === b.statut ? ' selected' : '') + '>' + s.emo + ' ' + s.nom + '</option>'; }).join('') +
        '</select></span>' + (avantLecture(b.statut) ? (b.envie ? etoiles(b.envie) : '') : (b.note ? etoiles(b.note) : '')) + '</div></li>';
  }

  function listeHtml() {
    const q = Store.sansAccent(ui.q);
    const livres = Store.all().filter(function (b) {
      return (ui.filtre === 'tout' || b.statut === ui.filtre) &&
        (!q || Store.sansAccent([b.titre, b.auteur, b.liste, b.reco, b.recoDetail, b.avis, b.humeur, b.idee1, b.idee2, b.idee3, b.action].join(' ')).indexOf(q) >= 0);
    }).sort(function (a, b) { return b.createdAt - a.createdAt; });
    if (!Store.all().length) {
      return '<div class="empty"><p class="gros" aria-hidden="true">📚</p><p>Aucun livre pour le moment. Ajoute le premier avec le bouton +.</p>' +
        (Sync.enabled() ? '' : '<p>Tu as ton lien personnel ? Ouvre-le dans Safari, touche « Copier mes livres », puis reviens ici.</p><button class="btn plein" data-act="coller">📋 Coller mes livres</button><button class="lien" data-act="reglages">Ouvrir les réglages</button>') + '</div>';
    }
    if (!livres.length) {
      return '<p class="empty">' + (q ? 'Aucun livre ne correspond à « ' + h(ui.q) + ' ».' : 'Aucun livre ici pour le moment.') + '</p>';
    }
    const groupes = [];
    const groupe = function (nom, cle, test, liste) {
      const l = livres.filter(test);
      if (l.length) groupes.push({ nom: nom, cle: cle, l: l, liste: liste });
    };
    if (ui.vue === 'liste') {
      livres.map(function (b) { return b.liste; }).filter(function (x, i, t) { return x && t.indexOf(x) === i; })
        .forEach(function (x) { groupe(pastille(x) + ' ' + h(x), '', function (b) { return b.liste === x; }, true); });
      groupe('📚 Sans catégorie', '', function (b) { return !b.liste; });
    } else {
      Store.STATUTS.forEach(function (st) { groupe(st.emo + ' ' + st.nom, 's-' + st.id, function (b) { return b.statut === st.id; }); });
    }
    return groupes.map(function (g) {
      return '<section><h2 class="' + (g.cle ? 'h-st ' + g.cle : 'h-cat') + '">' + g.nom + ' <span>' + g.l.length + '</span></h2><ul>' + g.l.map(function (b) { return ligne(b, g.liste); }).join('') + '</ul></section>';
    }).join('');
  }

  function retenuHtml(b) {
    const idees = [b.idee1, b.idee2, b.idee3].filter(Boolean);
    return (idees.length ? '<ul class="idees">' + idees.map(function (i) { return '<li>' + h(i) + '</li>'; }).join('') + '</ul>' : '') +
      (b.action ? '<p class="action' + (b.actionFaite ? ' faite' : '') + '"><b>' + (b.actionFaite ? '✅ Fait :' : '🎯 À faire :') + '</b> ' + h(b.action) + '</p>' : '');
  }
  function rappelHtml() {
    const b = Store.aRevoir()[0];
    if (!b) return '';
    return '<section class="rappel" aria-label="À te rappeler"><p class="r-t">💡 Ce que tu voulais retenir de <b>' + h(b.titre) + '</b></p>' + retenuHtml(b) +
      '<div class="duo">' + (b.action && !b.actionFaite ? '<button class="btn" data-act="action-faite" data-id="' + h(b.id) + '">🎯 Action faite</button>' : '') +
      '<button class="btn" data-act="revu" data-id="' + h(b.id) + '">👍 C\'est relu</button></div></section>';
  }

  /* L'app installee sur iPhone n'a ni la memoire ni le lien de Safari : on passe
     les livres par le presse-papiers. Bandeau affiche dans Safari seulement. */
  const INSTALLEE = navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches;
  function passerelleHtml() {
    if (INSTALLEE || !/#livres=/.test(location.hash)) return '';
    return '<section class="rappel"><p class="r-t"><b>📲 Mettre ces livres dans l\'icône</b></p><ol><li>Touche le bouton ci-dessous.</li><li>Ouvre l\'icône Lecture de ton écran d\'accueil.</li><li>Touche « Coller mes livres ».</li></ol>' +
      '<button class="btn plein" data-act="copier">📋 Copier mes livres</button></section>';
  }

  function vueLivres() {
    const tous = Store.all();
    const f = [{ id: 'tout', nom: 'Tout', emo: '✨' }].concat(Store.STATUTS).map(function (s) {
      const n = s.id === 'tout' ? tous.length : tous.filter(function (b) { return b.statut === s.id; }).length;
      return '<button class="s-' + s.id + '" data-act="filtre" data-v="' + s.id + '" aria-pressed="' + (ui.filtre === s.id) + '"><span class="f-n">' + s.emo + ' <b>' + n + '</b></span><span class="f-t">' + s.nom + '</span></button>';
    }).join('');
    return entete('Livres') + passerelleHtml() + rappelHtml() +
      (tous.some(function (b) { return avantLecture(b.statut); }) ? '<button class="quoi" data-act="quoi">🎲 Je lis quoi maintenant ?</button>' : '') +
      '<input id="q" type="search" placeholder="Titre, auteur, reco..." aria-label="Chercher un livre" autocomplete="off" value="' + h(ui.q) + '">' +
      '<div class="filtres">' + f + '</div><div class="vues" role="group" aria-label="Ranger les livres">' +
      [['statut', 'Par statut'], ['liste', 'Par catégorie']].map(function (v) { return '<button data-act="vue" data-v="' + v[0] + '" aria-pressed="' + (ui.vue === v[0]) + '">' + v[1] + '</button>'; }).join('') + '</div><div id="liste">' + listeHtml() + '</div>';
  }

  function vueAvis() {
    const l = Store.all().filter(function (b) { return b.avis || b.statut === 'lu'; })
      .sort(function (a, b) { return b.note - a.note || (b.luLe || 0) - (a.luLe || 0); });
    const an = new Date().getFullYear();
    const lus = l.filter(function (b) { return b.statut === 'lu' && b.luLe && new Date(b.luLe).getFullYear() === an; }).length;
    return entete('Mes avis') + (lus ? '<p class="bilan">🏆 <b>' + lus + '</b> ' + (lus > 1 ? 'livres lus' : 'livre lu') + ' en ' + an + '</p>' : '') + (l.length ? '<ul>' + l.map(function (b) {
      return '<li class="book s-' + b.statut + '"><button class="b-main" data-act="open" data-focus="avis" data-id="' + h(b.id) + '">' +
        '<span class="b-t">' + h(b.titre) + '</span>' + (b.auteur ? '<span class="b-a">' + h(b.auteur) + '</span>' : '') +
        (b.note ? etoiles(b.note) : '') +
        (b.avis ? '<span class="b-avis">' + h(b.avis) + '</span>' : '<span class="b-add">✍️ Écrire mon avis</span>') +
        (b.idee1 || b.idee2 || b.idee3 || b.action ? '<div class="b-ret">' + retenuHtml(b) + '</div>' : '') +
        (b.luLe && b.statut === 'lu' ? '<span class="b-m">Lu le ' + new Date(b.luLe).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) + '</span>' : '') +
        '</button></li>';
    }).join('') + '</ul>' : '<p class="empty">⭐ Passe un livre en « Lu » : il arrive ici pour que tu notes ce que tu en as pensé.</p>');
  }

  function render() {
    ui.attente = false;
    const enSaisie = document.activeElement && document.activeElement.id === 'q';
    /* Une copie en ligne qui arrive pendant une recherche ne ferme pas le clavier. */
    if (enSaisie && ui.tab === 'livres') $('#liste').innerHTML = listeHtml();
    else $('#view').innerHTML = ui.tab === 'avis' ? vueAvis() : vueLivres();
    document.querySelectorAll('.tab').forEach(function (t) {
      if (t.dataset.v === ui.tab) t.setAttribute('aria-current', 'page'); else t.removeAttribute('aria-current');
    });
  }

  /* Une copie en ligne qui arrive pendant que le menu de statut est ouvert le
     detruirait, et le choix serait perdu : on attend sa fermeture. */
  function menuOuvert() { const a = document.activeElement; return a && a.matches('select[data-statut]') ? a : null; }
  function renderAuto() { if (menuOuvert()) ui.attente = true; else render(); }

  /* ---------- Fiche livre ---------- */
  function puces(champ, valeurs, nouveau) {
    return '<div class="puces" data-champ="' + champ + '">' + valeurs.map(function (v) {
      return '<button type="button" data-act="puce" data-champ="' + champ + '" data-v="' + h(v) + '" aria-pressed="' + (ui.draft[champ] === v) + '">' + (champ === 'liste' ? pastille(v) + ' ' : emo(v, '💬')) + h(v) + '</button>';
    }).join('') + '<button type="button" class="plus" data-act="puce-new" data-champ="' + champ + '">+ ' + nouveau + '</button></div>';
  }
  function pucesReco() { return puces('reco', uniques('reco', RECOS.concat(ui.draft.reco && RECOS.indexOf(ui.draft.reco) < 0 ? [ui.draft.reco] : [])), 'Autre'); }
  function pucesListe() { return puces('liste', uniques('liste', ui.draft.liste ? [ui.draft.liste] : []), 'Nouvelle catégorie'); }
  function champNote() { return avantLecture(ui.draft.statut) ? 'envie' : 'note'; }
  function noteHtml() {
    let s = '';
    const n = ui.draft[champNote()];
    for (let i = 1; i <= 5; i++) s += '<button type="button" data-act="note" data-v="' + i + '" class="' + (i <= n ? 'on' : '') + '" aria-label="' + i + ' sur 5" aria-pressed="' + (i === n) + '">' + STAR + '</button>';
    return s + '<span>' + (n ? MOTS[champNote()][n] : 'Touche une étoile') + '</span>';
  }

  function pucesSimples(champ, valeurs) {
    return '<div class="puces">' + valeurs.map(function (v) {
      return '<button type="button" data-act="puce" data-champ="' + champ + '" data-v="' + h(v.id) + '" aria-pressed="' + (ui.draft[champ] === v.id) + '">' + (v.emo ? v.emo + ' ' : '') + h(v.nom) + '</button>';
    }).join('') + '</div>';
  }
  const HUM = Store.HUMEURS.map(function (x) { return { id: x, nom: x, emo: EMO[x] }; });
  /* La fiche suit le statut : envie avant lecture, note ensuite, idees une fois lu. */
  function majStatut() {
    $('#l-note').textContent = avantLecture(ui.draft.statut) ? 'Envie de le lire' : 'Note';
    $('#note').innerHTML = noteHtml();
    $('#bloc-retenir').hidden = ui.draft.statut !== 'lu';
    $('#bloc-avis').hidden = avantLecture(ui.draft.statut) && !ui.draft.avis;
  }

  function ouvrirFeuille(html) {
    ui.focus = ui.focus || document.activeElement;
    $('#sheet').innerHTML = '<div class="sh">' + html + '</div>';
    $('#sheet').hidden = false;
    $('#sheet').scrollTop = 0;
    document.body.classList.add('noscroll');
    ['#view', '#tabbar'].forEach(function (s) { $(s).inert = true; });
  }
  function fermer() {
    $('#sheet').hidden = true;
    $('#sheet').innerHTML = '';
    document.body.classList.remove('noscroll');
    ['#view', '#tabbar'].forEach(function (s) { $(s).inert = false; });
    ui.edit = ui.draft = null;
    garderBrouillon();
    render();
    if (ui.focus && ui.focus.isConnected) ui.focus.focus({ preventScroll: true });
    ui.focus = null;
  }
  function quitter() {
    if (ui.draft && JSON.stringify(ui.draft) !== ui.depart && !confirm('Quitter sans enregistrer ?')) return;
    fermer();
  }

  function fiche(id, versAvis, pre) {
    const b = id ? Store.get(id) : null;
    if (id && !b) return;
    ui.edit = id || null;
    ui.draft = { titre: '', auteur: '', statut: 'acheter', note: 0, envie: 0, reco: '', recoDetail: '', liste: '', avis: '', humeur: '', duree: '', idee1: '', idee2: '', idee3: '', action: '' };
    if (b) Object.keys(ui.draft).forEach(function (k) { ui.draft[k] = b[k]; });
    ui.depart = JSON.stringify(ui.draft);
    if (pre) Object.assign(ui.draft, pre);
    const d = ui.draft;
    ouvrirFeuille(
      '<header class="sh-top"><button type="button" data-act="quitter">Annuler</button><b id="sheet-title">' + (b ? 'Livre' : 'Nouveau livre') + '</b><button type="button" class="ok" data-act="enregistrer">Enregistrer</button></header>' +
      '<label>Titre<input data-c="titre" value="' + h(d.titre) + '" autocomplete="off" autocapitalize="sentences" enterkeyhint="next"></label>' +
      '<label>Auteur<input data-c="auteur" value="' + h(d.auteur) + '" autocomplete="off" autocapitalize="words" enterkeyhint="done"></label>' +
      '<fieldset><legend>Statut</legend><div class="puces">' + Store.STATUTS.map(function (s) {
        return '<button type="button" class="st s-' + s.id + '" data-act="puce" data-champ="statut" data-v="' + s.id + '" aria-pressed="' + (d.statut === s.id) + '">' + s.emo + ' ' + s.nom + '</button>';
      }).join('') + '</div></fieldset>' +
      '<fieldset><legend id="l-note"></legend><div class="note" id="note"></div></fieldset>' +
      '<fieldset><legend>D\'où vient la reco</legend><div id="p-reco">' + pucesReco() + '</div>' +
        '<input data-c="recoDetail" value="' + h(d.recoDetail) + '" placeholder="Qui, quelle chaîne (facultatif)" aria-label="Précision sur la reco" autocomplete="off"></fieldset>' +
      '<fieldset><legend>Pour quelle humeur</legend>' + pucesSimples('humeur', HUM) + '</fieldset>' +
      '<fieldset><legend>Longueur</legend>' + pucesSimples('duree', Store.DUREES) + '</fieldset>' +
      '<fieldset><legend>Catégorie</legend><div id="p-liste">' + pucesListe() + '</div></fieldset>' +
      '<label id="bloc-avis">Mon avis<textarea data-c="avis" rows="5" placeholder="Ce que j\'en ai pensé, ce que je retiens">' + h(d.avis) + '</textarea></label>' +
      '<fieldset id="bloc-retenir"><legend>💡 À retenir</legend><p class="aide">L\'app te les remontre après 7 jours, puis après 30 jours.</p>' +
      ['idee1', 'idee2', 'idee3'].map(function (k, i) { return '<input data-c="' + k + '" value="' + h(d[k]) + '" placeholder="Idée ' + (i + 1) + '" aria-label="Idée ' + (i + 1) + '" autocomplete="off">'; }).join('') +
      '<input data-c="action" value="' + h(d.action) + '" placeholder="🎯 Une action à faire concrètement" aria-label="Action à faire" autocomplete="off"></fieldset>' +
      (b ? '<button type="button" class="suppr" data-act="supprimer">Supprimer ce livre</button>' : ''));
    majStatut();
    if (!b && !d.titre) $('[data-c="titre"]').focus();
    else if (versAvis) $('#bloc-avis').scrollIntoView({ block: 'center' });
  }

  /* Deux livres en cours au plus : pour en commencer un autre, en finir ou en jeter un. */
  function placeEnCours(id, suite) {
    const l = Store.enCours().filter(function (b) { return b.id !== id; });
    if (l.length < Store.MAX_EN_COURS) { suite(); return; }
    ui.suite = { id: id, fn: suite };
    $('#choix').innerHTML = '<div class="ch" role="dialog" aria-modal="true" aria-labelledby="ch-t"><h2 id="ch-t">Déjà ' + l.length + ' livres en cours</h2><p>Finis-en un ou jette-le pour commencer celui-ci.</p>' +
      l.map(function (b) {
        return '<div class="ch-l"><b>' + h(b.titre) + '</b><div class="duo"><button class="btn" data-act="sortir" data-v="lu" data-id="' + h(b.id) + '">✅ Je l\'ai fini</button><button class="btn" data-act="sortir" data-v="jete" data-id="' + h(b.id) + '">🗑️ Je le jette</button></div></div>';
      }).join('') + '<button class="lien" data-act="choix-non">Annuler</button></div>';
    $('#choix').hidden = false;
    ['#view', '#tabbar', '#sheet'].forEach(function (x) { $(x).inert = true; });
    $('#choix button').focus();
  }
  function fermerChoix() {
    $('#choix').hidden = true; $('#choix').innerHTML = ''; ui.suite = null;
    const f = !$('#sheet').hidden;
    $('#sheet').inert = false; $('#view').inert = f; $('#tabbar').inert = f;
  }

  /* ---------- Je lis quoi maintenant ---------- */
  function quoi() {
    const c = ui.choix;
    const groupe = function (cle, l) {
      return '<div class="puces">' + l.map(function (v) { return '<button data-act="critere" data-champ="' + cle + '" data-v="' + h(v.id) + '" aria-pressed="' + (c[cle] === v.id) + '">' + (v.emo ? v.emo + ' ' : '') + h(v.nom) + '</button>'; }).join('') + '</div>';
    };
    const l = Store.proposer(c.temps, c.humeur);
    const p = l[ui.rang % (l.length || 1)];
    ouvrirFeuille('<header class="sh-top"><button data-act="quitter">Fermer</button><b id="sheet-title">Je lis quoi ?</b><span></span></header>' +
      '<fieldset><legend>Le temps que tu as</legend>' + groupe('temps', [{ id: 'court', nom: 'Peu', emo: '⚡' }, { id: 'moyen', nom: 'Normal', emo: '☕' }, { id: 'long', nom: 'Beaucoup', emo: '🛋️' }]) + '</fieldset>' +
      '<fieldset><legend>Ton humeur</legend>' + groupe('humeur', HUM) + '</fieldset>' +
      (p ? '<div class="propo s-' + p.b.statut + '"><p class="p-t">' + h(p.b.titre) + '</p><p class="b-a">' + h(p.b.auteur) + '</p>' +
        '<p class="p-r">' + h([p.b.humeur, (Store.DUREES.find(function (x) { return x.id === p.b.duree; }) || {}).nom, nomStatut(p.b.statut)].filter(Boolean).join(' · ')) + '</p>' +
        (p.raisons.length ? '<p class="p-r">✨ Pourquoi : ' + h(p.raisons.join(', ')) + '.</p>' : '') + '</div>' +
        '<button class="btn plein" data-act="commencer" data-id="' + h(p.b.id) + '">' + (p.b.statut === 'acheter' ? '📖 Je l\'ai, je commence' : '📖 Je commence') + '</button>' +
        (l.length > 1 ? '<button class="lien" data-act="autre">🎲 Un autre</button>' : '') : '<p class="empty">Aucun livre à lire dans ta liste.</p>'));
  }

  /* ---------- Ajout express ---------- */
  function express() {
    ouvrirFeuille('<header class="sh-top"><button data-act="quitter">Annuler</button><b id="sheet-title">Ajouter un livre</b><span></span></header>' +
      '<label>Colle ou dicte<textarea id="ex" rows="3" placeholder="Sapiens de Harari, vu sur YouTube chez untel"></textarea></label>' +
      '<button class="btn plein" data-act="ex-cherche">🔎 Chercher</button><div id="ex-r" aria-live="polite"></div>' +
      '<button class="lien" data-act="a-la-main">✏️ Remplir à la main</button>');
    $('#ex').focus();
  }
  async function chercherExpress() {
    $('#ex').blur(); /* clavier iPhone : il cachait les resultats */
    const a = Express.analyser($('#ex').value);
    if (!a.q) { toast('Écris au moins le titre'); return; }
    const jeton = ui.ex = { a: a, l: [] }, zone = $('#ex-r');
    zone.innerHTML = '<p class="aide">Recherche en cours...</p>';
    let msg = '';
    try { jeton.l = await Express.chercher(a.q); if (!jeton.l.length) msg = 'Rien trouvé dans le catalogue.'; }
    catch (e) { msg = 'Catalogue injoignable pour le moment.'; }
    if (ui.ex !== jeton || !zone.isConnected) return;
    zone.innerHTML = (a.reco ? '<p class="aide">Reco : ' + h([a.reco, a.recoDetail].filter(Boolean).join(', ')) + '</p>' : '') + (msg ? '<p class="aide">' + msg + '</p>' : '') +
      jeton.l.map(function (r, i) { return '<button class="res" data-act="ex-prendre" data-v="' + i + '"><b>' + h(r.titre) + '</b><span>' + h([r.auteur, r.pages && r.pages + ' pages'].filter(Boolean).join(' · ')) + '</span></button>'; }).join('') +
      '<button class="res" data-act="ex-prendre" data-v="-1"><b>Garder « ' + h(a.q) + ' »</b><span>Tu complètes toi-même</span></button>';
  }

  function enregistrer(ok) {
    const d = ui.draft;
    ['titre', 'auteur', 'recoDetail', 'avis', 'idee1', 'idee2', 'idee3', 'action'].forEach(function (k) { d[k] = d[k].trim(); });
    if (!d.titre) { toast('Il manque le titre'); $('[data-c="titre"]').focus(); return; }
    if (!ui.edit) { ui.filtre = 'tout'; ui.q = ''; }
    if (!ui.edit && !ok) {
      const jumeau = Store.all().find(function (b) { return Store.sansAccent(b.titre) === Store.sansAccent(d.titre); });
      if (jumeau && !confirm('« ' + jumeau.titre + ' » est déjà dans ta liste (' + nomStatut(jumeau.statut) + '). L\'ajouter quand même ?')) return;
    }
    const depart = JSON.parse(ui.depart), champs = {};
    if (!ok && d.statut === 'cours' && depart.statut !== 'cours') { placeEnCours(ui.edit, function () { enregistrer(true); }); return; }
    Object.keys(d).forEach(function (k) { if (!ui.edit || d[k] !== depart[k]) champs[k] = d[k]; });
    const nouveau = !ui.edit;
    if (Object.keys(champs).length) Store.save(ui.edit || Store.uid(), champs);
    fermer();
    toast(nouveau ? '📚 Livre ajouté' : 'Enregistré');
  }

  /* ---------- Reglages ---------- */
  function etatCopie() {
    if (Sync.status === 'syncing') return 'Copie en cours...';
    if (Sync.status === 'error') return Sync.lastError;
    if (!Sync.enabled()) return 'Tes livres sont enregistrés sur ce téléphone seulement.';
    return Sync.lastSync ? 'Dernière copie : ' + new Date(Sync.lastSync).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }) : 'Copie activée.';
  }
  function reglages() {
    ouvrirFeuille(
      '<header class="sh-top"><button type="button" data-act="quitter">Fermer</button><b id="sheet-title">Réglages</b><span></span></header>' +
      '<h2>Copie en ligne</h2><p id="etat">' + h(etatCopie()) + '</p>' +
      '<label>Jeton GitHub<input id="jeton" type="password" autocomplete="off" placeholder="github_pat_..." value="' + h(Store.settings.token) + '"></label>' +
      '<div class="duo"><button type="button" class="btn" data-act="jeton">Enregistrer et copier</button></div>' +
      '<details><summary>Créer le jeton</summary><ol><li>Sur GitHub (compte ' + h(Store.settings.owner) + ') : Settings, Developer settings, Personal access tokens, Fine-grained tokens, Generate new token.</li>' +
      '<li>Repository access : Only select repositories, puis <b>' + h(Store.settings.repo) + '</b>.</li><li>Permissions, Contents : <b>Read and write</b>.</li><li>Colle le jeton ici.</li></ol></details>' +
      '<h2>Lien personnel</h2><div class="duo"><button type="button" class="btn" data-act="coller">📋 Coller mes livres</button></div><h2>Fichier de sauvegarde</h2><div class="duo"><button type="button" class="btn" data-act="exporter">Exporter</button>' +
      '<label class="btn">Importer<input id="import" type="file" accept=".json,application/json"></label></div><p class="v">Version ' + VERSION + '</p>');
  }
  async function exporter() {
    const nom = 'lecture-' + new Date().toISOString().slice(0, 10) + '.json';
    const f = new File([JSON.stringify(Store.doc, null, 1)], nom, { type: 'application/json' });
    if (navigator.canShare && navigator.canShare({ files: [f] })) {
      try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(f); a.download = nom; a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
  }

  /* Petite pluie d'emojis : livre fini, 5 etoiles, action faite. */
  function fete(l) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const z = document.createElement('div');
    z.className = 'fete'; z.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 22; i++) z.innerHTML += '<i style="left:' + Math.random() * 96 + '%;animation-delay:' + Math.random() * 0.5 + 's;font-size:' + (18 + Math.random() * 18) + 'px">' + l[i % l.length] + '</i>';
    document.body.appendChild(z);
    setTimeout(function () { z.remove(); }, 2600);
  }

  let tt;
  function toast(m) {
    const t = $('#toast'); t.textContent = m; t.className = 'on';
    clearTimeout(tt); tt = setTimeout(function () { t.className = ''; }, 2200);
  }

  /* ---------- Evenements ---------- */
  document.addEventListener('click', function (e) {
    if (e.target.id === 'choix') { fermerChoix(); render(); return; } /* toucher a cote ferme */
    const el = e.target.closest('[data-act]');
    if (el && menuOuvert()) menuOuvert().blur();
    if (!el) return;
    const v = el.dataset.v, champ = el.dataset.champ;
    switch (el.dataset.act) {
      case 'tab': ui.tab = v; render(); window.scrollTo(0, 0); break;
      case 'filtre': ui.filtre = v; render(); break;
      case 'vue': ui.vue = v; try { localStorage.setItem('lecture.vue', v); } catch (x) { /* plein */ } render(); break;
      case 'add': express(); break;
      case 'a-la-main': fiche(null); break;
      case 'ex-cherche': chercherExpress(); break;
      case 'ex-prendre': {
        const r = ui.ex.l[+v] || { titre: ui.ex.a.q, auteur: '', duree: '' };
        fiche(null, false, { titre: r.titre, auteur: r.auteur, duree: r.duree, reco: ui.ex.a.reco, recoDetail: ui.ex.a.recoDetail });
        break;
      }
      case 'quoi': ui.rang = 0; quoi(); break;
      case 'critere': ui.choix[champ] = ui.choix[champ] === v ? '' : v; ui.rang = 0; quoi(); break;
      case 'autre': ui.rang++; quoi(); break;
      case 'commencer': { const id = el.dataset.id; placeEnCours(id, function () { Store.save(id, { statut: 'cours' }); fermer(); toast('📖 Bonne lecture !'); }); break; }
      case 'sortir': {
        if (v === 'lu') fete(['⭐', '🎉', '📚']);
        const s = ui.suite; Store.save(el.dataset.id, { statut: v }); fermerChoix(); placeEnCours(s.id, s.fn); break;
      }
      case 'choix-non': fermerChoix(); render(); break;
      case 'revu': Store.revu(el.dataset.id); toast('Noté'); break;
      case 'action-faite': Store.save(el.dataset.id, { actionFaite: true }); fete(['🎯', '💪', '⭐']); toast('💪 Bien joué !'); break;
      case 'open': fiche(el.dataset.id, el.dataset.focus === 'avis'); break;
      case 'quitter': quitter(); break;
      case 'enregistrer': enregistrer(false); break;
      case 'note': { const k = champNote(); ui.draft[k] = ui.draft[k] === +v ? 0 : +v; if (k === 'note' && ui.draft.note === 5) fete(['⭐', '🌟', '🏆']); } $('#note').innerHTML = noteHtml(); break;
      case 'puce':
        ui.draft[champ] = champ !== 'statut' && ui.draft[champ] === v ? '' : v;
        el.parentNode.querySelectorAll('[data-act="puce"]').forEach(function (p) { p.setAttribute('aria-pressed', p.dataset.v === ui.draft[champ]); });
        if (champ === 'statut') majStatut();
        break;
      case 'puce-new': {
        const n = (prompt(champ === 'reco' ? 'D\'où vient la reco ?' : 'Nom de la catégorie') || '').trim();
        if (!n) break;
        const connu = uniques(champ, champ === 'reco' ? RECOS : []).find(function (x) { return Store.sansAccent(x) === Store.sansAccent(n); });
        ui.draft[champ] = connu || n;
        $('#p-' + champ).innerHTML = champ === 'reco' ? pucesReco() : pucesListe();
        break;
      }
      case 'supprimer':
        if (confirm('Supprimer « ' + ui.draft.titre + ' » ?')) { Store.remove(ui.edit); fermer(); toast('Livre supprimé'); }
        break;
      case 'reglages': reglages(); break;
      case 'copier': {
        const lien = location.href;
        (navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(lien) : Promise.reject())
          .then(function () { el.textContent = '✅ Copié ! Ouvre maintenant l\'icône'; })
          .catch(function () { prompt('Copie ce lien', lien); });
        break;
      }
      case 'coller':
        (navigator.clipboard && navigator.clipboard.readText ? navigator.clipboard.readText() : Promise.reject()).catch(function () { return prompt('Colle ton lien personnel') || ''; }).then(function (t) {
          if (!t) return;
          const n = Store.depuisLien(t);
          toast(n > 0 ? '📚 ' + n + ' livres ajoutés' : n === 0 ? 'Ces livres sont déjà là' : 'Rien à coller : touche d\'abord « Copier mes livres » dans Safari');
        });
        break;
      case 'jeton':
        Store.settings.token = $('#jeton').value.trim(); Store.saveSettings();
        Sync.now(); if (!Sync.enabled()) toast('Copie en ligne désactivée');
        break;
      case 'exporter': exporter(); break;
    }
  });

  document.addEventListener('input', function (e) {
    if (e.target.id === 'q') { ui.q = e.target.value; $('#liste').innerHTML = listeHtml(); }
    else if (e.target.dataset.c && ui.draft) ui.draft[e.target.dataset.c] = e.target.value;
  });

  document.addEventListener('focusout', function (e) {
    if (e.target.matches('select[data-statut]') && ui.attente) setTimeout(function () { if (ui.attente) renderAuto(); }, 0);
  });

  document.addEventListener('change', function (e) {
    if (e.target.dataset.statut) e.target.blur();
    const id = e.target.dataset.statut;
    if (id) {
      const s = e.target.value;
      if (s === 'cours') { placeEnCours(id, function () { Store.save(id, { statut: 'cours' }); toast(nomStatut(s)); }); return; }
      Store.save(id, { statut: s });
      if (s === 'lu') { fiche(id, true); fete(['⭐', '🎉', '📚']); } else toast(nomStatut(s));
    } else if (e.target.id === 'import' && e.target.files[0]) {
      e.target.files[0].text().then(function (t) {
        const d = JSON.parse(t);
        if (!d || !d.books || typeof d.books !== 'object' || Array.isArray(d.books)) throw new Error('format');
        Store.applyDoc(d); Sync.schedule(); toast('Import terminé');
      }).catch(function () { toast('Ce fichier n\'est pas une sauvegarde Lecture'); });
      e.target.value = '';
    }
  });

  /* iPhone ferme les apps en arriere-plan : un avis a moitie ecrit est garde. */
  function garderBrouillon() {
    try {
      if (ui.draft && JSON.stringify(ui.draft) !== ui.depart) localStorage.setItem(BROUILLON, JSON.stringify({ id: ui.edit, d: ui.draft }));
      else localStorage.removeItem(BROUILLON);
    } catch (e) { /* memoire pleine */ }
  }
  function reprendreBrouillon() {
    let b = null;
    try { b = JSON.parse(localStorage.getItem(BROUILLON) || 'null'); } catch (e) { /* illisible */ }
    if (!b || !b.d || typeof b.d.titre !== 'string' || (b.id && !Store.get(b.id))) return;
    fiche(b.id, false, b.d);
    toast('✍️ Ta saisie a été gardée');
  }
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') garderBrouillon(); });
  window.addEventListener('pagehide', garderBrouillon);

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { if (!$('#choix').hidden) { fermerChoix(); render(); } else if (!$('#sheet').hidden) quitter(); }
    if (e.key === 'Enter' && e.target.id === 'ex') { e.preventDefault(); chercherExpress(); }
    else if (e.key === 'Enter' && e.target.tagName === 'INPUT') e.target.blur();
  });

  Store.on('change', renderAuto);
  Store.on('sync-status', function () {
    if ($('#etat')) $('#etat').textContent = etatCopie();
    if ($('.syncdot')) $('.syncdot').hidden = Sync.status !== 'error';
  });
  Store.on('storage-error', function () { toast('Mémoire du téléphone pleine : exporte tes livres.'); });

  function ouvrirLien() {
    const n = Store.depuisLien(location.hash);
    if (n < 0) return;
    if (n) toast('📚 ' + n + (n > 1 ? ' livres ajoutés' : ' livre ajouté'));
  }
  window.addEventListener('hashchange', ouvrirLien);

  try { if (localStorage.getItem('lecture.vue') === 'liste') ui.vue = 'liste'; } catch (e) { /* prive */ }
  Store.load();
  ouvrirLien();
  render();
  reprendreBrouillon();
  Sync.init();
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(function () {});
})();
