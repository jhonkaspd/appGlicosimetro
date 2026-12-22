/*
  Registros do Laboratório — PWA | temp.js
  Versão: 1.4 | Dezembro 2026
  + Ambiente: umidade relativa na leitura (faixa própria) e no cadastro
  + QR de termômetro com dois eletrodos: pergunta qual equipamento registrar
  Versão: 1.3 | Dezembro 2026
  + Cadastrar equipamento e Horário de funcionamento só aparecem para perfil admin
  Versão: 1.2 | Dezembro 2026
  + Campos de cada leitura (Atual, Mín., Máx.) escolhidos no cadastro, com o padrão do tipo
  Versão: 1.1 | Dezembro 2026
  + Removida a opção PPD/Candidina/medicação: leituras por dia só pela escolha 1 ou 2
  Versão: 1.0 | Dezembro 2026
  + Início com unidade, resumo de temperaturas e do teste do glicosímetro
  + Temperaturas do dia, registrar leitura, ação corretiva, leitura de QR Code
    (câmera com BarcodeDetector ou jsQR), mapa do mês com PDF, cadastro de
    equipamento e horário de funcionamento
  Usa as funções de app.js: $, esc, chamar, toast, mostrar, guardar, S, textoErro, opcao.
*/
var T = {
  painel: null, equip: null, turno: null, eventos: {}, acao: null, provFeitas: {}, persistiu: null, lembrete: 30,
  qrStream: null, qrTimer: null, qrDestino: 'leitura', qrDetector: null, qrCanvas: null,
  mes: null, mesEquip: null, mesAno: null, mesMes: null, mesSel: null,
  tipoCad: 'Refrigerador', leiturasCad: null, camposCad: [], horarios: null
};
var JSQR_URL = 'https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.min.js';
var NOMES_DIAS = { seg: 'Segunda', ter: 'Terça', qua: 'Quarta', qui: 'Quinta', sex: 'Sexta', sab: 'Sábado', dom: 'Domingo' };
var ORDEM_DIAS = ['seg', 'ter', 'qua', 'qui', 'sex', 'sab', 'dom'];
var ICONES = {
  'Refrigerador': '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#004B52" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="5" y="2" width="14" height="20" rx="2"/><path d="M5 10h14M9 5v2M9 13v3"/></svg>',
  'Congelador': '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#2E7D8A" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 2v20M4 7l16 10M20 7 4 17M9 3l3 3 3-3M9 21l3-3 3 3"/></svg>',
  'Banho-maria': '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#B5542A" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3 11h18v6a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z"/><path d="M8 7c0-1.5 1-1.5 1-3M12 7c0-1.5 1-1.5 1-3M16 7c0-1.5 1-1.5 1-3"/></svg>',
  'Ambiente': '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#004B52" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11 12 4l9 7v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/><path d="M13 16.5V11a1 1 0 0 0-2 0v5.5a2 2 0 1 0 2 0z"/></svg>'
};

function tNum(v) { var n = parseFloat(String(v === null || v === undefined ? '' : v).replace(',', '.')); return isNaN(n) ? null : n; }
function tFmt(v) { return v === null || v === undefined ? '' : String(Math.round(v * 10) / 10).replace('.', ','); }
function tUnidade() { return $('tempUnidade').value; }
function tLoad(btn, on, txt) { if (!btn) return; if (on) { btn.dataset.txt = btn.textContent; btn.textContent = txt || 'Aguarde…'; } else if (btn.dataset.txt) { btn.textContent = btn.dataset.txt; } btn.disabled = on; }

document.addEventListener('DOMContentLoaded', function () {
  // Botões "voltar" e atalhos com data-ir
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-ir]');
    if (!b) return;
    var ir = b.dataset.ir;
    if (ir === 'inicio') abrirInicio();
    else if (ir === 'temp') abrirTemp();
  });
  $('tempUnidade').addEventListener('change', function () { guardar('tse_temp_un', this.value); atualizarInicio(); });
  $('cardTemp').addEventListener('click', abrirTemp);
  $('cardGlic').addEventListener('click', abrirGlic);
  $('btnInicioQR').addEventListener('click', function () { abrirQR('leitura'); });
  $('btnInicioMes').addEventListener('click', function () { abrirMes(); });
  $('btnInicioCadEquip').addEventListener('click', abrirCadEquip);
  $('btnInicioHorarios').addEventListener('click', abrirHorarios);
  $('btnTempQR').addEventListener('click', function () { abrirQR('leitura'); });
  $('btnTempMes').addEventListener('click', function () { abrirMes(); });

  ['leAtual', 'leMin', 'leMax', 'leUmid'].forEach(function (id) { $(id).addEventListener('input', atualizarLeitura); });
  $('leMenos').addEventListener('click', function () { passoAtual(-0.1); });
  $('leMais').addEventListener('click', function () { passoAtual(0.1); });
  $('leEnviar').addEventListener('click', enviarLeitura);

  $('acSim').addEventListener('click', function () { T.persistiu = true; renderAcaoOpcoes(); });
  $('acNao').addEventListener('click', function () { T.persistiu = false; renderAcaoOpcoes(); });
  $('acEnviar').addEventListener('click', enviarAcao);

  $('qrVoltar').addEventListener('click', function () { pararCamera(); if (T.qrDestino === 'cadastro') mostrar('telaCadEquip'); else abrirInicio(); });
  $('qrBuscar').addEventListener('click', function () { tratarQR($('qrManual').value); });
  $('qrManual').addEventListener('keydown', function (e) { if (e.key === 'Enter') tratarQR(this.value); });

  $('mesEquip').addEventListener('change', function () { T.mesEquip = this.value; carregarMes(); });
  $('mesAnt').addEventListener('click', function () { moverMes(-1); });
  $('mesProx').addEventListener('click', function () { moverMes(1); });
  $('mesPdf').addEventListener('click', baixarPdf);

  $('ceUma').addEventListener('click', function () { T.leiturasCad = 1; renderCadEquip(); });
  $('ceDuas').addEventListener('click', function () { T.leiturasCad = 2; renderCadEquip(); });
  $('ceLerQR').addEventListener('click', function () { abrirQR('cadastro'); });
  $('ceEnviar').addEventListener('click', enviarCadEquip);

  $('hoFeriados').addEventListener('click', function () { T.horarios.naoCobrarFeriados = !T.horarios.naoCobrarFeriados; renderHorarios(); });
  $('hoSalvar').addEventListener('click', salvarHorarios);

  document.addEventListener('visibilitychange', function () { if (document.hidden) pararCamera(); });
});

