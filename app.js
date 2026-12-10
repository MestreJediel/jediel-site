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

const api = {quedaTensao, consumoEnergia, correntePotencia, escala420, resistenciaPt, temperaturaPt,
  termoparMv, termoparTemperatura, divisorTensao, resistorLed, awgParaMm2, mm2ParaAwg};
if (typeof module !== 'undefined' && module.exports) module.exports = api;

/* ---------- Ligação com as páginas (somente no navegador) ---------- */
if (typeof document !== 'undefined') {
  const lang = (document.documentElement.lang || 'pt-BR').toLowerCase();
  const L = lang.startsWith('en') ? 'en' : lang.startsWith('es') ? 'es' : 'pt';
  const locale = {pt: 'pt-BR', en: 'en-US', es: 'es-ES'}[L];
  const T = {
    pt: {drop:'Queda', loadVoltage:'Tensão na carga', minSection:'Seção mínima p/ 4%', commercial:'comercial', within:'Dentro do limite de 4%.', above:'Acima do limite de 4%.', consumption:'Consumo', day:'dia', month:'mês', cost:'Custo', currency:'R$', current:'Corrente', apparent:'Potência aparente', reactive:'Potência reativa', span:'Span', ofSpan:'do span', in250:'em 250 Ω', value:'Valor', coldJunction:'junta fria', measured:'medidos', divider:'Divisor', dividerCurrent:'corrente no divisor', ledResistor:'resistor', resistorPower:'potência no resistor', useDouble:'use pelo menos o dobro da potência calculada', diameter:'diâmetro'},
    en: {drop:'Voltage drop', loadVoltage:'Load voltage', minSection:'Minimum size for 4%', commercial:'standard size', within:'Within the 4% limit.', above:'Above the 4% limit.', consumption:'Consumption', day:'day', month:'month', cost:'Cost', currency:'$', current:'Current', apparent:'Apparent power', reactive:'Reactive power', span:'Span', ofSpan:'of span', in250:'across 250 Ω', value:'Value', coldJunction:'cold junction', measured:'measured', divider:'Divider', dividerCurrent:'divider current', ledResistor:'resistor', resistorPower:'resistor power', useDouble:'use at least twice the calculated power rating', diameter:'diameter'},
    es: {drop:'Caída', loadVoltage:'Tensión en la carga', minSection:'Sección mínima para 4%', commercial:'comercial', within:'Dentro del límite de 4%.', above:'Por encima del límite de 4%.', consumption:'Consumo', day:'día', month:'mes', cost:'Costo', currency:'$', current:'Corriente', apparent:'Potencia aparente', reactive:'Potencia reactiva', span:'Span', ofSpan:'del span', in250:'en 250 Ω', value:'Valor', coldJunction:'unión fría', measured:'medidos', divider:'Divisor', dividerCurrent:'corriente en el divisor', ledResistor:'resistor', resistorPower:'potencia en el resistor', useDouble:'use al menos el doble de la potencia calculada', diameter:'diámetro'}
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
}
