/*
  Registros do Laboratório — PWA | mapa.js
  Versão: 1.0 | Dezembro 2026
  + Mapa do mês único com três abas: Temperatura, Checklist e Glicosímetro
  + Temperatura e Glicosímetro com seletor que mostra o status de cada
    equipamento e abre no primeiro com problema
  + Faixa de resumo igual nas três abas (tocar no número filtra) e legenda comum:
    Conforme, Não conforme, Atrasado, Pendente, Fechado
  + Toque no dia (ou na semana) mostra o detalhe; pendente no prazo leva ao registro
  + PDF do mês no modelo de cada formulário
  Usa as funções de app.js e temp.js: $, esc, chamar, toast, mostrar, S, textoErro, tUnidade, tLoad.
*/
var M = { aba: 'temp', origem: 'inicio', ano: null, mes: null, filtro: '', aberto: false, sel: null,
  tempSel: null, glicSel: null, dados: null, carregando: 0 };
var MESES_TXT = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

document.addEventListener('DOMContentLoaded', function () {
  document.querySelectorAll('[data-mapa]').forEach(function (b) {
    b.addEventListener('click', function () { trocarAbaMapa(b.dataset.mapa); });
  });
  $('mesAnt').addEventListener('click', function () { moverMapa(-1); });
  $('mesProx').addEventListener('click', function () { moverMapa(1); });
  $('mesPdf').addEventListener('click', baixarPdfMapa);
  $('mesSeletor').addEventListener('click', function () { M.aberto = !M.aberto; renderSeletor(); });
  $('mesVoltar').addEventListener('click', function () {
    if (M.origem === 'temp') abrirTemp(); else if (M.origem === 'ck') abrirCk(); else abrirInicio();
  });
});

/** Abre o mapa numa aba ('temp', 'ck' ou 'glic'). idEquip opcional para a temperatura. */
function abrirMapa(aba, idEquip) {
  var telaAtual = document.querySelector('[data-tela]:not(.hidden)');
  M.origem = telaAtual && telaAtual.id === 'telaTemp' ? 'temp' : (telaAtual && telaAtual.id === 'telaCk' ? 'ck' : 'inicio');
  M.aba = aba || 'temp';
  M.ano = null; M.mes = null; M.filtro = ''; M.sel = null; M.aberto = false;
  if (M.unidade !== tUnidade()) { M.tempSel = null; M.glicSel = null; M.unidade = tUnidade(); }
  if (idEquip) M.tempSel = idEquip;
  mostrar('telaMes');
  carregarMapa();
}

function trocarAbaMapa(aba) {
  if (aba === M.aba) return;
  M.aba = aba; M.filtro = ''; M.sel = null; M.aberto = false;
  carregarMapa();
}

function moverMapa(d) {
  if (!M.dados) return;
  var m = M.dados.mes + d, a = M.dados.ano;
  if (m < 1) { m = 12; a--; } if (m > 12) { m = 1; a++; }
  M.ano = a; M.mes = m; M.sel = null; M.filtro = '';
  carregarMapa();
}

function carregarMapa() {
  var un = tUnidade(), aba = M.aba, n = ++M.carregando;
  document.querySelectorAll('[data-mapa]').forEach(function (b) {
    b.classList.toggle('ativa', b.dataset.mapa === aba);
    b.setAttribute('aria-selected', b.dataset.mapa === aba ? 'true' : 'false');
  });
  $('mesSub').textContent = un + ' · substitui a folha mensal';
  $('mesDetalhe').innerHTML = '<p class="muted">Carregando…</p>';
  $('mesCal').innerHTML = ''; $('mesSemanas').innerHTML = ''; $('mesKpis').innerHTML = '';
  $('mesSeletorBox').classList.toggle('hidden', aba === 'ck');
  var p;
  if (aba === 'temp') p = carregarTemp(un);
  else if (aba === 'ck') p = chamar('ckMes', un, M.ano, M.mes);
  else p = chamar('glicMes', un, M.ano, M.mes, M.glicSel);
  p.then(function (d) {
    if (n !== M.carregando) return;
    M.dados = d;
    if (aba === 'glic' && d) M.glicSel = d.sel || null;
    renderMapa();
  }).catch(function (e) {
    if (n !== M.carregando) return;
    M.dados = null;
    $('mesDetalhe').innerHTML = '<p class="dica erro">' + esc(textoErro(e)) + '</p>';
  });
}

