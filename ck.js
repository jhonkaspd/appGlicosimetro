/*
  Registros do Laboratório — PWA | ck.js
  Versão: 1.0 | Dezembro 2026
  + Checklist de fechamento do setor de coleta (FOR.0008 R.01), ao fim do dia:
    A Centrífugas, B Amostras esquecidas, C Bancadas, D Intercorrências,
    E Instrumentos calibrados no lugar
  + Item "Não" pede plano de ação (A e C) ou os dados do que aconteceu (B, D, E)
  Usa as funções de app.js e temp.js: $, esc, chamar, toast, mostrar, S, textoErro, tUnidade, tLoad.
*/
var CK = null;

document.addEventListener('DOMContentLoaded', function () {
  $('ckEnviar').addEventListener('click', enviarCk);
  $('ckMesBtn').addEventListener('click', function () { abrirMapa('ck'); });
  var corpo = $('ckCorpo');
  corpo.addEventListener('click', cliqueCk);
  corpo.addEventListener('input', function (ev) {
    var el = ev.target;
    if (!CK) return;
    if (el.dataset.pl) { var k = el.dataset.pl.split('§'); (CK.planos[k[0]] = CK.planos[k[0]] || {})[k[1]] = el.value; }
    if (el.dataset.am) CK.amostras[el.dataset.am] = el.value;
    if (el.dataset.ic) CK.inter[el.dataset.ic] = el.value;
    if (el.dataset.enc) CK.enc[el.dataset.enc] = el.value;
  });
});

function hojeBr() {
  var d = new Date();
  return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear();
}

function abrirCk() {
  var un = tUnidade();
  mostrar('telaCk');
  $('ckSub').textContent = un + ' · FOR.0008 · fim do dia';
  $('ckCorpo').innerHTML = '<p class="muted centro">Carregando…</p>';
  $('ckRodape').classList.add('hidden');
  $('ckAviso').classList.add('hidden');
  chamar('ckDia', un).then(function (d) {
    CK = { dia: d, r: {}, planos: {}, amostras: { locais: {} }, inter: { houve: null, tipos: {}, notificada: null }, enc: {} };
    renderCk();
  }).catch(function (e) { $('ckCorpo').innerHTML = '<p class="dica erro">' + esc(textoErro(e)) + '</p>'; });
}

function botoesSN(chave) {
  var v = CK.r[chave];
  return '<div class="sn"><button type="button" class="sn-s" data-sn="' + esc(chave) + '" data-v="S" aria-pressed="' + (v === 'S') + '" aria-label="Sim">S</button>' +
    '<button type="button" class="sn-n" data-sn="' + esc(chave) + '" data-v="N" aria-pressed="' + (v === 'N') + '" aria-label="Não">N</button></div>';
}

function caixaPlano(chave) {
  var pl = CK.planos[chave] = CK.planos[chave] || { acao: '', prazo: hojeBr(), responsavel: S.user ? S.user.nome : '' };
  var id = 'pl' + chave.replace(/[^\w]/g, '');
  return '<div class="ck-plano"><b>Plano de ação</b>' +
    '<label for="' + id + 'a">Ação</label><textarea id="' + id + 'a" rows="2" maxlength="1000" data-pl="' + esc(chave) + '§acao">' + esc(pl.acao) + '</textarea>' +
    '<div class="grade duas"><div><label for="' + id + 'p">Prazo</label><input id="' + id + 'p" inputmode="numeric" data-pl="' + esc(chave) + '§prazo" value="' + esc(pl.prazo) + '"></div>' +
    '<div><label for="' + id + 'r">Responsável</label><input id="' + id + 'r" maxlength="60" data-pl="' + esc(chave) + '§responsavel" value="' + esc(pl.responsavel) + '"></div></div></div>';
}

function itemCk(chave, txt, sub, extraNao) {
  var nao = CK.r[chave] === 'N';
  return '<div class="ck-item"><div class="ck-linha"><div class="ck-txt">' + esc(txt) + (sub ? '<small>' + sub + '</small>' : '') + '</div>' + botoesSN(chave) + '</div>' +
    (nao && extraNao ? extraNao : '') + '</div>';
}

function chipsCk(lista, marcados, attr) {
  return '<div class="chips">' + lista.map(function (x) {
    return '<button type="button" class="chip chip-btn chip-opcao" data-' + attr + '="' + esc(x) + '" aria-pressed="' + (!!marcados[x]) + '">' + esc(x) + '</button>';
  }).join('') + '</div>';
}

function corValidade(estado) { return estado === 'vencido' || estado === 'sem' ? 'txt-nc' : (estado === 'aviso' ? 'txt-pend' : 'txt-ok'); }

