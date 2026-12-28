// Invented clubs, players, formations and ratings shared by every mode.
{
const FT = globalThis.FT = globalThis.FT || {};

FT.rng = seed => { let s = seed >>> 0; const r = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  r.int = (a, b) => a + Math.floor(r() * (b - a + 1)); r.pick = a => a[Math.floor(r() * a.length)];
  r.norm = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.283185 * r()); return r; };
FT.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const clamp = FT.clamp;

FT.POS = ['GK','RB','CB','LB','CDM','CM','CAM','RM','LM','RW','LW','ST'];
FT.ATTR = ['Pace','Shooting','Passing','Dribbling','Defending','Physical'];
FT.GKATTR = ['Diving','Handling','Kicking','Reflexes','Speed','Positioning'];
const W = { GK:[.24,.2,.06,.26,.04,.2], RB:[.25,.02,.18,.15,.28,.12], CB:[.1,0,.1,.05,.5,.25], CDM:[.08,.03,.22,.13,.34,.2], CM:[.08,.12,.32,.24,.12,.12], CAM:[.12,.2,.3,.3,.02,.06], RM:[.26,.14,.22,.3,.04,.04], RW:[.28,.22,.14,.32,0,.04], ST:[.22,.42,.06,.18,0,.12] };
W.LB = W.RB; W.LM = W.RM; W.LW = W.RW; FT.W = W;
const PROFILE = { GK:[0,-1,-6,2,-30,0], RB:[6,-24,-2,-1,0,-2], CB:[-10,-36,-14,-18,3,4], CDM:[-8,-16,0,-5,2,3], CM:[-4,-8,3,2,-10,-3], CAM:[2,-1,3,4,-34,-12], RM:[7,-5,0,4,-26,-10], RW:[8,0,-5,5,-42,-14], ST:[4,4,-14,0,-44,0] };
PROFILE.LB = PROFILE.RB; PROFILE.LM = PROFILE.RM; PROFILE.LW = PROFILE.RW;
FT.calcOvr = (pos, a) => Math.round(W[pos].reduce((s, w, i) => s + w * a[i], 0));

FT.FORMS = {
 '4-3-3': [['GK',0,0],['RB',.24,.82],['CB',.16,.28],['CB',.16,-.28],['LB',.24,-.82],['CM',.5,.42],['CDM',.38,0],['CM',.5,-.42],['RW',.84,.76],['ST',.95,0],['LW',.84,-.76]],
 '4-4-2': [['GK',0,0],['RB',.24,.82],['CB',.16,.28],['CB',.16,-.28],['LB',.24,-.82],['RM',.58,.84],['CM',.46,.26],['CM',.46,-.26],['LM',.58,-.84],['ST',.93,.24],['ST',.93,-.24]],
 '4-2-3-1': [['GK',0,0],['RB',.24,.82],['CB',.16,.28],['CB',.16,-.28],['LB',.24,-.82],['CDM',.38,.26],['CDM',.38,-.26],['RM',.68,.8],['CAM',.7,0],['LM',.68,-.8],['ST',.95,0]],
 '4-1-4-1': [['GK',0,0],['RB',.24,.82],['CB',.16,.28],['CB',.16,-.28],['LB',.24,-.82],['CDM',.34,0],['RM',.62,.84],['CM',.56,.28],['CM',.56,-.28],['LM',.62,-.84],['ST',.95,0]],
 '4-3-1-2': [['GK',0,0],['RB',.26,.84],['CB',.16,.28],['CB',.16,-.28],['LB',.26,-.84],['CM',.46,.46],['CDM',.36,0],['CM',.46,-.46],['CAM',.72,0],['ST',.94,.3],['ST',.94,-.3]],
 '3-5-2': [['GK',0,0],['CB',.17,.46],['CB',.14,0],['CB',.17,-.46],['RM',.54,.9],['CDM',.36,.24],['CAM',.68,0],['CDM',.36,-.24],['LM',.54,-.9],['ST',.94,.26],['ST',.94,-.26]],
 '3-4-3': [['GK',0,0],['CB',.17,.46],['CB',.14,0],['CB',.17,-.46],['RM',.5,.88],['CM',.44,.24],['CM',.44,-.24],['LM',.5,-.88],['RW',.86,.66],['ST',.95,0],['LW',.86,-.66]],
 '5-3-2': [['GK',0,0],['RB',.32,.9],['CB',.16,.44],['CB',.13,0],['CB',.16,-.44],['LB',.32,-.9],['CM',.5,.4],['CDM',.4,0],['CM',.5,-.4],['ST',.93,.24],['ST',.93,-.24]]
};
for (const k in FT.FORMS) FT.FORMS[k] = FT.FORMS[k].map(([pos, x, z]) => ({ pos, x, z }));