/** Chamado por mostrar(): desliga a câmera ao sair da tela do QR. */
function aoSairDaTela(tela) { if (tela !== 'telaQR') pararCamera(); }

// =============================================================================
//  INÍCIO
// =============================================================================
function ehAdmin() { return !!(S.user && S.user.perfil === 'admin'); }

function abrirInicio() {
  $('btnInicioCadEquip').classList.toggle('hidden', !ehAdmin());
  $('btnInicioHorarios').classList.toggle('hidden', !ehAdmin());
  montarUnidadesInicio();
  mostrar('telaInicio');
  atualizarInicio();
}

function montarUnidadesInicio() {
  var sel = $('tempUnidade');
  var lista = (S.dados && S.dados.unidadesTodas) || [];
  if (sel.options.length !== lista.length) {
    sel.innerHTML = '';
    lista.forEach(function (u) { sel.appendChild(opcao(u, u)); });
  }
  var salva = guardar('tse_temp_un') || guardar('tse_unidade');
  if (salva && lista.indexOf(salva) >= 0) sel.value = salva;
}

function atualizarInicio() {
  var un = tUnidade();
  if (!un) { $('inicioTempSub').textContent = 'Nenhuma unidade cadastrada'; return; }
  $('topoSub').textContent = un;
  $('inicioTempSub').textContent = 'Carregando…';
  $('inicioTempChips').innerHTML = '';
  chamar('tempPainel', un).then(function (p) {
    if (tUnidade() !== un) return;
    T.painel = p;
    var r = p.resumo, n = p.equipamentos.length;
    $('inicioTempSub').textContent = n ? (n + ' equipamento' + (n > 1 ? 's' : '') + ' · leituras de hoje') : 'Nenhum equipamento cadastrado';
    var pct = r.total ? Math.round(r.feitas / r.total * 100) : 0;
    $('inicioTempProg').textContent = r.total ? (r.feitas + ' de ' + r.total + ' leituras feitas') : (p.feriado ? 'Feriado: sem leituras hoje' : (n ? 'Unidade fechada hoje' : 'Cadastre os equipamentos'));
    $('inicioTempPct').textContent = r.total ? pct + '%' : '';
    $('inicioTempBarra').style.width = pct + '%';
    var chips = [];
    if (r.fora) chips.push('<span class="chip chip-nc">' + r.fora + ' fora da faixa</span>');
    if (r.atrasadas) chips.push('<span class="chip chip-nc">' + r.atrasadas + ' atrasada' + (r.atrasadas > 1 ? 's' : '') + '</span>');
    if (r.pendentes) chips.push('<span class="chip chip-pend">' + r.pendentes + ' pendente' + (r.pendentes > 1 ? 's' : '') + '</span>');
    if (r.total && !r.fora && !r.atrasadas && !r.pendentes) chips.push('<span class="chip chip-ok">Tudo registrado</span>');
    $('inicioTempChips').innerHTML = chips.join('');
  }).catch(function (e) { $('inicioTempSub').textContent = textoErro(e); });

  var temGlic = S.dados && S.dados.unidades.indexOf(un) >= 0;
  $('inicioGlicChips').innerHTML = '';
  $('inicioGlicSub').textContent = temGlic ? 'FOR.0451 · teste semanal' : 'FOR.0451 · esta unidade não faz o teste semanal';
  if (temGlic) {
    chamar('historicoMes', un).then(function (h) {
      if (tUnidade() !== un) return;
      var n = h.sessoes.filter(function (x) { return x.semana === h.semanaAtual; }).length;
      $('inicioGlicChips').innerHTML = '<span class="chip ' + (n ? 'chip-ok' : 'chip-pend') + '">' + n + ' teste' + (n === 1 ? '' : 's') + ' nesta semana</span>';
    }).catch(function () {});
  }
}

function abrirGlic() {
  var un = tUnidade();
  if (S.dados.unidades.indexOf(un) >= 0 && $('unidade').value !== un) {
    $('unidade').value = un;
    guardar('tse_unidade', un);
    montarSetores();
  }
  mostrar('telaForm');
  carregarHistorico();
}

// =============================================================================
//  TEMPERATURAS DE HOJE
// =============================================================================
function abrirTemp() {
  mostrar('telaTemp');
  $('tempLista').innerHTML = '<p class="muted centro">Carregando…</p>';
  var un = tUnidade();
  chamar('tempPainel', un).then(function (p) { T.painel = p; renderPainel(p); })
    .catch(function (e) { $('tempLista').innerHTML = '<p class="dica erro">' + esc(textoErro(e)) + '</p>'; });
}

