/* Misure e abitudini dalle banche dati libere dei tratti (29/12/2026): il campo «tr» delle schede, scritto da strumenti/misure.py.
   Fonti: L LepTraits (CC0, farfalle), T AnimalTraits (CC0), A Amniote Life-History Database (CC0), B AmphiBIO (CC BY 4.0), V AVONET (CC BY 4.0), S SquamBase (CC0). Ogni riga dice la sua fonte. */
var Misure = (function () {
  'use strict';
  var FONTI = {
    A: ['Amniote Life-History Database', 'https://doi.org/10.1890/15-0846R.1', 'CC0'],
    B: ['AmphiBIO', 'https://doi.org/10.1038/sdata.2017.123', 'CC BY 4.0'],
    V: ['AVONET', 'https://doi.org/10.1111/ele.13898', 'CC BY 4.0'],
    S: ['SquamBase', 'https://doi.org/10.1111/geb.13812', 'CC0'],
    L: ['LepTraits', 'https://doi.org/10.1038/s41597-022-01473-5', 'CC0'],
    T: ['AnimalTraits', 'https://doi.org/10.1038/s41597-022-01364-9', 'CC0']
  };
  var LUNGHEZZE = { c: 'Lunghezza di testa e corpo', v: 'Lunghezza dal muso alla cloaca', t: 'Taglia massima da adulto', l: 'Lunghezza totale massima' };
  var DOVE = { s: 'sottoterra', t: 'a terra', a: 'in acqua', r: 'sugli alberi', x: 'sulle rocce' };
  var QUANDO = { d: 'diurno', n: 'notturno', c: 'crepuscolare' };
  var CIBI = { f: 'foglie', o: 'fiori', s: 'semi', u: 'frutti', a: 'insetti e altri artropodi', v: 'vertebrati' };
  var NASCE = { d: 'dall\'uovo esce già formato, senza girino', l: 'dall\'uovo nasce una larva (girino)', v: 'la madre partorisce piccoli vivi', o: 'depone uova' };
  var DIETE = { c: 'solo altri animali', o: 'animali e un po\' di piante', e: 'soprattutto piante' };
  var AMBIENTI = { Forest: 'foresta', Woodland: 'bosco rado', Shrubland: 'macchia e arbusti', Grassland: 'prateria', Desert: 'deserto', Rock: 'rocce',
    Wetland: 'zone umide', Riverine: 'fiumi', Coastal: 'coste', Marine: 'mare aperto', 'Human Modified': 'campi e città' };
  var NICCHIE = { Invertivore: 'soprattutto insetti e altri invertebrati', Vertivore: 'soprattutto altri vertebrati', Frugivore: 'soprattutto frutti',
    Granivore: 'soprattutto semi', Nectarivore: 'soprattutto nettare', Omnivore: 'un po\' di tutto', 'Aquatic predator': 'soprattutto pesci e altri animali d\'acqua',
    Scavenger: 'soprattutto animali morti', 'Herbivore terrestrial': 'soprattutto piante di terra', 'Herbivore aquatic': 'soprattutto piante d\'acqua' };
  var GENERAZIONI = { U: 'una', B: 'due', M: 'più di due' };
  var MODI = { Aerial: 'in volo', Terrestrial: 'a terra', Insessorial: 'sui rami', Aquatic: 'in acqua', Generalist: 'un po\' dappertutto' };

  /* t: il campo «tr» della scheda; o: { tr, sicuro, peso, lunghezza, cifra, durata, riga, lingua } dell'app */
  function blocco(t, o) {
    if (!t) return '';
    var h = '', usate = {};
    function fonte(v) { var f = v[v.length - (typeof v[v.length - 1] === 'string' && FONTI[v[v.length - 1]] ? 1 : 2)]; usate[f] = 1; return ' · ' + FONTI[f][0]; }
    function elenco(lettere, nomi) {
      return lettere.split('').map(function (x) { return nomi[x] ? o.sicuro(o.tr(nomi[x])) : ''; }).filter(Boolean).join(', ');
    }
    if (t.ps) h += o.riga(o.tr('Peso da adulto') + fonte(t.ps), o.peso(t.ps[0] / 1000, o.lingua));
    if (t.ap) h += o.riga(o.tr('Apertura alare') + fonte(t.ap), o.lunghezza(t.ap[0] / 100, o.lingua) + (t.ap[1] > t.ap[0] ? '–' + o.lunghezza(t.ap[1] / 100, o.lingua) : ''));
    if (t.lu && LUNGHEZZE[t.lu[2]]) h += o.riga(o.tr(LUNGHEZZE[t.lu[2]]) + fonte(t.lu), o.lunghezza(t.lu[0] / 100, o.lingua));
    if (t.vi) h += o.riga(o.tr('Vita più lunga registrata') + fonte(t.vi), o.sicuro(o.durata(t.vi[0])));
    if (t.ge) h += o.riga(o.tr(t.ge[2] === 'g' ? 'Gestazione' : 'Incubazione delle uova') + fonte(t.ge), o.sicuro(o.durata(t.ge[0] / 365.25)));
    if (t.cu) h += o.riga(o.tr('Piccoli o uova per volta') + fonte(t.cu),
      o.cifra(t.cu[0], o.lingua) + (t.cu[1] > t.cu[0] ? '–' + o.cifra(t.cu[1], o.lingua) : ''));
    if (t.ri && NASCE[t.ri[0]]) h += o.riga(o.tr('Come nasce') + fonte(t.ri), o.sicuro(o.tr(NASCE[t.ri[0]])));
    if (t.am && AMBIENTI[t.am[0]]) h += o.riga(o.tr('Ambiente principale') + fonte(t.am), o.sicuro(o.tr(AMBIENTI[t.am[0]])));
    if (t.dv) h += o.riga(o.tr('Dove passa il tempo') + fonte(t.dv), elenco(t.dv[0], DOVE));
    if (t.mo && MODI[t.mo[0]]) h += o.riga(o.tr('Dove passa il tempo') + fonte(t.mo), o.sicuro(o.tr(MODI[t.mo[0]])));
    if (t.at) h += o.riga(o.tr('Attività') + fonte(t.at), elenco(t.at[0], QUANDO));
    if (t.ci) h += o.riga(o.tr('Cosa mangia') + fonte(t.ci), elenco(t.ci[0], CIBI));
    if (t.di && DIETE[t.di[0]]) h += o.riga(o.tr('Cosa mangia') + fonte(t.di), o.sicuro(o.tr(DIETE[t.di[0]])));
    if (t.ni && NICCHIE[t.ni[0]]) h += o.riga(o.tr('Cosa mangia') + fonte(t.ni), o.sicuro(o.tr(NICCHIE[t.ni[0]])));
    if (t.mv && o.mese) h += o.riga(o.tr('Mesi in cui vola (in tutta l\'area dove vive)') + fonte(t.mv),
      t.mv[0].split('').map(function (x, i) { return x === '1' ? o.sicuro(o.lingua === 'en' ? o.mese(i + 1) : o.mese(i + 1).toLowerCase()) : ''; }).filter(Boolean).join(', '));
    if (t.gn && GENERAZIONI[t.gn[0]]) h += o.riga(o.tr('Generazioni in un anno') + fonte(t.gn), o.sicuro(o.tr(GENERAZIONI[t.gn[0]])));
    if (t.pn) h += o.riga(o.tr('Pianta del bruco (famiglia)') + fonte(t.pn), '<span translate="no">' + o.sicuro(t.pn[0]) + '</span>');
    if (!h) return '';
    var crediti = Object.keys(usate).map(function (f) {
      return '<a target="_blank" rel="noopener" href="' + FONTI[f][1] + '" translate="no">' + FONTI[f][0] + '</a> (' + FONTI[f][2] + ')';
    }).join(' · ');
    return '<p class="sottotitolo">' + o.sicuro(o.tr('Misure e abitudini dalle banche dati')) + '</p><dl class="misure-tratti">' + h + '</dl>' +
      '<p class="nota fonte">' + o.sicuro(o.tr('Fonti:')) + ' ' + crediti + '. ' +
      o.sicuro(o.tr('Valori presi così come sono dalle banche dati: medie o massimi di pochi esemplari, non misure precise.')) + '</p>';
  }
  return { blocco: blocco, FONTI: FONTI,
    TESTI: [LUNGHEZZE, DOVE, QUANDO, CIBI, NASCE, DIETE, AMBIENTI, NICCHIE, MODI, GENERAZIONI].reduce(function (a, m) { return a.concat(Object.keys(m).map(function (k) { return m[k]; })); }, []) };
})();
if (typeof module !== 'undefined') module.exports = Misure;