// How well a player copes in another position: points taken off the rating.
const NEAR = { RB:{LB:3,CB:7,RM:5,CDM:7,RW:11}, LB:{RB:3,CB:7,LM:5,CDM:7,LW:11}, CB:{CDM:6,RB:7,LB:7}, CDM:{CM:3,CB:6,CAM:9}, CM:{CDM:3,CAM:3,RM:6,LM:6}, CAM:{CM:3,RM:5,LM:5,RW:5,LW:5,ST:6}, RM:{LM:2,RW:1,LW:3,RB:9,CM:6,CAM:5}, LM:{RM:2,LW:1,RW:3,LB:9,CM:6,CAM:5}, RW:{LW:2,RM:1,LM:3,ST:5,CAM:5}, LW:{RW:2,LM:1,RM:3,ST:5,CAM:5}, ST:{CAM:6,RW:5,LW:5} };
FT.posPen = (own, slot) => own === slot ? 0 : (own === 'GK' || slot === 'GK') ? 45 : (NEAR[own] && NEAR[own][slot]) || 15;
FT.eff = (p, slot) => p.ovr - FT.posPen(p.pos, slot);
FT.autoXI = (list, fm) => {
  const slots = FT.FORMS[fm], ok = list.filter(p => !(p.inj > 0) && !(p.sus > 0)), pool = ok.length >= 11 ? ok : list, pairs = [];
  slots.forEach((s, i) => pool.forEach(p => pairs.push([FT.eff(p, s.pos) + ((p.fit ?? 100) < 70 ? ((p.fit - 70) * .4) : 0) + (p.bias || 0), i, p])));
  pairs.sort((a, b) => b[0] - a[0]); const xi = Array(11).fill(null), used = new Set();
  for (const [, i, p] of pairs) if (!xi[i] && !used.has(p.id)) { xi[i] = p; used.add(p.id); }
  return xi;
};
FT.lineRating = (xi, fm) => { const s = FT.FORMS[fm], g = { att:[], mid:[], def:[] };
  xi.forEach((p, i) => { if (!p) return; const q = s[i].pos, e = FT.eff(p, q); (/ST|W/.test(q) ? g.att : /M/.test(q) ? g.mid : g.def).push(e); });
  const av = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 60; const o = { att: av(g.att), mid: av(g.mid), def: av(g.def) };
  o.ovr = Math.round(xi.reduce((t, p, i) => t + (p ? FT.eff(p, s[i].pos) : 40), 0) / 11); return o; };