function renderPainel(p) {
  $('tempSub').textContent = p.dataTxt + ' · ' + p.janelasTxt;
  $('kpiFeitas').textContent = p.resumo.feitas + '/' + p.resumo.total;
  $('kpiFora').textContent = p.resumo.fora;
  $('kpiAtrasadas').textContent = p.resumo.atrasadas;
  var aviso = $('tempAviso');
  aviso.classList.toggle('hidden', !p.feriado && p.resumo.total > 0 || !p.equipamentos.length);
  aviso.textContent = p.feriado ? 'Feriado: nenhuma leitura é cobrada hoje.' : 'A unidade não abre hoje: nenhuma leitura é cobrada.';
  if (!p.equipamentos.length) {
    $('tempLista').innerHTML = '<div class="card centro"><p>Nenhum equipamento cadastrado nesta unidade.</p>' +
      (ehAdmin() ? '<button type="button" class="btn" onclick="abrirCadEquip()">Cadastrar equipamento</button>' : '<p class="muted">Peça a um administrador para cadastrar os equipamentos.</p>') + '</div>';
    return;
  }
  $('tempLista').innerHTML = p.equipamentos.map(function (e, i) {
    var temNc = e.slots.some(function (s) { return s.estado === 'nc' || s.estado === 'atrasada'; });
    var slots = e.slots.map(function (s, j) {
      var clic = s.estado !== 'ok';
      return '<button type="button" class="slot slot-' + s.estado + '" data-eq="' + i + '" data-slot="' + j + '"' + (clic ? '' : ' disabled') + '>' +
        '<small>' + esc(s.rot) + '</small><b>' + esc(s.val) + '</b></button>';
    }).join('');
    var badges = '';
    if (e.reavaliar) badges += '<span class="chip chip-nc">Reavaliar até ' + esc(e.reavaliar) + '</span>';
    if (e.semAcao.length) badges += '<button type="button" class="chip chip-nc chip-btn" data-acao="' + i + '">Registrar ação corretiva</button>';
    if (e.fechado) badges += '<span class="chip">Sem leitura hoje</span>';
    return '<div class="card equip' + (temNc ? ' equip-nc' : '') + '">' +
      '<div class="card-topo"><div class="icone-box">' + (ICONES[e.tipo] || '') + '</div>' +
      '<div class="card-titulo"><b>' + esc(e.nome) + '</b><span>' + esc([e.setor, e.faixaTxt, e.leiturasDia + ' leitura' + (e.leiturasDia > 1 ? 's' : '')].filter(String).join(' · ')) + '</span></div></div>' +
      (badges ? '<div class="chips">' + badges + '</div>' : '') +
      (e.slots.length ? '<div class="slots">' + slots + '</div>' : '') +
      '<button type="button" class="link-novo" data-nova="' + i + '">+ Nova leitura (reavaliação)</button>' +
      '</div>';
  }).join('');
  $('tempLista').querySelectorAll('[data-slot]').forEach(function (b) {
    b.addEventListener('click', function () {
      var e = T.painel.equipamentos[+b.dataset.eq], s = e.slots[+b.dataset.slot];
      if (s.estado === 'nc') abrirAcaoDoPainel(e, s.idLeitura);
      else abrirLeitura(e, s.turno);
    });
  });
  $('tempLista').querySelectorAll('[data-acao]').forEach(function (b) {
    b.addEventListener('click', function () { var e = T.painel.equipamentos[+b.dataset.acao]; abrirAcaoDoPainel(e, e.semAcao[0]); });
  });
  $('tempLista').querySelectorAll('[data-nova]').forEach(function (b) {
    b.addEventListener('click', function () { abrirLeitura(T.painel.equipamentos[+b.dataset.nova], 'Reavaliação'); });
  });
}

function proximoTurno(e) {
  var s = e.slots.filter(function (x) { return ['pendente', 'atrasada', 'futuro'].indexOf(x.estado) >= 0; })[0];
  return s ? s.turno : 'Reavaliação';
}

// =============================================================================
//  REGISTRAR LEITURA
// =============================================================================
function abrirLeitura(e, turno) {
  T.equip = e; T.turno = turno; T.eventos = {};
  $('leTitulo').textContent = e.nome;
  $('leSub').textContent = [e.setor, e.termometro ? 'termômetro ' + e.termometro : ''].filter(String).join(' · ');
  $('leTurno').textContent = turno;
  $('leResp').textContent = S.user ? S.user.nome : '';
  ['leAtual', 'leMin', 'leMax', 'leUmid', 'leObs'].forEach(function (id) { $(id).value = ''; });
  $('leBlocoUmid').classList.toggle('hidden', !e.umidade);
  $('leUmidFaixa').textContent = e.umidade ? 'faixa permitida ' + e.umidTxt : '';
  var tem = function (c) { return e.campos.indexOf(c) >= 0; };
  $('leBlocoAtual').classList.toggle('hidden', !tem('Atual'));
  $('leCampoMin').classList.toggle('hidden', !tem('Min'));
  $('leCampoMax').classList.toggle('hidden', !tem('Max'));
  $('leBlocoMinMax').classList.toggle('hidden', !tem('Min') && !tem('Max'));
  $('leDicaMinMax').classList.toggle('hidden', !tem('Min') && !tem('Max'));
  $('leRotulo').textContent = tem('Atual') ? 'Temperatura atual' : 'Temperaturas do período';
  $('leFaixaTxt').textContent = 'faixa permitida ' + e.faixaTxt;
  $('leEventos').innerHTML = e.eventos.map(function (ev) {
    return '<button type="button" class="chip chip-btn chip-opcao" aria-pressed="false" data-ev="' + esc(ev) + '">' + esc(ev) + '</button>';
  }).join('');
  $('leEventos').querySelectorAll('[data-ev]').forEach(function (b) {
    b.addEventListener('click', function () {
      T.eventos[b.dataset.ev] = !T.eventos[b.dataset.ev];
      b.setAttribute('aria-pressed', T.eventos[b.dataset.ev] ? 'true' : 'false');
    });
  });
  mostrar('telaLeitura');
  atualizarLeitura();
  (tem('Atual') ? $('leAtual') : $(tem('Min') ? 'leMin' : 'leMax')).focus();
}

function escalaLeitura(e) {
  var lo, hi;
  if (e.min === null) { hi = e.max + 10; lo = e.max - 30; }
  else { var span = Math.max(e.max - e.min, 2); lo = e.min - span * 0.5; hi = e.max + span * 0.5; }
  return { lo: lo, hi: hi };
}

