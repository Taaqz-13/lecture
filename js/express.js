/* Ajout express : une phrase collee ou dictee -> recherche + origine de la reco.
   Catalogue : Open Library (gratuit, sans cle). Seul le texte cherche lui est envoye. */
(function (root) {
  'use strict';
  const SOURCES = [
    ['YouTube', /\b(youtube|youtubeur|youtubeuse|yt)\b/i], ['Instagram', /\b(instagram|insta)\b/i], ['TikTok', /\b(tiktok|tik tok)\b/i],
    ['Podcast', /\bpodcast\b/i], ['Librairie', /\b(librairie|libraire)\b/i], ['Article', /\b(article|newsletter)\b/i],
    ['Famille', /\b(famille|mon père|ma mère|mon frère|ma sœur|ma soeur)(?![\wÀ-ÿ])/i],
    ['Ami', /\b(ami|amie|pote|copain|copine)\b/i]
  ];
  const LIENS = /[\s,;:.\-(]*(?:\b(?:vue?|entendue?|trouvée?|recommandée?|conseillée?|reco|recommandation|dont parle|sur|par|de|dans|la|le|un|une|mon|ma|chaîne|via)(?![\wÀ-ÿ])[\s,:]*|\bd')*$/i;

  function analyser(texte) {
    let t = String(texte || '').replace(/[’]/g, '\'').replace(/\s+/g, ' ').trim();
    let reco = '', detail = '';
    for (const [nom, re] of SOURCES) {
      const m = re.exec(t);
      /* Un mot source en tete de phrase fait partie du titre (ex. « L'ami retrouve »). */
      if (!m || m.index < 4) continue;
      const avant = t.slice(0, m.index);
      const lie = /(?:,|\(|\b(?:vue?|entendue?|trouvée?|recommandée?|conseillée?|reco|sur|par|via|dans)(?![\wÀ-ÿ]))[^,(]*$/i.test(avant);
      if (!lie) continue;
      const q = avant.replace(LIENS, '').trim();
      if (!q) continue;
      reco = nom;
      detail = t.slice(m.index + m[0].length).replace(/^[\s,;:.\-(]+|[\s).]+$/g, '');
      t = q;
      break;
    }
    t = t.replace(/^(?:ajoute\s+)?(?:le |un )?(?:livre|bouquin)\s+/i, '').replace(/[\s,;:]+$/, '');
    return { q: t, reco: reco, recoDetail: detail };
  }

  function duree(pages) { return !pages ? '' : pages < 200 ? 'court' : pages <= 400 ? 'moyen' : 'long'; }

  async function chercher(q) {
    const ctl = new AbortController(), to = setTimeout(function () { ctl.abort(); }, 9000);
    /* « Titre de Auteur » : les petits mots genent le moteur. */
    const net = q.replace(/\s(de|par|d')\s/gi, ' ');
    try {
      const r = await fetch('https://openlibrary.org/search.json?limit=8&lang=fr&fields=title,author_name,number_of_pages_median&q=' + encodeURIComponent(net), { signal: ctl.signal });
      if (!r.ok) throw new Error('catalogue ' + r.status);
      const vus = {};
      return (await r.json()).docs.map(function (d) {
        return { titre: d.title, auteur: (d.author_name || [])[0] || '', pages: d.number_of_pages_median || 0, duree: duree(d.number_of_pages_median) };
      }).filter(function (d) {
        const k = (d.titre + '|' + d.auteur).toLowerCase();
        if (!d.titre || !/[a-zà-ÿ0-9]/i.test(d.titre) || vus[k]) return false;
        return (vus[k] = true);
      }).slice(0, 5);
    } finally { clearTimeout(to); }
  }

  const Express = { analyser: analyser, chercher: chercher, duree: duree };
  root.Express = Express;
  if (typeof module !== 'undefined' && module.exports) module.exports = Express;
})(typeof self !== 'undefined' ? self : this);
