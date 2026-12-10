'use strict';
const assert = require('node:assert');
const c = require('../app.js');

const perto = (obtido, esperado, tol, nome) =>
  assert.ok(Math.abs(obtido - esperado) <= tol, `${nome}: obtido ${obtido}, esperado ${esperado} ±${tol}`);

// Queda de tensão: 220 V, 20 A, 30 m, 6 mm² cobre -> 4,12 V / 1,87%
let r = c.quedaTensao({tensao: 220, corrente: 20, distancia: 30, secao: 6});
perto(r.quedaV, 4.12, 0.01, 'queda V');
perto(r.quedaPct, 1.87, 0.01, 'queda %');
assert.strictEqual(r.dentroLimite, true);
assert.strictEqual(r.secaoComercial, 4);

// Consumo: 1500 W × 8 h × 22 dias = 264 kWh; a R$ 0,95 = R$ 250,80
r = c.consumoEnergia({potenciaW: 1500, horasDia: 8, diasMes: 22, tarifa: 0.95});
perto(r.kwhMes, 264, 0.001, 'kWh/mês');
perto(r.custoMes, 250.80, 0.01, 'custo/mês');

// Corrente trifásica: 5500 W, 380 V, FP 0,85 -> ~9,83 A
r = c.correntePotencia({tensao: 380, potenciaW: 5500, fatorPotencia: 0.85, sistema: 'tri'});
perto(r.corrente, 9.83, 0.01, 'corrente trifásica');
// Monofásica resistiva: 2200 W em 220 V -> 10 A
r = c.correntePotencia({tensao: 220, potenciaW: 2200, fatorPotencia: 1, sistema: 'mono'});
perto(r.corrente, 10, 0.001, 'corrente monofásica');

// Escala 4–20 mA: 0–10 bar, 13,6 mA -> 6 bar; 6 bar -> 13,6 mA; 3,4 V em 250 Ω
r = c.escala420({lrv: 0, urv: 10, ma: 13.6, pv: 6});
perto(r.pv, 6, 0.001, '4-20 PV');
perto(r.ma, 13.6, 0.001, '4-20 mA');
perto(r.tensao250, 3.4, 0.001, '4-20 V250');

// Pt100: 100 °C -> 138,51 Ω; 0 °C -> 100 Ω; inverso confere
perto(c.resistenciaPt({temperatura: 100}), 138.51, 0.01, 'Pt100 100°C');
perto(c.resistenciaPt({temperatura: 0}), 100, 0.001, 'Pt100 0°C');
perto(c.temperaturaPt({resistencia: 138.51}), 100, 0.05, 'Pt100 inverso');
perto(c.resistenciaPt({temperatura: 100, r0: 1000}), 1385.1, 0.1, 'Pt1000 100°C');

// Termopar K: 300 °C -> 12,209 mV; J: 300 °C -> 16,327 mV; inverso com junta fria
perto(c.termoparMv({tipo: 'K', temperatura: 300}), 12.209, 0.005, 'termopar K 300°C');
perto(c.termoparMv({tipo: 'J', temperatura: 300}), 16.327, 0.005, 'termopar J 300°C');
perto(c.termoparMv({tipo: 'K', temperatura: 0}), 0, 0.005, 'termopar K 0°C');
r = c.termoparTemperatura({tipo: 'K', mvMedido: 11.209, juntaFria: 25});
perto(r.temperatura, 300, 0.5, 'termopar K inverso c/ junta fria');

// Divisor: 24 V, 10k/3,3k -> ~5,95 V
r = c.divisorTensao({vin: 24, r1: 10000, r2: 3300});
perto(r.vout, 5.95, 0.01, 'divisor Vout');

// LED: 12 V, Vf 3,2 V, 20 mA -> 440 Ω, E12 470 Ω, 0,176 W
r = c.resistorLed({vin: 12, vf: 3.2, correnteMa: 20});
perto(r.resistencia, 440, 0.1, 'LED resistor');
perto(r.comercial, 470, 0.1, 'LED E12');
perto(r.potencia, 0.176, 0.001, 'LED potência');

// AWG: 12 AWG -> ~3,31 mm²; 2,5 mm² -> ~13,3 AWG
r = c.awgParaMm2(12);
perto(r.area, 3.31, 0.01, '12 AWG mm²');
perto(r.diametro, 2.05, 0.01, '12 AWG diâmetro');
r = c.mm2ParaAwg(2.5);
perto(r.awg, 13.3, 0.1, '2,5 mm² AWG');


