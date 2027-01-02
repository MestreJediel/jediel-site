'use strict';
/* Calculadoras técnicas do jediel.com — JavaScript puro, sem dependências. */

const COMERCIAL_SECOES = [0.5,0.75,1,1.5,2.5,4,6,10,16,25,35,50,70,95,120,150,185,240];
const E12 = [1,1.2,1.5,1.8,2.2,2.7,3.3,3.9,4.7,5.6,6.8,8.2];

function quedaTensao({tensao, corrente, distancia, secao, material='cobre', sistema='mono'}) {
  const rho = material === 'aluminio' ? 0.0339 : 0.0206; // Ω·mm²/m a ~70 °C
  const fator = sistema === 'tri' ? Math.sqrt(3) : 2;
  const quedaV = fator * rho * distancia * corrente / secao;
  const quedaPct = quedaV / tensao * 100;
  const secaoMinima = fator * rho * distancia * corrente / (0.04 * tensao);
  const secaoComercial = COMERCIAL_SECOES.find(s => s >= secaoMinima) || null;
  return {quedaV, quedaPct, tensaoCarga: tensao - quedaV, secaoMinima, secaoComercial, dentroLimite: quedaPct <= 4};
}

function consumoEnergia({potenciaW, horasDia, diasMes, tarifa}) {
  const kwhDia = potenciaW / 1000 * horasDia;
  const kwhMes = kwhDia * diasMes;
  return {kwhDia, kwhMes, custoDia: kwhDia * tarifa, custoMes: kwhMes * tarifa};
}

function correntePotencia({tensao, potenciaW, fatorPotencia=1, sistema='mono', rendimento=1}) {
  const divisor = (sistema === 'tri' ? Math.sqrt(3) : 1) * tensao * fatorPotencia * rendimento;
  const corrente = potenciaW / divisor;
  const aparenteVA = potenciaW / (fatorPotencia * rendimento);
  const reativaVar = Math.sqrt(Math.max(0, aparenteVA**2 - (potenciaW/rendimento)**2));
  return {corrente, aparenteVA, reativaVar};
}

function escala420({lrv, urv, ma=null, pv=null}) {
  const span = urv - lrv;
  const out = {span};
  if (ma !== null && ma !== undefined && !Number.isNaN(ma)) {
    out.percentual = (ma - 4) / 16 * 100;
    out.pv = lrv + (ma - 4) / 16 * span;
    out.tensao250 = ma / 1000 * 250;
  }
  if (pv !== null && pv !== undefined && !Number.isNaN(pv)) {
    out.ma = 4 + (pv - lrv) / span * 16;
    out.percentualPv = (pv - lrv) / span * 100;
  }
  return out;
}

function resistenciaPt({temperatura, r0=100}) {
  const A = 3.9083e-3, B = -5.775e-7, C = -4.183e-12;
  const t = temperatura;
  const termoC = t < 0 ? C * (t - 100) * t**3 : 0;
  return r0 * (1 + A*t + B*t*t + termoC);
}