/** Temperatura: escolhe o equipamento (o salvo, ou o primeiro com problema). */
function carregarTemp(un) {
  var garantir = T.painel && T.painel.unidade === un ? Promise.resolve(T.painel) : chamar('tempPainel', un);
  return garantir.then(function (p) {
    T.painel = p;
    var ids = p.equipamentos.map(function (e) { return e.id; });
    if (!ids.length) return { vazio: true };
    var escolhido = ids.indexOf(M.tempSel) >= 0;
    return chamar('tempMes', escolhido ? M.tempSel : ids[0], M.ano, M.mes).then(function (m) {
      if (escolhido) return m;
      var prob = m.equipamentosUnidade.filter(function (x) { return x.fora || x.atrasadas; })[0];
      M.tempSel = prob ? prob.id : m.equipamento.id;
      return M.tempSel === m.equipamento.id ? m : chamar('tempMes', M.tempSel, M.ano, M.mes);
    });
  });
}

// =============================================================================
//  DESENHO
// =============================================================================
function statusEquip(x, nomeNc) {
  if (!x.fora && !x.atrasadas && !x.nc) return { txt: 'Em dia · ' + x.feitas + ' de ' + x.esperadas, cls: 'txt-ok', ponto: 'p-ok', prob: false };
  var partes = [];
  if (x.atrasadas) partes.push(x.atrasadas + (x.atrasadas > 1 ? ' atrasadas' : ' atrasada'));
  var nc = x.fora || x.nc;
  if (nc) partes.push(nc + ' ' + nomeNc);
  return { txt: partes.join(' · '), cls: nc ? 'txt-nc' : 'txt-pend', ponto: nc ? 'p-nc' : 'p-atraso', prob: true };
}

function renderSeletor() {
  var box = $('mesOpcoes'), d = M.dados;
  if (M.aba === 'ck' || !d || d.vazio || d.naoFaz) { $('mesSeletorBox').classList.add('hidden'); return; }
  $('mesSeletorBox').classList.remove('hidden');
  var lista, atual, rot;
  if (M.aba === 'temp') {
    rot = 'Equipamento';
    lista = d.equipamentosUnidade.map(function (x) { return { id: x.id, nome: x.nome, sub: x.form, st: statusEquip(x, 'fora da faixa') }; });
    atual = d.equipamento.id;
  } else {
    rot = 'Glicosímetro';
    lista = d.glicosimetros.map(function (x) { return { id: x.codigo, nome: x.codigo, sub: 'FOR.0451', st: statusEquip(x, x.nc > 1 ? 'não conformes' : 'não conforme') }; });
    atual = d.sel;
  }
  $('mesSelRotulo').textContent = rot;
  var a = lista.filter(function (x) { return x.id === atual; })[0];
  var b = $('mesSeletor');
  b.setAttribute('aria-expanded', M.aberto ? 'true' : 'false');
  b.classList.toggle('seletor-prob', !!(a && a.st.prob));
  b.innerHTML = a ? '<i class="ponto ' + a.st.ponto + '"></i><span><b>' + esc(a.nome) + '</b><small class="' + a.st.cls + '">' + esc(a.sub + ' · ' + a.st.txt) + '</small></span><i class="seta-baixo">▾</i>'
    : '<span>Nenhum aparelho com teste nesta unidade</span>';
  box.classList.toggle('hidden', !M.aberto);
  box.innerHTML = lista.map(function (x) {
    return '<button type="button" class="seletor-op' + (x.id === atual ? ' atual' : '') + '" data-op="' + esc(x.id) + '"><i class="ponto ' + x.st.ponto + '"></i><span><b>' + esc(x.nome) + '</b><small class="' + x.st.cls + '">' + esc(x.st.txt) + '</small></span></button>';
  }).join('');
  box.querySelectorAll('[data-op]').forEach(function (o) {
    o.addEventListener('click', function () {
      if (M.aba === 'temp') M.tempSel = o.dataset.op; else M.glicSel = o.dataset.op;
      M.aberto = false; M.sel = null; M.filtro = '';
      carregarMapa();
    });
  });
}