FT.NATIONS = ['England','Spain','France','Germany','Italy','Portugal','Netherlands','Brazil','Argentina','Nigeria','Senegal','Japan','South Korea','United States','Sweden','Croatia','Morocco','Colombia','Belgium','Uruguay','Mexico','Switzerland','Denmark','Scotland','Norway','Turkey','Ghana','Ivory Coast','Egypt','Australia','Canada','Saudi Arabia'];
FT.NAT3 = ['ENG','ESP','FRA','GER','ITA','POR','NED','BRA','ARG','NGA','SEN','JPN','KOR','USA','SWE','CRO','MAR','COL','BEL','URU','MEX','SUI','DEN','SCO','NOR','TUR','GHA','CIV','EGY','AUS','CAN','KSA'];
const NM = [
 ['Callum Tyler Owen Harvey Reece Jude Alfie Connor Lewis Nathan Theo Kieran','Hartwell Penrose Ashdown Braithe Colwick Dunmore Eastlake Farrow Greaves Holloway Kirkby Langmere Mossley Norcott Pickford-Hale Radley Stanbrook Thackray Wickham-Lee Yardley'],
 ['Álvaro Iker Hugo Pablo Dani Marcos Rubén Sergi Unai Nico','Belmar Castrejo Duarena Escoda Florenta Garrigal Ibarzo Lozaro Monteya Navaril Olmera Peñasco Quirós-Vela Rovira-Sanz Salcera Urdanel Zubelda'],
 ['Lucas Mathis Enzo Yanis Kylan Théo Bastien Amadou Rayan Jules','Aubrac Bellefond Cartigny Delorval Estienne-Roc Fontval Girodet Lamoureau Marchevin Nkoula Orsenne Poitrel Roussac Sagnol-Diaby Tessaud Vaudrin'],
 ['Jonas Lukas Finn Leon Maximilian Kai Emre Till Niklas Moritz','Adlerstein Brandauer Dreher-Voss Eichfeld Falkenrath Grünwald Hasselbach Imhoff-Kern Kesselring Lindauer Morgenrot Obertal Reichelt Steinhoff Wolfram Zellner'],
 ['Matteo Lorenzo Federico Nicolò Davide Gianluca Sandro Alessio Riccardo','Albertazzi Bellucco Castellari Donadello Falconeri Gravina-Poli Lombardeschi Marchetto Nardelli Orsatti Pellegrano Rossovini Santacroce Tardellini Vescovi'],
 ['João Diogo Rúben Tiago Gonçalo Rafa Bernardo André Nuno','Almeirim Brandão-Reis Cardozeiro Damásio Esteirinha Figueiral Gouveiro Lourosa Meirinho Novais Paredão Quintela Sardinha-Luz Teixoso Valadar'],
 ['Daan Sven Luuk Jurriën Thijs Milan Wout Quinten Ryan','van Aalder de Brakel van Dorsten Eikenaar van Hoorden Janswijk Koopstra van Lierdam Meerhout Oosterveen van Rensburg Stroobos de Vliet Westerhuis Zandvoort'],
 ['Rafael Matheus Vinny Gabriel Lucas Bruno Éder Wesley Thiago Caio','Andradinho Barreto Coutinhal Dourado Evangel Ferraz Guimarota Juninho-Paz Lemos Moreirão Nascente Oliveral Pimentel Ribas Santero Tavarinho'],
 ['Lautaro Julián Enzo Facundo Nahuel Thiago Gonzalo Franco Ezequiel','Acevral Bermudi Cardelli Domínguez-Rey Etchevar Ferreyro Galvani Herrería Insaurro Luchetti Maidano Oroná Paredón Quiroga Rivasol Zanottero'],
 ['Chidi Emeka Tunde Samuel Victor Ademola Kelechi Taiwo Moses','Abiodun-Ray Balogite Chukwudal Dabirin Ezeonye Folarin Ibekwe Kalunta Ndukara Okonjide Olawumi Sanusiro Uzochi'],
 ['Moussa Ismaïla Cheikh Pape Idrissa Habib Lamine Boulaye','Badiane-Fall Camarade Diattara Faye-Seck Guèyemar Kouyara Mbodjal Ndoyemi Sarrano Sowande Thiamara Wadéni'],
 ['Takumi Daichi Ritsu Kaoru Wataru Ayase Hiroki Junya','Amagasa Fujimori-Oka Hayasora Inokawa Kitahama Matsuzora Nagatomi Okazawa Shiranui Tsukigawa Uedaka Yamashiro'],
 ['Min-jae Heung-soo Kang-woo Jae-ho Woo-jin Seung-hyun Tae-yang','Bae-Rin Choi-Han Gwanseo Hwangbo Jang-Mi Namgoong Ryu-Seon Seomun Yoo-Dan'],
 ['Tyler Weston Christian Gio Brenden Jordan Malik Cade Diego','Abernath Brookhaven Calloway Dempster Ellsworth Fairbanks Harlowe Jennison Kingsolver McAllen Reynosa Stillwater Whitlock'],
 ['Alexander Viktor Emil Isak Dejan Oscar Hugo Elias','Almkvist Bergdal Ekströmer Forsgård Hallenberg Lindqvistad Nyholmen Sandelund Söderhav Wikstrand'],
 ['Luka Ivan Mateo Josip Ante Marko Dominik Nikola','Barišin Dragović-Bel Grgurev Jurakić Kovačar Livajin Matošec Perkošić Radošin Šimunar Vlahovar'],
 ['Achraf Youssef Hakim Sofyan Noussair Azzedine Bilal Ilias','Aboukhal Benattir Chaibaoui El Harrak Fajri-Senna Hadrioui Mazraari Ouahbine Saïssi Ziyanni'],
 ['Luis James Juan Jhon Davinson Santiago Camilo Rafael','Arboleda-Paz Borrecal Cuadrillo Echeverral Hinestrosa Lermano Mojicar Murillano Quinterán Sinisterral Valoyano Zapatero'],
 // from here on: countries that only the World Cup and Player Career use
 ['Arthur Jérémy Youri Lander Dries Wout Loïc Amadou Senne','Baertens Claessart Delvaux-Roy Dendoorn Ghyselink Hermansart Lambrecq Mertigny Onanga Saelemart Verhoeck Wittewaal'],
 ['Matías Agustín Facundo Bruno Nicolás Joaquín Maxi Federico','Abeldaño Bentancourt-Rey Cardozal Delgadino Etcheverría Fagundal Laxarte Olivarez Pellistra Recobal Torreirán Viñales'],
 ['Diego Santiago Raúl Edson César Luis Orbelín Jesús','Arriagaza Cervantal Gallardino Huescas Lozaneda Montesol Navarrano Orozcal Quiñonez-Paz Romorales Vegarra Zaldívaro'],
 ['Nico Fabian Granit Remo Breel Noah Silvan Ruben','Aebischart Amstutzer Embolari Freulerin Hirzelmann Kobelt-Rey Rieders-Moll Schärmann Steffenaar Vargason Widmerich Zakarian'],
 ['Mikkel Rasmus Andreas Joakim Christian Mathias Jonas Victor','Andersholm Bachgaard Dolbergsen Eriksholt Hjulskov Kjærgard Lindstrup Maehlund Nørgren Skovlund Vestermark Wassberg'],
 ['Callum Scott Lewis Ryan Angus Kieran Grant Billy Lyndon','Adair-McColl Buchan Dalgleish-Orr Ferguslie Gilmartin Hendrick-Lyle Kinnaird McGrattan McTavish-Rae Robertshaw Shanklie Tierneach'],
 ['Erling Martin Sander Kristoffer Fredrik Ola Jørgen Antonio','Ajersund Bergesen Fossdal Hauglid Nyland-Berg Nusfjord Ødemark Ryersund Sørlien Strandheim Thorsbakk Wolden'],
 ['Hakan Arda Kerem Merih Orkun Cengiz Ferdi Barış','Akgünal Bardakoğlu Çelikbaş Demirhan Güleroğlu Kabakçılar Kökdemir Özkaynak Söyünmez Tosunbey Yazıcıoğlu Yılmazer'],
 ['Kwame Kofi Thomas Mohammed Jordan Daniel Abdul Inaki','Adomahene Ampaduro Asantewa Ayewumi Boatengo Kudorsi Mensahene Ofori-Bekoe Parteyson Salisuru Semenyah Wiafe-Osei'],
 ['Franck Wilfried Sébastien Ibrahim Simon Nicolas Serge Odilon','Aurierou Bamballa Diomandou Fofanaté Gbaminou Haller-Koné Kessigué Kossounda Pépéyo Sangarou Singonou Zahabi'],
 ['Mohamed Omar Mostafa Ahmed Mahmoud Trezor Emam Ramy','Abdelmonir Ashourani El Shenaly Fathallah Hamdiyan Hegazani Kamalawy Marmoudi Sabahi Salahdin Sobhyani Zizouni'],
 ['Mathew Jackson Harry Craig Riley Aaron Nestory Mitchell','Baccusson Boyleston Duke-Harris Goodwinter Hrusticar Irvington Leckston Maclarenby Metcalfe-Ray Rowlesby Souttarsen Wattson'],
 ['Alphonse Jonathan Tajon Stephen Ismaël Cyle Richie Moïse','Buchanville Crépeaux Davidsen-Roy Eustachel Johnstonley Koneyar Laryeau Millarton Osorial St-Clarence Vitorino-Hay Waterson'],
 ['Salem Firas Saud Mohammed Yasser Ali Hassan Abdullah','Al-Amrawi Al-Buraikhan Al-Dawsarin Al-Faraji Al-Ghannamy Al-Hamdanin Al-Malkawi Al-Najdari Al-Owaisi Al-Shehrani-Saif Al-Tambari Al-Yamadi']
].map(([f, l]) => [f.split(' '), l.replace(/(van|de|El) /g, '$1_').split(' ').map(s => s.replace('_', ' '))]);
FT.SKINS = ['#efb798','#dc9f7a','#c98d63','#9c6440','#6e4229','#4a2b1c'];
FT.HAIRC = ['#17110e','#2e1c12','#5a3a20','#a0713a','#d8b465','#8c3b1c','#d9d9d9'];
const SKW = [[0,0,1,1,3,4],[1,1,2,2],[0,1,3,4,5],[0,0,1,2],[0,1,1],[1,2,3],[0,0,1,4],[1,2,3,4],[0,1,1],[4,5],[4,5],[0,1],[0,1],[0,1,3,4],[0,0,1],[0,1],[1,2,2],[2,3,4],[0,0,1,4,5],[0,1,1,2],[1,2,2,3],[0,0,1,3],[0,0,0,1],[0,0,0,1],[0,0,0,1],[0,1,1],[4,5],[4,5],[1,2,3],[0,0,1],[0,1,4,5],[1,2,3]];
FT.newName = (r, nat) => r.pick(NM[nat][0]) + ' ' + r.pick(NM[nat][1]);

