/*
  Teste Semanal do Glicosímetro — PWA | app.js
  Versão: 1.5 | Dezembro 2026
  + mostrar() marca a tela atual no body (data-tela-atual): o topo mostra a saudação e
    a troca de unidade só no Início
  Versão: 1.4 | Dezembro 2026
  + Depois do login abre a tela de Início (temp.js); o teste do glicosímetro
    passa a ser aberto pelo cartão do Início
  + mostrar() troca qualquer tela marcada com data-tela
  Versão: 1.3 | Dezembro 2026
  + Migrado do JavaScript.html: chamadas via fetch à API do Apps Script
  + Botão "Instalar" (Android/Chrome) e dica de instalação no iPhone
  + Registro do service worker
  + Aviso (toast) some ao trocar de tela, para um erro antigo não ficar por cima
*/
var S = { user: null, dados: null, hist: null, enviando: false, voltarAoTeste: false };

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function guardar(k, v) {
    try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; }
  }
  function esquecer(k) { try { localStorage.removeItem(k); } catch (e) {} }
  /** Chama a API do Apps Script (text/plain evita a pré-checagem CORS). */
  function chamar(fn) {
    var args = Array.prototype.slice.call(arguments, 1);
    if (!window.APP_CONFIG || !APP_CONFIG.API_URL || APP_CONFIG.API_URL.indexOf('/exec') < 0) {
      return Promise.reject(new Error('API não configurada: preencha API_URL em config.js.'));
    }
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 45000) : null;
    return fetch(APP_CONFIG.API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ acao: fn, args: args }),
      redirect: 'follow',
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (resp) {
      if (!resp.ok) throw new Error('Servidor indisponível (' + resp.status + '). Tente novamente.');
      return resp.json();
    }).then(function (j) {
      if (!j.ok) throw new Error(j.erro || 'Erro no servidor.');
      return j.r;
    }, function (e) {
      if (e && e.name === 'AbortError') throw new Error('O servidor demorou para responder. Tente novamente.');
      if (e instanceof TypeError) throw new Error('Sem conexão com o servidor. Verifique a internet.');
      throw e;
    }).finally(function () { if (timer) clearTimeout(timer); });
  }
  function textoErro(e) { return String(e && e.message ? e.message : e).replace(/^Error:\s*/, ''); }
  function toast(t, erro) {
    var el = $('toast');
    el.textContent = t;
    el.className = 'toast show' + (erro ? ' erro' : '');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { el.className = 'toast'; }, erro ? 6000 : 3500);
  }
  function mostrar(tela) {
    $('toast').className = 'toast';
    if (typeof aoSairDaTela === 'function') aoSairDaTela(tela);
    document.querySelectorAll('[data-tela]').forEach(function (el) {
      el.classList.toggle('hidden', el.id !== tela);
    });
    document.body.setAttribute('data-tela-atual', tela);
    window.scrollTo(0, 0);
  }
  function opcao(valor, texto, desabilitada) {
    var o = document.createElement('option');
    o.value = valor; o.textContent = texto; o.disabled = !!desabilitada;
    return o;
  }

  // ---------------------------------------------------------------------------
  //  INÍCIO
  // ---------------------------------------------------------------------------
  document.addEventListener('DOMContentLoaded', function () {
    $('formLogin').addEventListener('submit', entrar);
    $('btnSair').addEventListener('click', sair);
    $('formTeste').addEventListener('submit', enviar);
    $('unidade').addEventListener('change', aoTrocarUnidade);
    $('loteControle').addEventListener('change', function () { guardar('tse_ctrl', this.value); atualizarFaixas(); });
    $('loteFita').addEventListener('change', function () { guardar('tse_fita', this.value); });
    $('setor').addEventListener('change', function () { guardar('tse_setor', this.value); });
    $('n1').addEventListener('input', avaliar);
    $('n2').addEventListener('input', avaliar);
    $('glicosimetro').addEventListener('input', verificarGlic);
    $('btnNovo').addEventListener('click', novoTeste);

    document.querySelectorAll('.aba').forEach(function (b) {
      b.addEventListener('click', function () { S.voltarAoTeste = false; trocarAba(b.dataset.aba); });
    });
    document.querySelectorAll('.seg').forEach(function (b) {
      b.addEventListener('click', function () { trocarCadastro(b.dataset.cad); });
    });
    document.querySelectorAll('.link-novo').forEach(function (b) {
      b.addEventListener('click', function () {
        S.voltarAoTeste = true;
        trocarAba('abaCadastros');
        trocarCadastro(b.dataset.cad);
      });
    });
    $('formEquip').addEventListener('submit', enviarEquip);
    $('formFita').addEventListener('submit', enviarFita);
    $('formControle').addEventListener('submit', enviarControle);
    $('eqCodigo').addEventListener('input', function () { this.value = this.value.toUpperCase().replace(/\s/g, ''); });
    $('ctVal1').addEventListener('change', function () { if (!$('ctVal2').value) $('ctVal2').value = this.value; });

    configurarInstalacao();

    chamar('carregarDados').then(function (d) {
      S.dados = d;
      $('eqModelo').value = d.modeloPadrao || '';
      montarFormulario();
      $('matricula').value = guardar('tse_mat') || '';
      mostrar('telaLogin');
      $('matricula').focus();
    }).catch(function (e) {
      $('carregando').innerHTML = '<p class="dica erro">Não foi possível carregar o aplicativo: ' + esc(textoErro(e)) + '</p>';
    });
  });

  function entrar(ev) {
    ev.preventDefault();
    var btn = $('btnEntrar');
    btn.disabled = true; btn.textContent = 'Verificando…';
    chamar('identificar', $('matricula').value).then(function (u) {
      S.user = u;
      guardar('tse_mat', u.matricula);
      $('usuarioNome').textContent = u.nome;
      $('usuarioBox').classList.remove('hidden');
      abrirInicio();
    }).catch(function (e) {
      toast(textoErro(e), true);
    }).then(function () {
      btn.disabled = false; btn.textContent = 'Entrar';
    });
  }

  function sair() {
    S.user = null;
    esquecer('tse_mat');
    $('matricula').value = '';
    $('usuarioBox').classList.add('hidden');
    mostrar('telaLogin');
  }

  // ---------------------------------------------------------------------------
  //  FORMULÁRIO
  // ---------------------------------------------------------------------------
  function montarFormulario() {
    var d = S.dados;

    var selUn = $('unidade');
    selUn.innerHTML = '';
    selUn.appendChild(opcao('', 'Selecione…'));
    d.unidades.forEach(function (u) { selUn.appendChild(opcao(u, u)); });
    var unSalva = guardar('tse_unidade');
    if (unSalva && d.unidades.indexOf(unSalva) >= 0) selUn.value = unSalva;

    var dl = $('listaGlic');
    dl.innerHTML = '';
    d.glicosimetros.forEach(function (g) { dl.appendChild(opcao(g, g)); });

    var selF = $('loteFita');
    selF.innerHTML = '';
    selF.appendChild(opcao('', 'Selecione…'));
    d.lotesFita.forEach(function (l) {
      selF.appendChild(opcao(l.lote, l.lote + ' · val. ' + (l.validade || '—') + (l.vencido ? ' (vencido)' : ''), l.vencido));
    });
    var fSalva = guardar('tse_fita');
    if (fSalva && d.lotesFita.some(function (l) { return l.lote === fSalva && !l.vencido; })) selF.value = fSalva;

    var selC = $('loteControle');
    selC.innerHTML = '';
    selC.appendChild(opcao('', 'Selecione…'));
    d.lotesControle.forEach(function (l) {
      var val = (l.niveis['1'] || l.niveis['2'] || {}).validade || '—';
      var incompleto = !l.niveis['1'] || !l.niveis['2'];
      selC.appendChild(opcao(l.lote, l.lote + ' · val. ' + val +
        (l.vencido ? ' (vencido)' : incompleto ? ' (sem faixa)' : ''), l.vencido || incompleto));
    });
    var cSalvo = guardar('tse_ctrl');
    if (cSalvo && d.lotesControle.some(function (l) { return l.lote === cSalvo && !l.vencido; })) selC.value = cSalvo;

    montarSetores();
    atualizarFaixas();
  }

  function montarSetores() {
    var lista = (S.dados.setores[$('unidade').value] || []);
    var sel = $('setor');
    sel.innerHTML = '';
    if (lista.length <= 1) {
      if (lista.length === 1) sel.appendChild(opcao(lista[0], lista[0]));
      $('campoSetor').classList.add('hidden');
      return;
    }
    sel.appendChild(opcao('', 'Selecione…'));
    lista.forEach(function (s) { sel.appendChild(opcao(s, s)); });
    var sSalvo = guardar('tse_setor');
    if (sSalvo && lista.indexOf(sSalvo) >= 0) sel.value = sSalvo;
    $('campoSetor').classList.remove('hidden');
  }

  function aoTrocarUnidade() {
    guardar('tse_unidade', $('unidade').value);
    montarSetores();
    carregarHistorico();
  }

  function loteControleAtual() {
    var v = $('loteControle').value;
    return S.dados.lotesControle.filter(function (l) { return l.lote === v; })[0] || null;
  }

  function atualizarFaixas() {
    var l = loteControleAtual();
    ['1', '2'].forEach(function (n) {
      var f = l && l.niveis[n];
      $('faixa' + n).textContent = f ? 'Referência: ' + f.min + ' – ' + f.max + ' mg/dL' : 'Selecione o lote do controle';
    });
    avaliar();
  }

  /** Avalia ao vivo cada nível contra a faixa; fora da faixa exige ação corretiva. */
  function avaliar() {
    var l = loteControleAtual();
    var algumNC = false;
    ['1', '2'].forEach(function (n) {
      var pill = $('pill' + n);
      var txt = $('n' + n).value.trim();
      var f = l && l.niveis[n];
      if (!txt || !f) { pill.classList.add('hidden'); return; }
      var v = Number(txt.replace(',', '.'));
      var ok = v >= f.min && v <= f.max;
      if (!ok) algumNC = true;
      pill.textContent = ok ? 'Dentro da faixa' : 'Fora da faixa';
      pill.className = 'pill ' + (ok ? 'ok' : 'nc');
    });
    $('boxAcao').classList.toggle('hidden', !algumNC);
    return algumNC;
  }

  /** Aviso (não bloqueia) quando o equipamento já foi testado nesta semana. */
  function verificarGlic() {
    var el = $('glicosimetro');
    var cod = el.value.trim().toUpperCase();
    var aviso = $('avisoGlic');
    aviso.className = 'dica hidden';
    if (!cod) return;
    if (S.dados.glicosimetros.indexOf(cod) < 0) {
      if (cod.length >= 8) { aviso.textContent = 'Código não encontrado entre os glicosímetros ativos.'; aviso.className = 'dica erro'; }
      return;
    }
    if (S.hist) {
      var ja = S.hist.sessoes.filter(function (s) { return s.glicosimetro === cod && s.semana === S.hist.semanaAtual; })[0];
      if (ja) { aviso.textContent = 'Este equipamento já foi testado nesta semana (' + ja.data + ').'; aviso.className = 'dica'; }
    }
  }

  function enviar(ev) {
    ev.preventDefault();
    if (S.enviando) return;
    var d = S.dados;
    var p = {
      matricula: S.user && S.user.matricula,
      unidade: $('unidade').value,
      setor: $('setor').value,
      glicosimetro: $('glicosimetro').value.trim().toUpperCase(),
      loteFita: $('loteFita').value,
      loteControle: $('loteControle').value,
      n1: $('n1').value.trim(),
      n2: $('n2').value.trim(),
      acao: $('acao').value.trim(),
      obs: $('obs').value.trim()
    };
    if (!p.unidade) return toast('Selecione a unidade.', true);
    if (!$('campoSetor').classList.contains('hidden') && !p.setor) return toast('Selecione o setor.', true);
    if (d.glicosimetros.indexOf(p.glicosimetro) < 0) return toast('Informe um código de glicosímetro válido.', true);
    if (!p.loteFita) return toast('Selecione o lote da fita.', true);
    if (!p.loteControle) return toast('Selecione o lote do controle.', true);
    if (!p.n1 || !p.n2) return toast('Informe os resultados dos dois controles.', true);
    var lim = d.limites;
    if ([p.n1, p.n2].some(function (v) { v = Number(v); return !(v >= lim.min && v <= lim.max); })) {
      return toast('Resultado fora da faixa de leitura (' + lim.min + '–' + lim.max + ' mg/dL). Confira a digitação.', true);
    }
    if (avaliar() && p.acao.length < d.minAcao) {
      $('acao').focus();
      return toast('Descreva a ação corretiva (mínimo ' + d.minAcao + ' caracteres).', true);
    }

    S.enviando = true;
    var btn = $('btnEnviar');
    btn.disabled = true; btn.textContent = 'Registrando…';
    chamar('registrarTeste', p).then(function (r) {
      $('okIcone').textContent = r.dentroFaixa ? '✓' : '!';
      $('okIcone').className = 'ok-icone' + (r.dentroFaixa ? '' : ' nc');
      $('okTitulo').textContent = r.dentroFaixa ? 'Teste registrado' : 'Teste registrado com não conformidade';
      $('okResumo').innerHTML =
        '<b>' + esc(r.glicosimetro) + '</b> · ' + esc(r.data) + '<br>' +
        'Controle 1: <b>' + esc(r.n1) + '</b> (' + esc(r.status1) + ')<br>' +
        'Controle 2: <b>' + esc(r.n2) + '</b> (' + esc(r.status2) + ')<br>' +
        'Dentro da faixa: <b>' + (r.dentroFaixa ? 'SIM' : 'NÃO') + '</b>';
      $('okAviso').classList.toggle('hidden', r.dentroFaixa);
      mostrar('telaOk');
      carregarHistorico();
    }).catch(function (e) {
      toast(textoErro(e), true);
    }).then(function () {
      S.enviando = false;
      btn.disabled = false; btn.textContent = 'Registrar teste';
    });
  }

  /** Mantém unidade, setor e lotes (modo rodada); limpa equipamento e resultados. */
  function novoTeste() {
    ['glicosimetro', 'n1', 'n2', 'acao', 'obs'].forEach(function (id) { $(id).value = ''; });
    $('avisoGlic').className = 'dica hidden';
    avaliar();
    mostrar('telaForm');
    $('glicosimetro').focus();
  }

  // ---------------------------------------------------------------------------
  //  HISTÓRICO DO MÊS
  // ---------------------------------------------------------------------------
  function carregarHistorico() {
    var un = $('unidade').value;
    S.hist = null;
    $('histMes').textContent = '';
    $('semanas').innerHTML = '';
    if (!un) { $('histLista').innerHTML = '<p class="muted">Selecione a unidade para ver os testes do mês.</p>'; return; }
    $('histLista').innerHTML = '<p class="muted">Carregando…</p>';
    chamar('historicoMes', un).then(function (h) {
      if ($('unidade').value !== un) return;
      S.hist = h;
      renderHistorico();
      verificarGlic();
    }).catch(function (e) {
      $('histLista').innerHTML = '<p class="dica erro">' + esc(textoErro(e)) + '</p>';
    });
  }

  function renderHistorico() {
    var h = S.hist;
    $('histMes').textContent = h.mes;

    var html = '';
    for (var s = 1; s <= h.totalSemanas; s++) {
      var doSem = h.sessoes.filter(function (x) { return x.semana === s; });
      var temNC = doSem.some(function (x) { return !x.dentroFaixa; });
      var cls = 'sem' + (s === h.semanaAtual ? ' atual' : '') + (doSem.length ? '' : ' vazia') + (temNC ? ' nc' : '');
      html += '<div class="' + cls + '"><b>' + doSem.length + '</b>' + s + 'ª sem.</div>';
    }
    $('semanas').innerHTML = html;

    if (!h.sessoes.length) {
      $('histLista').innerHTML = '<p class="muted">Nenhum teste registrado neste mês.</p>';
      return;
    }
    $('histLista').innerHTML = h.sessoes.map(function (x) {
      return '<div class="item"><div>' +
        '<div class="cod">' + esc(x.glicosimetro) + '</div>' +
        '<div class="det">' + esc(x.data) + ' · ' + x.semana + 'ª sem.' +
        (x.setor && x.setor !== 'Não aplicável' ? ' · ' + esc(x.setor) : '') +
        (x.nome ? ' · ' + esc(x.nome) : '') + '</div></div>' +
        '<div class="val">N1 ' + esc(x.n1) + ' · N2 ' + esc(x.n2) + '<br>' +
        '<span class="pill ' + (x.dentroFaixa ? 'ok' : 'nc') + '">' + (x.dentroFaixa ? 'SIM' : 'NÃO') + '</span></div></div>';
    }).join('');
  }

  // ---------------------------------------------------------------------------
  //  CADASTROS
  // ---------------------------------------------------------------------------
  function trocarAba(id) {
    document.querySelectorAll('.aba').forEach(function (b) { b.classList.toggle('ativa', b.dataset.aba === id); });
    $('abaTeste').classList.toggle('hidden', id !== 'abaTeste');
    $('abaCadastros').classList.toggle('hidden', id !== 'abaCadastros');
    window.scrollTo(0, 0);
  }

  function trocarCadastro(tipo) {
    document.querySelectorAll('.seg').forEach(function (b) { b.classList.toggle('ativa', b.dataset.cad === tipo); });
    document.querySelectorAll('form.cad').forEach(function (f) { f.classList.toggle('hidden', f.dataset.cad !== tipo); });
  }

  /** Envia o cadastro, remonta as listas e seleciona o item novo no teste. */
  function salvarCadastro(form, funcao, payload, aoConcluir) {
    if (S.enviando) return;
    S.enviando = true;
    var btn = form.querySelector('button[type=submit]');
    var rotulo = btn.textContent;
    btn.disabled = true; btn.textContent = 'Salvando…';
    payload.matricula = S.user && S.user.matricula;
    chamar(funcao, payload).then(function (r) {
      S.dados = r.dados;
      aoConcluir(r.valor);
      montarFormulario();
      form.reset();
      $('eqModelo').value = S.dados.modeloPadrao || '';
      toast('Cadastro salvo: ' + r.valor);
      if (S.voltarAoTeste) {
        S.voltarAoTeste = false;
        trocarAba('abaTeste');
        avaliar();
        verificarGlic();
      }
    }).catch(function (e) {
      toast(textoErro(e), true);
    }).then(function () {
      S.enviando = false;
      btn.disabled = false; btn.textContent = rotulo;
    });
  }

  function enviarEquip(ev) {
    ev.preventDefault();
    var codigo = $('eqCodigo').value.trim().toUpperCase();
    if (!/^GLIC\d{4}$/.test(codigo)) return toast('Use o formato GLIC0000 (GLIC + 4 dígitos).', true);
    salvarCadastro(ev.target, 'cadastrarEquipamento',
      { codigo: codigo, modelo: $('eqModelo').value.trim(), obs: $('eqObs').value.trim() },
      function (valor) { $('glicosimetro').value = valor; });
  }

  function enviarFita(ev) {
    ev.preventDefault();
    if (!$('fiLote').value.trim() || !$('fiValidade').value) return toast('Informe o lote e a validade.', true);
    salvarCadastro(ev.target, 'cadastrarLoteFita',
      { lote: $('fiLote').value.trim(), validade: $('fiValidade').value },
      function (valor) { guardar('tse_fita', valor); });
  }

  function enviarControle(ev) {
    ev.preventDefault();
    var campos = ['ctLote', 'ctVal1', 'ctMin1', 'ctMax1', 'ctVal2', 'ctMin2', 'ctMax2'];
    if (campos.some(function (id) { return !$(id).value.trim(); })) return toast('Preencha o lote e os dados dos dois níveis.', true);
    salvarCadastro(ev.target, 'cadastrarLoteControle', {
      lote: $('ctLote').value.trim(),
      validade1: $('ctVal1').value, min1: $('ctMin1').value, max1: $('ctMax1').value,
      validade2: $('ctVal2').value, min2: $('ctMin2').value, max2: $('ctMax2').value
    }, function (valor) { guardar('tse_ctrl', valor); });
  }

  // ---------------------------------------------------------------------------
  //  INSTALAÇÃO (PWA)
  // ---------------------------------------------------------------------------
  var pedidoInstalacao = null;

  function configurarInstalacao() {
    var standalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
    if (standalone) return;

    window.addEventListener('beforeinstallprompt', function (ev) {
      ev.preventDefault();
      pedidoInstalacao = ev;
      $('btnInstalar').classList.remove('hidden');
    });
    $('btnInstalar').addEventListener('click', function () {
      if (!pedidoInstalacao) return;
      pedidoInstalacao.prompt();
      pedidoInstalacao.userChoice.then(function () {
        pedidoInstalacao = null;
        $('btnInstalar').classList.add('hidden');
      });
    });
    window.addEventListener('appinstalled', function () { $('btnInstalar').classList.add('hidden'); });

    var ua = navigator.userAgent || '';
    var ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (ios && !guardar('tse_dica_ios')) {
      $('dicaIos').classList.remove('hidden');
      $('dicaIos').addEventListener('click', function () { this.classList.add('hidden'); guardar('tse_dica_ios', '1'); });
    }
  }

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function (e) { console.warn('SW não registrado', e); });
    });
  }