function temperaturaPt({resistencia, r0=100}) {
  let lo = -200, hi = 850;
  for (let i = 0; i < 100; i++) {
    const mid = (lo + hi) / 2;
    if (resistenciaPt({temperatura: mid, r0}) < resistencia) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}

const TERMOPAR_COEF = {
  K: [
    {max: 0, c: [0, 3.9450128025e-2, 2.3622373598e-5, -3.2858906784e-7, -4.9904828777e-9, -6.7509059173e-11, -5.7410327428e-13, -3.1088872894e-15, -1.0451609365e-17, -1.9889266878e-20, -1.6322697486e-23]},
    {max: 1372, c: [-1.7600413686e-2, 3.8921204975e-2, 1.8558770032e-5, -9.9457592874e-8, 3.1840945719e-10, -5.6072844889e-13, 5.6075059059e-16, -3.2020720003e-19, 9.7151147152e-23, -1.2104721275e-26],
     exp: [0.1185976, -1.183432e-4, 126.9686]}
  ],
  J: [
    {max: 760, c: [0, 5.0381187815e-2, 3.0475836930e-5, -8.5681065720e-8, 1.3228195295e-10, -1.7052958337e-13, 2.0948090697e-16, -1.2538395336e-19, 1.5631713697e-23]},
    {max: 1200, c: [296.45625681, -1.4976127786, 3.1787103924e-3, -3.1847686701e-6, 1.5720819004e-9, -3.0691369056e-13]}
  ]
};

function termoparMv({tipo='K', temperatura}) {
  const faixas = TERMOPAR_COEF[tipo];
  const faixa = faixas.find(f => temperatura <= f.max) || faixas[faixas.length - 1];
  let mv = faixa.c.reduce((soma, coef, i) => soma + coef * temperatura**i, 0);
  if (faixa.exp) {
    const [a0, a1, a2] = faixa.exp;
    mv += a0 * Math.exp(a1 * (temperatura - a2)**2);
  }
  return mv;
}

function termoparTemperatura({tipo='K', mvMedido, juntaFria=0}) {
  const mvTotal = mvMedido + termoparMv({tipo, temperatura: juntaFria});
  let lo = tipo === 'K' ? -200 : -210, hi = tipo === 'K' ? 1372 : 1200;
  for (let i = 0; i < 120; i++) {
    const mid = (lo + hi) / 2;
    if (termoparMv({tipo, temperatura: mid}) < mvTotal) lo = mid; else hi = mid;
  }
  return {temperatura: (lo + hi) / 2, mvTotal};
}

function divisorTensao({vin, r1, r2}) {
  return {vout: vin * r2 / (r1 + r2), corrente: vin / (r1 + r2)};
}

function resistorLed({vin, vf, correnteMa}) {
  const corrente = correnteMa / 1000;
  const resistencia = (vin - vf) / corrente;
  const potencia = (vin - vf) * corrente;
  let comercial = null;
  for (let decada = 0.1; decada <= 1e7 && comercial === null; decada *= 10) {
    for (const base of E12) {
      const valor = base * decada;
      if (valor >= resistencia) { comercial = valor; break; }
    }
  }
  return {resistencia, potencia, comercial};
}

function awgParaMm2(awg) {
  const diametro = 0.127 * Math.pow(92, (36 - awg) / 39);
  return {diametro, area: Math.PI * diametro**2 / 4};
}

function mm2ParaAwg(area) {
  const diametro = Math.sqrt(4 * area / Math.PI);
  const awg = 36 - 39 * Math.log(diametro / 0.127) / Math.log(92);
  return {diametro, awg};
}

function leiOhm({modo, a, b}) {
  let tensao, corrente, resistencia, potencia;
  if (modo === 'vr') { tensao=a; resistencia=b; corrente=tensao/resistencia; potencia=tensao*corrente; }
  else if (modo === 'vi') { tensao=a; corrente=b; resistencia=tensao/corrente; potencia=tensao*corrente; }
  else if (modo === 'ir') { corrente=a; resistencia=b; tensao=corrente*resistencia; potencia=tensao*corrente; }
  else if (modo === 'vp') { tensao=a; potencia=b; corrente=potencia/tensao; resistencia=tensao/corrente; }
  else if (modo === 'ip') { corrente=a; potencia=b; tensao=potencia/corrente; resistencia=tensao/corrente; }
  else { resistencia=a; potencia=b; corrente=Math.sqrt(potencia/resistencia); tensao=corrente*resistencia; }
  return {tensao, corrente, resistencia, potencia};
}

function codigoResistor({digitos, multiplicador, tolerancia}) {
  const base = digitos.reduce((s,d)=>s*10+d,0);
  const resistencia = base * multiplicador;
  return {resistencia, min: resistencia*(1-tolerancia/100), max: resistencia*(1+tolerancia/100)};
}

function correnteMotor({potencia, unidade='cv', tensao, fatorPotencia=0.85, rendimento=0.9}) {
  const potenciaW = unidade === 'cv' ? potencia*735.5 : unidade === 'hp' ? potencia*745.7 : potencia*1000;
  const corrente = potenciaW / (Math.sqrt(3)*tensao*fatorPotencia*rendimento);
  const aparenteKva = potenciaW/rendimento/fatorPotencia/1000;
  return {potenciaW, corrente, aparenteKva};
}

function correcaoFatorPotencia({potenciaKw, fpAtual, fpDesejado, tensao}) {
  const tan = fp => Math.tan(Math.acos(Math.min(1,Math.max(0.01,fp))));
  const capacitorKvar = Math.max(0, potenciaKw*(tan(fpAtual)-tan(fpDesejado)));
  const corrente = fp => potenciaKw*1000/(Math.sqrt(3)*tensao*fp);
  return {capacitorKvar, correnteAntes: corrente(fpAtual), correnteDepois: corrente(fpDesejado)};
}

function autonomiaBateria({capacidadeAh, tensao, cargaW, profundidade=50, eficiencia=85}) {
  const energiaUtilWh = capacidadeAh*tensao*(profundidade/100)*(eficiencia/100);
  return {energiaUtilWh, horas: energiaUtilWh/cargaW, correnteCarga: cargaW/(tensao*(eficiencia/100))};
}

const AMPACIDADE_COBRE = [[1.5,15.5],[2.5,21],[4,28],[6,36],[10,50],[16,68],[25,89],[35,110],[50,134],[70,171],[95,207],[120,239]];
const DISJUNTORES = [6,10,16,20,25,32,40,50,63,80,100,125,160,200,250];
function bitolaDisjuntor({corrente, tensao, distancia, sistema='mono'}) {
  const rho=0.0206, fator=sistema==='tri'?Math.sqrt(3):2;
  const secaoQueda = fator*rho*distancia*corrente/(0.04*tensao);
  const escolha = AMPACIDADE_COBRE.find(([s,amp])=>amp>=corrente && s>=secaoQueda) || null;
  const disjuntor = escolha ? (DISJUNTORES.find(d=>d>=corrente && d<=escolha[1]) || null) : null;
  const quedaPct = escolha ? fator*rho*distancia*corrente/escolha[0]/tensao*100 : null;
  return {secaoQueda, secao: escolha?escolha[0]:null, ampacidade: escolha?escolha[1]:null, disjuntor, quedaPct};
}

function dimensionamentoSolar({consumoKwhDia, horasSol, potenciaPainelW=550, eficiencia=80, autonomiaDias=1, tensaoBateria=24, profundidade=50}) {
  const potenciaKwp = consumoKwhDia/(horasSol*(eficiencia/100));
  const paineis = Math.ceil(potenciaKwp*1000/potenciaPainelW);
  const bateriaAh = consumoKwhDia*1000*autonomiaDias/(tensaoBateria*(profundidade/100));
  return {potenciaKwp, paineis, potenciaInstaladaKwp: paineis*potenciaPainelW/1000, bateriaAh};
}

function escalaSensoresClp({sinalMin, sinalMax, valor, engMin, engMax, contagemMax=27648}) {
  const fracao = (valor-sinalMin)/(sinalMax-sinalMin);
  return {fracao, percentual: fracao*100, engenharia: engMin+fracao*(engMax-engMin),
    contagem: Math.round(fracao*contagemMax)};
}

function conversorModbus({reg1, reg2}) {
  const r1=((Math.round(reg1)%65536)+65536)%65536, r2=((Math.round(reg2)%65536)+65536)%65536;
  const buf=new ArrayBuffer(4), dv=new DataView(buf);
  dv.setUint16(0,r1); dv.setUint16(2,r2);
  const uint32=dv.getUint32(0), int32=dv.getInt32(0), float32=dv.getFloat32(0);
  dv.setUint16(0,r2); dv.setUint16(2,r1);
  const float32Swap=dv.getFloat32(0);
  const hex=n=>'0x'+n.toString(16).toUpperCase().padStart(4,'0');
  const s16=n=>n>=32768?n-65536:n;
  return {reg1:r1, reg2:r2, hex1:hex(r1), hex2:hex(r2), int16_1:s16(r1), int16_2:s16(r2),
    uint32, int32, float32, float32Swap,
    binario1:r1.toString(2).padStart(16,'0'), binario2:r2.toString(2).padStart(16,'0')};
}

function paineisSerieParalelo({potenciaW, vmp, voc, imp, isc, serie, paralelo}) {
  const totalPaineis = serie * paralelo;
  return {totalPaineis, potenciaKwp: totalPaineis * potenciaW / 1000,
    vmpString: vmp * serie, vocString: voc * serie,
    impTotal: imp * paralelo, iscTotal: isc * paralelo};
}

function faixaMpptInversor({voc, vmp, coeficiente, tempMin, tempMax, tensaoMaxima, mpptMin, mpptMax}) {
  const coef = coeficiente / 100;
  const vocFrio = voc * (1 + coef * (tempMin - 25));
  const vmpFrio = vmp * (1 + coef * (tempMin - 25));
  const vmpQuente = vmp * (1 + coef * (tempMax - 25));
  const maximoTensao = Math.floor(tensaoMaxima / vocFrio);
  const maximoMppt = Math.floor(mpptMax / vmpFrio);
  return {vocFrio, vmpFrio, vmpQuente,
    minimo: Math.ceil(mpptMin / vmpQuente),
    maximo: Math.min(maximoTensao, maximoMppt), maximoTensao, maximoMppt};
}

function caboSolar({corrente, tensao, distancia, secao, limite=1.5, material='cobre', sistema='cc'}) {
  const rho = material === 'aluminio' ? 0.0339 : 0.0206;
  const fator = sistema === 'tri' ? Math.sqrt(3) : 2;
  const quedaV = fator * rho * distancia * corrente / secao;
  const quedaPct = quedaV / tensao * 100;
  const secaoMinima = fator * rho * distancia * corrente / ((limite / 100) * tensao);
  const secaoComercial = COMERCIAL_SECOES.find(x => x >= secaoMinima) || null;
  const perdaW = sistema === 'tri' ? Math.sqrt(3) * quedaV * corrente : quedaV * corrente;
  return {quedaV, quedaPct, tensaoCarga: tensao - quedaV, secaoMinima, secaoComercial,
    perdaW, dentroLimite: quedaPct <= limite};
}

const FUSIVEIS_GPV = [10,12,15,16,20,25,30,32,40,50,63];
function fusivelStringSolar({isc, paralelo, fusivelMaximo, fator=1.56}) {
  const correnteProjeto = isc * fator;
  const candidato = FUSIVEIS_GPV.find(f => f >= correnteProjeto) || null;
  const fusivel = candidato && candidato <= fusivelMaximo ? candidato : null;
  const retorno = Math.max(0, paralelo - 1) * 1.25 * isc;
  return {correnteProjeto, fusivel, retorno, precisaFusivel: retorno > fusivelMaximo,
    compativel: fusivel !== null};
}

function geracaoSolarEconomia({potenciaKwp, horasSol, eficiencia=80, dias=30, consumoMensal, tarifa, investimento}) {
  const kwhDia = potenciaKwp * horasSol * (eficiencia / 100);
  const kwhMes = kwhDia * dias;
  const compensadoMes = Math.min(kwhMes, consumoMensal);
  const economiaMes = compensadoMes * tarifa;
  const economiaAno = economiaMes * 12;
  return {kwhDia, kwhMes, kwhAno: kwhMes * 12, compensadoMes, economiaMes, economiaAno,
    paybackAnos: economiaAno > 0 ? investimento / economiaAno : Infinity};
}

function potenciaInversorSolar({potenciaPaineisKwp, potenciaInversorKw, relacaoMaxima=1.5}) {
  const relacao = potenciaPaineisKwp / potenciaInversorKw;
  return {relacao, oversizingPct: (relacao - 1) * 100,
    inversorMinimoUsual: potenciaPaineisKwp / 1.30,
    inversorMaximoUsual: potenciaPaineisKwp / 1.10,
    maximoPaineisKwp: potenciaInversorKw * relacaoMaxima,
    dentroLimite: relacao <= relacaoMaxima};
}

function bateriaSolar({cargaKwhDia, autonomiaDias, tensao, profundidade=80, eficiencia=90,
    potenciaPaineisKwp, horasSol, eficienciaSolar=80, eficienciaCarga=95}) {
  const energiaNecessariaKwh = cargaKwhDia * autonomiaDias;
  const capacidadeAh = energiaNecessariaKwh * 1000 /
    (tensao * (profundidade / 100) * (eficiencia / 100));
  const energiaNominalKwh = capacidadeAh * tensao / 1000;
  const geracaoDiaKwh = potenciaPaineisKwp * horasSol * (eficienciaSolar / 100);
  const excedenteDiaKwh = geracaoDiaKwh - cargaKwhDia;
  const diasRecarga = excedenteDiaKwh > 0
    ? energiaNecessariaKwh / (excedenteDiaKwh * (eficienciaCarga / 100)) : Infinity;
  return {capacidadeAh, energiaNominalKwh, energiaNecessariaKwh, geracaoDiaKwh,
    excedenteDiaKwh, diasRecarga};
}

function inclinacaoPainelSolar({latitude, desvioAzimute=0}) {
  const abs = Math.abs(latitude);
  const anual = Math.min(60, Math.max(10, abs));
  const verao = Math.max(5, Math.min(60, abs - 15));
  const inverno = Math.min(60, abs + 15);
  const hemisferio = latitude < 0 ? 'sul' : latitude > 0 ? 'norte' : 'equador';
  const orientacao = latitude < 0 ? 'norte' : latitude > 0 ? 'sul' : 'norte-sul';
  const perdaAzimutePct = (1 - Math.cos(Math.min(90, Math.abs(desvioAzimute)) * Math.PI / 180)) * 100;
  return {anual, verao, inverno, hemisferio, orientacao, perdaAzimutePct};
}

function sombreamentoSolar({geracaoSemSombra, areaAfetada, bloqueio, fatorDescasamento=1.5}) {
  const perdaPct = Math.min(95, areaAfetada * bloqueio * fatorDescasamento / 100);
  const perdaKwh = geracaoSemSombra * perdaPct / 100;
  return {perdaPct, perdaKwh, geracaoRestante: geracaoSemSombra - perdaKwh};
}

const api = {quedaTensao, consumoEnergia, correntePotencia, escala420, resistenciaPt, temperaturaPt,
  termoparMv, termoparTemperatura, divisorTensao, resistorLed, awgParaMm2, mm2ParaAwg,
  leiOhm, codigoResistor, correnteMotor, correcaoFatorPotencia, autonomiaBateria, bitolaDisjuntor,
  dimensionamentoSolar, escalaSensoresClp, conversorModbus, paineisSerieParalelo,
  faixaMpptInversor, caboSolar, fusivelStringSolar, geracaoSolarEconomia,
  potenciaInversorSolar, bateriaSolar, inclinacaoPainelSolar, sombreamentoSolar};
if (typeof module !== 'undefined' && module.exports) module.exports = api;

/* ---------- Ligação com as páginas (somente no navegador) ---------- */
if (typeof document !== 'undefined') {
  const lang = (document.documentElement.lang || 'pt-BR').toLowerCase();
  const L = ['en','es','fr','de','it','nl','pl','sv'].find(c => lang.startsWith(c)) || 'pt';
  const locale = {pt:'pt-BR',en:'en-US',es:'es-ES',fr:'fr-FR',de:'de-DE',it:'it-IT',nl:'nl-NL',pl:'pl-PL',sv:'sv-SE'}[L];

  /* ---------- Instalar o app (PWA) ---------- */
  const TI = {
    pt: {label: 'Baixar app', freeNote: 'Grátis · funciona offline', title: 'Instalar o app jediel.com',
      android: 'Android (Chrome): toque em ⋮ e escolha “Instalar app” ou “Adicionar à tela inicial”.',
      ios: 'iPhone (Safari): toque em Compartilhar e escolha “Adicionar à Tela de Início”.',
      note: 'Depois ele abre como aplicativo e funciona offline.', close: 'Entendi'},
    en: {label: 'Download app', freeNote: 'Free · works offline', title: 'Install the jediel.com app',
      android: 'Android (Chrome): tap ⋮ and choose “Install app” or “Add to Home screen”.',
      ios: 'iPhone (Safari): tap Share and choose “Add to Home Screen”.',
      note: 'It then opens like an app and works offline.', close: 'Got it'},
    es: {label: 'Descargar app', freeNote: 'Gratis · funciona sin conexión', title: 'Instalar la app jediel.com',
      android: 'Android (Chrome): toca ⋮ y elige “Instalar app” o “Añadir a pantalla de inicio”.',
      ios: 'iPhone (Safari): toca Compartir y elige “Añadir a pantalla de inicio”.',
      note: 'Después se abre como una app y funciona sin conexión.', close: 'Entendido'},
    fr: {label: 'Télécharger l’app', freeNote: 'Gratuit · fonctionne hors ligne', title: 'Installer l’app jediel.com',
      android: 'Android (Chrome) : touchez ⋮ et choisissez « Installer l’application » ou « Ajouter à l’écran d’accueil ».',
      ios: 'iPhone (Safari) : touchez Partager et choisissez « Sur l’écran d’accueil ».',
      note: 'Elle s’ouvre ensuite comme une application et fonctionne hors ligne.', close: 'Compris'},
    de: {label: 'App herunterladen', freeNote: 'Kostenlos · funktioniert offline', title: 'jediel.com-App installieren',
      android: 'Android (Chrome): Tippen Sie auf ⋮ und wählen Sie „App installieren“ oder „Zum Startbildschirm hinzufügen“.',
      ios: 'iPhone (Safari): Tippen Sie auf Teilen und wählen Sie „Zum Home-Bildschirm“.',
      note: 'Danach öffnet sie sich wie eine App und funktioniert offline.', close: 'Verstanden'},
    it: {label: 'Scarica l’app', freeNote: 'Gratuita · funziona offline', title: 'Installa l’app jediel.com',
      android: 'Android (Chrome): tocca ⋮ e scegli “Installa app” o “Aggiungi a schermata Home”.',
      ios: 'iPhone (Safari): tocca Condividi e scegli “Aggiungi alla schermata Home”.',
      note: 'Poi si apre come un’app e funziona offline.', close: 'Ho capito'},
    nl: {label: 'App downloaden', freeNote: 'Gratis · werkt offline', title: 'Installeer de jediel.com-app',
      android: 'Android (Chrome): tik op ⋮ en kies “App installeren” of “Toevoegen aan startscherm”.',
      ios: 'iPhone (Safari): tik op Delen en kies “Zet op beginscherm”.',
      note: 'Daarna opent hij als app en werkt hij offline.', close: 'Begrepen'},
    pl: {label: 'Pobierz aplikację', freeNote: 'Darmowa · działa offline', title: 'Zainstaluj aplikację jediel.com',
      android: 'Android (Chrome): dotknij ⋮ i wybierz „Zainstaluj aplikację” lub „Dodaj do ekranu głównego”.',
      ios: 'iPhone (Safari): dotknij Udostępnij i wybierz „Do ekranu początkowego”.',
      note: 'Potem otwiera się jak aplikacja i działa offline.', close: 'Rozumiem'},
    sv: {label: 'Ladda ner appen', freeNote: 'Gratis · fungerar offline', title: 'Installera jediel.com-appen',
      android: 'Android (Chrome): tryck på ⋮ och välj ”Installera app” eller ”Lägg till på startskärmen”.',
      ios: 'iPhone (Safari): tryck på Dela och välj ”Lägg till på hemskärmen”.',
      note: 'Sedan öppnas den som en app och fungerar offline.', close: 'Jag förstår'}
  }[L];
  let promptInstalar = null;
  window.addEventListener('beforeinstallprompt', evento => {
    evento.preventDefault();
    promptInstalar = evento;
  });
  window.addEventListener('appinstalled', () => { promptInstalar = null; });

  function mostrarInstrucoesInstalar() {
    let dialogo = document.querySelector('.install-dialog');
    if (!dialogo) {
      dialogo = document.createElement('dialog');
      dialogo.className = 'install-dialog';
      dialogo.setAttribute('aria-label', TI.title);
      const titulo = document.createElement('h2');
      titulo.textContent = TI.title;
      dialogo.appendChild(titulo);
      [TI.android, TI.ios, TI.note].forEach(texto => {
        const p = document.createElement('p');
        p.textContent = texto;
        dialogo.appendChild(p);
      });
      const fechar = document.createElement('button');
      fechar.type = 'button';
      fechar.className = 'install-dialog-close';
      fechar.textContent = TI.close;
      fechar.addEventListener('click', () => dialogo.close());
      dialogo.appendChild(fechar);
      document.body.appendChild(dialogo);
    }
    if (typeof dialogo.showModal === 'function') {
      if (!dialogo.open) dialogo.showModal();
    } else {
      dialogo.setAttribute('open', '');
    }
  }

  async function instalarApp() {
    if (promptInstalar) {
      const evento = promptInstalar;
      promptInstalar = null;
      evento.prompt();
      try { await evento.userChoice; } catch (_) { /* usuário fechou o prompt */ }
    } else {
      mostrarInstrucoesInstalar();
    }
  }

  document.querySelectorAll('[data-install-app]').forEach(botao =>
    botao.addEventListener('click', instalarApp));

  /* Botão compacto no cabeçalho das páginas internas (a home já tem o botão grande) */
  if (!document.body.classList.contains('home')) {
    const marca = document.querySelector('header.site .brand');
    if (marca && !marca.querySelector('[data-install-app]')) {
      const botao = document.createElement('button');
      botao.type = 'button';
      botao.className = 'install-app-button install-app-button--header';
      botao.setAttribute('data-install-app', '');
      const scriptUrl = document.currentScript?.src;
      if (scriptUrl) {
        const icone = document.createElement('img');
        icone.src = new URL('icon-192.png', new URL('.', scriptUrl)).href;
        icone.alt = '';
        icone.width = 24;
        icone.height = 24;
        icone.setAttribute('aria-hidden', 'true');
        botao.appendChild(icone);
      }
      botao.appendChild(document.createTextNode(TI.label));
      botao.addEventListener('click', instalarApp);
      const grupo = document.createElement('span');
      grupo.className = 'install-app-header-group';
      const nota = document.createElement('span');
      nota.className = 'install-app-note install-app-note--header';
      nota.textContent = TI.freeNote;
      grupo.appendChild(botao);
      grupo.appendChild(nota);
      const nav = document.querySelector('header.site nav.site-nav');
      if (nav) nav.parentNode.insertBefore(grupo, nav);
      else marca.parentNode.appendChild(grupo);
    }
  }

  const T = {
    pt: {drop:'Queda', loadVoltage:'Tensão na carga', minSection:'Seção mínima p/ 4%', commercial:'comercial', within:'Dentro do limite de 4%.', above:'Acima do limite de 4%.', consumption:'Consumo', day:'dia', month:'mês', cost:'Custo', currency:'R$', current:'Corrente', apparent:'Potência aparente', reactive:'Potência reativa', span:'Span', ofSpan:'do span', in250:'em 250 Ω', value:'Valor', coldJunction:'junta fria', measured:'medidos', divider:'Divisor', dividerCurrent:'corrente no divisor', ledResistor:'resistor', resistorPower:'potência no resistor', useDouble:'use pelo menos o dobro da potência calculada', diameter:'diâmetro', voltage:'Tensão', resistance:'Resistência', power:'Potência', tolerance:'tolerância', range:'faixa', motorCurrent:'Corrente do motor', shaftPower:'potência no eixo', capacitor:'Capacitor', before:'antes', after:'depois', autonomy:'Autonomia', usableEnergy:'energia útil', batteryCurrent:'corrente na bateria', cable:'Cabo', breaker:'Disjuntor', ampacity:'capacidade aprox.', dropLimit:'queda', panels:'painéis', installed:'instalados', battery:'Bateria', engineering:'Valor de engenharia', count:'contagem'},
    en: {drop:'Voltage drop', loadVoltage:'Load voltage', minSection:'Minimum size for 4%', commercial:'standard size', within:'Within the 4% limit.', above:'Above the 4% limit.', consumption:'Consumption', day:'day', month:'month', cost:'Cost', currency:'$', current:'Current', apparent:'Apparent power', reactive:'Reactive power', span:'Span', ofSpan:'of span', in250:'across 250 Ω', value:'Value', coldJunction:'cold junction', measured:'measured', divider:'Divider', dividerCurrent:'divider current', ledResistor:'resistor', resistorPower:'resistor power', useDouble:'use at least twice the calculated power rating', diameter:'diameter', voltage:'Voltage', resistance:'Resistance', power:'Power', tolerance:'tolerance', range:'range', motorCurrent:'Motor current', shaftPower:'shaft power', capacitor:'Capacitor', before:'before', after:'after', autonomy:'Runtime', usableEnergy:'usable energy', batteryCurrent:'battery current', cable:'Cable', breaker:'Breaker', ampacity:'approx. ampacity', dropLimit:'drop', panels:'panels', installed:'installed', battery:'Battery', engineering:'Engineering value', count:'count'},
    es: {drop:'Caída', loadVoltage:'Tensión en la carga', minSection:'Sección mínima para 4%', commercial:'comercial', within:'Dentro del límite de 4%.', above:'Por encima del límite de 4%.', consumption:'Consumo', day:'día', month:'mes', cost:'Costo', currency:'$', current:'Corriente', apparent:'Potencia aparente', reactive:'Potencia reactiva', span:'Span', ofSpan:'del span', in250:'en 250 Ω', value:'Valor', coldJunction:'unión fría', measured:'medidos', divider:'Divisor', dividerCurrent:'corriente en el divisor', ledResistor:'resistor', resistorPower:'potencia en el resistor', useDouble:'use al menos el doble de la potencia calculada', diameter:'diámetro', voltage:'Tensión', resistance:'Resistencia', power:'Potencia', tolerance:'tolerancia', range:'rango', motorCurrent:'Corriente del motor', shaftPower:'potencia en el eje', capacitor:'Capacitor', before:'antes', after:'después', autonomy:'Autonomía', usableEnergy:'energía útil', batteryCurrent:'corriente en la batería', cable:'Cable', breaker:'Interruptor', ampacity:'capacidad aprox.', dropLimit:'caída', panels:'paneles', installed:'instalados', battery:'Batería', engineering:'Valor de ingeniería', count:'cuenta'},
    fr: {drop:'Chute de tension', loadVoltage:'Tension à la charge', minSection:'Section min. pour 4 %', commercial:'section normalisée', within:'Dans la limite de 4 %.', above:'Au-dessus de la limite de 4 %.', consumption:'Consommation', day:'jour', month:'mois', cost:'Coût', currency:'€', current:'Courant', apparent:'Puissance apparente', reactive:'Puissance réactive', span:'Étendue', ofSpan:'de l’étendue', in250:'sur 250 Ω', value:'Valeur', coldJunction:'soudure froide', measured:'mesurés', divider:'Diviseur', dividerCurrent:'courant du diviseur', ledResistor:'résistance', resistorPower:'puissance de la résistance', useDouble:'utilisez au moins le double de la puissance calculée', diameter:'diamètre', voltage:'Tension', resistance:'Résistance', power:'Puissance', tolerance:'tolérance', range:'plage', motorCurrent:'Courant du moteur', shaftPower:'puissance à l’arbre', capacitor:'Condensateur', before:'avant', after:'après', autonomy:'Autonomie', usableEnergy:'énergie utile', batteryCurrent:'courant de batterie', cable:'Câble', breaker:'Disjoncteur', ampacity:'courant admissible approx.', dropLimit:'chute', panels:'panneaux', installed:'installés', battery:'Batterie', engineering:'Valeur d’ingénierie', count:'comptage'},
    de: {drop:'Spannungsabfall', loadVoltage:'Spannung an der Last', minSection:'Mindestquerschnitt für 4 %', commercial:'Standardquerschnitt', within:'Innerhalb der 4-%-Grenze.', above:'Über der 4-%-Grenze.', consumption:'Verbrauch', day:'Tag', month:'Monat', cost:'Kosten', currency:'€', current:'Strom', apparent:'Scheinleistung', reactive:'Blindleistung', span:'Messspanne', ofSpan:'der Messspanne', in250:'an 250 Ω', value:'Wert', coldJunction:'Vergleichsstelle', measured:'gemessen', divider:'Teiler', dividerCurrent:'Teilerstrom', ledResistor:'Widerstand', resistorPower:'Widerstandsleistung', useDouble:'mindestens die doppelte berechnete Leistung verwenden', diameter:'Durchmesser', voltage:'Spannung', resistance:'Widerstand', power:'Leistung', tolerance:'Toleranz', range:'Bereich', motorCurrent:'Motorstrom', shaftPower:'Wellenleistung', capacitor:'Kondensator', before:'vorher', after:'nachher', autonomy:'Laufzeit', usableEnergy:'nutzbare Energie', batteryCurrent:'Batteriestrom', cable:'Kabel', breaker:'Leitungsschutzschalter', ampacity:'ca. Strombelastbarkeit', dropLimit:'Abfall', panels:'Module', installed:'installiert', battery:'Batterie', engineering:'Ingenieurwert', count:'Zählwert'},
    it: {drop:'Caduta di tensione', loadVoltage:'Tensione sul carico', minSection:'Sezione minima per 4%', commercial:'sezione commerciale', within:'Entro il limite del 4%.', above:'Oltre il limite del 4%.', consumption:'Consumo', day:'giorno', month:'mese', cost:'Costo', currency:'€', current:'Corrente', apparent:'Potenza apparente', reactive:'Potenza reattiva', span:'Span', ofSpan:'dello span', in250:'su 250 Ω', value:'Valore', coldJunction:'giunto freddo', measured:'misurati', divider:'Partitore', dividerCurrent:'corrente nel partitore', ledResistor:'resistore', resistorPower:'potenza nel resistore', useDouble:'usa almeno il doppio della potenza calcolata', diameter:'diametro', voltage:'Tensione', resistance:'Resistenza', power:'Potenza', tolerance:'tolleranza', range:'intervallo', motorCurrent:'Corrente del motore', shaftPower:'potenza all’albero', capacitor:'Condensatore', before:'prima', after:'dopo', autonomy:'Autonomia', usableEnergy:'energia utile', batteryCurrent:'corrente batteria', cable:'Cavo', breaker:'Interruttore', ampacity:'portata approx.', dropLimit:'caduta', panels:'pannelli', installed:'installati', battery:'Batteria', engineering:'Valore ingegneristico', count:'conteggio'},
    nl: {drop:'Spanningsval', loadVoltage:'Spanning op de belasting', minSection:'Min. doorsnede voor 4%', commercial:'standaardmaat', within:'Binnen de grens van 4%.', above:'Boven de grens van 4%.', consumption:'Verbruik', day:'dag', month:'maand', cost:'Kosten', currency:'€', current:'Stroom', apparent:'Schijnbaar vermogen', reactive:'Reactief vermogen', span:'Span', ofSpan:'van span', in250:'over 250 Ω', value:'Waarde', coldJunction:'koude las', measured:'gemeten', divider:'Deler', dividerCurrent:'delerstroom', ledResistor:'weerstand', resistorPower:'weerstandsvermogen', useDouble:'gebruik minstens tweemaal het berekende vermogen', diameter:'diameter', voltage:'Spanning', resistance:'Weerstand', power:'Vermogen', tolerance:'tolerantie', range:'bereik', motorCurrent:'Motorstroom', shaftPower:'asvermogen', capacitor:'Condensator', before:'voor', after:'na', autonomy:'Looptijd', usableEnergy:'bruikbare energie', batteryCurrent:'batterijstroom', cable:'Kabel', breaker:'Automaat', ampacity:'ca. stroomcapaciteit', dropLimit:'val', panels:'panelen', installed:'geïnstalleerd', battery:'Batterij', engineering:'Technische waarde', count:'telling'},
    pl: {drop:'Spadek napięcia', loadVoltage:'Napięcie na obciążeniu', minSection:'Min. przekrój dla 4%', commercial:'przekrój standardowy', within:'W granicy 4%.', above:'Powyżej granicy 4%.', consumption:'Zużycie', day:'dzień', month:'miesiąc', cost:'Koszt', currency:'zł', current:'Prąd', apparent:'Moc pozorna', reactive:'Moc bierna', span:'Zakres', ofSpan:'zakresu', in250:'na 250 Ω', value:'Wartość', coldJunction:'zimne złącze', measured:'zmierzone', divider:'Dzielnik', dividerCurrent:'prąd dzielnika', ledResistor:'rezystor', resistorPower:'moc rezystora', useDouble:'użyj co najmniej dwukrotności obliczonej mocy', diameter:'średnica', voltage:'Napięcie', resistance:'Rezystancja', power:'Moc', tolerance:'tolerancja', range:'zakres', motorCurrent:'Prąd silnika', shaftPower:'moc na wale', capacitor:'Kondensator', before:'przed', after:'po', autonomy:'Czas pracy', usableEnergy:'energia użyteczna', batteryCurrent:'prąd baterii', cable:'Kabel', breaker:'Wyłącznik', ampacity:'przybliż. obciążalność', dropLimit:'spadek', panels:'paneli', installed:'zainstalowane', battery:'Bateria', engineering:'Wartość inżynierska', count:'liczba zliczeń'},
    sv: {drop:'Spänningsfall', loadVoltage:'Spänning vid lasten', minSection:'Minsta area för 4 %', commercial:'standardarea', within:'Inom gränsen 4 %.', above:'Över gränsen 4 %.', consumption:'Förbrukning', day:'dag', month:'månad', cost:'Kostnad', currency:'kr', current:'Ström', apparent:'Skenbar effekt', reactive:'Reaktiv effekt', span:'Mätområde', ofSpan:'av mätområdet', in250:'över 250 Ω', value:'Värde', coldJunction:'kall lödning', measured:'uppmätt', divider:'Delare', dividerCurrent:'delarström', ledResistor:'motstånd', resistorPower:'motståndseffekt', useDouble:'använd minst dubbla den beräknade effekten', diameter:'diameter', voltage:'Spänning', resistance:'Resistans', power:'Effekt', tolerance:'tolerans', range:'område', motorCurrent:'Motorström', shaftPower:'axeleffekt', capacitor:'Kondensator', before:'före', after:'efter', autonomy:'Drifttid', usableEnergy:'användbar energi', batteryCurrent:'batteriström', cable:'Kabel', breaker:'Säkring', ampacity:'ca strömkapacitet', dropLimit:'fall', panels:'paneler', installed:'installerade', battery:'Batteri', engineering:'Tekniskt värde', count:'räknevärde'}
  }[L];

  const TS = {
    pt: {totalPanels:'Total', string:'string', range:'Faixa por string', panelsUnit:'painéis', coldVoc:'Voc frio', hotVmp:'Vmp quente', loss:'perda', minSize:'seção mínima', standard:'comercial', withinLimit:'dentro do limite', aboveLimit:'acima do limite', designCurrent:'Corrente de projeto', fuse:'fusível sugerido', backfeed:'retorno das outras strings', fuseNeeded:'proteção por string indicada', fuseCheck:'confira retorno, cabo e norma', noFuse:'sem fusível compatível', generation:'Geração', savings:'economia', payback:'payback', years:'anos', ratio:'Relação CC/CA', oversizing:'oversizing', usualInverter:'inversor usual', maxPanels:'máx. painéis pelo limite', withinMaker:'dentro do limite informado', aboveMaker:'acima do limite informado', bank:'Banco', nominal:'nominal', recharge:'recarga estimada', days:'dias', surplus:'excedente', noSurplus:'sem excedente para recarregar', tilt:'Inclinação anual', summer:'verão', winter:'inverno', facing:'orientação ideal', north:'norte', south:'sul', equator:'norte ou sul', azimuthLoss:'perda aprox. por azimute', shadeLoss:'Perda estimada', remaining:'geração restante'},
    en: {totalPanels:'Total', string:'string', range:'Range per string', panelsUnit:'panels', coldVoc:'Cold Voc', hotVmp:'Hot Vmp', loss:'loss', minSize:'minimum size', standard:'standard', withinLimit:'within limit', aboveLimit:'above limit', designCurrent:'Design current', fuse:'suggested fuse', backfeed:'backfeed from other strings', fuseNeeded:'string protection indicated', fuseCheck:'check backfeed, cable and code', noFuse:'no compatible fuse', generation:'Generation', savings:'savings', payback:'payback', years:'years', ratio:'DC/AC ratio', oversizing:'oversizing', usualInverter:'usual inverter', maxPanels:'max panels by limit', withinMaker:'within entered limit', aboveMaker:'above entered limit', bank:'Bank', nominal:'nominal', recharge:'estimated recharge', days:'days', surplus:'surplus', noSurplus:'no surplus to recharge', tilt:'Annual tilt', summer:'summer', winter:'winter', facing:'ideal facing', north:'north', south:'south', equator:'north or south', azimuthLoss:'approx. azimuth loss', shadeLoss:'Estimated loss', remaining:'remaining generation'},
    es: {totalPanels:'Total', string:'string', range:'Rango por string', panelsUnit:'paneles', coldVoc:'Voc frío', hotVmp:'Vmp caliente', loss:'pérdida', minSize:'sección mínima', standard:'comercial', withinLimit:'dentro del límite', aboveLimit:'sobre el límite', designCurrent:'Corriente de proyecto', fuse:'fusible sugerido', backfeed:'retorno de otros strings', fuseNeeded:'protección por string indicada', fuseCheck:'verifica retorno, cable y norma', noFuse:'sin fusible compatible', generation:'Generación', savings:'ahorro', payback:'payback', years:'años', ratio:'Relación CC/CA', oversizing:'oversizing', usualInverter:'inversor usual', maxPanels:'máx. paneles por límite', withinMaker:'dentro del límite informado', aboveMaker:'sobre el límite informado', bank:'Banco', nominal:'nominal', recharge:'recarga estimada', days:'días', surplus:'excedente', noSurplus:'sin excedente para recargar', tilt:'Inclinación anual', summer:'verano', winter:'invierno', facing:'orientación ideal', north:'norte', south:'sur', equator:'norte o sur', azimuthLoss:'pérdida aprox. por azimut', shadeLoss:'Pérdida estimada', remaining:'generación restante'},
    fr: {totalPanels:'Total', string:'chaîne', range:'Plage par chaîne', panelsUnit:'panneaux', coldVoc:'Voc à froid', hotVmp:'Vmp à chaud', loss:'perte', minSize:'section minimale', standard:'normalisée', withinLimit:'dans la limite', aboveLimit:'au-dessus de la limite', designCurrent:'Courant de dimensionnement', fuse:'fusible suggéré', backfeed:'retour des autres chaînes', fuseNeeded:'protection de chaîne indiquée', fuseCheck:'vérifiez retour, câble et norme', noFuse:'aucun fusible compatible', generation:'Production', savings:'économie', payback:'retour sur investissement', years:'ans', ratio:'Rapport CC/CA', oversizing:'surdimensionnement', usualInverter:'onduleur habituel', maxPanels:'max. panneaux selon limite', withinMaker:'dans la limite saisie', aboveMaker:'au-dessus de la limite saisie', bank:'Parc', nominal:'nominale', recharge:'recharge estimée', days:'jours', surplus:'excédent', noSurplus:'aucun excédent pour recharger', tilt:'Inclinaison annuelle', summer:'été', winter:'hiver', facing:'orientation idéale', north:'nord', south:'sud', equator:'nord ou sud', azimuthLoss:'perte approx. d’azimut', shadeLoss:'Perte estimée', remaining:'production restante'},
    de: {totalPanels:'Gesamt', string:'String', range:'Bereich pro String', panelsUnit:'Module', coldVoc:'Voc kalt', hotVmp:'Vmp heiß', loss:'Verlust', minSize:'Mindestquerschnitt', standard:'Standard', withinLimit:'innerhalb der Grenze', aboveLimit:'über der Grenze', designCurrent:'Auslegungsstrom', fuse:'empfohlene Sicherung', backfeed:'Rückstrom anderer Strings', fuseNeeded:'Stringschutz angezeigt', fuseCheck:'Rückstrom, Kabel und Norm prüfen', noFuse:'keine passende Sicherung', generation:'Erzeugung', savings:'Ersparnis', payback:'Amortisation', years:'Jahre', ratio:'DC/AC-Verhältnis', oversizing:'Überdimensionierung', usualInverter:'üblicher Wechselrichter', maxPanels:'max. Module nach Grenze', withinMaker:'innerhalb der Eingabegrenze', aboveMaker:'über der Eingabegrenze', bank:'Bank', nominal:'nominal', recharge:'geschätzte Aufladung', days:'Tage', surplus:'Überschuss', noSurplus:'kein Überschuss zum Laden', tilt:'Jährliche Neigung', summer:'Sommer', winter:'Winter', facing:'ideale Ausrichtung', north:'Norden', south:'Süden', equator:'Norden oder Süden', azimuthLoss:'ca. Azimutverlust', shadeLoss:'Geschätzter Verlust', remaining:'restliche Erzeugung'},
    it: {totalPanels:'Totale', string:'stringa', range:'Intervallo per stringa', panelsUnit:'pannelli', coldVoc:'Voc a freddo', hotVmp:'Vmp a caldo', loss:'perdita', minSize:'sezione minima', standard:'commerciale', withinLimit:'entro il limite', aboveLimit:'oltre il limite', designCurrent:'Corrente di progetto', fuse:'fusibile suggerito', backfeed:'ritorno dalle altre stringhe', fuseNeeded:'protezione stringa indicata', fuseCheck:'verifica ritorno, cavo e norma', noFuse:'nessun fusibile compatibile', generation:'Produzione', savings:'risparmio', payback:'payback', years:'anni', ratio:'Rapporto CC/CA', oversizing:'oversizing', usualInverter:'inverter usuale', maxPanels:'max pannelli per limite', withinMaker:'entro il limite inserito', aboveMaker:'oltre il limite inserito', bank:'Banco', nominal:'nominale', recharge:'ricarica stimata', days:'giorni', surplus:'eccedenza', noSurplus:'nessuna eccedenza per ricaricare', tilt:'Inclinazione annuale', summer:'estate', winter:'inverno', facing:'orientamento ideale', north:'nord', south:'sud', equator:'nord o sud', azimuthLoss:'perdita approx. azimut', shadeLoss:'Perdita stimata', remaining:'produzione residua'},
    nl: {totalPanels:'Totaal', string:'string', range:'Bereik per string', panelsUnit:'panelen', coldVoc:'Koude Voc', hotVmp:'Hete Vmp', loss:'verlies', minSize:'minimale doorsnede', standard:'standaard', withinLimit:'binnen grens', aboveLimit:'boven grens', designCurrent:'Ontwerpstroom', fuse:'aanbevolen zekering', backfeed:'terugvoeding andere strings', fuseNeeded:'stringbeveiliging aangegeven', fuseCheck:'controleer terugvoeding, kabel en norm', noFuse:'geen passende zekering', generation:'Opwekking', savings:'besparing', payback:'terugverdientijd', years:'jaar', ratio:'DC/AC-verhouding', oversizing:'oversizing', usualInverter:'gebruikelijke omvormer', maxPanels:'max. panelen volgens grens', withinMaker:'binnen ingevoerde grens', aboveMaker:'boven ingevoerde grens', bank:'Bank', nominal:'nominaal', recharge:'geschat opladen', days:'dagen', surplus:'overschot', noSurplus:'geen overschot om op te laden', tilt:'Jaarlijkse helling', summer:'zomer', winter:'winter', facing:'ideale richting', north:'noord', south:'zuid', equator:'noord of zuid', azimuthLoss:'ca. azimutverlies', shadeLoss:'Geschat verlies', remaining:'resterende opwekking'},
    pl: {totalPanels:'Razem', string:'string', range:'Zakres na string', panelsUnit:'paneli', coldVoc:'Voc na zimno', hotVmp:'Vmp na gorąco', loss:'strata', minSize:'min. przekrój', standard:'standardowy', withinLimit:'w granicy', aboveLimit:'powyżej granicy', designCurrent:'Prąd projektowy', fuse:'sugerowany bezpiecznik', backfeed:'prąd zwrotny innych stringów', fuseNeeded:'wskazana ochrona stringa', fuseCheck:'sprawdź prąd zwrotny, kabel i normę', noFuse:'brak zgodnego bezpiecznika', generation:'Produkcja', savings:'oszczędność', payback:'zwrot inwestycji', years:'lat', ratio:'Stosunek DC/AC', oversizing:'przewymiarowanie', usualInverter:'typowy falownik', maxPanels:'maks. paneli wg limitu', withinMaker:'w podanym limicie', aboveMaker:'powyżej podanego limitu', bank:'Bank', nominal:'nominalna', recharge:'szacunkowe ładowanie', days:'dni', surplus:'nadwyżka', noSurplus:'brak nadwyżki do ładowania', tilt:'Nachylenie roczne', summer:'lato', winter:'zima', facing:'idealna orientacja', north:'północ', south:'południe', equator:'północ lub południe', azimuthLoss:'przybliż. strata azymutu', shadeLoss:'Szacowana strata', remaining:'pozostała produkcja'},
    sv: {totalPanels:'Totalt', string:'sträng', range:'Område per sträng', panelsUnit:'paneler', coldVoc:'Kall Voc', hotVmp:'Varm Vmp', loss:'förlust', minSize:'minsta area', standard:'standard', withinLimit:'inom gränsen', aboveLimit:'över gränsen', designCurrent:'Dimensioneringsström', fuse:'föreslagen säkring', backfeed:'bakmatning från andra strängar', fuseNeeded:'strängskydd angivet', fuseCheck:'kontrollera bakmatning, kabel och norm', noFuse:'ingen kompatibel säkring', generation:'Produktion', savings:'besparing', payback:'återbetalning', years:'år', ratio:'DC/AC-förhållande', oversizing:'överdimensionering', usualInverter:'vanlig växelriktare', maxPanels:'max paneler enligt gräns', withinMaker:'inom angiven gräns', aboveMaker:'över angiven gräns', bank:'Bank', nominal:'nominell', recharge:'beräknad laddning', days:'dagar', surplus:'överskott', noSurplus:'inget överskott för laddning', tilt:'Årlig lutning', summer:'sommar', winter:'vinter', facing:'ideal riktning', north:'norr', south:'söder', equator:'norr eller söder', azimuthLoss:'ca azimutförlust', shadeLoss:'Beräknad förlust', remaining:'återstående produktion'}
  }[L];
  const fmt = (n, casas=2) => Number.isFinite(n)
    ? n.toLocaleString(locale, {minimumFractionDigits: casas, maximumFractionDigits: casas}) : '—';
  const val = id => parseFloat(String(document.getElementById(id)?.value ?? '').replace(',', '.'));
  const sel = id => document.getElementById(id)?.value;
  const set = (id, texto) => { const el = document.getElementById(id); if (el) el.textContent = texto; };

  function ligar(ids, calcular) {
    if (!ids.every(id => document.getElementById(id))) return;
    const atualizar = () => { try { calcular(); } catch (_) { /* aguarda valores válidos */ } };
    ids.forEach(id => document.getElementById(id).addEventListener('input', atualizar));
    atualizar();
  }

  ligar(['qt-tensao','qt-corrente','qt-distancia','qt-secao','qt-material','qt-sistema'], () => {
    const r = quedaTensao({tensao: val('qt-tensao'), corrente: val('qt-corrente'), distancia: val('qt-distancia'),
      secao: val('qt-secao'), material: sel('qt-material'), sistema: sel('qt-sistema')});
    set('qt-resultado', `${T.drop}: ${fmt(r.quedaV)} V (${fmt(r.quedaPct)}%) · ${T.loadVoltage}: ${fmt(r.tensaoCarga)} V · ` +
      `${T.minSection}: ${fmt(r.secaoMinima)} mm²` + (r.secaoComercial ? ` (${T.commercial}: ${fmt(r.secaoComercial, r.secaoComercial % 1 ? 2 : 0)} mm²)` : '') +
      ` · ${r.dentroLimite ? T.within : T.above}`);
  });

  ligar(['ce-potencia','ce-horas','ce-dias','ce-tarifa'], () => {
    const r = consumoEnergia({potenciaW: val('ce-potencia'), horasDia: val('ce-horas'), diasMes: val('ce-dias'), tarifa: val('ce-tarifa')});
    set('ce-resultado', `${T.consumption}: ${fmt(r.kwhDia)} kWh/${T.day} · ${fmt(r.kwhMes)} kWh/${T.month} · ${T.cost}: ${T.currency} ${fmt(r.custoDia)}/${T.day} · ${T.currency} ${fmt(r.custoMes)}/${T.month}`);
  });

  ligar(['cp-tensao','cp-potencia','cp-fp','cp-sistema','cp-rendimento'], () => {
    const r = correntePotencia({tensao: val('cp-tensao'), potenciaW: val('cp-potencia'), fatorPotencia: val('cp-fp'),
      sistema: sel('cp-sistema'), rendimento: val('cp-rendimento') / 100});
    set('cp-resultado', `${T.current}: ${fmt(r.corrente)} A · ${T.apparent}: ${fmt(r.aparenteVA / 1000, 3)} kVA · ${T.reactive}: ${fmt(r.reativaVar / 1000, 3)} kvar`);
  });

  ligar(['e-lrv','e-urv','e-ma','e-pv'], () => {
    const r = escala420({lrv: val('e-lrv'), urv: val('e-urv'), ma: val('e-ma'), pv: val('e-pv')});
    set('e-resultado', `${T.span}: ${fmt(r.span)} · ${fmt(val('e-ma'))} mA = ${fmt(r.pv)} (${fmt(r.percentual, 1)}% ${T.ofSpan}; ${fmt(r.tensao250)} V ${T.in250}) · ${T.value} ${fmt(val('e-pv'))} = ${fmt(r.ma)} mA`);
  });

  ligar(['pt-sensor','pt-temp','pt-resistencia'], () => {
    const r0 = parseFloat(sel('pt-sensor'));
    const resistencia = resistenciaPt({temperatura: val('pt-temp'), r0});
    const temperatura = temperaturaPt({resistencia: val('pt-resistencia'), r0});
    set('pt-resultado', `${fmt(val('pt-temp'), 1)} °C = ${fmt(resistencia)} Ω · ${fmt(val('pt-resistencia'))} Ω = ${fmt(temperatura, 1)} °C`);
  });

  ligar(['tc-tipo','tc-temp','tc-junta','tc-mv'], () => {
    const tipo = sel('tc-tipo'), junta = val('tc-junta');
    const mvIdeal = termoparMv({tipo, temperatura: val('tc-temp')});
    const mvMedido = mvIdeal - termoparMv({tipo, temperatura: junta});
    const inverso = termoparTemperatura({tipo, mvMedido: val('tc-mv'), juntaFria: junta});
    set('tc-resultado', `${fmt(val('tc-temp'), 0)} °C (${T.coldJunction} ${fmt(junta, 0)} °C): ${fmt(mvMedido, 3)} mV ${T.measured} · ` +
      `${fmt(val('tc-mv'), 3)} mV ${T.measured} = ${fmt(inverso.temperatura, 1)} °C`);
  });

  ligar(['dv-vin','dv-r1','dv-r2','led-vin','led-vf','led-corrente'], () => {
    const d = divisorTensao({vin: val('dv-vin'), r1: val('dv-r1'), r2: val('dv-r2')});
    const l = resistorLed({vin: val('led-vin'), vf: val('led-vf'), correnteMa: val('led-corrente')});
    set('dv-resultado', `${T.divider}: Vout = ${fmt(d.vout)} V · ${T.dividerCurrent} = ${fmt(d.corrente * 1000)} mA`);
    set('led-resultado', `LED: ${T.ledResistor} = ${fmt(l.resistencia, 0)} Ω (E12: ${fmt(l.comercial, 0)} Ω) · ${T.resistorPower} = ${fmt(l.potencia, 3)} W — ${T.useDouble}.`);
  });

  ligar(['awg-valor','mm2-valor'], () => {
    const a = awgParaMm2(val('awg-valor'));
    const m = mm2ParaAwg(val('mm2-valor'));
    set('awg-resultado', `${fmt(val('awg-valor'), 0)} AWG = ${fmt(a.area, 3)} mm² (${T.diameter} ${fmt(a.diametro, 3)} mm) · ` +
      `${fmt(val('mm2-valor'), 2)} mm² ≈ ${fmt(m.awg, 1)} AWG (${T.diameter} ${fmt(m.diametro, 3)} mm)`);
  });

  const fmtOhm = n => !Number.isFinite(n) ? '—' : n>=1e6 ? fmt(n/1e6,3)+' MΩ' : n>=1000 ? fmt(n/1000,3)+' kΩ' : fmt(n, n<10?2:1)+' Ω';
  ligar(['ohm-modo','ohm-a','ohm-b'], () => {
    const r=leiOhm({modo:sel('ohm-modo'), a:val('ohm-a'), b:val('ohm-b')});
    set('ohm-resultado', `${T.voltage}: ${fmt(r.tensao)} V · ${T.current}: ${fmt(r.corrente,3)} A · ${T.resistance}: ${fmtOhm(r.resistencia)} · ${T.power}: ${fmt(r.potencia)} W`);
  });
  ligar(['res-d1','res-d2','res-d3','res-mult','res-tol'], () => {
    const digitos=[parseInt(sel('res-d1')),parseInt(sel('res-d2'))];
    if (sel('res-d3')!=='') digitos.push(parseInt(sel('res-d3')));
    const r=codigoResistor({digitos, multiplicador:parseFloat(sel('res-mult')), tolerancia:parseFloat(sel('res-tol'))});
    set('res-resultado', `${fmtOhm(r.resistencia)} ±${fmt(parseFloat(sel('res-tol')), sel('res-tol').includes('.')?2:0)}% · ${T.range}: ${fmtOhm(r.min)} – ${fmtOhm(r.max)}`);
  });
  ligar(['mot-potencia','mot-unidade','mot-tensao','mot-fp','mot-rendimento'], () => {
    const r=correnteMotor({potencia:val('mot-potencia'), unidade:sel('mot-unidade'), tensao:val('mot-tensao'), fatorPotencia:val('mot-fp'), rendimento:val('mot-rendimento')/100});
    set('mot-resultado', `${T.motorCurrent}: ${fmt(r.corrente)} A · ${T.shaftPower}: ${fmt(r.potenciaW/1000,2)} kW · ${T.apparent}: ${fmt(r.aparenteKva,2)} kVA`);
  });
  ligar(['fp-potencia','fp-atual','fp-desejado','fp-tensao'], () => {
    const r=correcaoFatorPotencia({potenciaKw:val('fp-potencia'), fpAtual:val('fp-atual'), fpDesejado:val('fp-desejado'), tensao:val('fp-tensao')});
    set('fp-resultado', `${T.capacitor}: ${fmt(r.capacitorKvar,1)} kvar · ${T.current} ${T.before}: ${fmt(r.correnteAntes,1)} A · ${T.after}: ${fmt(r.correnteDepois,1)} A`);
  });
  ligar(['bat-capacidade','bat-tensao','bat-carga','bat-profundidade','bat-eficiencia'], () => {
    const r=autonomiaBateria({capacidadeAh:val('bat-capacidade'), tensao:val('bat-tensao'), cargaW:val('bat-carga'), profundidade:val('bat-profundidade'), eficiencia:val('bat-eficiencia')});
    set('bat-resultado', `${T.autonomy}: ${fmt(r.horas,1)} h · ${T.usableEnergy}: ${fmt(r.energiaUtilWh,0)} Wh · ${T.batteryCurrent}: ${fmt(r.correnteCarga,1)} A`);
  });
  ligar(['bd-corrente','bd-tensao','bd-distancia','bd-sistema'], () => {
    const r=bitolaDisjuntor({corrente:val('bd-corrente'), tensao:val('bd-tensao'), distancia:val('bd-distancia'), sistema:sel('bd-sistema')});
    set('bd-resultado', r.secao ? `${T.cable}: ${fmt(r.secao, r.secao%1?1:0)} mm² (${T.ampacity} ${fmt(r.ampacidade,0)} A) · ${T.breaker}: ${r.disjuntor} A · ${T.dropLimit}: ${fmt(r.quedaPct)}%` : '—');
  });
  ligar(['sol-consumo','sol-horas','sol-painel','sol-eficiencia','sol-autonomia','sol-tensao','sol-profundidade'], () => {
    const r=dimensionamentoSolar({consumoKwhDia:val('sol-consumo'), horasSol:val('sol-horas'), potenciaPainelW:val('sol-painel'), eficiencia:val('sol-eficiencia'), autonomiaDias:val('sol-autonomia'), tensaoBateria:val('sol-tensao'), profundidade:val('sol-profundidade')});
    set('sol-resultado', `${fmt(r.potenciaKwp,2)} kWp · ${r.paineis} ${T.panels} (${fmt(r.potenciaInstaladaKwp,2)} kWp ${T.installed}) · ${T.battery}: ${fmt(r.bateriaAh,0)} Ah`);
  });
  ligar(['clp-sinal-min','clp-sinal-max','clp-valor','clp-eng-min','clp-eng-max','clp-contagem'], () => {
    const r=escalaSensoresClp({sinalMin:val('clp-sinal-min'), sinalMax:val('clp-sinal-max'), valor:val('clp-valor'), engMin:val('clp-eng-min'), engMax:val('clp-eng-max'), contagemMax:parseFloat(sel('clp-contagem'))});
    set('clp-resultado', `${T.engineering}: ${fmt(r.engenharia)} · ${fmt(r.percentual,1)}% · ${T.count}: ${r.contagem}`);
  });
  ligar(['mb-reg1','mb-reg2'], () => {
    const r=conversorModbus({reg1:val('mb-reg1'), reg2:val('mb-reg2')});
    set('mb-resultado', `${r.hex1} ${r.hex2} · UINT32: ${r.uint32} · INT32: ${r.int32} · FLOAT32: ${fmt(r.float32,4)} · FLOAT32 swap: ${fmt(r.float32Swap,4)} · INT16: ${r.int16_1} / ${r.int16_2}`);
  });


  ligar(['ps-potencia','ps-vmp','ps-voc','ps-imp','ps-isc','ps-serie','ps-paralelo'], () => {
    const r=paineisSerieParalelo({potenciaW:val('ps-potencia'), vmp:val('ps-vmp'), voc:val('ps-voc'), imp:val('ps-imp'), isc:val('ps-isc'), serie:val('ps-serie'), paralelo:val('ps-paralelo')});
    set('ps-resultado', `${TS.totalPanels}: ${fmt(r.totalPaineis,0)} ${TS.panelsUnit} · ${fmt(r.potenciaKwp,2)} kWp · Vmp ${TS.string}: ${fmt(r.vmpString,1)} V · Voc ${TS.string}: ${fmt(r.vocString,1)} V · Imp: ${fmt(r.impTotal,1)} A · Isc: ${fmt(r.iscTotal,1)} A`);
  });
  ligar(['mp-voc','mp-vmp','mp-coef','mp-tmin','mp-tmax','mp-vmax','mp-mppt-min','mp-mppt-max'], () => {
    const r=faixaMpptInversor({voc:val('mp-voc'), vmp:val('mp-vmp'), coeficiente:val('mp-coef'), tempMin:val('mp-tmin'), tempMax:val('mp-tmax'), tensaoMaxima:val('mp-vmax'), mpptMin:val('mp-mppt-min'), mpptMax:val('mp-mppt-max')});
    set('mp-resultado', `${TS.range}: ${r.minimo}–${r.maximo} ${TS.panelsUnit} · ${TS.coldVoc}: ${fmt(r.vocFrio,1)} V · ${TS.hotVmp}: ${fmt(r.vmpQuente,1)} V`);
  });
  ligar(['cs-corrente','cs-tensao','cs-distancia','cs-secao','cs-limite','cs-material','cs-sistema'], () => {
    const r=caboSolar({corrente:val('cs-corrente'), tensao:val('cs-tensao'), distancia:val('cs-distancia'), secao:val('cs-secao'), limite:val('cs-limite'), material:sel('cs-material'), sistema:sel('cs-sistema')});
    set('cs-resultado', `${T.drop}: ${fmt(r.quedaV)} V (${fmt(r.quedaPct)}%) · ${TS.loss}: ${fmt(r.perdaW,0)} W · ${TS.minSize}: ${fmt(r.secaoMinima)} mm²` + (r.secaoComercial ? ` (${TS.standard}: ${fmt(r.secaoComercial, r.secaoComercial%1?2:0)} mm²)` : '') + ` · ${r.dentroLimite ? TS.withinLimit : TS.aboveLimit}`);
  });
  ligar(['fs-isc','fs-paralelo','fs-maximo','fs-fator'], () => {
    const r=fusivelStringSolar({isc:val('fs-isc'), paralelo:val('fs-paralelo'), fusivelMaximo:val('fs-maximo'), fator:val('fs-fator')});
    set('fs-resultado', `${TS.designCurrent}: ${fmt(r.correnteProjeto,1)} A · ${TS.fuse}: ${r.fusivel ? fmt(r.fusivel,0)+' A' : TS.noFuse} · ${TS.backfeed}: ${fmt(r.retorno,1)} A · ${r.precisaFusivel ? TS.fuseNeeded : TS.fuseCheck}`);
  });
  ligar(['ge-kwp','ge-sol','ge-eficiencia','ge-dias','ge-consumo','ge-tarifa','ge-investimento'], () => {
    const r=geracaoSolarEconomia({potenciaKwp:val('ge-kwp'), horasSol:val('ge-sol'), eficiencia:val('ge-eficiencia'), dias:val('ge-dias'), consumoMensal:val('ge-consumo'), tarifa:val('ge-tarifa'), investimento:val('ge-investimento')});
    set('ge-resultado', `${TS.generation}: ${fmt(r.kwhDia,1)} kWh/${T.day} · ${fmt(r.kwhMes,0)} kWh/${T.month} · ${TS.savings}: ${T.currency} ${fmt(r.economiaMes)}/${T.month} · ${TS.payback}: ${fmt(r.paybackAnos,1)} ${TS.years}`);
  });
  ligar(['pi-paineis','pi-inversor','pi-maximo'], () => {
    const r=potenciaInversorSolar({potenciaPaineisKwp:val('pi-paineis'), potenciaInversorKw:val('pi-inversor'), relacaoMaxima:val('pi-maximo')});
    set('pi-resultado', `${TS.ratio}: ${fmt(r.relacao,2)} · ${TS.oversizing}: ${fmt(r.oversizingPct,0)}% · ${TS.usualInverter}: ${fmt(r.inversorMinimoUsual,2)}–${fmt(r.inversorMaximoUsual,2)} kW · ${TS.maxPanels}: ${fmt(r.maximoPaineisKwp,2)} kWp · ${r.dentroLimite ? TS.withinMaker : TS.aboveMaker}`);
  });
  ligar(['bs-carga','bs-autonomia','bs-tensao','bs-dod','bs-eficiencia','bs-paineis','bs-sol','bs-sistema','bs-carga-ef'], () => {
    const r=bateriaSolar({cargaKwhDia:val('bs-carga'), autonomiaDias:val('bs-autonomia'), tensao:val('bs-tensao'), profundidade:val('bs-dod'), eficiencia:val('bs-eficiencia'), potenciaPaineisKwp:val('bs-paineis'), horasSol:val('bs-sol'), eficienciaSolar:val('bs-sistema'), eficienciaCarga:val('bs-carga-ef')});
    set('bs-resultado', `${TS.bank}: ${fmt(r.capacidadeAh,0)} Ah (${fmt(r.energiaNominalKwh,1)} kWh ${TS.nominal}) · ${TS.generation}: ${fmt(r.geracaoDiaKwh,1)} kWh/${T.day} · ${TS.surplus}: ${fmt(r.excedenteDiaKwh,1)} kWh/${T.day} · ${TS.recharge}: ${Number.isFinite(r.diasRecarga) ? fmt(r.diasRecarga,1)+' '+TS.days : TS.noSurplus}`);
  });
  ligar(['ip-latitude','ip-desvio'], () => {
    const r=inclinacaoPainelSolar({latitude:val('ip-latitude'), desvioAzimute:val('ip-desvio')});
    const orientacao = r.orientacao==='norte' ? TS.north : r.orientacao==='sul' ? TS.south : TS.equator;
    set('ip-resultado', `${TS.tilt}: ${fmt(r.anual,1)}° · ${TS.summer}: ${fmt(r.verao,1)}° · ${TS.winter}: ${fmt(r.inverno,1)}° · ${TS.facing}: ${orientacao} · ${TS.azimuthLoss}: ${fmt(r.perdaAzimutePct,1)}%`);
  });
  ligar(['ss-geracao','ss-area','ss-bloqueio','ss-fator'], () => {
    const r=sombreamentoSolar({geracaoSemSombra:val('ss-geracao'), areaAfetada:val('ss-area'), bloqueio:val('ss-bloqueio'), fatorDescasamento:val('ss-fator')});
    set('ss-resultado', `${TS.shadeLoss}: ${fmt(r.perdaPct,1)}% (${fmt(r.perdaKwh,0)} kWh/${T.month}) · ${TS.remaining}: ${fmt(r.geracaoRestante,0)} kWh/${T.month}`);
  });

  /* Compartilhar resultado no WhatsApp (somente páginas de calculadora) */
  const resultados = document.querySelectorAll('.result');
  if (resultados.length) {
    const rotulo = {pt: 'Compartilhar resultado no WhatsApp',
      en: 'Share result on WhatsApp', es: 'Compartir resultado en WhatsApp', fr: 'Partager le résultat sur WhatsApp', de: 'Ergebnis per WhatsApp teilen', it: 'Condividi il risultato su WhatsApp', nl: 'Resultaat delen via WhatsApp', pl: 'Udostępnij wynik w WhatsApp', sv: 'Dela resultatet på WhatsApp'}[L];
    const linha = document.createElement('p');
    linha.className = 'share-row';
    const botao = document.createElement('button');
    botao.type = 'button';
    botao.className = 'whatsapp-button';
    botao.textContent = rotulo;
    botao.addEventListener('click', () => {
      const titulo = (document.title || 'jediel.com').split(' | ')[0].trim();
      const textoResultado = Array.from(resultados)
        .map(el => el.textContent.trim()).filter(Boolean).join(' · ');
      const canonica = document.querySelector('link[rel="canonical"]')?.href;
      const url = canonica || window.location.href.split('#')[0];
      const texto = [titulo, textoResultado, url].filter(Boolean).join('\n');
      window.open('https://wa.me/?text=' + encodeURIComponent(texto), '_blank', 'noopener');
    });
    linha.appendChild(botao);
    resultados[resultados.length - 1].after(linha);
  }

  /* PWA: registra o service worker (offline após o primeiro acesso) */
  if ('serviceWorker' in navigator &&
      (window.location.protocol === 'https:' || window.location.hostname === 'localhost')) {
    try {
      const scriptUrl = document.currentScript?.src;
      const raiz = scriptUrl ? new URL('.', scriptUrl) : new URL('./', window.location.href);
      navigator.serviceWorker.register(new URL('sw.js', raiz), {scope: raiz.pathname})
        .then(registro => registro.update())
        .catch(() => { /* offline é opcional: nunca quebra a página */ });
    } catch (_) { /* idem */ }
  }
}

/* ---------- Divulgação gratuita: compartilhar resultado, cartão e amostra (02/01/2027) ----------
   Tudo no navegador, custo zero: Web Share API / wa.me, imagem via canvas,
   amostra com teto fechado guardado em localStorage. */
if (typeof document !== 'undefined') {
  const obra = location.hostname.startsWith('obra.');
  const siteNome = obra ? 'obra.jediel.com' : 'jediel.com';
  const langShare = (document.documentElement.lang || 'pt-BR').toLowerCase();
  const LS = ['en','es','fr','de','it','nl','pl','sv'].find(c => langShare.startsWith(c)) || 'pt';
  const prefixo = LS === 'pt' ? '' : '/' + LS;
  const TSHARE = {
    pt:{wa:'Enviar esse resultado no WhatsApp',card:'Cartão do resultado',calc:'Calculei aqui',free:'Grátis · funciona offline',
      sampleTitle:'Amostra grátis do Manual',sampleFree:'Baixar a amostra grátis (PDF)',
      sampleShare:'Compartilhar com um amigo e liberar 1 ficha extra',
      sampleDone:'Ficha extra liberada — obrigado por compartilhar!',
      sampleGet:'Abrir a ficha extra (imprimível)',
      sampleNote:'Compartilhou uma vez, liberou a ficha. O restante só no pacote completo.',
      sampleMsg:'Olha esse material gratuito que eu uso: calculadoras e amostra do manual em',
      sampleCall:'Amostra grátis do Manual — compartilhe e libere uma ficha extra'},
    en:{wa:'Send this result on WhatsApp',card:'Result card',calc:'I calculated it here',free:'Free · works offline',
      sampleTitle:'Free sample of the Manual',sampleFree:'Download the free sample (PDF)',
      sampleShare:'Share with a friend and unlock 1 extra sheet',
      sampleDone:'Extra sheet unlocked — thanks for sharing!',
      sampleGet:'Download the extra sheet (PDF)',
      sampleNote:'Share once, unlock the sheet. The rest is in the complete package.',
      sampleMsg:'Look at this free material I use: calculators and a manual sample at',
      sampleCall:'Free Manual sample — share and unlock an extra sheet'},
    es:{wa:'Enviar este resultado por WhatsApp',card:'Tarjeta del resultado',calc:'Lo calculé aquí',free:'Gratis · funciona sin conexión',
      sampleTitle:'Muestra gratis del Manual',sampleFree:'Descargar la muestra gratis (PDF)',
      sampleShare:'Compartir con un amigo y liberar 1 ficha extra',
      sampleDone:'Ficha extra liberada — ¡gracias por compartir!',
      sampleGet:'Descargar la ficha extra (PDF)',
      sampleNote:'Compartes una vez y liberas la ficha. El resto está en el paquete completo.',
      sampleMsg:'Mira este material gratuito que uso: calculadoras y muestra del manual en',
      sampleCall:'Muestra gratis del Manual — comparte y libera una ficha extra'},
    fr:{wa:'Envoyer ce résultat sur WhatsApp',card:'Carte du résultat',calc:'Je l’ai calculé ici',free:'Gratuit · fonctionne hors ligne',
      sampleTitle:'Échantillon gratuit du Manuel',sampleFree:'Télécharger l’échantillon gratuit (PDF)',
      sampleShare:'Partager avec un ami et débloquer 1 fiche extra',
      sampleDone:'Fiche extra débloquée — merci pour le partage !',
      sampleGet:'Télécharger la fiche extra (PDF)',
      sampleNote:'Un partage débloque la fiche. Le reste est dans le pack complet.',
      sampleMsg:'Regarde ce matériel gratuit que j’utilise : calculatrices et échantillon du manuel sur',
      sampleCall:'Échantillon gratuit du Manuel — partagez et débloquez une fiche extra'},
    de:{wa:'Dieses Ergebnis per WhatsApp senden',card:'Ergebniskarte',calc:'Hier habe ich es berechnet',free:'Kostenlos · funktioniert offline',
      sampleTitle:'Kostenlose Probe des Handbuchs',sampleFree:'Kostenlose Probe herunterladen (PDF)',
      sampleShare:'Mit einem Freund teilen und 1 Extra-Blatt freischalten',
      sampleDone:'Extra-Blatt freigeschaltet — danke fürs Teilen!',
      sampleGet:'Extra-Blatt herunterladen (PDF)',
      sampleNote:'Einmal teilen schaltet das Blatt frei. Der Rest ist im Komplettpaket.',
      sampleMsg:'Schau dir dieses kostenlose Material an, das ich nutze: Rechner und Handbuchprobe auf',
      sampleCall:'Kostenlose Handbuchprobe — teilen und Extra-Blatt freischalten'},
    it:{wa:'Invia questo risultato su WhatsApp',card:'Scheda del risultato',calc:'L’ho calcolato qui',free:'Gratuita · funziona offline',
      sampleTitle:'Campione gratuito del Manuale',sampleFree:'Scarica il campione gratuito (PDF)',
      sampleShare:'Condividi con un amico e sblocca 1 scheda extra',
      sampleDone:'Scheda extra sbloccata — grazie per la condivisione!',
      sampleGet:'Scarica la scheda extra (PDF)',
      sampleNote:'Condividi una volta e sblocchi la scheda. Il resto è nel pacchetto completo.',
      sampleMsg:'Guarda questo materiale gratuito che uso: calcolatrici e campione del manuale su',
      sampleCall:'Campione gratuito del Manuale — condividi e sblocca una scheda extra'},
    nl:{wa:'Stuur dit resultaat via WhatsApp',card:'Resultaatkaart',calc:'Ik heb het hier berekend',free:'Gratis · werkt offline',
      sampleTitle:'Gratis voorbeeld van de Handleiding',sampleFree:'Gratis voorbeeld downloaden (PDF)',
      sampleShare:'Deel met een vriend en ontgrendel 1 extra blad',
      sampleDone:'Extra blad ontgrendeld — bedankt voor het delen!',
      sampleGet:'Extra blad downloaden (PDF)',
      sampleNote:'Eén keer delen ontgrendelt het blad. De rest zit in het complete pakket.',
      sampleMsg:'Kijk naar dit gratis materiaal dat ik gebruik: rekenmachines en een voorbeeld van de handleiding op',
      sampleCall:'Gratis voorbeeld van de Handleiding — deel en ontgrendel een extra blad'},
    pl:{wa:'Wyślij ten wynik przez WhatsApp',card:'Karta wyniku',calc:'Obliczyłem to tutaj',free:'Darmowa · działa offline',
      sampleTitle:'Darmowa próbka Podręcznika',sampleFree:'Pobierz darmową próbkę (PDF)',
      sampleShare:'Udostępnij znajomemu i odblokuj 1 dodatkową kartę',
      sampleDone:'Dodatkowa karta odblokowana — dziękujemy za udostępnienie!',
      sampleGet:'Pobierz dodatkową kartę (PDF)',
      sampleNote:'Jedno udostępnienie odblokowuje kartę. Reszta jest w pełnym pakiecie.',
      sampleMsg:'Zobacz ten darmowy materiał, którego używam: kalkulatory i próbka podręcznika na',
      sampleCall:'Darmowa próbka Podręcznika — udostępnij i odblokuj dodatkową kartę'},
    sv:{wa:'Skicka resultatet på WhatsApp',card:'Resultatkort',calc:'Jag räknade ut det här',free:'Gratis · fungerar offline',
      sampleTitle:'Gratis prov av Manualen',sampleFree:'Ladda ner gratisprovet (PDF)',
      sampleShare:'Dela med en vän och lås upp 1 extra blad',
      sampleDone:'Extra blad upplåst — tack för att du delade!',
      sampleGet:'Ladda ner extrabladet (PDF)',
      sampleNote:'Dela en gång så låses bladet upp. Resten finns i det kompletta paketet.',
      sampleMsg:'Kolla detta gratismaterial som jag använder: kalkylatorer och prov av manualen på',
      sampleCall:'Gratis prov av Manualen — dela och lås upp ett extra blad'}
  }[LS];

  const urlComRef = ref => {
    const u = new URL(location.pathname, location.origin);
    u.searchParams.set('ref', ref);
    return u.href;
  };
  const tituloPagina = () => (document.querySelector('h1')?.textContent || document.title).trim().replace(/\s+/g, ' ');

  async function compartilharTexto(texto) {
    if (navigator.share) {
      try { await navigator.share({text: texto}); return true; }
      catch (e) { if (e && e.name === 'AbortError') return false; }
    }
    window.open('https://wa.me/?text=' + encodeURIComponent(texto), '_blank', 'noopener');
    return true;
  }

  /* --- Cartão do resultado (canvas, sem servidor) --- */
  function quebrar(ctx, texto, larguraMax) {
    const palavras = texto.split(/\s+/); const linhas = []; let atual = '';
    for (const p of palavras) {
      const teste = atual ? atual + ' ' + p : p;
      if (ctx.measureText(teste).width > larguraMax && atual) { linhas.push(atual); atual = p; }
      else atual = teste;
    }
    if (atual) linhas.push(atual);
    return linhas;
  }
  function gerarCartao(titulo, resultado) {
    const c = document.createElement('canvas'); c.width = 1080; c.height = 1350;
    const ctx = c.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 1080, 1350);
    if (obra) { grad.addColorStop(0, '#b45309'); grad.addColorStop(1, '#78350f'); }
    else { grad.addColorStop(0, '#1d4ed8'); grad.addColorStop(0.6, '#0e7490'); grad.addColorStop(1, '#0f766e'); }
    ctx.fillStyle = grad; ctx.fillRect(0, 0, 1080, 1350);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath(); ctx.arc(950, 120, 260, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(80, 1250, 220, 0, Math.PI * 2); ctx.fill();
    ctx.textAlign = 'center'; ctx.fillStyle = '#fde68a';
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.fillText(siteNome, 540, 130);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 62px system-ui, sans-serif';
    let y = 260;
    for (const linha of quebrar(ctx, titulo, 900).slice(0, 4)) { ctx.fillText(linha, 540, y); y += 78; }
    y += 50;
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    const caixaY = y - 70;
    ctx.font = '52px system-ui, sans-serif';
    const linhasRes = quebrar(ctx, resultado, 860).slice(0, 8);
    const caixaH = linhasRes.length * 72 + 90;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(70, caixaY, 940, caixaH, 36); else ctx.rect(70, caixaY, 940, caixaH);
    ctx.fill();
    ctx.fillStyle = '#111827';
    y = caixaY + 95;
    for (const linha of linhasRes) { ctx.fillText(linha, 540, y); y += 72; }
    ctx.fillStyle = '#fde68a'; ctx.font = 'bold 46px system-ui, sans-serif';
    ctx.fillText(TSHARE.free, 540, 1230);
    ctx.fillStyle = '#ffffff'; ctx.font = '42px system-ui, sans-serif';
    ctx.fillText(siteNome + location.pathname, 540, 1300);
    return c;
  }
  async function compartilharCartao(titulo, resultado) {
    const canvas = gerarCartao(titulo, resultado);
    const blob = await new Promise(r => canvas.toBlob(r, 'image/png'));
    if (!blob) return;
    const arquivo = new File([blob], 'resultado-' + siteNome + '.png', {type: 'image/png'});
    if (navigator.canShare && navigator.canShare({files: [arquivo]})) {
      try {
        await navigator.share({files: [arquivo],
          text: titulo + '\n' + resultado + '\n' + TSHARE.calc + ': ' + urlComRef('cartao')});
        return;
      } catch (e) { if (e && e.name === 'AbortError') return; }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = arquivo.name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  /* --- Botões sob o resultado de cada calculadora --- */
  const manualPath = prefixo + (obra ? '/manual-de-campo-obra/' : '/manual-de-campo/');
  function montarBarra(grupo) {
    const barra = document.createElement('div');
    barra.className = 'share-result';
    barra.style.cssText = 'display:flex;flex-wrap:wrap;gap:10px;margin:14px 0 6px';
    const estilo = 'flex:1 1 220px;min-height:52px;border:0;border-radius:14px;padding:12px 16px;' +
      'font:inherit;font-weight:700;font-size:1rem;cursor:pointer;color:#fff;touch-action:manipulation';
    const bWa = document.createElement('button');
    bWa.type = 'button'; bWa.textContent = '💬 ' + TSHARE.wa;
    bWa.style.cssText = estilo + ';background:#128c4a';
    bWa.addEventListener('click', () => {
      const texto = tituloPagina() + '\n' + grupo.texto() + '\n' + TSHARE.calc + ': ' + urlComRef('resultado');
      compartilharTexto(texto);
    });
    const bCard = document.createElement('button');
    bCard.type = 'button'; bCard.textContent = '🖼️ ' + TSHARE.card;
    bCard.style.cssText = estilo + ';background:' + (obra ? '#b45309' : '#1d4ed8');
    bCard.addEventListener('click', () => compartilharCartao(tituloPagina(), grupo.texto()));
    barra.appendChild(bWa); barra.appendChild(bCard);
    const chamada = document.createElement('p');
    chamada.style.cssText = 'margin:6px 0 14px;font-size:.95rem';
    const link = document.createElement('a');
    link.href = manualPath + '#amostra-compartilhar';
    link.textContent = '📘 ' + TSHARE.sampleCall + ' →';
    chamada.appendChild(link);
    grupo.ancora.after(chamada);
    grupo.ancora.after(barra);
  }
  function iniciarBarras() {
    const resultados = [...document.querySelectorAll('.result, [id$="-resultado"]')]
      .filter(el => !el.closest('.share-result'));
    const grupos = new Map();
    for (const el of resultados) {
      const pai = el.parentElement || el;
      if (!grupos.has(pai)) grupos.set(pai, []);
      grupos.get(pai).push(el);
    }
    for (const els of grupos.values()) {
      const texto = () => els.map(e => e.textContent.trim().replace(/\s+/g, ' '))
        .filter(t => t && t !== '—').join(' · ');
      if (!texto()) continue;
      montarBarra({ancora: els[els.length - 1], texto});
    }
  }

  /* --- Amostra do Manual com teto fechado (páginas de venda) --- */
  function iniciarAmostra() {
    const caminho = location.pathname;
    const ehVenda = /\/(manual-de-campo|pacote-completo|manual-de-campo-obra|pacote-completo-obra|manual-da-obra)\/$/.test(caminho);
    if (!ehVenda) return;
    const amostraPdf = obra ? '/amostra-manual-obra.pdf' : '/amostra-manual.pdf';
    const fichaPdf = (obra ? '/amostra-ficha-extra-obra' : '/amostra-ficha-extra') +
      (LS === 'pt' ? '' : LS === 'es' ? '-es' : '-en') + '/';
    const chave = 'amostra-ficha-' + (obra ? 'obra' : 'jediel');
    const bloco = document.createElement('section');
    bloco.id = 'amostra-compartilhar';
    bloco.style.cssText = 'margin:22px 0;padding:20px;border-radius:18px;color:#fff;background:' +
      (obra ? 'linear-gradient(135deg,#b45309,#78350f)' : 'linear-gradient(135deg,#1d4ed8,#0f766e)');
    const h = document.createElement('h2');
    h.textContent = '📘 ' + TSHARE.sampleTitle;
    h.style.cssText = 'margin:0 0 14px;color:#fff';
    bloco.appendChild(h);
    const estiloBtn = 'display:block;text-align:center;min-height:52px;line-height:52px;border-radius:14px;' +
      'padding:0 16px;margin:10px 0;font-weight:700;font-size:1rem;text-decoration:none;cursor:pointer;' +
      'border:0;width:100%;box-sizing:border-box;touch-action:manipulation';
    const bFree = document.createElement('a');
    bFree.href = amostraPdf; bFree.textContent = '⬇️ ' + TSHARE.sampleFree;
    bFree.style.cssText = estiloBtn + ';background:#fbbf24;color:#111827';
    bloco.appendChild(bFree);
    const area = document.createElement('div');
    bloco.appendChild(area);
    const nota = document.createElement('p');
    nota.textContent = TSHARE.sampleNote;
    nota.style.cssText = 'margin:10px 0 0;opacity:.92';
    bloco.appendChild(nota);
    function render() {
      area.innerHTML = '';
      let liberada = false;
      try { liberada = localStorage.getItem(chave) === '1'; } catch (_) {}
      if (liberada) {
        const p = document.createElement('p');
        p.textContent = '✅ ' + TSHARE.sampleDone;
        p.style.cssText = 'margin:12px 0 0;font-weight:700';
        area.appendChild(p);
        const bGet = document.createElement('a');
        bGet.href = fichaPdf; bGet.textContent = '⬇️ ' + TSHARE.sampleGet;
        bGet.style.cssText = estiloBtn + ';background:#fff;color:#111827';
        area.appendChild(bGet);
      } else {
        const bShare = document.createElement('button');
        bShare.type = 'button';
        bShare.textContent = '💬 ' + TSHARE.sampleShare;
        bShare.style.cssText = estiloBtn + ';background:#128c4a;color:#fff;font:inherit;font-weight:700';
        bShare.addEventListener('click', async () => {
          const ok = await compartilharTexto(TSHARE.sampleMsg + ' ' + urlComRef('amostra'));
          if (ok) {
            try { localStorage.setItem(chave, '1'); } catch (_) {}
            render();
          }
        });
        area.appendChild(bShare);
      }
    }
    render();
    const main = document.querySelector('main') || document.body;
    const faq = [...main.querySelectorAll('h2')].find(e => /perguntas|frequent|preguntas|questions|fragen|domande|vragen|pytania|frågor/i.test(e.textContent));
    if (faq) faq.before(bloco); else main.appendChild(bloco);
    if (location.hash === '#amostra-compartilhar') bloco.scrollIntoView();
  }

  function iniciar() { iniciarBarras(); iniciarAmostra(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
}

/* FAQ em acordeão exclusivo: abrir uma pergunta fecha a anterior. */
(function () {
  function iniciarFaq() {
    document.querySelectorAll('details').forEach(function (d) {
      d.addEventListener('toggle', function () {
        if (!d.open) return;
        document.querySelectorAll('details[open]').forEach(function (o) {
          if (o !== d) o.open = false;
        });
      });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciarFaq);
  else iniciarFaq();
})();