FT.valueOf = p => { const f = p.age <= 21 ? 1.25 + Math.max(0, p.pot - p.ovr) * .035 : p.age <= 24 ? 1.2 + Math.max(0, p.pot - p.ovr) * .025 : p.age <= 28 ? 1.15 : p.age <= 30 ? .85 : p.age <= 32 ? .5 : .22;
  const v = 5e5 * Math.exp((p.ovr - 60) * .18) * f; const q = Math.pow(10, Math.max(3, Math.floor(Math.log10(v)) - 1)); return Math.round(v / q) * q; };
FT.wageOf = p => Math.max(500, Math.round(10 * Math.exp((p.ovr - 50) * .125)) * 100);
FT.mkPlayer = (r, o) => { // o: id,pos,ovr,age,nat,club
  const nat = o.nat ?? r.int(0, 17), pos = o.pos, ovr = clamp(Math.round(o.ovr), 42, 95), age = o.age ?? clamp(Math.round(25.5 + r.norm() * 4.4), 17, 37);
  const a = PROFILE[pos].map(d => clamp(Math.round(ovr + d + r.norm() * 4), 15, 97)); FT.fitAttrs(pos, a, ovr);
  const pot = clamp(Math.max(ovr, Math.round(age >= 29 ? ovr : ovr + (29 - age) * (.5 + r() * .95))), ovr, 95);
  const p = { id: o.id, n: FT.newName(r, nat), pos, age, nat, ovr, pot, a, club: o.club ?? -1, skin: r.pick(SKW[nat]), hair: r.int(0, 5), hc: nat === 14 || nat === 6 || nat === 22 || nat === 24 ? r.int(1, 4) : r.pick([0,0,0,1,1,2,5]), ft: /L[BMW]/.test(pos) ? 1 : r() < .2 ? 1 : 0, num: 0, ctr: r.int(1, 4), fit: 100, inj: 0, sus: 0, form: 0, st: [0,0,0,0,0,0] };
  p.wage = FT.wageOf(p); return p; };
