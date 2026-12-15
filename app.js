(function () {
  'use strict';
  const CARROS = window.DADOS.carros;
  const CFG = window.CONFIG;
  const PRAZO = new Date(CFG.prazo);
  const $ = s => document.querySelector(s);
  const brl = v => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
  const num = v => v.toLocaleString('pt-BR');
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const foto = (c, n, mini) => `fotos/${c.id}/${String(n).padStart(2, '0')}${mini ? '_t' : ''}.webp`;
  const desc = c => (c.preco && c.fipe ? Math.round((1 - c.preco / c.fipe) * 100) : 0);
  const encerrado = () => new Date() > PRAZO;
  const ENVIADOS_KEY = 'vv_enviados', DADOS_KEY = 'vv_dados';
  const enviados = new Set(JSON.parse(localStorage.getItem(ENVIADOS_KEY) || '[]'));

  const ICON = {
    pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/></svg>',
    cal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
    km: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 18a9 9 0 1 1 16 0"/><path d="M12 14l4-5"/></svg>',
    cambio: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="6" cy="6" r="2"/><circle cx="12" cy="6" r="2"/><circle cx="18" cy="6" r="2"/><circle cx="6" cy="18" r="2"/><circle cx="12" cy="18" r="2"/><path d="M6 8v8M12 8v8M18 8v4H6"/></svg>',
    carro: '<svg viewBox="0 0 64 40" fill="currentColor"><path d="M8 26l5-12a5 5 0 0 1 4.6-3h28.8a5 5 0 0 1 4.6 3l5 12v9a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2v-2H16v2a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2z"/></svg>',
  };

  // ---------- Prazo ----------
  function atualizaPrazo() {
    const el = $('#prazo');
    if (encerrado()) { el.textContent = 'Manifestações encerradas'; el.classList.add('encerrado'); return; }
    const dias = Math.ceil((PRAZO - new Date()) / 864e5);
    const data = PRAZO.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'America/Sao_Paulo' });
    el.innerHTML = `Manifestações até <b>${data}</b>` + (dias <= 10 ? ` · ${dias === 1 ? 'último dia' : 'faltam ' + dias + ' dias'}` : '');
  }

  // ---------- Números ----------
  function numeros() {
    const comPreco = CARROS.filter(c => c.preco);
    const maxDesc = Math.max(...comPreco.map(desc));
    const menor = Math.min(...comPreco.map(c => c.preco));
    const locais = new Set(CARROS.map(c => c.local)).size;
    $('#numeros').innerHTML = `
      <div><b>${CARROS.length}</b><span>veículos</span></div>
      <div><b>até ${maxDesc}%</b><span>abaixo da FIPE</span></div>
      <div><b>${brl(menor)}</b><span>a partir de</span></div>
      <div><b>${locais}</b><span>cidades de retirada</span></div>`;
  }

  // ---------- Filtros ----------
  const estado = { busca: '', modelo: '', local: '', cat: '', ordem: 'preco-asc' };
  function montaFiltros() {
    const uniq = (f) => [...new Set(CARROS.map(f))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    const cont = (f, v) => CARROS.filter(c => f(c) === v).length;
    $('#f-modelo').insertAdjacentHTML('beforeend', uniq(c => c.modelo).map(m => `<option>${esc(m)}</option>`).join(''));
    $('#f-local').insertAdjacentHTML('beforeend', uniq(c => c.local).map(l => `<option value="${esc(l)}">${esc(l)} (${cont(c => c.local, l)})</option>`).join(''));
    const cats = uniq(c => c.categoria);
    $('#f-cat').innerHTML = ['', ...cats].map(c => `<button type="button" class="chip" data-cat="${esc(c)}" aria-pressed="${c === ''}">${c ? esc(c) + ' (' + cont(x => x.categoria, c) + ')' : 'Todas as categorias'}</button>`).join('');
    $('#f-busca').addEventListener('input', e => { estado.busca = e.target.value; render(); });
    $('#f-modelo').addEventListener('change', e => { estado.modelo = e.target.value; render(); });
    $('#f-local').addEventListener('change', e => { estado.local = e.target.value; render(); });
    $('#f-ordem').addEventListener('change', e => { estado.ordem = e.target.value; render(); });
    $('#f-cat').addEventListener('click', e => {
      const b = e.target.closest('.chip'); if (!b) return;
      estado.cat = b.dataset.cat;
      document.querySelectorAll('.chip').forEach(x => x.setAttribute('aria-pressed', x === b));
      render();
    });
  }
  const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

  function filtrados() {
    const q = norm(estado.busca.trim());
    let l = CARROS.filter(c =>
      (!estado.modelo || c.modelo === estado.modelo) &&
      (!estado.local || c.local === estado.local) &&
      (!estado.cat || c.categoria === estado.cat) &&
      (!q || norm(c.modelo + ' ' + c.placa + ' ' + c.local + ' ' + c.versao).includes(q.replace(/[-\s]/g, '')) || norm(c.modelo + ' ' + c.local).includes(q)));
    const inf = Number.POSITIVE_INFINITY;
    const ord = {
      'preco-asc': (a, b) => (a.preco || inf) - (b.preco || inf),
      'preco-desc': (a, b) => (b.preco || 0) - (a.preco || 0),
      'desc-desc': (a, b) => desc(b) - desc(a),
      'km-asc': (a, b) => (a.km ?? inf) - (b.km ?? inf),
      'modelo': (a, b) => a.modelo.localeCompare(b.modelo, 'pt-BR') || (a.preco || 0) - (b.preco || 0),
    }[estado.ordem];
    return l.sort((a, b) => (a.status !== 'disponivel') - (b.status !== 'disponivel') || ord(a, b));
  }

  // ---------- Cards ----------
  function blocoPreco(c) {
    if (!c.preco) return `<div class="preco-conf">Preço a confirmar</div><div class="fipe">Valor será divulgado em breve</div>`;
    return `<div class="fipe">FIPE <s>${brl(c.fipe)}</s></div>
      <div class="preco">${brl(c.preco)}</div>
      <div class="economia">Economia de ${brl(c.fipe - c.preco)}</div>`;
  }
  function botaoInteresse(c) {
    if (c.status !== 'disponivel') return `<button class="btn btn-primario" disabled>${c.status === 'vendido' ? 'Vendido' : 'Reservado'}</button>`;
    if (encerrado()) return `<button class="btn btn-primario" disabled>Encerrado</button>`;
    if (enviados.has(c.id)) return `<button class="btn btn-primario enviado" data-interesse="${c.id}">✓ Interesse enviado</button>`;
    return `<button class="btn btn-primario" data-interesse="${c.id}">Tenho interesse</button>`;
  }
  function card(c) {
    const d = desc(c);
    const img = c.fotos
      ? `<img src="${foto(c, c.capa, true)}" alt="${esc(c.modelo)} placa ${esc(c.placa)}" loading="lazy" width="560" height="420">`
      : `<div class="sem-foto">${ICON.carro}<span>Fotos em breve</span></div>`;
    return `<article class="card">
      <button class="card-foto" data-detalhe="${c.id}" aria-label="Ver fotos e detalhes de ${esc(c.modelo)}">
        ${img}
        ${d ? `<span class="selo">-${d}% FIPE</span>` : ''}
        ${c.fotos > 1 ? `<span class="qtd-fotos">${c.fotos} fotos</span>` : ''}
        ${c.status !== 'disponivel' ? `<span class="faixa">${c.status === 'vendido' ? 'VENDIDO' : 'RESERVADO'}</span>` : ''}
      </button>
      <div class="card-corpo">
        <span class="card-cat">${esc(c.categoria)}</span>
        <h3>${esc(c.modelo)}</h3>
        <div class="meta">
          ${c.ano ? `<span>${ICON.cal}${c.ano}</span>` : ''}
          <span>${ICON.km}${c.km != null ? num(c.km) + ' km' : 'km a confirmar'}</span>
          ${c.cambio ? `<span>${ICON.cambio}${c.cambio}</span>` : ''}
        </div>
        <div class="local">${ICON.pin}Retirada em <strong>${esc(c.local)}</strong></div>
        <div class="preco-bloco">${blocoPreco(c)}</div>
        <div class="card-acoes">
          <button class="btn btn-secundario" data-detalhe="${c.id}">Ver detalhes</button>
          ${botaoInteresse(c)}
        </div>
      </div>
    </article>`;
  }
  function render() {
    const l = filtrados();
    $('#grade').innerHTML = l.map(card).join('');
    $('#vazio').hidden = l.length > 0;
    $('#resultado').textContent = l.length === CARROS.length ? `${l.length} veículos disponíveis` : `${l.length} de ${CARROS.length} veículos`;
  }

  // ---------- Diálogos ----------
  function abre(d) { if (typeof d.showModal === 'function') d.showModal(); else d.setAttribute('open', ''); document.body.style.overflow = 'hidden'; }
  function fecha(d) { if (d.open) d.close(); }
  document.querySelectorAll('dialog').forEach(d => {
    d.addEventListener('close', () => { if (!document.querySelector('dialog[open]')) document.body.style.overflow = ''; });
    d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-fechar]')) fecha(d); });
  });

  // Detalhes / galeria
  let atual = null, idx = 1;
  const ordemFotos = c => c.lista;
  function mostraFoto(i) {
    const ord = ordemFotos(atual); idx = (i + ord.length) % ord.length;
    $('#dc-foto').src = foto(atual, ord[idx]);
    $('#dc-foto').alt = `${atual.modelo} – foto ${idx + 1} de ${ord.length}`;
    $('#dc-cont').textContent = `${idx + 1} / ${ord.length}`;
    document.querySelectorAll('#dc-minis button').forEach((b, j) => b.classList.toggle('ativa', j === idx));
    const at = document.querySelector('#dc-minis .ativa'); if (at) at.scrollIntoView({ block: 'nearest', inline: 'center' });
  }
  function detalhe(id) {
    const c = CARROS.find(x => x.id === id); atual = c;
    const tem = c.fotos > 0;
    $('.galeria').style.display = tem ? '' : 'none';
    $('#dc-ant').hidden = $('#dc-prox').hidden = c.fotos < 2;
    $('#dc-minis').innerHTML = tem ? ordemFotos(c).map((n, j) => `<button aria-label="Foto ${j + 1}" data-i="${j}"><img src="${foto(c, n, true)}" alt="" loading="lazy"></button>`).join('') : '';
    $('#dc-cat').textContent = c.categoria;
    $('#dc-titulo').textContent = c.modelo;
    $('#dc-placa').textContent = c.placa;
    const d = desc(c);
    $('#dc-precos').innerHTML = c.preco
      ? `<div class="fipe">Tabela FIPE <s>${brl(c.fipe)}</s></div><div class="preco">${brl(c.preco)}</div><div class="economia">${d}% abaixo da FIPE · economia de ${brl(c.fipe - c.preco)}</div>`
      : blocoPreco(c);
    $('#dc-ficha').innerHTML = [
      ['Ano/modelo', c.ano], ['Quilometragem', c.km != null ? num(c.km) + ' km' : 'A confirmar'],
      ['Câmbio', c.cambio], ['Combustível', c.combustivel], ['Local de retirada', c.local],
    ].filter(x => x[1]).map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('');
    $('#dc-versao').textContent = 'Versão: ' + c.versao;
    const b = $('#dc-interesse');
    b.disabled = c.status !== 'disponivel' || encerrado();
    b.textContent = c.status !== 'disponivel' ? (c.status === 'vendido' ? 'Vendido' : 'Reservado') : encerrado() ? 'Manifestações encerradas' : enviados.has(c.id) ? '✓ Interesse enviado – enviar novamente' : 'Tenho interesse';
    b.dataset.interesse = c.id;
    if (tem) mostraFoto(0);
    abre($('#dlg-carro'));
  }
  $('#dc-ant').addEventListener('click', () => mostraFoto(idx - 1));
  $('#dc-prox').addEventListener('click', () => mostraFoto(idx + 1));
  $('#dc-minis').addEventListener('click', e => { const b = e.target.closest('button'); if (b) mostraFoto(+b.dataset.i); });
  document.addEventListener('keydown', e => {
    if (!$('#dlg-carro').open || $('#dlg-form').open || !atual || atual.fotos < 2) return;
    if (e.key === 'ArrowLeft') mostraFoto(idx - 1);
    if (e.key === 'ArrowRight') mostraFoto(idx + 1);
  });
  // Swipe na galeria
  let x0 = null;
  $('.galeria-principal').addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
  $('.galeria-principal').addEventListener('touchend', e => {
    if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null;
    if (Math.abs(dx) > 40 && atual && atual.fotos > 1) mostraFoto(idx + (dx < 0 ? 1 : -1));
  });

  // ---------- Formulário ----------
  let carroForm = null;
  const form = $('#form');
  function abreForm(id) {
    const c = CARROS.find(x => x.id === id); carroForm = c;
    $('#fm-carro').innerHTML = `${c.fotos ? `<img src="${foto(c, c.capa, true)}" alt="">` : '<div class="ph"></div>'}
      <div><b>${esc(c.modelo)}</b><small>Placa ${esc(c.placa)} · ${esc(c.local)}${c.preco ? ' · ' + brl(c.preco) : ''}</small></div>`;
    const salvo = JSON.parse(localStorage.getItem(DADOS_KEY) || '{}');
    ['nome', 'email', 'telefone', 'matricula'].forEach(k => { if (salvo[k] && !form[k].value) form[k].value = salvo[k]; });
    $('#fm-erro').textContent = '';
    form.querySelectorAll('.invalido').forEach(x => x.classList.remove('invalido'));
    form.hidden = false; $('#fm-ok').hidden = true;
    $('#fm-enviar').disabled = false; $('#fm-enviar').textContent = 'Enviar manifestação';
    abre($('#dlg-form'));
  }
  document.addEventListener('click', e => {
    const d = e.target.closest('[data-detalhe]'); if (d) return detalhe(d.dataset.detalhe);
    const i = e.target.closest('[data-interesse]'); if (i && !i.disabled) return abreForm(i.dataset.interesse);
  });
  $('#fm-tel').addEventListener('input', e => {
    const v = e.target.value.replace(/\D/g, '').slice(0, 11);
    e.target.value = v.length > 10 ? `(${v.slice(0, 2)}) ${v.slice(2, 7)}-${v.slice(7)}` : v.length > 6 ? `(${v.slice(0, 2)}) ${v.slice(2, 6)}-${v.slice(6)}` : v.length > 2 ? `(${v.slice(0, 2)}) ${v.slice(2)}` : v;
  });
  function valida() {
    const erros = [];
    const marca = (el, ok, msg) => { el.classList.toggle('invalido', !ok); if (!ok) erros.push(msg); };
    marca(form.nome, form.nome.value.trim().split(/\s+/).length >= 2, 'Informe seu nome completo.');
    marca(form.email, /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.value.trim()), 'Informe um e-mail válido.');
    marca(form.telefone, form.telefone.value.replace(/\D/g, '').length >= 10, 'Informe um telefone com DDD.');
    marca(form.matricula, form.matricula.value.trim().length >= 2, 'Informe sua matrícula.');
    if (!form.aceite.checked) erros.push('É preciso aceitar os termos da campanha.');
    return erros;
  }
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const erros = valida();
    if (erros.length) { $('#fm-erro').textContent = erros[0]; return; }
    if (encerrado()) { $('#fm-erro').textContent = 'O prazo para manifestações foi encerrado.'; return; }
    if (form.site.value) return; // anti-robô
    if (!CFG.urlFormulario) { $('#fm-erro').textContent = 'Formulário ainda não configurado. Tente novamente mais tarde.'; return; }
    const c = carroForm;
    const dados = {
      nome: form.nome.value.trim(), email: form.email.value.trim().toLowerCase(),
      telefone: form.telefone.value.trim(), matricula: form.matricula.value.trim(), aceite: true,
    };
    const envio = Object.assign({}, dados, {
      placa: c.placa, modelo: c.modelo, local: c.local, preco: c.preco || '', fipe: c.fipe || '',
    });
    const btn = $('#fm-enviar'); btn.disabled = true; btn.textContent = 'Enviando…'; $('#fm-erro').textContent = '';
    try {
      const r = await fetch(CFG.urlFormulario, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(envio) });
      const j = await r.json();
      if (!j.ok) throw new Error(j.erro || 'Falha ao registrar.');
      localStorage.setItem(DADOS_KEY, JSON.stringify(dados));
      enviados.add(c.id); localStorage.setItem(ENVIADOS_KEY, JSON.stringify([...enviados]));
      $('#fm-ok-txt').innerHTML = `Recebemos seu interesse no <b>${esc(c.modelo)}</b> (placa ${esc(c.placa)}). ${j.duplicado ? 'Você já tinha manifestado interesse neste veículo, então mantivemos o registro anterior.' : 'Após o encerramento das manifestações, se houver mais de um interessado neste veículo, será feito sorteio. O contemplado será avisado por e-mail.'}<br><br>Você pode manifestar interesse em outros veículos também.`;
      form.hidden = true; $('#fm-ok').hidden = false;
      render();
      if ($('#dlg-carro').open) fecha($('#dlg-carro'));
    } catch (err) {
      $('#fm-erro').textContent = 'Não foi possível enviar agora. Verifique sua conexão e tente de novo. (' + err.message + ')';
      btn.disabled = false; btn.textContent = 'Enviar manifestação';
    }
  });

  // ---------- Abas ----------
  const ABAS = ['veiculos', 'condicoes', 'regras'];
  function mostraAba() {
    const h = location.hash.slice(1);
    const aba = ABAS.includes(h) ? h : 'veiculos';
    ABAS.forEach(a => { $('#aba-' + a).hidden = a !== aba; });
    document.querySelectorAll('.abas a').forEach(a => {
      if (a.dataset.aba === aba) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    if (ABAS.includes(h)) {
      const nav = $('.abas');
      if (nav.getBoundingClientRect().top < 0) nav.scrollIntoView();
    }
  }
  window.addEventListener('hashchange', mostraAba);
  $('#regras-prazo').textContent = PRAZO.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' }).replace(',', ' às');

  // ---------- Início ----------
  mostraAba();
  atualizaPrazo(); setInterval(atualizaPrazo, 60000);
  numeros(); montaFiltros(); render();
})();