// Lei de Ohm: 12 V / 6 Ω = 2 A, 24 W; R+P: 100 Ω, 25 W -> 0,5 A, 50 V
r = c.leiOhm({modo:'vr', a:12, b:6});
perto(r.corrente, 2, 0.001, 'Ohm corrente'); perto(r.potencia, 24, 0.001, 'Ohm potência');
r = c.leiOhm({modo:'rp', a:100, b:25});
perto(r.corrente, 0.5, 0.001, 'Ohm R+P corrente'); perto(r.tensao, 50, 0.001, 'Ohm R+P tensão');
// Código de cores: amarelo-violeta-vermelho = 4,7 kΩ ±5%
r = c.codigoResistor({digitos:[4,7], multiplicador:100, tolerancia:5});
perto(r.resistencia, 4700, 0.1, 'resistor 4,7k'); perto(r.min, 4465, 0.1, 'resistor mín'); perto(r.max, 4935, 0.1, 'resistor máx');
r = c.codigoResistor({digitos:[1,0,0], multiplicador:10, tolerancia:1});
perto(r.resistencia, 1000, 0.1, 'resistor 5 faixas');
// Motor: 10 cv, 380 V, FP 0,85, η 90% -> ~14,61 A
r = c.correnteMotor({potencia:10, unidade:'cv', tensao:380, fatorPotencia:0.85, rendimento:0.9});
perto(r.corrente, 14.61, 0.02, 'motor 10cv corrente'); perto(r.potenciaW, 7355, 1, 'motor 10cv W');
// Correção FP: 50 kW, 0,75 -> 0,95 = ~27,6 kvar
r = c.correcaoFatorPotencia({potenciaKw:50, fpAtual:0.75, fpDesejado:0.95, tensao:380});
perto(r.capacitorKvar, 27.65, 0.05, 'capacitor kvar');
assert.ok(r.correnteDepois < r.correnteAntes, 'corrente cai após correção');
// Bateria: 100 Ah 12 V, DoD 50%, η 85%, carga 100 W -> 510 Wh, 5,1 h
r = c.autonomiaBateria({capacidadeAh:100, tensao:12, cargaW:100, profundidade:50, eficiencia:85});
perto(r.energiaUtilWh, 510, 0.1, 'bateria Wh'); perto(r.horas, 5.1, 0.01, 'bateria horas');
// Bitola/disjuntor: 20 A, 220 V, 15 m mono -> 2,5 mm², disjuntor 20 A
r = c.bitolaDisjuntor({corrente:20, tensao:220, distancia:15, sistema:'mono'});
assert.strictEqual(r.secao, 2.5, 'bitola 20A'); assert.strictEqual(r.disjuntor, 20, 'disjuntor 20A');
// Solar: 10 kWh/dia, 5 h sol, η 80% -> 2,5 kWp; painéis 550 W -> 5
r = c.dimensionamentoSolar({consumoKwhDia:10, horasSol:5, potenciaPainelW:550, eficiencia:80, autonomiaDias:1, tensaoBateria:24, profundidade:50});
perto(r.potenciaKwp, 2.5, 0.001, 'solar kWp'); assert.strictEqual(r.paineis, 5, 'solar painéis');
perto(r.bateriaAh, 833.33, 0.1, 'solar bateria Ah');
// Escala CLP: 4–20 mA, 12 mA, 0–10 bar -> 5 bar, 50%, contagem 13824 (27648)
r = c.escalaSensoresClp({sinalMin:4, sinalMax:20, valor:12, engMin:0, engMax:10, contagemMax:27648});
perto(r.engenharia, 5, 0.001, 'CLP engenharia'); assert.strictEqual(r.contagem, 13824, 'CLP contagem');
// Modbus: 0x41C8 0x0000 = float 25,0; uint32 1103626240
r = c.conversorModbus({reg1:0x41C8, reg2:0});
perto(r.float32, 25, 0.0001, 'Modbus float'); assert.strictEqual(r.uint32, 1103626240, 'Modbus uint32');
assert.strictEqual(r.hex1, '0x41C8', 'Modbus hex');
r = c.conversorModbus({reg1:65535, reg2:65535});
assert.strictEqual(r.int16_1, -1, 'Modbus int16'); assert.strictEqual(r.int32, -1, 'Modbus int32');


