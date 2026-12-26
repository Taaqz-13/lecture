/* Etat : { v, books }, chaque livre indexe par id et date par updatedAt.
   Fusion entre telephone et copie en ligne : par livre, le plus recent gagne.
   Une suppression est un livre { deleted: true } plus recent, jamais un trou. */
(function (root) {
  'use strict';

  const KEY = 'lecture.data.v1';
  const SKEY = 'lecture.settings.v1';

  const STATUTS = [
    { id: 'cours', nom: 'En cours de lecture', emo: '📖' },
    { id: 'commencer', nom: 'À commencer', emo: '🔖' },
    { id: 'acheter', nom: 'À télécharger ou acheter', emo: '🛒' },
    { id: 'lu', nom: 'Lu', emo: '✅' },
    { id: 'jete', nom: 'Jeté', emo: '🗑️' }
  ];

  const JOUR = 86400000;
  const RAPPELS = [7, 30];      /* jours apres l'ecriture des idees */
  const MAX_EN_COURS = 2;
  const DUREES = [{ id: 'court', nom: 'Court', emo: '⚡' }, { id: 'moyen', nom: 'Moyen', emo: '📘' }, { id: 'long', nom: 'Long', emo: '📚' }];
  const HUMEURS = ['Réfléchir', 'M\'évader', 'Rire', 'Apprendre', 'Être secoué'];
  const TEXTES = ['titre', 'auteur', 'liste', 'reco', 'recoDetail', 'avis', 'humeur', 'duree', 'idee1', 'idee2', 'idee3', 'action'];

  function emptyDoc() { return { v: 1, books: {} }; }
  function str(v) { return typeof v === 'string' ? v : ''; }

  /* Un import ou un fichier modifie a la main ne doit jamais planter l'app. */
  function fix(id, b) {
    const o = Object.assign({}, b, { id: id });
    TEXTES.forEach(function (k) { o[k] = str(o[k]); });
    if (!STATUTS.some(function (s) { return s.id === o.statut; })) o.statut = 'acheter';
    /* v1.0 n'avait qu'une note : avant lecture, c'etait une envie. */
    if (o.envie === undefined && (o.statut === 'acheter' || o.statut === 'commencer')) { o.envie = o.note; o.note = 0; }
    ['note', 'envie'].forEach(function (k) { o[k] = Math.min(5, Math.max(0, Math.round(Number(o[k])) || 0)); });
    o.rappels = Number(o.rappels) || 0;
    o.updatedAt = Number(o.updatedAt) || 0;
    o.createdAt = Number(o.createdAt) || 0;
    return o;
  }

  function normalize(d) {
    const out = emptyDoc();
    const src = d && typeof d === 'object' && d.books;
    if (src && typeof src === 'object') {
      Object.keys(src).forEach(function (k) { if (src[k] && typeof src[k] === 'object') out.books[k] = fix(k, src[k]); });
    }
    return out;
  }

  function merge(a, b) {
    const out = normalize(a), y = normalize(b).books;
    Object.keys(y).forEach(function (k) {
      if (!out.books[k] || y[k].updatedAt > out.books[k].updatedAt) out.books[k] = y[k];
    });
    return out;
  }

  /* JSON a cles triees : sert a savoir si deux documents sont identiques. */
  function stable(o) {
    if (Array.isArray(o)) return '[' + o.map(stable).join(',') + ']';
    if (o && typeof o === 'object') {
      return '{' + Object.keys(o).sort().map(function (k) { return JSON.stringify(k) + ':' + stable(o[k]); }).join(',') + '}';
    }
    return JSON.stringify(o === undefined ? null : o);
  }

  function sansAccent(s) { return str(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’]/g, '\'').toLowerCase().trim(); }

  function hasLS() { try { return typeof localStorage !== 'undefined'; } catch (e) { return false; } }

  const Store = {
    doc: emptyDoc(),
    settings: { token: '', owner: 'Taaqz-13', repo: 'lecture-data', branch: 'main', path: 'data.json' },
    _l: {},

    on: function (ev, fn) { (this._l[ev] = this._l[ev] || []).push(fn); },
    emit: function (ev) { (this._l[ev] || []).forEach(function (fn) { try { fn(); } catch (e) { console.error(e); } }); },

    load: function () {
      if (hasLS()) {
        try { this.doc = normalize(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch (e) { this.doc = emptyDoc(); }
        try { Object.assign(this.settings, JSON.parse(localStorage.getItem(SKEY) || '{}')); } catch (e) { /* defauts */ }
      }
      this.saveLocal();
    },

    saveLocal: function () {
      if (!hasLS()) return true;
      try { localStorage.setItem(KEY, JSON.stringify(this.doc)); return true; }
      catch (e) { console.error('stockage', e); this.emit('storage-error'); return false; }
    },
    saveSettings: function () { if (hasLS()) localStorage.setItem(SKEY, JSON.stringify(this.settings)); },

    get: function (id) { const b = this.doc.books[id]; return b && !b.deleted ? b : null; },
    all: function () {
      const b = this.doc.books;
      return Object.keys(b).map(function (k) { return b[k]; }).filter(function (x) { return !x.deleted; });
    },

    /* Ecrit seulement les champs modifies par-dessus le livre actuel. */
    save: function (id, champs) {
      const now = Date.now();
      const old = this.doc.books[id] || { createdAt: now };
      const b = Object.assign({}, old, champs);
      b.updatedAt = Math.max(now, (old.updatedAt || 0) + 1);
      if (b.statut === 'lu' && old.statut !== 'lu') b.luLe = now;
      if (old.actionFaite && b.action !== old.action) b.actionFaite = false; /* nouvelle action = a faire */
      const aRetenu = function (x) { return !!(x.idee1 || x.idee2 || x.idee3 || x.action); };
      if (aRetenu(b) && !aRetenu(old)) { b.retenuLe = now; b.rappels = 0; }
      this.doc.books[id] = fix(id, b);
      this.saveLocal();
      this.emit('change');
      if (root.Sync) root.Sync.schedule();
      return this.doc.books[id];
    },
    enCours: function () { return this.all().filter(function (b) { return b.statut === 'cours'; }); },

    /* Livres dont les idees doivent etre relues (7 puis 30 jours). */
    aRevoir: function (now) {
      now = now || Date.now();
      return this.all().filter(function (b) {
        return b.statut === 'lu' && b.retenuLe && b.rappels < RAPPELS.length && now >= b.retenuLe + RAPPELS[b.rappels] * JOUR;
      });
    },
    revu: function (id, now) {
      const b = this.get(id); if (!b) return;
      now = now || Date.now();
      let n = b.rappels + 1;
      while (n < RAPPELS.length && now >= b.retenuLe + RAPPELS[n] * JOUR) n++;
      this.save(id, { rappels: n });
    },

    /* Classement des livres a lire selon le temps et l'humeur ; raisons = pourquoi lui. */
    proposer: function (temps, humeur) {
      const rang = { court: 0, moyen: 1, long: 2 };
      return this.all().filter(function (b) { return b.statut === 'commencer' || b.statut === 'acheter'; }).map(function (b) {
        const r = [];
        let pts = (b.envie || 2.5) * 2;
        if (b.envie >= 4) r.push('grosse envie');
        if (humeur && b.humeur === humeur) { pts += 6; r.push('va avec ton humeur'); }
        if (temps && b.duree) {
          if (b.duree === temps) { pts += 4; r.push('la bonne longueur'); }
          else pts += rang[b.duree] > rang[temps] ? -5 : 1;
        }
        if (b.statut === 'commencer') { pts += 3; r.push('tu l\'as déjà'); }
        return { b: b, pts: pts, raisons: r };
      }).sort(function (x, y) { return y.pts - x.pts || y.b.createdAt - x.b.createdAt; });
    },

    remove: function (id) { this.save(id, { deleted: true }); },

    /* Fusion avec l'etat local ACTUEL : une saisie faite pendant la copie n'est jamais ecrasee. */
    applyDoc: function (d) {
      const avant = stable(this.doc);
      this.doc = merge(this.doc, d);
      if (stable(this.doc) === avant) return;
      this.saveLocal();
      this.emit('change');
    },

    /* Lien personnel : #livres=<base64url d'un tableau de livres>. La partie apres #
       n'est jamais envoyee au serveur. N'ajoute que les livres absents : rouvrir le
       lien n'ecrase rien et ne fait pas revenir un livre supprime. */
    depuisLien: function (texte) {
      const m = /#livres=([\w-]+)/.exec(str(texte));
      if (!m) return -1;
      let l;
      try {
        const bin = atob(m[1].replace(/-/g, '+').replace(/_/g, '/'));
        l = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, function (c) { return c.charCodeAt(0); })));
      } catch (e) { return -1; }
      if (!Array.isArray(l)) return -1;
      const books = {}, la = this.doc.books;
      l.forEach(function (x, i) {
        if (!Array.isArray(x) || !/^[\w-]{1,40}$/.test(x[0]) || la[x[0]] || !str(x[1])) return;
        books[x[0]] = { titre: x[1], auteur: x[2], liste: x[3], duree: x[4], humeur: x[5], statut: 'acheter', createdAt: 100 - i, updatedAt: 2 };
      });
      const n = Object.keys(books).length;
      if (n) this.applyDoc({ books: books });
      return n;
    },

    toDoc: function () { return this.doc; },
    uid: function () { return 'b' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); },
    STATUTS: STATUTS, DUREES: DUREES, HUMEURS: HUMEURS, MAX_EN_COURS: MAX_EN_COURS, emptyDoc: emptyDoc, normalize: normalize, merge: merge, stable: stable, sansAccent: sansAccent
  };

  root.Store = Store;
  if (typeof module !== 'undefined' && module.exports) module.exports = Store;
})(typeof self !== 'undefined' ? self : this);