FT.fitAttrs = (pos, a, ovr) => { for (let k = 0; k < 40; k++) { const d = ovr - FT.calcOvr(pos, a); if (!d) break; for (let i = 0; i < 6; i++) if (W[pos][i] > .05) a[i] = clamp(a[i] + Math.sign(d) * (Math.abs(d) > 1 ? Math.min(3, Math.abs(d)) : (k % 6 === i ? 1 : 0)), 15, 97); } };

FT.LEAGUES = [{ id:0, n:'Crown League' }, { id:1, n:'Crown Two' }, { id:2, n:'Liga Meridian' }];
// name, short, league, strength, main colour, second colour, pattern, shorts, nation bias
FT.CLUBS = [
 ['Harrowmere City','HAR',0,82,'#7fc4ee','#ffffff','plain','#ffffff',0],['Redcastle United','RED',0,81,'#c8102e','#ffffff','sleeves','#ffffff',0],['Kingsport Athletic','KIN',0,79,'#1b3fae','#ffffff','plain','#1b3fae',0],['Northgate Rovers','NOR',0,78,'#111111','#ffffff','stripes','#111111',0],
 ['Vale Albion','VAL',0,76,'#5c1a33','#f0c14b','sleeves','#ffffff',0],['Stonebridge FC','STO',0,75,'#f26a1b','#1d1d1d','plain','#1d1d1d',0],['Portwyn Town','POR',0,74,'#0b6b4f','#ffffff','hoops','#ffffff',0],['Eastmarsh Wanderers','EAS',0,73,'#f5c518','#23262b','plain','#23262b',0],
 ['Calder Royals','CAL',0,73,'#5b2d91','#ffffff','sash','#5b2d91',0],['Dunhaven','DUN',0,72,'#ffffff','#c8102e','sash','#c8102e',0],['Millbrook Forge','MIL',0,71,'#b3202a','#1a1a1a','stripes','#1a1a1a',0],['Thornwick','THO',0,70,'#13795b','#f3e36b','halves','#13795b',0],
 ['Blackmoor County','BLA',1,69,'#1c1c22','#e0483a','sleeves','#1c1c22',0],['Fenwick Orient','FEN',1,68,'#e4572e','#ffffff','stripes','#ffffff',0],['Saltcliffe','SAL',1,67,'#2aa5a0','#ffffff','plain','#ffffff',0],['Wrenfield','WRE',1,67,'#7a4a22','#f6d58a','hoops','#f6d58a',0],
 ['Oakhurst Vale','OAK',1,66,'#2f6b2c','#ffffff','plain','#ffffff',0],['Gantry Park','GAN',1,65,'#33539e','#f4a261','halves','#33539e',0],['Lowmere Town','LOW',1,65,'#ffffff','#1b3fae','stripes','#1b3fae',0],['Silverlake','SIL',1,64,'#aeb6bf','#22303c','plain','#22303c',0],
 ['Ironbeck Works','IRO',1,63,'#8c1c13','#f2f2f2','hoops','#f2f2f2',0],['Cobbleton','COB',1,62,'#f0a202','#7a1f1f','stripes','#7a1f1f',0],['Marrow Heath','MAR',1,61,'#d6246e','#ffffff','plain','#1d1d1d',0],['Tidewell','TID',1,60,'#0a3d62','#ffd166','sash','#0a3d62',0],
 ['Real Costaluna','RCO',2,84,'#ffffff','#b58b2a','sleeves','#ffffff',1],['Atlético Vermar','VER',2,79,'#d62839','#ffffff','stripes','#1d3f8f',1],['Sporting Montrova','MON',2,80,'#0f7a3d','#ffffff','hoops','#111111',5],['Olympia Sarento','SAR',2,79,'#111318','#2f6fde','stripes','#111318',4],
 ['Union Brennach','BRE',2,81,'#d90429','#1b2a6b','halves','#ffffff',3],['Racing Valdora','RVA',2,76,'#8ecdf2','#ffffff','stripes','#111111',8],['Dinamo Karsk','DIN',2,74,'#1746a2','#ffffff','sash','#ffffff',15],['Estrella Nueva','EST',2,75,'#ffd23f','#1746a2','sleeves','#1746a2',7],
 ['Porto Azuro','AZU',2,75,'#1d6fd1','#ffffff','stripes','#1d6fd1',5],['FC Lindholm','LIN',2,72,'#ffe14d','#0b5394','plain','#0b5394',14],['Viktoria Elstadt','ELS',2,76,'#1f1f1f','#f7d117','plain','#1f1f1f',3],['Stade Morvelle','MOR',2,80,'#1a2250','#e63946','sash','#1a2250',2]
].map(([name, sh, lg, str, c1, c2, pat, sc, nat], id) => ({ id, name, sh, lg, str, c1, c2, pat, sc, nat }));