// Painéis série/paralelo: 10 em série × 2 strings, 550 W -> 20, 11 kWp, 417/499 V, 26,4/28 A
r = c.paineisSerieParalelo({potenciaW:550, vmp:41.7, voc:49.9, imp:13.2, isc:14, serie:10, paralelo:2});
assert.strictEqual(r.totalPaineis, 20, 'solar total painéis');
perto(r.potenciaKwp, 11, 0.001, 'solar série kWp'); perto(r.vmpString, 417, 0.01, 'solar Vmp string');
perto(r.vocString, 499, 0.01, 'solar Voc string'); perto(r.impTotal, 26.4, 0.01, 'solar Imp total');
perto(r.iscTotal, 28, 0.01, 'solar Isc total');
// MPPT: Voc frio 54,62 V, Vmp quente 36,63 V, faixa 6–17
r = c.faixaMpptInversor({voc:49.9, vmp:41.7, coeficiente:-0.27, tempMin:-10, tempMax:70, tensaoMaxima:1000, mpptMin:200, mpptMax:800});
perto(r.vocFrio, 54.62, 0.01, 'MPPT Voc frio'); perto(r.vmpQuente, 36.63, 0.01, 'MPPT Vmp quente');
assert.strictEqual(r.minimo, 6, 'MPPT mínimo'); assert.strictEqual(r.maximo, 17, 'MPPT máximo');
// Cabo solar: 13,2 A, 417 V, 30 m, 6 mm² -> 2,72 V, 0,65%, perda ~36 W
r = c.caboSolar({corrente:13.2, tensao:417, distancia:30, secao:6, limite:1.5});
perto(r.quedaV, 2.72, 0.01, 'cabo solar queda V'); perto(r.quedaPct, 0.65, 0.01, 'cabo solar queda %');
perto(r.perdaW, 35.9, 0.2, 'cabo solar perda'); assert.strictEqual(r.dentroLimite, true, 'cabo solar limite');
// Fusível string: Isc 14 A, 3 strings, máx 25 A -> projeto 21,84 A, fusível 25 A, retorno 35 A
r = c.fusivelStringSolar({isc:14, paralelo:3, fusivelMaximo:25, fator:1.56});
perto(r.correnteProjeto, 21.84, 0.01, 'fusível projeto'); assert.strictEqual(r.fusivel, 25, 'fusível sugerido');
perto(r.retorno, 35, 0.01, 'fusível retorno'); assert.strictEqual(r.precisaFusivel, true, 'fusível necessário');
// Geração/economia: 5 kWp, 5 h, 80%, 30 dias -> 600 kWh/mês, R$ 570/mês, payback 2,63 anos
r = c.geracaoSolarEconomia({potenciaKwp:5, horasSol:5, eficiencia:80, dias:30, consumoMensal:600, tarifa:0.95, investimento:18000});
perto(r.kwhMes, 600, 0.001, 'geração kWh mês'); perto(r.economiaMes, 570, 0.01, 'geração economia');
perto(r.paybackAnos, 2.63, 0.01, 'geração payback');
// Inversor/oversizing: 6,6 kWp / 5 kW -> 1,32, 32%, faixa usual 5,08–6,00 kW
r = c.potenciaInversorSolar({potenciaPaineisKwp:6.6, potenciaInversorKw:5, relacaoMaxima:1.5});
perto(r.relacao, 1.32, 0.001, 'inversor relação'); perto(r.oversizingPct, 32, 0.01, 'inversor oversizing');
perto(r.inversorMinimoUsual, 5.08, 0.01, 'inversor usual mín'); perto(r.inversorMaximoUsual, 6, 0.01, 'inversor usual máx');
// Bateria solar: 5 kWh/dia, 2 dias, 48 V, DoD 80%, η 90% -> ~289 Ah; recarga ~1,5 dia
r = c.bateriaSolar({cargaKwhDia:5, autonomiaDias:2, tensao:48, profundidade:80, eficiencia:90, potenciaPaineisKwp:3, horasSol:5, eficienciaSolar:80, eficienciaCarga:95});
perto(r.capacidadeAh, 289.35, 0.1, 'bateria solar Ah'); perto(r.geracaoDiaKwh, 12, 0.001, 'bateria solar geração');
perto(r.diasRecarga, 1.5, 0.02, 'bateria solar recarga');
// Inclinação: latitude -23,5 -> anual 23,5°, verão 8,5°, inverno 38,5°, norte
r = c.inclinacaoPainelSolar({latitude:-23.5, desvioAzimute:0});
perto(r.anual, 23.5, 0.001, 'inclinação anual'); perto(r.verao, 8.5, 0.001, 'inclinação verão');
perto(r.inverno, 38.5, 0.001, 'inclinação inverno'); assert.strictEqual(r.orientacao, 'norte', 'inclinação orientação');
perto(c.inclinacaoPainelSolar({latitude:40, desvioAzimute:30}).perdaAzimutePct, 13.4, 0.1, 'inclinação perda azimute');
// Sombreamento: 600 kWh, 20% área, 80% bloqueio, fator 1,5 -> perda 24%, 144 kWh, restam 456
r = c.sombreamentoSolar({geracaoSemSombra:600, areaAfetada:20, bloqueio:80, fatorDescasamento:1.5});
perto(r.perdaPct, 24, 0.001, 'sombra perda %'); perto(r.perdaKwh, 144, 0.001, 'sombra perda kWh');
perto(r.geracaoRestante, 456, 0.001, 'sombra restante');

console.log('Todos os testes de fórmulas passaram.');
