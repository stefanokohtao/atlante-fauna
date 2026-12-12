/* Le sagome di animali che accompagnano l'Atlante: disegni scientifici di pubblico dominio (lib/sagome.js, da PhyloPic).
   Toccandone una nel pannello si apre la scheda dell'animale. Si possono nascondere da «Altre scelte». */
var Animaletti = (function () {
  'use strict';
  /* a quale specie dell'Atlante corrisponde ogni sagoma da toccare */
  var SPECIE = { leone: 'Panthera leo', elefante: 'Loxodonta africana', giraffa: 'Giraffa camelopardalis', aquila: 'Aquila chrysaetos', zebra: 'Equus quagga', tartaruga: 'Chelonia mydas',
    scimpanze: 'Pan troglodytes', volpe: 'Vulpes vulpes', rana: 'Hyla arborea', imperatore: 'Aptenodytes forsteri', polpo: 'Octopus vulgaris', rondine: 'Hirundo rustica', rondone: 'Apus apus',
    cicogna: 'Ciconia ciconia', gru: 'Grus grus', sterna: 'Sterna paradisaea', monarca: 'Danaus plexippus', libellula: 'Pantala flavescens', caretta: 'Caretta caretta',
    liuto: 'Dermochelys coriacea', megattera: 'Megaptera novaeangliae', squalo: 'Carcharodon carcharias', squalobalena: 'Rhincodon typus', manta: 'Mobula birostris', caribu: 'Rangifer tarandus',
    saiga: 'Saiga tatarica', antilocapra: 'Antilocapra americana', balenottera: 'Balaenoptera musculus', balenagrigia: 'Eschrichtius robustus', capodoglio: 'Physeter macrocephalus',
    beluga: 'Delphinapterus leucas', martello: 'Sphyrna lewini', squalotigre: 'Galeocerdo cuvier', verdesca: 'Prionace glauca', otaria: 'Callorhinus ursinus', foca: 'Pagophilus groenlandicus',
    tricheco: 'Odobenus rosmarus', adelia: 'Pygoscelis adeliae', magellano: 'Spheniscus magellanicus', granchio: 'Gecarcoidea natalis', aragosta: 'Panulirus argus',
    cavalletta: 'Schistocerca gregaria', siluro: 'Brachyplatystoma rousseauxii' };
  var PER_LATINO = { 'Cetorhinus maximus': 'squalo', 'Monodon monoceros': 'beluga', 'Balaena mysticetus': 'balena', 'Eubalaena glacialis': 'balena', 'Eubalaena australis': 'balena', 'Sardinops sagax': 'aringa',
    'Tenualosa ilisha': 'aringa', 'Agrotis infusa': 'falena', 'Acherontia atropos': 'falena', 'Macroglossum stellatarum': 'falena', 'Anax junius': 'libellula', 'Odocoileus hemionus': 'cervo' };
  for (var k in SPECIE) if (!PER_LATINO[SPECIE[k]]) PER_LATINO[SPECIE[k]] = k;
  /* famiglia o ordine → sagoma */
  var PARENTI = { Accipitridae: 'aquila', Pandionidae: 'aquila', Falconidae: 'falco', Strigidae: "gufo", Cuculidae: 'falco', Columbidae: 'falco', Laridae: 'sterna', Stercorariidae: 'sterna', Charadriiformes: 'sterna',
    Ciconiidae: 'cicogna', Ardeidae: 'cicogna', Threskiornithidae: 'cicogna', Gruidae: 'gru', Anatidae: 'gru', Gaviidae: 'gru', Podicipedidae: 'gru', Hirundinidae: 'rondine', Apodidae: 'rondone',
    Caprimulgidae: 'falco', Meropidae: 'rondone', Diomedeidae: 'albatro', Procellariiformes: 'berta', Pelecanidae: 'pellicano', Trochilidae: 'colibri', Phoenicopteridae: 'fenicottero', Spheniscidae: 'adelia',
    Chiroptera: 'pipistrello', Balaenopteridae: 'balenottera', Balaenidae: 'balena', Bovidae: 'gazzella', Cervidae: 'cervo', Giraffidae: 'giraffa', Proboscidea: 'elefante', Felidae: 'leone', Canidae: 'volpe',
    Otariidae: 'otaria', Phocidae: 'foca', Primates: 'scimpanze', Equidae: 'zebra', Cheloniidae: 'tartaruga', Testudines: 'testuggine', Lepidoptera: 'farfalla', Odonata: 'libellula', Orthoptera: 'cavalletta',
    Decapoda: 'granchio', Salmonidae: 'salmone', Anguillidae: 'anguilla', Siluriformes: 'siluro', Clupeiformes: 'aringa', Carcharhiniformes: 'verdesca', Lamniformes: 'squalo' };
  var DEL_GRUPPO = { m: 'leone', u: 'aquila', r: 'geco', a: 'rana', p: 'tonno', i: 'farfalla', x: 'polpo' };

  function svg(nome) {
    var s = Sagome[nome];
    return '<svg class="sagoma" viewBox="' + s[0] + '" aria-hidden="true" focusable="false">' + s[1] + '</svg>';
  }
  /* la sagoma più vicina a una specie: la sua, o della famiglia, dell'ordine, del gruppo */
  function perSpecie(s) {
    return PER_LATINO[s.lat] || PARENTI[s.fa] || PARENTI[s.or] || (s.or === 'Passeriformes' ? 'passero' : DEL_GRUPPO[s.g]);
  }
  function crea(nome, dove, etichetta, apri) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'animaletto ' + nome;
    b.setAttribute('aria-label', etichetta || nome);
    b.innerHTML = svg(nome) + '<span class="nome" aria-hidden="true"></span>';
    b.lastChild.textContent = etichetta || nome;
    b.addEventListener('click', function () { apri(SPECIE[nome]); });
    dove.appendChild(b);
    return b;
  }
  return { svg: svg, perSpecie: perSpecie, crea: crea, SPECIE: SPECIE, PARENTI: PARENTI, PER_LATINO: PER_LATINO, DEL_GRUPPO: DEL_GRUPPO };
})();
if (typeof module !== 'undefined') module.exports = Animaletti;