const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
FT.cdist = (a, b) => { const x = rgb(a), y = rgb(b); return Math.hypot((x[0] - y[0]) * .8, x[1] - y[1], (x[2] - y[2]) * .7); };
FT.lum = h => { const c = rgb(h); return (c[0] * .3 + c[1] * .59 + c[2] * .11) / 255; };
FT.kits = (h, a) => { // home kit, and an away kit that does not clash
  const hk = { c1: h.c1, c2: h.c2, pat: h.pat, sc: h.sc }; let ak = { c1: a.c1, c2: a.c2, pat: a.pat, sc: a.sc };
  if (FT.cdist(hk.c1, ak.c1) < 120) for (const c of [a.c2, '#ffffff', '#1b1b1f', '#f5d547', '#e85d9a']) if (FT.cdist(hk.c1, c) >= 150) { ak = { c1: c, c2: c === a.c1 ? a.c2 : a.c1, pat: 'sleeves', sc: c }; break; }
  return [hk, ak]; };
let cid = 0;
FT.crest = (c, s = 40) => { const id = 'cr' + cid++, p = { stripes:'<path fill="C" d="M12 0h8v56h-8zM28 0h8v56h-8z"/>', hoops:'<path fill="C" d="M0 12h48v9H0zM0 32h48v9H0z"/>', halves:'<path fill="C" d="M24 0h24v56H24z"/>', sash:'<path fill="C" d="M-4 10 8-2 52 42 40 54z"/>', sleeves:'<path fill="C" d="M0 0h9v56H0zM39 0h9v56h-9z"/>', plain:'<path fill="C" d="M0 0h48v13H0z"/>' }[c.pat].replace(/C/g, c.c2);
  return `<svg class="crest" width="${s}" height="${s * 56 / 48}" viewBox="0 0 48 56" aria-hidden="true"><defs><clipPath id="${id}"><path d="M3 4Q24-2 45 4V30Q44 46 24 55 4 46 3 30z"/></clipPath></defs><g clip-path="url(#${id})"><path fill="${c.c1}" d="M0 0h48v56H0z"/>${p}<path fill="#fff" d="M0 21h48v14H0z"/><text x="24" y="32.4" text-anchor="middle" font-family="Archivo,Arial,sans-serif" font-weight="800" font-size="12.5" fill="#1a0c10">${c.sh}</text></g><path d="M3 4Q24-2 45 4V30Q44 46 24 55 4 46 3 30z" fill="none" stroke="#1a0c10" stroke-width="2"/></svg>`; };