function atualizarLeitura() {
  var e = T.equip; if (!e) return;
  var esc_ = escalaLeitura(e);
  var pos = function (v) { return Math.max(0, Math.min(100, (v - esc_.lo) / (esc_.hi - esc_.lo) * 100)) + '%'; };
  var a = tNum($('leAtual').value), mi = tNum($('leMin').value), ma = tNum($('leMax').value);
  var vals = [];
  if (e.campos.indexOf('Atual') >= 0) vals.push(a);
  if (e.campos.indexOf('Min') >= 0) vals.push(mi);
  if (e.campos.indexOf('Max') >= 0) vals.push(ma);
  var preenchidos = vals.filter(function (v) { return v !== null; });
  var foraTemp = preenchidos.some(function (v) { return (e.min !== null && v < e.min) || (e.max !== null && v > e.max); });
  var u = e.umidade ? tNum($('leUmid').value) : null;
  var foraUmid = u !== null && (u < e.umidMin || u > e.umidMax);
  var fora = foraTemp || foraUmid;
  var su = $('leUmidStatus');
  if (u === null) su.className = 'pill hidden';
  else { su.className = 'pill ' + (foraUmid ? 'nc' : 'ok'); su.textContent = foraUmid ? 'Fora da faixa' : 'Dentro da faixa'; }
  $('leUmid').classList.toggle('valor-nc', foraUmid);
  $('leAlertaTit').textContent = foraTemp && foraUmid ? 'Temperatura e umidade fora da faixa.' : (foraUmid ? 'Umidade fora da faixa.' : 'Fora da faixa.');
  var zonaIni = e.min === null ? 0 : parseFloat(pos(e.min));
  $('leZona').style.left = zonaIni + '%';
  $('leZona').style.width = (parseFloat(pos(e.max)) - zonaIni) + '%';
  $('leEscMin').textContent = tFmt(esc_.lo) + ' °C';
  $('leEscMax').textContent = tFmt(esc_.hi) + ' °C';
  var marca = function (id, v) { $(id).classList.toggle('hidden', v === null); if (v !== null) $(id).style.left = pos(v); };
  marca('leMarcaAtual', e.campos.indexOf('Atual') >= 0 ? a : null);
  marca('leMarcaMin', e.campos.indexOf('Min') >= 0 ? mi : null);
  marca('leMarcaMax', e.campos.indexOf('Max') >= 0 ? ma : null);
  $('leMarcaAtual').classList.toggle('bola-nc', foraTemp);
  $('leAtual').classList.toggle('valor-nc', foraTemp);
  var st = $('leStatus');
  if (!preenchidos.length) { st.className = 'pill hidden'; }
  else { st.className = 'pill ' + (foraTemp ? 'nc' : 'ok'); st.textContent = foraTemp ? 'Fora da faixa' : 'Dentro da faixa'; }
  $('leAlerta').classList.toggle('hidden', !fora);
  var btn = $('leEnviar');
  btn.textContent = fora ? 'Registrar e abrir ação corretiva' : 'Registrar leitura';
  btn.classList.toggle('btn-nc', fora);
}

function passoAtual(d) {
  var e = T.equip, v = tNum($('leAtual').value);
  if (v === null) v = e.min !== null ? (e.min + e.max) / 2 : e.max - 5;
  $('leAtual').value = tFmt(Math.round((v + d) * 10) / 10);
  atualizarLeitura();
}

function enviarLeitura() {
  var e = T.equip, btn = $('leEnviar');
  var p = { matricula: S.user && S.user.matricula, idEquip: e.id, turno: T.turno, obs: $('leObs').value.trim(),
    eventos: Object.keys(T.eventos).filter(function (k) { return T.eventos[k]; }) };
  var faltou = null;
  [['Atual', 'leAtual', 'atual'], ['Min', 'leMin', 'mínima'], ['Max', 'leMax', 'máxima']].forEach(function (c) {
    if (e.campos.indexOf(c[0]) < 0) return;
    var v = tNum($(c[1]).value);
    if (v === null && !faltou) faltou = c[2];
    p[c[0]] = v;
  });
  if (faltou) return toast('Informe a temperatura ' + faltou + '.', true);
  if (e.umidade) {
    p.Umid = tNum($('leUmid').value);
    if (p.Umid === null) { $('leUmid').focus(); return toast('Informe a umidade (%).', true); }
    if (p.Umid < 0 || p.Umid > 100) return toast('Umidade de 0 a 100 %.', true);
  }
  if (p.Min !== undefined && p.Max !== undefined && p.Min > p.Max) return toast('A mínima não pode ser maior que a máxima.', true);
  if (S.enviando) return;
  S.enviando = true; tLoad(btn, true, 'Registrando…');
  chamar('tempRegistrarLeitura', p).then(function (r) {
    if (r.turno !== T.turno && r.turno === 'Reavaliação') toast('Este turno já tinha leitura: registrada como reavaliação.');
    if (r.fora) {
      abrirAcao({ idLeitura: r.id, equipamento: r.equipamento, valTxt: r.valTxt, faixaTxt: r.faixaTxt, providencias: r.providencias, form: r.form });
    } else {
      toast('Leitura registrada: ' + r.valTxt);
      abrirTemp();
    }
  }).catch(function (err) { toast(textoErro(err), true); })
    .then(function () { S.enviando = false; tLoad(btn, false); });
}

// =============================================================================
//  AÇÃO CORRETIVA
// =============================================================================
function abrirAcaoDoPainel(e, idLeitura) {
  var s = e.slots.filter(function (x) { return x.idLeitura === idLeitura; })[0] || {};
  abrirAcao({ idLeitura: idLeitura, equipamento: e.nome, valTxt: s.val || '', faixaTxt: e.faixaTxt, providencias: e.providencias });
}