function renderCk() {
  var d = CK.dia, h = [];
  var aviso = $('ckAviso');
  if (d.feito) {
    aviso.classList.remove('hidden');
    aviso.innerHTML = '<b>Checklist de hoje já registrado</b> às ' + esc(d.feito.hora) + ' por ' + esc(d.feito.nome) + ' · ' + d.feito.sim + ' de ' + d.feito.total + ' itens Sim.';
    $('ckCorpo').innerHTML = '<button type="button" class="btn btn-claro" onclick="abrirMapa(\'ck\')">Ver no mapa do mês</button>';
    $('ckRodape').classList.add('hidden');
    return;
  }
  aviso.classList.toggle('hidden', d.abertoHoje);
  aviso.textContent = d.feriado ? 'Feriado: o checklist não é cobrado hoje, mas pode ser registrado.' : 'A unidade não abre hoje: o checklist não é cobrado, mas pode ser registrado.';
  h.push('<p class="muted" style="margin:0 2px 10px">Faça ao <b>fim do dia</b>, antes de fechar a unidade. Responda <b>S</b> (sim, conforme) ou <b>N</b> (não).</p>');

  h.push('<div class="ck-bloco">A · Centrífugas</div>');
  if (!d.centrifugas.length) h.push('<div class="card muted">Nenhuma centrífuga cadastrada nesta unidade.</div>');
  d.centrifugas.forEach(function (c) {
    h.push('<div class="card ck-card"><div class="ck-cab"><b>' + esc(c.nome) + '</b><small class="' + corValidade(c.validadeEstado) + '">' + esc(c.etiqueta + ' · ' + c.validadeTxt) + '</small></div>' +
      c.itens.map(function (it) { return itemCk(it.chave, it.txt, '', caixaPlano(it.chave)); }).join('') + '</div>');
  });

  h.push('<div class="ck-bloco">B · Amostras esquecidas</div>');
  var a = CK.amostras;
  var detB = '<div class="ck-plano ck-nc"><b>Amostra esquecida: registre o que encontrou</b>' +
    '<span class="rotulo-campo">Onde estava</span>' + chipsCk(d.locaisAmostra, a.locais, 'loc') +
    '<div class="grade duas"><div><label for="ckQtd">Quantas</label><input id="ckQtd" inputmode="numeric" data-am="quantidade" value="' + esc(a.quantidade || '') + '"></div>' +
    '<div><label for="ckIds">Identificação (pedido ou etiqueta)</label><input id="ckIds" maxlength="200" data-am="identificacao" value="' + esc(a.identificacao || '') + '"></div></div>' +
    '<label for="ckFeito">O que foi feito</label><textarea id="ckFeito" rows="2" maxlength="1000" data-am="feito">' + esc(a.feito || '') + '</textarea>' +
    '<div class="muted">Abre plano de ação para a supervisão avaliar a estabilidade e a recoleta. Não informe nome de paciente.</div></div>';
  h.push('<div class="card ck-card">' + itemCk('B', d.itemAmostras, 'Conferir todos os equipamentos antes de sair', detB) + '</div>');

  h.push('<div class="ck-bloco">C · Bancadas</div>');
  h.push('<div class="card ck-card">' + itemCk('C', d.itemBancadas, '', caixaPlano('C')) + '</div>');

  h.push('<div class="ck-bloco">D · Intercorrências</div>');
  var ic = CK.inter;
  var dHtml = '<div class="card ck-card"><div class="ck-txt" style="margin-bottom:10px">Houve intercorrência hoje com paciente ou colaborador?<small>Hematoma, síncope ou mal-estar, acidente com perfurocortante, troca de identificação…</small></div>' +
    '<div class="grade duas"><button type="button" class="opcao-btn" data-houve="0" aria-pressed="' + (ic.houve === false) + '">Não houve</button>' +
    '<button type="button" class="opcao-btn" data-houve="1" aria-pressed="' + (ic.houve === true) + '">Houve</button></div>';
  if (ic.houve) {
    dHtml += '<div class="ck-plano"><span class="rotulo-campo">O que aconteceu (marque todas)</span>' + chipsCk(d.tiposIntercorrencia, ic.tipos, 'tipo') +
      '<div class="campo"><label for="ckQtdInt">Quantas ocorrências</label><input id="ckQtdInt" inputmode="numeric" data-ic="quantidade" value="' + esc(ic.quantidade || '') + '"></div>' +
      '<span class="rotulo-campo">Foi notificada no sistema de notificação?</span>' +
      '<div class="grade duas"><button type="button" class="opcao-btn" data-not="1" aria-pressed="' + (ic.notificada === true) + '">Sim, notificada</button>' +
      '<button type="button" class="opcao-btn" data-not="0" aria-pressed="' + (ic.notificada === false) + '">Ainda não</button></div>' +
      (ic.notificada === false ? '<div class="alerta" style="margin-top:10px">Fica como item “Não”: abre plano de ação para notificar, e a supervisão acompanha no painel.</div>' : '') +
      '<div class="campo" style="margin-top:10px"><label for="ckNum">Nº da notificação (opcional)</label><input id="ckNum" maxlength="40" data-ic="numero" value="' + esc(ic.numero || '') + '"></div>' +
      '<div class="muted">Sem nome de paciente ou colaborador: só o tipo e a quantidade.</div></div>';
  }
  h.push(dHtml + '</div>');

  h.push('<div class="ck-bloco">E · Instrumentos calibrados no lugar</div>');
  h.push('<p class="muted" style="margin:-4px 2px 8px">Confira se a etiqueta no equipamento é a mesma do cadastro. Serve para pegar troca por substituto sem calibração.</p>');
  if (!d.instrumentos.length) h.push('<div class="card muted">Nenhum termômetro ou banho-maria com etiqueta cadastrada nesta unidade.</div>');
  else h.push('<div class="card ck-card">' + d.instrumentos.map(function (x) {
    var det = '<div class="ck-plano ck-nc"><label for="enc' + esc(x.codigo) + '">Etiqueta encontrada no lugar</label>' +
      '<input id="enc' + esc(x.codigo) + '" maxlength="40" autocapitalize="characters" placeholder="Ex.: CEDI0412 ou SEM ETIQUETA" data-enc="' + esc(x.chave) + '" value="' + esc(CK.enc[x.chave] || '') + '">' +
      '<div class="muted">Abre plano de ação: instrumento sem calibração comprovada, acionar a Engenharia Clínica. As leituras com o substituto ficam marcadas.</div></div>';
    return itemCk(x.chave, x.txt, esc(x.onde) + '<br><span class="' + corValidade(x.validadeEstado) + '">' + esc(x.validadeTxt) + '</span>', det);
  }).join('') + '</div>');

  $('ckCorpo').innerHTML = h.join('');
  $('ckRodape').classList.remove('hidden');
  $('ckResp').textContent = S.user ? S.user.nome : '';
  atualizarContaCk();
}