const SQUAD = ['GK','GK','RB','RB','CB','CB','CB','CB','LB','LB','CDM','CDM','CM','CM','CM','CAM','RM','LM','RW','LW','ST','ST'];
FT.genPlayers = seed => { const r = FT.rng(seed), out = []; let id = 1;
  for (const c of FT.CLUBS) { const seen = {}; SQUAD.forEach((pos, k) => { seen[pos] = (seen[pos] || 0) + 1;
      const depth = seen[pos] > (pos === 'CB' || pos === 'CM' ? 2 : 1) ? -5 : 0, star = r() < .1 ? 5 : 0;
      out.push(FT.mkPlayer(r, { id: id++, pos, club: c.id, ovr: c.str + 1 + depth + star + r.norm() * 2.6, nat: r() < .42 ? c.nat : undefined })); });
    FT.setNumbers(out.filter(p => p.club === c.id)); }
  FT.named(out); return out; };
// Names someone typed over the invented ones: nm.c is club id to [name, three letters], nm.p is player id to name, nm.w every player ever renamed.
FT.nm = { c: {}, p: {}, w: [] }; FT.CLUB0 = FT.CLUBS.map(c => [c.name, c.sh]); let base0; FT.baseName = id => { if (!base0) { const k = FT.nm; FT.nm = { c: {}, p: {}, w: [] }; base0 = {}; FT.genPlayers(27).forEach(p => base0[p.id] = p.n); FT.nm = k; } return base0[id]; };
FT.named = ps => { if (FT.nm.w.length) for (const p of ps) if (!p.me && FT.nm.w.includes(p.id) && FT.baseName(p.id)) p.n = FT.nm.p[p.id] || FT.baseName(p.id); };
FT.setNames = nm => { FT.nm = Object.assign({ c: {}, p: {}, w: [] }, nm); FT.CLUBS.forEach((c, i) => { const q = FT.nm.c[i] || []; c.name = q[0] || FT.CLUB0[i][0]; c.sh = q[1] || FT.CLUB0[i][1]; }); };
const PREF = { GK:[1,13,25], RB:[2,22,12], CB:[4,5,15,26], LB:[3,23,21], CDM:[6,16,24], CM:[8,14,18,27], CAM:[10,20], RM:[7,17,28], LM:[11,19,29], RW:[7,17,28,30], LW:[11,19,29,31], ST:[9,18,32,33] };
FT.setNumbers = ps => { const used = new Set(ps.map(p => p.num).filter(Boolean)); [...ps].sort((a, b) => b.ovr - a.ovr).forEach(p => { if (p.num) return; let n = PREF[p.pos].find(x => !used.has(x)); if (!n) { n = 34; while (used.has(n)) n++; } p.num = n; used.add(n); }); };
FT.short = n => { const s = n.split(' '); return s.length > 1 ? s.slice(1).join(' ') : n; };
FT.money = v => '£' + (Math.abs(v) >= 1e6 ? (v / 1e6).toFixed(Math.abs(v) >= 1e8 ? 0 : 1).replace(/\.0$/, '') + 'm' : Math.abs(v) >= 1000 ? Math.round(v / 1000) + 'k' : Math.round(v));
FT.esc = s => String(s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c]);
FT.BYPOS = p => FT.POS.indexOf(p.pos);
FT.lineup = (xi, fm) => xi.map((p, i) => ({ p, slot: FT.FORMS[fm][i] }));
FT.quickScore = (r, A, B, home = .22) => { const l1 = 1.17 * Math.exp((A.att * .5 + A.mid * .5 - (B.def * .6 + B.mid * .4)) / 9.5) + home, l2 = 1.17 * Math.exp((B.att * .5 + B.mid * .5 - (A.def * .6 + A.mid * .4)) / 9.5);
  const po = l => { let k = 0, p = 1; const e = Math.exp(-Math.min(l, 5)); do { k++; p *= r(); } while (p > e); return Math.min(9, k - 1); }; return [po(l1), po(l2)]; };
}