function renderKpis(itens) {
  $('mesKpis').innerHTML = itens.map(function (k) {
    var on = k.f && M.filtro === k.f;
    return '<button type="button" class="kpi' + (on ? ' kpi-on' : '') + '"' + (k.f ? ' data-f="' + k.f + '" aria-pressed="' + on + '"' : ' disabled') + '>' +
      '<b class="' + (k.cls || '') + '">' + esc(k.v) + '</b><span>' + esc(k.r) + '</span></button>';
  }).join('');
  $('mesKpis').querySelectorAll('[data-f]').forEach(function (b) {
    b.addEventListener('click', function () { M.filtro = M.filtro === b.dataset.f ? '' : b.dataset.f; renderMapa(); });
  });
  $('mesFiltroTxt').textContent = M.filtro ? 'Mostrando só os dias com esse problema. Toque de novo no número para ver tudo.' : 'Toque no número de atrasadas ou não conformes para destacar só esses dias.';
}

function renderMapa() {
  var d = M.dados;
  $('mesTitulo').textContent = d && d.mesTxt ? d.mesTxt : '';
  renderSeletor();
  var vazio = function (txt) {
    $('mesKpis').innerHTML = ''; $('mesFiltroTxt').textContent = '';
    $('mesCalBox').classList.add('hidden'); $('mesSemanas').classList.add('hidden');
    $('mesDetalhe').innerHTML = '<p>' + txt + '</p>'; $('mesPdf').classList.add('hidden');
  };
  if (!d || d.vazio) return vazio('Nenhum equipamento de temperatura cadastrado nesta unidade.');
  if (d.naoFaz) return vazio('Esta unidade não faz o teste semanal do glicosímetro.');
  if (M.aba === 'glic' && !d.glicosimetros.length) return vazio('Nenhum glicosímetro com teste nesta unidade nos últimos 90 dias.');
  $('mesPdf').classList.remove('hidden');
  if (M.aba === 'temp') renderMapaTemp(d);
  else if (M.aba === 'ck') renderMapaCk(d);
  else renderMapaGlic(d);
}

function celula(dia, cls, vals, rotulo) {
  var apagado = M.filtro && cls.indexOf('dia-' + M.filtro) < 0 ? ' dia-apagado' : '';
  return '<button type="button" class="dia ' + cls + (M.sel === dia ? ' dia-sel' : '') + apagado + '" data-d="' + dia + '" aria-label="' + esc(rotulo) + '"><b>' + dia + '</b>' + vals + '</button>';
}

function desenharCal(d, html) {
  var pre = '';
  for (var i = 0; i < d.inicioSemana; i++) pre += '<span></span>';
  $('mesCalBox').classList.remove('hidden'); $('mesSemanas').classList.add('hidden');
  $('mesCal').innerHTML = pre + html;
  $('mesCal').querySelectorAll('[data-d]').forEach(function (b) {
    b.addEventListener('click', function () { M.sel = +b.dataset.d; renderMapa(); });
  });
}

function hojeDoMes(d) {
  var h = new Date();
  return h.getFullYear() === d.ano && h.getMonth() + 1 === d.mes ? h.getDate() : null;
}

// ---------- Temperatura ----------
function estadoDiaTemp(x) {
  if (x.leituras.some(function (l) { return l.fora; })) return 'nc';
  if (x.slots.some(function (s) { return s.estado === 'falta'; })) return 'falta';
  if (x.slots.some(function (s) { return s.estado === 'pendente'; })) return 'pend';
  if (x.slots.length && x.slots.every(function (s) { return s.estado === 'ok'; })) return 'ok';
  if (x.futuro) return 'futuro';
  return x.leituras.length ? 'ok' : 'fechado';
}

