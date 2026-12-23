/*
  Registros do Laboratório — PWA | temp.js
  Versão: 1.8 | Dezembro 2026
  + Início igual ao protótipo: saudação com data e hora no topo, unidade trocada
    pelo topo, checklist com barra de progresso, glicosímetro com a situação da
    semana (testados e pendentes) e pendências com o horário limite da janela
  Versão: 1.7 | Dezembro 2026
  + Cadastro: Frigobar e Centrífuga; instrumento calibrado com datas de preventiva
    e calibração (código já cadastrado mostra as datas e quem mais usa; admin renova
    as datas, com ou sem cadastrar outro ponto)
  + Leitura: aviso de calibração vencendo ou vencida e de instrumento trocado;
    banho-maria pede "Nível da água adequado"
  + Início: cartão do checklist de fechamento; Mapa do mês passa para mapa.js
  + Corrige erro ao esconder o app (chamada que sobrou da câmera do QR)
  Versão: 1.6 | Dezembro 2026
  + Leitura de QR Code retirada: equipamentos são escolhidos na lista da unidade
  Versão: 1.5 | Dezembro 2026
  + QR da etiqueta guardado à parte do código impresso; QR desconhecido:
    o admin vincula a um equipamento, os demais digitam o código impresso
  + Câmera em resolução maior e leitura do centro da imagem (etiquetas pequenas)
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
  painel: null, equip: null, turno: null, eventos: {}, acao: null, provFeitas: {}, persistiu: null, lembrete: 30, nivel: false,
  tipoCad: 'Refrigerador', leiturasCad: null, camposCad: [], conteudoCad: {}, instrCad: null, renovar: false, horarios: null
};
var NOMES_DIAS = { seg: 'Segunda', ter: 'Terça', qua: 'Quarta', qui: 'Quinta', sex: 'Sexta', sab: 'Sábado', dom: 'Domingo' };
var ORDEM_DIAS = ['seg', 'ter', 'qua', 'qui', 'sex', 'sab', 'dom'];
var ICONES = {
  'Refrigerador': '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#004B52" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="5" y="2" width="14" height="20" rx="2"/><path d="M5 10h14M9 5v2M9 13v3"/></svg>',
  'Congelador': '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#2E7D8A" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 2v20M4 7l16 10M20 7 4 17M9 3l3 3 3-3M9 21l3-3 3 3"/></svg>',
  'Banho-maria': '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#B5542A" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3 11h18v6a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z"/><path d="M8 7c0-1.5 1-1.5 1-3M12 7c0-1.5 1-1.5 1-3M16 7c0-1.5 1-1.5 1-3"/></svg>',
  'Frigobar': '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#004B52" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="5" y="6" width="14" height="15" rx="2"/><path d="M5 11h14M9 8v1M9 14v2"/></svg>',
  'Centrífuga': '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#004B52" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2"/><path d="M12 4v4M12 16v4M4 12h4M16 12h4"/></svg>',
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
  $('cardCk').addEventListener('click', function () { abrirCk(); });
  $('btnInicioMes').addEventListener('click', function () { abrirMapa('temp'); });
  $('btnInicioCadEquip').addEventListener('click', abrirCadEquip);
  $('btnInicioHorarios').addEventListener('click', abrirHorarios);
  $('btnTempMes').addEventListener('click', function () { abrirMapa('temp'); });

  ['leAtual', 'leMin', 'leMax', 'leUmid'].forEach(function (id) { $(id).addEventListener('input', atualizarLeitura); });
  $('leMenos').addEventListener('click', function () { passoAtual(-0.1); });
  $('leMais').addEventListener('click', function () { passoAtual(0.1); });
  $('leEnviar').addEventListener('click', enviarLeitura);
  $('leNivel').addEventListener('click', function () { T.nivel = !T.nivel; renderNivel(); });

  $('acSim').addEventListener('click', function () { T.persistiu = true; renderAcaoOpcoes(); });
  $('acNao').addEventListener('click', function () { T.persistiu = false; renderAcaoOpcoes(); });
  $('acEnviar').addEventListener('click', enviarAcao);


  $('ceUma').addEventListener('click', function () { T.leiturasCad = 1; renderCadEquip(); });
  $('ceDuas').addEventListener('click', function () { T.leiturasCad = 2; renderCadEquip(); });
  $('ceEnviar').addEventListener('click', enviarCadEquip);
  $('ceTermo').addEventListener('change', consultarInstrumento);
  $('ceTermo').addEventListener('input', function () { if (T.instrCad) { T.instrCad = null; T.renovar = false; renderInstrCad(); } });

  $('hoFeriados').addEventListener('click', function () { T.horarios.naoCobrarFeriados = !T.horarios.naoCobrarFeriados; renderHorarios(); });
  $('hoSalvar').addEventListener('click', salvarHorarios);

});


// =============================================================================
//  INÍCIO
// =============================================================================
function ehAdmin() { return !!(S.user && S.user.perfil === 'admin'); }

function abrirInicio() {
  var agora = new Date(), h = agora.getHours();
  var DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
  var MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  $('saudacao').textContent = (h < 12 ? 'Bom dia' : (h < 18 ? 'Boa tarde' : 'Boa noite')) + (S.user ? ', ' + S.user.nome.split(' ').slice(0, 2).join(' ') : '');
  $('saudacaoData').textContent = DIAS[agora.getDay()] + ', ' + agora.getDate() + ' de ' + MESES[agora.getMonth()] + ' · ' +
    String(h).padStart(2, '0') + ':' + String(agora.getMinutes()).padStart(2, '0');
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
    if (r.pendentes) {
      var lim = '';
      p.equipamentos.some(function (e) { return e.slots.some(function (s) { var m = /até (\d+h)/.exec(s.rot); if (s.estado === 'pendente' && m) { lim = m[1]; return true; } return false; }); });
      chips.push('<span class="chip chip-pend">' + r.pendentes + (lim ? ' até as ' + lim : ' pendente' + (r.pendentes > 1 ? 's' : '')) + '</span>');
    }
    if (r.total && !r.fora && !r.atrasadas && !r.pendentes) chips.push('<span class="chip chip-ok">Tudo registrado</span>');
    $('inicioTempChips').innerHTML = chips.join('');
  }).catch(function (e) { $('inicioTempSub').textContent = textoErro(e); });

  $('inicioCkChips').innerHTML = '';
  $('inicioCkSub').textContent = 'FOR.0008 · fim do dia';
  $('inicioCkProg').textContent = '—'; $('inicioCkPct').textContent = ''; $('inicioCkBarra').style.width = '0%';
  chamar('ckDia', un).then(function (c) {
    if (tUnidade() !== un) return;
    var feitos = c.feito ? c.feito.total : 0, total = c.feito ? c.feito.total : c.total;
    var pct = total ? Math.round(feitos / total * 100) : 0;
    $('inicioCkProg').textContent = feitos + ' de ' + total + ' itens respondidos';
    $('inicioCkPct').textContent = pct + '%';
    $('inicioCkBarra').style.width = pct + '%';
    var chips = [];
    if (c.feito) {
      var nao = c.feito.total - c.feito.sim;
      if (nao) chips.push('<span class="chip chip-nc">' + nao + (nao > 1 ? ' itens “Não”' : ' item “Não”') + '</span>');
      chips.push('<span class="chip chip-ok">Feito às ' + esc(c.feito.hora) + '</span>');
    } else if (!c.abertoHoje) chips.push('<span class="chip">Unidade fechada hoje</span>');
    else chips.push('<span class="chip chip-pend">fazer antes de fechar</span>');
    $('inicioCkChips').innerHTML = chips.join('');
  }).catch(function () {});

  var temGlic = S.dados && S.dados.unidades.indexOf(un) >= 0;
  $('inicioGlicChips').innerHTML = '';
  $('inicioGlicSub').textContent = temGlic ? 'FOR.0451 · teste semanal' : 'FOR.0451 · esta unidade não faz o teste semanal';
  if (temGlic) {
    Promise.all([chamar('historicoMes', un), chamar('glicMes', un)]).then(function (r) {
      if (tUnidade() !== un) return;
      var h = r[0], g = r[1];
      var MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
      $('inicioGlicSub').textContent = 'FOR.0451 · semana ' + h.semanaAtual + ' de ' + MESES[new Date().getMonth()];
      var testados = {};
      h.sessoes.filter(function (x) { return x.semana === h.semanaAtual; }).forEach(function (x) { testados[x.glicosimetro] = true; });
      var esperados = g.glicosimetros.map(function (x) { return x.codigo; });
      Object.keys(testados).forEach(function (k) { if (esperados.indexOf(k) < 0) esperados.push(k); });
      var pend = esperados.filter(function (k) { return !testados[k]; });
      var feitos = esperados.length - pend.length;
      var chips = [];
      if (esperados.length) chips.push('<span class="chip ' + (pend.length ? 'chip-ok' : 'chip-ok') + '">' + feitos + ' de ' + esperados.length + ' testado' + (esperados.length > 1 ? 's' : '') + '</span>');
      else chips.push('<span class="chip chip-pend">Nenhum teste nesta semana</span>');
      pend.slice(0, 3).forEach(function (k) { chips.push('<span class="chip chip-pend">' + esc(k) + ' pendente</span>'); });
      if (pend.length > 3) chips.push('<span class="chip chip-pend">+' + (pend.length - 3) + ' pendentes</span>');
      $('inicioGlicChips').innerHTML = chips.join('');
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
    var ins = e.instrumento || {};
    if (ins.substituto) badges += '<span class="chip chip-nc">Instrumento trocado: ' + esc(ins.substituto) + '</span>';
    else if (ins.estado === 'vencido') badges += '<span class="chip chip-nc">Calibração/preventiva vencida</span>';
    else if (ins.estado === 'aviso') badges += '<span class="chip chip-pend">' + esc(ins.msg) + '</span>';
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
  $('leSub').textContent = [e.setor, e.termometro ? (e.nivelAgua ? 'etiqueta ' : 'termômetro ') + e.termometro : ''].filter(String).join(' · ');
  $('leTurno').textContent = turno;
  $('leResp').textContent = S.user ? S.user.nome : '';
  ['leAtual', 'leMin', 'leMax', 'leUmid', 'leObs'].forEach(function (id) { $(id).value = ''; });
  $('leBlocoUmid').classList.toggle('hidden', !e.umidade);
  var ins = e.instrumento || {};
  var avisa = ins.substituto || ins.estado === 'vencido' || ins.estado === 'aviso' || ins.estado === 'sem';
  $('leInstr').classList.toggle('hidden', !avisa);
  $('leInstr').className = 'aviso-instr' + (avisa ? '' : ' hidden') + (ins.substituto || ins.estado === 'vencido' ? ' aviso-nc' : '');
  $('leInstr').textContent = avisa ? ins.msg : '';
  T.nivel = false;
  $('leNivel').classList.toggle('hidden', !e.nivelAgua);
  renderNivel();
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

function renderNivel() {
  var e = T.equip; if (!e) return;
  $('leNivel').setAttribute('aria-pressed', T.nivel ? 'true' : 'false');
  $('leNivelDica').classList.toggle('hidden', !e.nivelAgua || T.nivel);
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
  if (e.nivelAgua) {
    if (!T.nivel) return toast('Confira o nível da água e marque "Nível da água adequado".', true);
    p.nivelAgua = true;
  }
  if (S.enviando) return;
  S.enviando = true; tLoad(btn, true, 'Registrando…');
  chamar('tempRegistrarLeitura', p).then(function (r) {
    if (r.turno !== T.turno && r.turno === 'Reavaliação') toast('Este turno já tinha leitura: registrada como reavaliação.');
    if (r.fora) {
      abrirAcao({ idLeitura: r.id, equipamento: r.equipamento, valTxt: r.valTxt, faixaTxt: r.faixaTxt, providencias: r.providencias, form: r.form });
    } else {
      toast('Leitura registrada: ' + r.valTxt + (r.avisoInstrumento ? ' · ' + r.avisoInstrumento : ''), !!r.avisoInstrumento);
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
    ['ceIdent', 'ceSetor', 'cePatr', 'ceTermo', 'cePrev', 'ceCalib'].forEach(function (id) { $(id).value = ''; });
    T.tipoCad = 'Refrigerador'; T.leiturasCad = null; T.instrCad = null; T.renovar = false; T.conteudoCad = {};
    aplicarTipoCad();
    mostrar('telaCadEquip');
  }).catch(function (e) { toast(textoErro(e), true); });
}

function tipoAtualCad() { return T.painel.tipos.filter(function (t) { return t.tipo === T.tipoCad; })[0]; }

function aplicarTipoCad() {
  var t = tipoAtualCad();
  $('ceMin').value = t.min === null ? '' : tFmt(t.min);
  $('ceMax').value = t.max === null ? '' : tFmt(t.max);
  $('ceIdent').placeholder = 'Ex.: ' + ({ 'Ambiente': 'Sala de coleta', 'Centrífuga': 'Centrífuga 01', 'Frigobar': 'Frigobar de meios de cultura' }[t.tipo] || t.tipo + ' Coleta 01');
  T.camposCad = t.campos.slice();
  T.conteudoCad = {};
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
  $('ceBlocoFaixa').classList.toggle('hidden', !!t.semLeitura);
  $('ceCampoPatr').classList.toggle('hidden', t.tipo === 'Ambiente');
  $('cePatrDica').textContent = t.tipo === 'Refrigerador' || t.tipo === 'Congelador' ? 'Refrigerador e congelador da mesma geladeira usam o mesmo patrimônio.' : '';
  $('ceBlocoConteudo').classList.toggle('hidden', !t.conteudos);
  $('ceConteudo').innerHTML = (t.conteudos || []).map(function (c) {
    return '<button type="button" class="chip chip-btn chip-opcao" aria-pressed="' + (!!T.conteudoCad[c]) + '" data-cont="' + esc(c) + '">' + esc(c) + '</button>';
  }).join('');
  $('ceConteudo').querySelectorAll('[data-cont]').forEach(function (b) {
    b.addEventListener('click', function () { T.conteudoCad[b.dataset.cont] = !T.conteudoCad[b.dataset.cont]; renderCadEquip(); });
  });
  $('ceBlocoUmid').classList.toggle('hidden', !t.umidade);
  $('ceTermoRotulo').textContent = t.instrumentoProprio ? 'Etiqueta de calibração do equipamento' : 'Termômetro (etiqueta)';
  $('ceTermo').placeholder = t.instrumentoProprio ? (t.tipo === 'Centrífuga' ? 'Ex.: CENT0045' : 'Ex.: ESCL0083') : 'Ex.: CEDI0027';
  $('ceInstrDica').textContent = t.instrumentoProprio
    ? (t.tipo === 'Banho-maria' ? 'Sensor acoplado: o próprio banho-maria é o instrumento. As datas ficam nele.' : 'O próprio equipamento é o instrumento: as datas de preventiva e calibração ficam nele.')
    : 'As datas ficam no termômetro, não no ponto de leitura. Um termômetro pode medir mais de um ponto (dois eletrodos: geladeira e ambiente).';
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
  $('ceEnviar').textContent = 'Cadastrar ' + t.tipo.toLowerCase();
  renderInstrCad();
}

/** Ao sair do campo do código: mostra as datas do instrumento já cadastrado. */
function consultarInstrumento() {
  var cod = $('ceTermo').value.trim();
  if (!cod) { T.instrCad = null; renderInstrCad(); return; }
  chamar('tempInstrumento', cod).then(function (i) {
    if ($('ceTermo').value.trim() !== cod) return;
    T.instrCad = i; T.renovar = false; renderInstrCad();
  }).catch(function () { T.instrCad = null; renderInstrCad(); });
}