function chavesSN() {
  var d = CK.dia, ks = [];
  d.centrifugas.forEach(function (c) { c.itens.forEach(function (it) { ks.push(it.chave); }); });
  ks.push('B', 'C');
  d.instrumentos.forEach(function (x) { ks.push(x.chave); });
  return ks;
}

function atualizarContaCk() {
  var ks = chavesSN();
  var feitas = ks.filter(function (k) { return CK.r[k]; }).length + (CK.inter.houve === false || (CK.inter.houve && CK.inter.notificada !== null) ? 1 : 0);
  $('ckConta').innerHTML = '<b>' + feitas + '</b> de ' + (ks.length + 1) + ' respondidos';
}

function cliqueCk(ev) {
  var b = ev.target.closest('button');
  if (!b || !CK) return;
  var ds = b.dataset;
  if (ds.sn) CK.r[ds.sn] = CK.r[ds.sn] === ds.v ? undefined : ds.v;
  else if (ds.loc) CK.amostras.locais[ds.loc] = !CK.amostras.locais[ds.loc];
  else if (ds.houve) CK.inter.houve = ds.houve === '1';
  else if (ds.tipo) CK.inter.tipos[ds.tipo] = !CK.inter.tipos[ds.tipo];
  else if (ds.not) CK.inter.notificada = ds.not === '1';
  else return;
  var y = window.scrollY;
  renderCk();
  window.scrollTo(0, y);
}

function enviarCk() {
  var ks = chavesSN();
  var falta = ks.filter(function (k) { return !CK.r[k]; }).length;
  if (falta) return toast('Faltam ' + falta + ' ite' + (falta > 1 ? 'ns' : 'm') + ' para responder.', true);
  if (CK.inter.houve === null) return toast('Responda se houve intercorrência hoje.', true);
  var lista = function (o) { return Object.keys(o).filter(function (k) { return o[k]; }); };
  var p = {
    matricula: S.user && S.user.matricula, unidade: CK.dia.unidade, respostas: CK.r,
    planos: {}, encontradas: {},
    amostras: { locais: lista(CK.amostras.locais), quantidade: CK.amostras.quantidade, identificacao: CK.amostras.identificacao, feito: CK.amostras.feito },
    intercorrencia: { houve: CK.inter.houve, tipos: lista(CK.inter.tipos), quantidade: CK.inter.quantidade, notificada: CK.inter.notificada, numero: CK.inter.numero }
  };
  Object.keys(CK.r).forEach(function (k) {
    if (CK.r[k] !== 'N') return;
    if (CK.planos[k]) p.planos[k] = CK.planos[k];
    if (CK.enc[k] !== undefined) p.encontradas[k] = CK.enc[k];
  });
  if (S.enviando) return;
  var btn = $('ckEnviar');
  S.enviando = true; tLoad(btn, true, 'Registrando…');
  chamar('ckSalvar', p).then(function (r) {
    toast('Checklist registrado: ' + r.sim + ' de ' + r.total + ' Sim' + (r.planos ? ' · ' + r.planos + ' plano(s) de ação' : '') + '.');
    abrirInicio();
  }).catch(function (e) { toast(textoErro(e), true); })
    .then(function () { S.enviando = false; tLoad(btn, false); });
}