function renderMapaTemp(d) {
  var k = d.kpis;
  renderKpis([{ v: k.feitas + '/' + k.esperadas, r: 'leituras feitas' }, { v: k.atrasadas, r: 'atrasadas', f: 'falta', cls: k.atrasadas ? 'txt-pend' : '' },
    { v: k.fora, r: 'fora da faixa', f: 'nc', cls: k.fora ? 'txt-nc' : '' }]);
  if (!M.sel) {
    var prob = d.dias.filter(function (x) { var e = estadoDiaTemp(x); return e === 'nc' || e === 'falta'; })[0];
    M.sel = prob ? prob.d : (hojeDoMes(d) || 1);
  }
  desenharCal(d, d.dias.map(function (x) {
    var vals = x.slots.map(function (s) { return '<i class="v-' + s.estado + '">' + esc(s.estado === 'pendente' ? '…' : (s.estado === 'falta' ? 'falta' : s.valTxt)) + '</i>'; }).join('');
    return celula(x.d, 'dia-' + estadoDiaTemp(x), vals, x.d + ' de ' + MESES_TXT[d.mes - 1]);
  }).join(''));
  $('mesCelDica').textContent = d.equipamento.leituras === 2 ? 'Em cada dia: manhã em cima, tarde embaixo (°C).' : 'Em cada dia: temperatura da leitura (°C).';
  $('mesPdf').textContent = 'Gerar PDF do mês · ' + d.equipamento.form;
  // detalhe
  var x = d.dias[M.sel - 1], linhas = [];
  x.leituras.forEach(function (l) {
    var notas = [l.eventos, l.obs, l.nivel ? 'nível da água ' + l.nivel.toLowerCase() : '', l.calibVencida ? 'calibração vencida' : '', l.substituto ? 'instrumento substituto ' + l.substituto : ''].filter(String).join(' · ');
    linhas.push('<div class="det-linha"><span>' + esc(l.turno + ' · ' + l.hora + ' · ' + l.nome) + (notas ? '<br><small>' + esc(notas) + '</small>' : '') +
      '</span><b class="' + (l.fora ? 'txt-nc' : 'txt-ok') + '">' + esc(l.valTxt) + '</b></div>');
  });
  var pend = false;
  x.slots.forEach(function (s) {
    if (s.estado === 'falta') linhas.push('<div class="det-linha"><span>' + esc(s.turno) + ' · janela encerrada</span><b class="txt-pend">não registrada</b></div>');
    if (s.estado === 'pendente') { pend = true; linhas.push('<div class="det-linha"><span>' + esc(s.turno) + ' · dentro da janela</span><b class="txt-escuro">pendente</b></div>'); }
  });
  x.acoes.forEach(function (a) {
    linhas.push('<div class="det-linha"><span>Ação corretiva · ' + esc(a.hora) + ' · ' + esc(a.nome) + '<br><small>' + esc(a.acao) + '</small></span><b class="txt-escuro">' + esc(a.status) + '</b></div>');
  });
  if (!linhas.length) linhas.push('<p class="muted">' + (x.futuro ? 'Dia ainda não chegou.' : (x.antesDoCadastro ? 'Equipamento ainda não estava cadastrado.' : (x.fechado ? 'Unidade fechada ou feriado.' : 'Sem leituras.'))) + '</p>');
  $('mesDetalhe').innerHTML = '<b>' + x.d + ' de ' + MESES_TXT[d.mes - 1] + ' · ' + esc(d.equipamento.nome) + '</b>' + linhas.join('') +
    (pend ? '<button type="button" class="btn" id="mesIrRegistro">Registrar leitura</button>' : '');
  if (pend) $('mesIrRegistro').addEventListener('click', abrirTemp);
}

// ---------- Checklist ----------
var EST_CK = { ok: 'ok', nc: 'nc', falta: 'falta', pendente: 'pend', futuro: 'futuro', fechado: 'fechado' };