function renderInstrCad() {
  var i = T.instrCad, box = $('ceInstrInfo');
  var existe = !!(i && i.existe);
  box.classList.toggle('hidden', !existe);
  $('ceDatas').classList.toggle('hidden', existe && !T.renovar);
  if (!existe) return;
  box.innerHTML = '<b>' + esc(i.tipo) + ' já cadastrado</b>' + (i.usos.length ? ' · usado em: ' + esc(i.usos.join('; ')) : '') +
    '<br>Preventiva até <b>' + esc(i.preventivaTxt) + '</b> · Calibração válida até <b>' + esc(i.calibracaoTxt) + '</b>' +
    '<div class="muted" style="margin-top:4px">' + esc(i.estado === 'ok' ? 'As datas ficam no instrumento e valem para todos os pontos que ele mede.' : i.msg) + '</div>' +
    (T.renovar ? '<div class="muted" style="margin-top:6px">Preencha as novas datas abaixo. Para só renovar, sem cadastrar outro ponto, use o botão a seguir.</div>' +
      '<button type="button" class="btn btn-claro" id="ceSoDatas" style="margin-top:8px">Salvar só as datas</button>'
      : '<button type="button" class="link-novo" id="ceRenovar">Renovar datas (nova etiqueta)</button>');
  var b = $('ceRenovar');
  if (b) b.addEventListener('click', function () { T.renovar = true; $('cePrev').value = ''; $('ceCalib').value = ''; renderInstrCad(); });
  var sd = $('ceSoDatas');
  if (sd) sd.addEventListener('click', salvarSoDatas);
}