function abrirAcao(info) {
  T.acao = info; T.provFeitas = {}; T.persistiu = null; T.lembrete = 30;
  $('acEquip').textContent = info.equipamento;
  $('acValor').textContent = info.valTxt;
  $('acFaixa').textContent = 'Fora do intervalo permitido: ' + info.faixaTxt;
  $('acTexto').value = '';
  $('acPassos').innerHTML = info.providencias.map(function (t, i) {
    return '<button type="button" class="passo-item" aria-pressed="false" data-i="' + i + '"><span class="caixa"></span><span><b>' + (i + 1) + '.</b> ' + esc(t) + '</span></button>';
  }).join('');
  $('acPassos').querySelectorAll('[data-i]').forEach(function (b) {
    b.addEventListener('click', function () {
      T.provFeitas[b.dataset.i] = !T.provFeitas[b.dataset.i];
      b.setAttribute('aria-pressed', T.provFeitas[b.dataset.i] ? 'true' : 'false');
    });
  });
  $('acLembretes').innerHTML = [[30, '30 min'], [60, '1 hora'], [0, 'Não lembrar']].map(function (l) {
    return '<button type="button" class="chip chip-btn chip-opcao" data-min="' + l[0] + '">' + l[1] + '</button>';
  }).join('');
  $('acLembretes').querySelectorAll('[data-min]').forEach(function (b) {
    b.addEventListener('click', function () { T.lembrete = +b.dataset.min; renderAcaoOpcoes(); });
  });
  renderAcaoOpcoes();
  mostrar('telaAcao');
}

function renderAcaoOpcoes() {
  $('acSim').setAttribute('aria-pressed', T.persistiu === true ? 'true' : 'false');
  $('acNao').setAttribute('aria-pressed', T.persistiu === false ? 'true' : 'false');
  $('acLembretes').querySelectorAll('[data-min]').forEach(function (b) {
    b.setAttribute('aria-pressed', +b.dataset.min === T.lembrete ? 'true' : 'false');
  });
}

function enviarAcao() {
  var feitas = Object.keys(T.provFeitas).filter(function (k) { return T.provFeitas[k]; }).map(Number);
  if (!feitas.length) return toast('Marque ao menos uma providência tomada.', true);
  var texto = $('acTexto').value.trim();
  if (texto.length < 10) { $('acTexto').focus(); return toast('Descreva a ação tomada (mínimo 10 caracteres).', true); }
  if (S.enviando) return;
  var btn = $('acEnviar');
  S.enviando = true; tLoad(btn, true, 'Registrando…');
  chamar('tempRegistrarAcao', { matricula: S.user && S.user.matricula, idLeitura: T.acao.idLeitura, feitas: feitas,
    persistiu: T.persistiu, acao: texto, reavaliarMin: T.lembrete }).then(function () {
    toast(T.lembrete ? 'Ação registrada. Meça de novo em ' + (T.lembrete === 60 ? '1 hora' : '30 min') + '.' : 'Ação corretiva registrada.');
    abrirTemp();
  }).catch(function (err) { toast(textoErro(err), true); })
    .then(function () { S.enviando = false; tLoad(btn, false); });
}

// =============================================================================
//  QR CODE
// =============================================================================
function abrirQR(destino) {
  T.qrDestino = destino;
  $('qrManual').value = '';
  $('qrResultado').classList.add('hidden');
  mostrar('telaQR');
  iniciarCamera();
}

function iniciarCamera() {
  var msg = $('qrMsg');
  msg.textContent = 'Abrindo a câmera…'; msg.classList.remove('hidden');
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    msg.textContent = 'Este navegador não abre a câmera. Digite o código abaixo.';
    return;
  }
  navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false }).then(function (stream) {
    T.qrStream = stream;
    var v = $('qrVideo');
    v.srcObject = stream;
    return v.play().then(function () {
      msg.classList.add('hidden');
      return prepararLeitor();
    }).then(function () { lerQuadro(); });
  }).catch(function (e) {
    msg.textContent = (e && e.name === 'NotAllowedError')
      ? 'Sem permissão para a câmera. Libere nas configurações do navegador ou digite o código abaixo.'
      : 'Não foi possível abrir a câmera. Digite o código abaixo.';
  });
}

function prepararLeitor() {
  if ('BarcodeDetector' in window) {
    return window.BarcodeDetector.getSupportedFormats().then(function (f) {
      if (f.indexOf('qr_code') >= 0) T.qrDetector = new window.BarcodeDetector({ formats: ['qr_code'] });
      else return carregarJsQR();
    }).catch(carregarJsQR);
  }
  return carregarJsQR();
}

function carregarJsQR() {
  if (window.jsQR) return Promise.resolve();
  return new Promise(function (ok, falha) {
    var s = document.createElement('script');
    s.src = JSQR_URL; s.onload = ok; s.onerror = function () { $('qrMsg').textContent = 'Leitor de QR indisponível. Digite o código abaixo.'; $('qrMsg').classList.remove('hidden'); falha(); };
    document.head.appendChild(s);
  });
}

function lerQuadro() {
  if (!T.qrStream) return;
  var v = $('qrVideo');
  var proximo = function () { T.qrTimer = setTimeout(lerQuadro, 250); };
  if (v.readyState < 2) return proximo();
  if (T.qrDetector) {
    T.qrDetector.detect(v).then(function (r) { if (r && r[0] && r[0].rawValue) tratarQR(r[0].rawValue); else proximo(); }).catch(proximo);
    return;
  }
  if (!window.jsQR) return proximo();
  var c = T.qrCanvas || (T.qrCanvas = document.createElement('canvas'));
  var w = Math.min(v.videoWidth, 640), h = Math.round(v.videoHeight * w / v.videoWidth);
  c.width = w; c.height = h;
  var ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(v, 0, 0, w, h);
  var cod = window.jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' });
  if (cod && cod.data) tratarQR(cod.data); else proximo();
}