function renderMapaCk(d) {
  var k = d.kpis;
  renderKpis([{ v: k.feitos + '/' + k.esperados, r: 'checklists feitos' }, { v: k.naoFeitos, r: 'não feitos', f: 'falta', cls: k.naoFeitos ? 'txt-pend' : '' },
    { v: k.comNao, r: 'com “Não”', f: 'nc', cls: k.comNao ? 'txt-nc' : '' }]);
  if (!M.sel) {
    var prob = d.dias.filter(function (x) { return x.estado === 'nc' || x.estado === 'falta'; })[0];
    M.sel = prob ? prob.d : (hojeDoMes(d) || 1);
  }
  desenharCal(d, d.dias.map(function (x) {
    var e = EST_CK[x.estado];
    var v = x.total ? x.sim + '/' + x.total : (x.estado === 'falta' ? 'falta' : (x.estado === 'pendente' ? 'hoje' : ''));
    return celula(x.d, 'dia-' + e, '<i class="v-' + (e === 'pend' ? 'pendente' : e) + '">' + esc(v) + '</i>', x.d + ' de ' + MESES_TXT[d.mes - 1]);
  }).join(''));
  $('mesCelDica').textContent = 'Em cada dia: itens com “Sim” do total do checklist.';
  $('mesPdf').textContent = 'Gerar PDF do mês · FOR.0008';
  var x = d.dias[M.sel - 1], linhas = [];
  if (x.total) {
    linhas.push('<div class="det-linha"><span>Feito às ' + esc(x.hora) + ' · ' + esc(x.nome) + '</span><b class="' + (x.estado === 'nc' ? 'txt-nc' : 'txt-ok') + '">' + x.sim + ' de ' + x.total + ' Sim</b></div>');
    x.naos.forEach(function (n) {
      linhas.push('<div class="det-linha"><span>' + esc(n.bloco + ' · ' + n.item) + (n.detalhe ? '<br><small>' + esc(n.detalhe) + '</small>' : '') + (n.plano ? '<br><small>Plano: ' + esc(n.plano) + '</small>' : '') +
        '</span><b class="' + (n.status === 'Concluído' ? 'txt-ok' : 'txt-pend') + '">' + esc(n.status || 'Não') + '</b></div>');
    });
    x.amostras.forEach(function (a) { linhas.push('<div class="det-linha"><span>Amostras esquecidas<br><small>' + esc(a) + '</small></span><b class="txt-nc">B</b></div>'); });
    x.intercorrencias.forEach(function (i) { linhas.push('<div class="det-linha"><span>Intercorrência<br><small>' + esc(i) + '</small></span><b class="txt-escuro">D</b></div>'); });
  } else {
    linhas.push('<p class="muted">' + ({ falta: 'Checklist não registrado neste dia.', pendente: 'Checklist de hoje: fazer ao fechar a unidade.', futuro: 'Dia ainda não chegou.', fechado: 'Unidade fechada, feriado ou antes do início da cobrança.' }[x.estado] || '') + '</p>');
  }
  $('mesDetalhe').innerHTML = '<b>' + x.d + ' de ' + MESES_TXT[d.mes - 1] + ' · checklist de fechamento</b>' + linhas.join('') +
    (x.estado === 'pendente' ? '<button type="button" class="btn" id="mesIrRegistro">Abrir checklist de fechamento</button>' : '');
  if (x.estado === 'pendente') $('mesIrRegistro').addEventListener('click', function () { abrirCk(); });
}

// ---------- Glicosímetro ----------
var EST_GLIC = { ok: ['ok', 'Conforme'], nc: ['nc', 'Não conforme'], atraso: ['falta', 'Atrasado'], pend: ['pend', 'Pendente'], fut: ['futuro', 'Futura'], fora: ['fechado', 'Antes do 1º teste'] };