/** Renova as datas do instrumento sem cadastrar outro ponto de leitura. */
function salvarSoDatas() {
  var prev = $('cePrev').value.trim(), calib = $('ceCalib').value.trim();
  if (!prev || !calib) return toast('Informe as datas de preventiva e calibração (mm/aaaa).', true);
  if (S.enviando) return;
  var btn = $('ceSoDatas');
  S.enviando = true; tLoad(btn, true, 'Salvando…');
  chamar('tempAtualizarInstrumento', { matricula: S.user && S.user.matricula, codigo: $('ceTermo').value.trim(), preventiva: prev, calibracao: calib })
    .then(function (i) { T.instrCad = i; T.renovar = false; T.painel = null; renderInstrCad(); toast('Datas renovadas: ' + i.codigo + '.'); })
    .catch(function (e) { toast(textoErro(e), true); })
    .then(function () { S.enviando = false; tLoad(btn, false); });
}

function enviarCadEquip() {
  var t = tipoAtualCad();
  var n = T.leiturasCad || t.leituras;
  var p = { matricula: S.user && S.user.matricula, tipo: T.tipoCad, identificacao: $('ceIdent').value.trim(), unidade: $('ceUnidade').value,
    setor: $('ceSetor').value.trim(), patrimonio: $('cePatr').value.trim(), termometro: $('ceTermo').value.trim(),
    min: $('ceMin').value.trim(), max: $('ceMax').value.trim(), leituras: n, campos: T.camposCad.slice(),
    umidMin: $('ceUmidMin').value.trim(), umidMax: $('ceUmidMax').value.trim(),
    conteudo: Object.keys(T.conteudoCad).filter(function (k) { return T.conteudoCad[k]; }),
    preventiva: $('cePrev').value.trim(), calibracao: $('ceCalib').value.trim() };
  if (p.identificacao.length < 3) { $('ceIdent').focus(); return toast('Informe a identificação do equipamento.', true); }
  if (!t.semLeitura && tNum(p.max) === null) return toast('Informe a temperatura máxima permitida.', true);
  if (t.conteudos && !p.conteudo.length) return toast('Marque o que o ' + t.tipo.toLowerCase() + ' armazena.', true);
  if (!p.termometro) { $('ceTermo').focus(); return toast(t.instrumentoProprio ? 'Informe a etiqueta de calibração.' : 'Informe o código do termômetro.', true); }
  var existe = T.instrCad && T.instrCad.existe;
  if ((!existe || T.renovar) && (!p.preventiva || !p.calibracao)) return toast('Informe as datas de preventiva e calibração (mm/aaaa).', true);
  if (S.enviando) return;
  var btn = $('ceEnviar');
  S.enviando = true; tLoad(btn, true, 'Cadastrando…');
  var renovar = existe && T.renovar
    ? chamar('tempAtualizarInstrumento', { matricula: p.matricula, codigo: p.termometro, preventiva: p.preventiva, calibracao: p.calibracao })
    : Promise.resolve();
  renovar.then(function () { return chamar('tempCadastrarEquip', p); }).then(function (r) {
    toast('Cadastrado: ' + p.identificacao);
    if (r.unidade !== tUnidade()) { $('tempUnidade').value = r.unidade; guardar('tse_temp_un', r.unidade); }
    if (r.semLeitura) abrirInicio(); else abrirTemp();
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