function pararCamera() {
  clearTimeout(T.qrTimer); T.qrTimer = null;
  if (T.qrStream) { T.qrStream.getTracks().forEach(function (t) { t.stop(); }); T.qrStream = null; }
  var v = $('qrVideo'); if (v) v.srcObject = null;
}

function tratarQR(texto) {
  texto = String(texto || '').trim();
  if (!texto) return toast('Informe o código da etiqueta.', true);
  pararCamera();
  if (navigator.vibrate) navigator.vibrate(60);
  if (T.qrDestino === 'cadastro') {
    $('ceTermo').value = texto.substring(0, 30).toUpperCase();
    mostrar('telaCadEquip');
    return toast('Código lido: ' + texto.substring(0, 30));
  }
  var res = $('qrResultado');
  res.classList.remove('hidden');
  res.innerHTML = '<p class="muted">Procurando ' + esc(texto.substring(0, 40)) + '…</p>';
  chamar('tempBuscarQR', texto).then(function (r) {
    if (r.opcoes && r.opcoes.length > 1) return escolherDoQR(r, res);
    return mostrarDoQR(r, res);
  }).catch(function (err) {
    res.innerHTML = '<p class="dica erro">' + esc(textoErro(err)) + '</p><button type="button" class="btn btn-claro" id="qrDeNovo">Tentar de novo</button>';
    $('qrDeNovo').addEventListener('click', function () { abrirQR('leitura'); });
  });
}

/** Termômetro de dois eletrodos (geladeira + ambiente): o colaborador escolhe o que vai registrar. */
function escolherDoQR(r, res) {
  res.innerHTML = '<p class="rotulo-campo">Este termômetro mede dois pontos. O que você vai registrar?</p>' +
    r.opcoes.map(function (o, i) {
      return '<button type="button" class="btn btn-claro qr-opcao" data-op="' + i + '"><b>' + esc(o.nome) + '</b><span>' + esc(o.tipo + ' · ' + o.unidade) + '</span></button>';
    }).join('') + '<button type="button" class="btn btn-claro" id="qrDeNovo">Ler outro QR Code</button>';
  res.querySelectorAll('[data-op]').forEach(function (b) {
    b.addEventListener('click', function () {
      var o = r.opcoes[+b.dataset.op];
      res.innerHTML = '<p class="muted">Abrindo ' + esc(o.nome) + '…</p>';
      mostrarDoQR(o, res).catch(function (err) { res.innerHTML = '<p class="dica erro">' + esc(textoErro(err)) + '</p>'; });
    });
  });
  $('qrDeNovo').addEventListener('click', function () { abrirQR('leitura'); });
}

function mostrarDoQR(r, res) {
  if (r.unidade !== tUnidade()) {
    montarUnidadesInicio(); $('tempUnidade').value = r.unidade; guardar('tse_temp_un', r.unidade);
  }
  return chamar('tempPainel', r.unidade).then(function (p) {
    T.painel = p;
    var e = p.equipamentos.filter(function (x) { return x.id === r.id; })[0];
    var turno = proximoTurno(e);
    res.innerHTML = '<div class="card-topo"><div class="icone-box">' + (ICONES[e.tipo] || '') + '</div><div class="card-titulo"><small class="muted">Encontrado</small><b>' + esc(e.nome) + '</b><span>' +
      esc(r.unidade + ' · ' + (turno === 'Reavaliação' ? 'leituras de hoje já feitas' : 'falta a leitura da ' + turno.toLowerCase())) + '</span></div></div>' +
      '<button type="button" class="btn" id="qrIrLeitura">Registrar leitura</button>' +
      '<button type="button" class="btn btn-claro" id="qrDeNovo">Ler outro QR Code</button>';
    $('qrIrLeitura').addEventListener('click', function () { abrirLeitura(e, turno); });
    $('qrDeNovo').addEventListener('click', function () { abrirQR('leitura'); });
  });
}

// =============================================================================
//  MAPA DO MÊS
// =============================================================================
function abrirMes(idEquip) {
  var garantir = T.painel && T.painel.unidade === tUnidade() ? Promise.resolve(T.painel) : chamar('tempPainel', tUnidade());
  mostrar('telaMes');
  $('mesCal').innerHTML = ''; $('mesDetalhe').innerHTML = '<p class="muted">Carregando…</p>';
  garantir.then(function (p) {
    T.painel = p;
    if (!p.equipamentos.length) { $('mesDetalhe').innerHTML = '<p>Nenhum equipamento cadastrado nesta unidade.</p>'; return; }
    var ids = p.equipamentos.map(function (e) { return e.id; });
    T.mesEquip = idEquip || (ids.indexOf(T.mesEquip) >= 0 ? T.mesEquip : ids[0]);
    T.mesAno = null; T.mesMes = null; T.mesSel = null;
    carregarMes();
  }).catch(function (e) { $('mesDetalhe').innerHTML = '<p class="dica erro">' + esc(textoErro(e)) + '</p>'; });
}

function moverMes(d) {
  if (!T.mes) return;
  var m = T.mes.mes + d, a = T.mes.ano;
  if (m < 1) { m = 12; a--; } if (m > 12) { m = 1; a++; }
  T.mesAno = a; T.mesMes = m; T.mesSel = null;
  carregarMes();
}

function carregarMes() {
  $('mesDetalhe').innerHTML = '<p class="muted">Carregando…</p>';
  chamar('tempMes', T.mesEquip, T.mesAno, T.mesMes).then(function (m) { T.mes = m; renderMes(); })
    .catch(function (e) { $('mesDetalhe').innerHTML = '<p class="dica erro">' + esc(textoErro(e)) + '</p>'; });
}