function renderMapaGlic(d) {
  var g = d.glicosimetros.filter(function (x) { return x.codigo === d.sel; })[0] || { feitas: 0, esperadas: 0, nc: 0, atrasadas: 0 };
  renderKpis([{ v: g.feitas + '/' + g.esperadas, r: 'testes feitos' }, { v: g.atrasadas, r: 'atrasados', f: 'falta', cls: g.atrasadas ? 'txt-pend' : '' },
    { v: g.nc, r: 'não conformes', f: 'nc', cls: g.nc ? 'txt-nc' : '' }]);
  if (!M.sel) {
    var prob = d.semanas.filter(function (w) { return w.st === 'nc' || w.st === 'atraso'; })[0];
    var atual = d.semanas.filter(function (w) { return w.st === 'pend'; })[0];
    M.sel = (prob || atual || d.semanas[0]).n;
  }
  $('mesCalBox').classList.add('hidden');
  var box = $('mesSemanas');
  box.classList.remove('hidden');
  box.innerHTML = d.semanas.map(function (w) {
    var e = EST_GLIC[w.st], s = w.sessoes[w.sessoes.length - 1];
    var sub = s ? 'Feito em ' + s.data + ' · ' + s.nome : ({ pend: 'Prazo até ' + w.fimTxt, atraso: 'Semana encerrada sem teste', fut: 'Ainda não começou', fora: 'Aparelho ainda sem teste na unidade' }[w.st] || '');
    var apagado = M.filtro && e[0] !== M.filtro ? ' dia-apagado' : '';
    return '<button type="button" class="semana-linha' + (M.sel === w.n ? ' semana-sel' : '') + apagado + '" data-w="' + w.n + '">' +
      '<span class="semana-num dia-' + e[0] + '"><small>SEM</small><b>' + w.n + '</b></span><span class="semana-txt"><b>' + esc(w.periodo) + '</b><small>' + esc(sub) + '</small></span>' +
      '<span class="pill-st st-' + e[0] + '">' + esc(e[1]) + '</span></button>';
  }).join('');
  box.querySelectorAll('[data-w]').forEach(function (b) { b.addEventListener('click', function () { M.sel = +b.dataset.w; renderMapa(); }); });
  $('mesPdf').textContent = 'Gerar PDF do mês · FOR.0451';
  var w = d.semanas.filter(function (x) { return x.n === M.sel; })[0], linhas = [];
  w.sessoes.forEach(function (s) {
    var nv = function (n, x) {
      return x ? '<div class="det-linha"><span>Controle ' + n + (x.faixa ? ' · faixa ' + esc(x.faixa) : '') + '</span><b class="' + (x.ok ? 'txt-ok' : 'txt-nc') + '">' + esc(x.valor) + ' mg/dL</b></div>' : '';
    };
    linhas.push('<div class="det-linha"><span>' + esc(s.data + ' · ' + s.nome) + '</span><b class="' + (s.nc ? 'txt-nc' : 'txt-ok') + '">' + (s.nc ? 'Não conforme' : 'Conforme') + '</b></div>' +
      nv(1, s.n1) + nv(2, s.n2) + (s.acao ? '<div class="det-linha"><span>Ação corretiva<br><small>' + esc(s.acao) + '</small></span><b></b></div>' : ''));
  });
  if (!linhas.length) linhas.push('<p class="muted">' + ({ pend: 'Teste desta semana ainda não registrado (prazo até ' + esc(w.fimTxt) + ').', atraso: 'Semana encerrada sem teste deste aparelho.', fut: 'Semana ainda não começou.', fora: 'O aparelho ainda não tinha teste nesta unidade.' }[w.st] || '') + '</p>');
  $('mesDetalhe').innerHTML = '<b>Semana ' + w.n + ' · ' + esc(w.periodo) + ' · ' + esc(d.sel) + '</b>' + linhas.join('') +
    (w.st === 'pend' ? '<button type="button" class="btn" id="mesIrRegistro">Registrar teste semanal</button>' : '');
  if (w.st === 'pend') $('mesIrRegistro').addEventListener('click', abrirGlic);
}

// =============================================================================
//  PDF DO MÊS
// =============================================================================
function baixarPdfMapa() {
  var d = M.dados;
  if (!d) return;
  var btn = $('mesPdf'), un = tUnidade();
  var p = M.aba === 'temp' ? chamar('tempPdfMes', d.equipamento.id, d.ano, d.mes)
    : (M.aba === 'ck' ? chamar('ckPdfMes', un, d.ano, d.mes) : chamar('glicPdfMes', un, d.ano, d.mes));
  tLoad(btn, true, 'Gerando PDF…');
  p.then(function (r) {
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