function renderMes() {
  var m = T.mes;
  var sel = $('mesEquip');
  sel.innerHTML = '';
  m.equipamentosUnidade.forEach(function (e) { sel.appendChild(opcao(e.id, e.nome + ' · ' + e.form)); });
  sel.value = m.equipamento.id;
  $('mesTitulo').textContent = m.mesTxt;
  $('mesFeitas').textContent = m.kpis.feitas + '/' + m.kpis.esperadas;
  $('mesFora').textContent = m.kpis.fora;
  $('mesFaixa').textContent = m.kpis.faixaLida;
  $('mesPdf').textContent = 'Gerar PDF do mês no modelo ' + m.equipamento.form;
  var html = '';
  for (var i = 0; i < m.inicioSemana; i++) html += '<span></span>';
  m.dias.forEach(function (d) {
    var nc = d.slots.some(function (s) { return s.estado === 'nc'; }) || d.leituras.some(function (l) { return l.fora; });
    var falta = d.slots.some(function (s) { return s.estado === 'falta'; });
    var cls = d.futuro ? 'dia-futuro' : (d.fechado ? 'dia-fechado' : (nc ? 'dia-nc' : (falta ? 'dia-falta' : 'dia-ok')));
    if (T.mesSel === d.d) cls += ' dia-sel';
    var vals = d.slots.map(function (s) { return '<i class="v-' + s.estado + '">' + esc(s.valTxt) + '</i>'; }).join('');
    html += '<button type="button" class="dia ' + cls + '" data-d="' + d.d + '" aria-label="Dia ' + d.d + '"><b>' + d.d + '</b>' + vals + '</button>';
  });
  $('mesCal').innerHTML = html;
  $('mesCal').querySelectorAll('[data-d]').forEach(function (b) {
    b.addEventListener('click', function () { T.mesSel = +b.dataset.d; renderMes(); });
  });
  renderDetalheDia();
}

function renderDetalheDia() {
  var m = T.mes, box = $('mesDetalhe');
  if (!T.mesSel) { box.innerHTML = '<p class="muted">Toque em um dia para ver as leituras, quem registrou e as ações corretivas.</p>'; return; }
  var d = m.dias[T.mesSel - 1];
  var linhas = d.leituras.map(function (l) {
    return '<div class="det-linha"><span>' + esc(l.turno + ' · ' + l.hora + ' · ' + l.nome) + (l.eventos || l.obs ? '<br><small>' + esc([l.eventos, l.obs].filter(String).join(' · ')) + '</small>' : '') +
      '</span><b class="' + (l.fora ? 'txt-nc' : 'txt-ok') + '">' + esc(l.valTxt) + '</b></div>';
  });
  d.slots.filter(function (s) { return s.estado === 'falta'; }).forEach(function (s) {
    linhas.push('<div class="det-linha"><span>' + esc(s.turno) + '</span><b class="txt-pend">sem registro</b></div>');
  });
  d.acoes.forEach(function (a) {
    linhas.push('<div class="det-linha"><span>Ação corretiva · ' + esc(a.hora) + ' · ' + esc(a.nome) + '<br><small>' + esc(a.acao) + '</small></span><b class="txt-escuro">' + esc(a.status) + '</b></div>');
  });
  if (!linhas.length) linhas.push('<p class="muted">' + (d.futuro ? 'Dia futuro.' : (d.fechado ? 'Unidade fechada ou feriado.' : 'Sem leituras.')) + '</p>');
  box.innerHTML = '<b>' + d.d + ' de ' + esc(m.mesTxt.split(' ')[0].toLowerCase()) + '</b>' + linhas.join('');
}

function baixarPdf() {
  if (!T.mes) return;
  var btn = $('mesPdf');
  tLoad(btn, true, 'Gerando PDF…');
  chamar('tempPdfMes', T.mes.equipamento.id, T.mes.ano, T.mes.mes).then(function (r) {
    var bin = atob(r.base64), bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    var url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
    var a = document.createElement('a');
    a.href = url; a.download = r.nome; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 30000);
    toast('PDF gerado: ' + r.nome);
  }).catch(function (e) { toast(textoErro(e), true); })
    .then(function () { tLoad(btn, false); });
}

// =============================================================================
//  CADASTRO DE EQUIPAMENTO
// =============================================================================
function abrirCadEquip() {
  if (!ehAdmin()) return toast('Somente administradores podem cadastrar equipamentos.', true);
  var garantir = T.painel && T.painel.tipos ? Promise.resolve(T.painel) : chamar('tempPainel', tUnidade());
  garantir.then(function (p) {
    T.painel = T.painel || p;
    var sel = $('ceUnidade');
    sel.innerHTML = '';
    S.dados.unidadesTodas.forEach(function (u) { sel.appendChild(opcao(u, u)); });
    sel.value = tUnidade();
    ['ceIdent', 'ceSetor', 'cePatr', 'ceTermo'].forEach(function (id) { $(id).value = ''; });
    T.tipoCad = 'Refrigerador'; T.leiturasCad = null;
    aplicarTipoCad();
    mostrar('telaCadEquip');
  }).catch(function (e) { toast(textoErro(e), true); });
}

function tipoAtualCad() { return T.painel.tipos.filter(function (t) { return t.tipo === T.tipoCad; })[0]; }

function aplicarTipoCad() {
  var t = tipoAtualCad();
  $('ceMin').value = t.min === null ? '' : tFmt(t.min);
  $('ceMax').value = tFmt(t.max);
  $('ceIdent').placeholder = 'Ex.: ' + t.tipo + ' Coleta 01';
  T.camposCad = t.campos.slice();
  $('ceUmidMin').value = t.umidade ? tFmt(t.umidade.min) : '';
  $('ceUmidMax').value = t.umidade ? tFmt(t.umidade.max) : '';
  renderCadEquip();
}

function renderCadEquip() {
  var t = tipoAtualCad();
  $('ceTipos').innerHTML = T.painel.tipos.map(function (x) {
    return '<button type="button" class="tipo-card" aria-pressed="' + (x.tipo === T.tipoCad) + '" data-tipo="' + esc(x.tipo) + '"><b>' + esc(x.tipo) + '</b><span>' + esc(x.form + ' · ' + x.faixaTxt) + '</span></button>';
  }).join('');
  $('ceTipos').querySelectorAll('[data-tipo]').forEach(function (b) {
    b.addEventListener('click', function () { T.tipoCad = b.dataset.tipo; T.leiturasCad = null; aplicarTipoCad(); });
  });
  $('ceForm').textContent = 'padrão do ' + t.form;
  $('ceBlocoUmid').classList.toggle('hidden', !t.umidade);
  $('ceTermoDica').classList.toggle('hidden', ['Refrigerador', 'Ambiente'].indexOf(t.tipo) < 0);
  var n = T.leiturasCad || t.leituras;
  $('ceUma').setAttribute('aria-pressed', n === 1 ? 'true' : 'false');
  $('ceDuas').setAttribute('aria-pressed', n === 2 ? 'true' : 'false');
  var nomes = { Atual: 'Atual', Min: 'Mín.', Max: 'Máx.' };
  $('ceCampos').innerHTML = ['Atual', 'Min', 'Max'].map(function (c) {
    var on = T.camposCad.indexOf(c) >= 0;
    return '<button type="button" class="chip chip-btn chip-campo" aria-pressed="' + on + '" data-campo="' + c + '">' + (on ? '✓ ' : '') + nomes[c] + '</button>';
  }).join('');
  $('ceCampos').querySelectorAll('[data-campo]').forEach(function (b) {
    b.addEventListener('click', function () {
      var c = b.dataset.campo, i = T.camposCad.indexOf(c);
      if (i >= 0) {
        if (T.camposCad.length === 1) return toast('Deixe ao menos um campo marcado.', true);
        T.camposCad.splice(i, 1);
      } else T.camposCad.push(c);
      renderCadEquip();
    });
  });
}

function enviarCadEquip() {
  var t = tipoAtualCad();
  var n = T.leiturasCad || t.leituras;
  var p = { matricula: S.user && S.user.matricula, tipo: T.tipoCad, identificacao: $('ceIdent').value.trim(), unidade: $('ceUnidade').value,
    setor: $('ceSetor').value.trim(), patrimonio: $('cePatr').value.trim(), termometro: $('ceTermo').value.trim(),
    min: $('ceMin').value.trim(), max: $('ceMax').value.trim(), leituras: n, campos: T.camposCad.slice(),
    umidMin: $('ceUmidMin').value.trim(), umidMax: $('ceUmidMax').value.trim() };
  if (p.identificacao.length < 3) { $('ceIdent').focus(); return toast('Informe a identificação do equipamento.', true); }
  if (tNum(p.max) === null) return toast('Informe a temperatura máxima permitida.', true);
  if (S.enviando) return;
  var btn = $('ceEnviar');
  S.enviando = true; tLoad(btn, true, 'Cadastrando…');
  chamar('tempCadastrarEquip', p).then(function (r) {
    toast('Equipamento cadastrado: ' + p.identificacao);
    if (r.unidade !== tUnidade()) { $('tempUnidade').value = r.unidade; guardar('tse_temp_un', r.unidade); }
    abrirTemp();
  }).catch(function (e) { toast(textoErro(e), true); })
    .then(function () { S.enviando = false; tLoad(btn, false); });
}

// =============================================================================
//  HORÁRIO DE FUNCIONAMENTO
// =============================================================================
function abrirHorarios() {
  if (!ehAdmin()) return toast('Somente administradores podem alterar o horário de funcionamento.', true);
  var un = tUnidade();
  $('hoUnidade').textContent = un + ' · define quando cobrar leitura';
  $('hoDias').innerHTML = '<p class="muted">Carregando…</p>';
  mostrar('telaHorarios');
  chamar('tempHorarios', un).then(function (h) { T.horarios = h; renderHorarios(); })
    .catch(function (e) { $('hoDias').innerHTML = '<p class="dica erro">' + esc(textoErro(e)) + '</p>'; });
}

function renderHorarios() {
  var h = T.horarios;
  $('hoJanelas').innerHTML = h.janelas.map(function (j) {
    return '<div><span class="muted">Janela da ' + esc(j.turno.toLowerCase()) + '</span><b class="janela">' + esc(j.txt) + '</b></div>';
  }).join('');
  $('hoDias').innerHTML = ORDEM_DIAS.map(function (k) {
    var d = h.dias[k] || [0, 0];
    var b = function (i, rot) {
      return '<button type="button" class="ho-btn" aria-pressed="' + (d[i] ? 'true' : 'false') + '" aria-label="' + NOMES_DIAS[k] + ', ' + rot + '" data-dia="' + k + '" data-i="' + i + '">' + (d[i] ? 'Aberto' : 'Fechado') + '</button>';
    };
    return '<div class="ho-linha"><span>' + NOMES_DIAS[k] + '</span>' + b(0, 'manhã') + b(1, 'tarde') + '</div>';
  }).join('');
  $('hoDias').querySelectorAll('[data-dia]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var d = T.horarios.dias[btn.dataset.dia] = (T.horarios.dias[btn.dataset.dia] || [0, 0]).slice();
      d[+btn.dataset.i] = d[+btn.dataset.i] ? 0 : 1;
      renderHorarios();
    });
  });
  $('hoFeriados').setAttribute('aria-pressed', h.naoCobrarFeriados ? 'true' : 'false');
}

function salvarHorarios() {
  if (S.enviando) return;
  var btn = $('hoSalvar');
  S.enviando = true; tLoad(btn, true, 'Salvando…');
  chamar('tempSalvarHorarios', { matricula: S.user && S.user.matricula, unidade: T.horarios.unidade, dias: T.horarios.dias,
    naoCobrarFeriados: T.horarios.naoCobrarFeriados }).then(function () {
    toast('Horário salvo.');
    abrirInicio();
  }).catch(function (e) { toast(textoErro(e), true); })
    .then(function () { S.enviando = false; tLoad(btn, false); });
}
