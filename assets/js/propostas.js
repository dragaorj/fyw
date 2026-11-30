/* Fyw · propostas comerciais e tabela de preços (/propostas, dentro do login do painel).
   Lista das propostas salvas, editor com prévia ao vivo, PDF (impressão em página única de 1240 px) e tabela de preços editável.
   Grava no Supabase pela /api/propostas. Se o servidor não responder (ex.: prévia local ou tabela ainda não criada),
   grava neste navegador e avisa no topo. */
(function () {
  'use strict';
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const R = n => 'R$ ' + Math.round(+n || 0).toLocaleString('pt-BR');
  const L = a => (Array.isArray(a) ? a : []).map(x => String(x == null ? '' : x).trim()).filter(Boolean);
  const uid = () => (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => (Math.random() * 16 | 0).toString(16));
  const clone = o => JSON.parse(JSON.stringify(o));
  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const hoje = () => { const d = new Date(); return { longa: d.getDate() + ' de ' + MESES[d.getMonth()] + ' de ' + d.getFullYear(), cod: 'PCF' + String(d.getDate()).padStart(2, '0') + String(d.getMonth() + 1).padStart(2, '0') + d.getFullYear() }; };
  const dataCurta = iso => { try { return new Date(iso).toLocaleDateString('pt-BR'); } catch (e) { return ''; } };

  /* ---------- tabela de preços 2027 (padrão; editável em /propostas#/tabela) ---------- */
  const TAB0 = {
    titulo: 'Tabela de preços 2027',
    versao: 14,
    itens: [
      { id: 'landing', grupo: 'Sites', nome: 'Landing page', desc: 'Página única feita para converter: seções sob medida, formulário com LGPD e até 2 rodadas de ajustes.', tabela: 4500, parceiro: 3500, un: '' },
      { id: 'hotsite', grupo: 'Sites', nome: 'Hotsite', desc: 'Home e até 3 páginas internas, até 2 rodadas de ajustes e 1 ajuste depois da publicação.', tabela: 6500, parceiro: 5000, un: '' },
      { id: 'website', grupo: 'Sites', nome: 'Website', desc: 'Site completo com quantas páginas o projeto pedir, painel de edição e versão bilíngue.', tabela: 11000, parceiro: 8500, un: '' },
      { id: 'agenda', grupo: 'Plataformas', nome: 'Plataforma web, sistema ou app', desc: 'Sistemas sob medida: áreas restritas, painéis administrativos, agendas, cadastros e apps, em até 3 idiomas.', tabela: 12500, parceiro: 10000, un: '', rotulo: 'Proposta comercial para plataforma web' },
      { id: 'portal', grupo: 'Conteúdo', nome: 'Portal ou hub de conteúdo', desc: 'Até 6 páginas e página modelo, filtros por tema, painel de edição, formulário com LGPD e 30 dias de suporte.', tabela: 9000, parceiro: 7000, un: '' },
      { id: 'branding', grupo: 'Marca', nome: 'Branding', desc: 'Marca criada do zero ou renovada: diagnóstico, estratégia, logo, identidade visual, manual da marca e arquivos finais editáveis.', tabela: 12500, parceiro: 10000, un: '' },
      { id: 'manutencao', grupo: 'Continuidade', nome: 'Manutenção e suporte dos sistemas', desc: 'Disponibilidade diária, atualizações, infraestrutura em nuvem e manutenção dos sistemas por 12 meses.', tabela: 2500, parceiro: 2000, un: '/mês' },
      { id: 'mensal', grupo: 'Continuidade', nome: 'Contrato mensal de tecnologia e design', desc: 'Demandas contínuas de sites, sistemas e design gráfico, sem contagem de horas. Mínimo de 3 meses.', tabela: 9000, parceiro: 7000, un: '/mês' }
    ],
    // pacote: seção própria no fim da tabela. Valor fixo (o que fechou com o Impact Minds 2026 & 2027, sem a manutenção);
    // parceiro paga o pacote com desconto
    pacote: { nome: 'Pacote completo', titulo: 'Da marca à plataforma,\nem um só contrato', itens: ['branding', 'hotsite', 'website', 'agenda'], preco: 32000, parceiro: 25000 },
    // combo: website e plataforma fechados juntos saem por um valor menor
    combo: { titulo: 'Website + plataforma juntos', texto: 'Fechando o website e a plataforma no mesmo contrato, os dois saem por um valor menor.', itens: ['website', 'agenda'], preco: 20000, parceiro: 16000 },
    // escopo: deixa claro que cada serviço tem limite e que o valor muda conforme a demanda do contratante
    escopo: { titulo: 'O valor vale para o escopo\ncombinado na proposta', itens: ['Cada serviço inclui só o que está descrito na proposta aprovada.', 'Páginas, funções, idiomas ou rodadas de ajuste a mais mudam o valor e o prazo.', 'Os valores podem mudar conforme a demanda de cada contratante.', 'Qualquer mudança de escopo é combinada antes, por escrito.'] },
    pagamento: ['50% na aprovação e 50% na entrega', 'Até 12x no cartão de crédito (juros da operadora)', '10% de desconto à vista no Pix', 'Valores fechados, sem cobrança por hora']
  };
  let TAB = clone(TAB0);
  const r100 = n => Math.round(n / 100) * 100, r500 = n => Math.round(n / 500) * 500; // preços sempre de 500 em 500
  const pacoteValores = T => {
    const p = T.pacote || {}, its = (p.itens || []).map(id => T.itens.find(x => x.id === id)).filter(Boolean);
    const st = its.reduce((a, x) => a + (+x.tabela || 0), 0), sp = its.reduce((a, x) => a + (+x.parceiro || 0), 0);
    const tabela = +p.preco || st, parceiro = +p.parceiro || r500(tabela * (1 - (+p.parceiroDesconto || 0) / 100));
    return { its, somaTabela: st, somaParceiro: sp, tabela, parceiro, economia: Math.max(0, st - tabela), economiaParceiro: Math.max(0, sp - parceiro) };
  };
  const comboValores = T => {
    const c = T.combo || {}, its = (c.itens || []).map(id => T.itens.find(x => x.id === id)).filter(Boolean);
    const st = its.reduce((a, x) => a + (+x.tabela || 0), 0), sp = its.reduce((a, x) => a + (+x.parceiro || 0), 0);
    return { its, somaTabela: st, somaParceiro: sp, tabela: +c.preco || st, parceiro: +c.parceiro || sp, economia: Math.max(0, st - (+c.preco || st)) };
  };
  const tipos = () => { const v = pacoteValores(TAB), c = comboValores(TAB); return TAB.itens.concat(TAB.combo && c.its.length > 1 ? [{ id: 'combo', nome: TAB.combo.titulo, tabela: c.tabela, parceiro: c.parceiro, un: '', rotulo: 'Proposta comercial para website e plataforma' }] : [], TAB.pacote && v.its.length ? [{ id: 'pacote', nome: TAB.pacote.nome, tabela: v.tabela, parceiro: v.parceiro, un: '' }] : []); };

  /* ---------- armazenamento: servidor (Supabase) ou este navegador ---------- */
  const LK = 'fyw-propostas', LT = 'fyw-tabela-precos', LSEM = 'fyw-propostas-bas', LSEM2 = 'fyw-propostas-pacto', LSEM3 = 'fyw-propostas-lume', LSEM4 = 'fyw-propostas-impacta', LSEM5 = 'fyw-propostas-zvy', LSEM6 = 'fyw-propostas-zvy-pt';
  const lget = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
  const lset = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
  let MODO = 'api';
  const LOCAL = { local: true };
  function local(motivo) {
    if (MODO === 'local') return; MODO = 'local';
    const a = $('#aviso'); a.hidden = false;
    a.innerHTML = '<b>Salvando só neste navegador.</b> ' + esc(motivo) + ' Enquanto isso, as propostas e a tabela ficam guardadas aqui e não aparecem em outros aparelhos.';
  }
  async function api(a, q, body) {
    if (MODO === 'local') throw LOCAL;
    let r;
    try { r = await fetch('/api/propostas?a=' + a + (q || ''), { method: body ? 'POST' : 'GET', credentials: 'same-origin', headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined }); }
    catch (e) { local('O servidor não respondeu.'); throw LOCAL; }
    const json = /json/.test(r.headers.get('content-type') || '');
    const j = json ? await r.json().catch(() => ({})) : {};
    if (r.status === 401) { location.href = '/painel?volta=propostas'; throw new Error('Entre com a senha do painel.'); }
    if (!json || r.status === 404 && !j.erro) { local('O servidor das propostas não está disponível aqui.'); throw LOCAL; }
    if (r.status === 503) { local(j.tabela === false ? 'Falta criar as tabelas no banco: rode o arquivo supabase/propostas.sql no SQL Editor do Supabase.' : (j.erro || 'Banco não conectado.')); throw LOCAL; }
    if (!r.ok) throw new Error(j.erro || ('Erro ' + r.status));
    return j;
  }
  // a agenda chegou a ir para R$ 8.500 / 6.500 por engano; quem gravou assim volta para R$ 12.500 / 10.000
  const agendaNova = d => { if (d && d.tipoId === 'agenda' && d.precoTabela === 'R$ 8.500' && d.preco === 'R$ 6.500') { d.precoTabela = 'R$ 12.500'; d.preco = 'R$ 10.000'; }
    if (d && d.tipoId === 'agenda' && d.preco === 'R$ 10.000') (d.condicoes || []).forEach(c => { if (c && c.k === 'Restante' && c.v === 'Em 2x') c.v = '2x de R$ 2.500 nos meses seguintes'; });
    return d; };
  const lrow = p => ({ id: p.id, titulo: p.dados.titulo, cliente: p.dados.cliente, tipo: p.dados.tipo, preco: p.dados.preco, logo: p.dados.logo, pdfs: p.dados.pdfs, criado: p.criado, atualizado: p.atualizado });
  const store = {
    async list() {
      try {
        const rows = await api('list');
        // propostas guardadas neste navegador antes do banco existir sobem sozinhas
        const loc = lget(LK, []); if (loc.length) { for (const p of loc) await api('save', '', { dados: p.dados }); lset(LK, []); return api('list'); }
        return rows;
      } catch (e) { if (e !== LOCAL) throw e; return lget(LK, []).map(lrow).sort((a, b) => b.atualizado < a.atualizado ? -1 : 1); }
    },
    async get(id) {
      try { const r = await api('get', '&id=' + encodeURIComponent(id)); return { id: r.id, dados: r.dados }; }
      catch (e) { if (e !== LOCAL) throw e; const p = lget(LK, []).find(x => x.id === id); if (!p) throw new Error('Proposta não encontrada.'); return p; }
    },
    async save(id, dados) {
      try { const r = await api('save', '', { id, dados }); return r && r.id; }
      catch (e) {
        if (e !== LOCAL) throw e;
        const list = lget(LK, []), now = new Date().toISOString();
        let p = id && list.find(x => x.id === id); if (!p) { p = { id: id || uid(), criado: now }; list.push(p); }
        p.dados = dados; p.atualizado = now;
        if (!lset(LK, list)) throw new Error('Sem espaço neste navegador: use imagens mais leves.');
        return p.id;
      }
    },
    async del(id) {
      try { await api('del', '&id=' + encodeURIComponent(id), {}); }
      catch (e) { if (e !== LOCAL) throw e; lset(LK, lget(LK, []).filter(x => x.id !== id)); }
    },
    async tabela() { try { return await api('tabela'); } catch (e) { if (e !== LOCAL) throw e; return lget(LT, null); } },
    async tabelaSave(t) { try { return await api('tabela-save', '', { tabela: t }); } catch (e) { if (e !== LOCAL) throw e; lset(LT, t); return t; } }
  };

  /* ---------- modelo de proposta ---------- */
  function nova() {
    const h = hoje();
    return {
      modelo: 'nova', pdfs: [],
      tipoId: '', tipo: '', rotulo: 'Proposta comercial', titulo: 'Nome do projeto', cliente: 'Cliente', logo: '',
      data: h.longa, codigo: h.cod, prazo: 'Até 20 dias úteis', contato: 'fyw.ggwp@gmail.com',
      objetivo: '', objetivoTexto: ['', ''],
      publicoTitulo: 'Para quem estamos construindo', publico: [],
      demo: { ativo: false, titulo: 'Como funciona', nota: '', sessoes: [] },
      estruturaTag: 'Estrutura do projeto', estruturaTitulo: 'O que vamos construir', estrutura: [{ t: '', itens: [] }, { t: '', itens: [] }], funcionalidades: [],
      cronogramaTitulo: 'No ar em até 20 dias úteis',
      etapas: [{ t: 'Planejamento', periodo: 'Dias 1 a 5', desc: '' }, { t: 'Desenvolvimento', periodo: 'Dias 6 a 16', desc: '' }, { t: 'Publicação', periodo: 'Dias 17 a 20', desc: '' }],
      cronogramaNota: 'Prazo contado a partir da aprovação da proposta, da definição do escopo e do recebimento dos materiais.',
      beneficiosTitulo: 'O que o evento ganha', beneficios: [],
      parceiro: false, precoTabela: '', preco: '', selo: '', precoNota: 'Condição parceiro Fyw 2027, para quem fecha 6 serviços no ano ou uma proposta anual.',
      escopo: [],
      condicoes: [{ k: 'Entrada', v: '50% na aprovação' }, { k: 'Restante', v: 'Na entrega' }, { k: 'No cartão', v: 'Até 12x (juros da operadora)' }, { k: 'À vista no Pix', v: '10% de desconto' }],
      proximos: ['Aprovação da proposta', 'Pagamento da entrada', 'Reunião de início do projeto'],
      assinaturaCliente: '',
      legal: 'Os dados e informações desta proposta têm caráter formal e ilustrativo. Prazos, recursos e valores podem ser ajustados em reuniões posteriores ou por necessidades identificadas durante a execução. Com a assinatura, as partes concordam com todos os termos aqui descritos. Proposta confidencial, destinada exclusivamente à empresa solicitante; é vedada sua divulgação sem autorização expressa da Fyw.'
    };
  }
  const B = '/assets/img/propostas/bas/';
  function bas() {
    const d = nova();
    return Object.assign(d, {
      modelo: 'bas',
      tipoId: 'agenda', tipo: 'Plataforma de agenda e programação', rotulo: 'Proposta comercial para plataforma de programação', titulo: 'Plataforma oficial de programação', cliente: 'Bio Amazon Summit', logo: B + 'logo.svg',
      data: '12 de novembro de 2026', codigo: 'PCF12112026', prazo: 'Até 20 dias úteis',
      objetivo: 'Agenda, palestrantes e trilhas do Bio Amazon Summit em uma única experiência digital.',
      objetivoTexto: ['A plataforma será administrável por um painel online, com atualizações em tempo real feitas pela própria equipe, de qualquer lugar.', 'Os participantes encontram as informações do evento com rapidez em qualquer dispositivo, enquanto a equipe organizadora mantém total autonomia para gerenciar e publicar os conteúdos.'],
      publico: ['Participantes e visitantes', 'Palestrantes, painelistas e convidados', 'Patrocinadores e parceiros', 'Equipe organizadora', 'Imprensa e mídia especializada', 'Representantes governamentais', 'Empresas e investidores', 'Público nacional e internacional'],
      demo: { ativo: true, titulo: 'Como a agenda funciona', nota: 'Exemplo real da agenda do Impacta Mais 2026, desenvolvida pela Fyw.', sessoes: [
        { hora: '09:00', titulo: 'Performance de Lira  ·  Marina Viski e Angelo Lazzari', pessoas: '', fotos: [], dur: '15 min', trilha: 'Atrações artísticas', local: 'Palco principal', cor: '#C026D3' },
        { hora: '09:30', titulo: 'Abertura oficial', pessoas: 'Luciana Inácia Gomes, Philippe Figueiredo, Eduardo Zdanowicz e Pablo Handl', fotos: [B + 'luciana.webp', B + 'philippe.webp', B + 'eduardo.webp'], dur: '60 min', trilha: 'Temas transversais', local: 'Palco principal', cor: '#FF6A2B' },
        { hora: '10:30', titulo: 'O Brasil tem jeito? Democracia, confiança e caminhos possíveis para o futuro', pessoas: 'Creomar de Souza, Izabella Teixeira, Paulo Hartung e Andréa Álvares', fotos: [B + 'creomar.webp', B + 'izabella.webp', B + 'paulo.webp'], dur: '60 min', trilha: 'Temas transversais', local: 'Palco principal', cor: '#FF6A2B' }
      ] },
      estruturaTag: 'Estrutura da plataforma',
      estrutura: [
        { t: 'Portal oficial de programação', itens: ['Destaques do evento', 'Principais palestrantes', 'Informações institucionais', 'Acesso à agenda'] },
        { t: 'Agenda inteligente', itens: ['Visualização em lista, grade e cards', 'Busca e filtros', 'Programação completa', 'Organização automática por horário'] },
        { t: 'Sessões', itens: ['Horários e salas', 'Trilhas temáticas', 'Formatos de conteúdo', 'Detalhes das atividades'] },
        { t: 'Palestrantes', itens: ['Perfil profissional', 'Biografia resumida', 'Organização e cargo', 'Sessões vinculadas'] }
      ],
      funcionalidades: ['Atualização em tempo real', 'Responsivo (celular, tablet e desktop)', 'Acessibilidade (WCAG 2.1)', 'Segurança (SSL e LGPD)'],
      etapas: [
        { t: 'Planejamento', periodo: 'Dias 1 a 5', desc: 'Requisitos, arquitetura da informação e aprovação do escopo.' },
        { t: 'Desenvolvimento', periodo: 'Dias 6 a 16', desc: 'Front-end, back-end e integrações da plataforma.' },
        { t: 'Publicação', periodo: 'Dias 17 a 20', desc: 'Testes, configuração e publicação da plataforma.' }
      ],
      beneficios: ['Programação centralizada em uma única plataforma', 'Mais autonomia para a equipe organizadora', 'Menos erros operacionais durante o evento', 'Melhor experiência para participantes e palestrantes', 'Imagem mais forte para patrocinadores e parceiros', 'Estrutura pronta para as próximas edições'],
      parceiro: true, precoTabela: 'R$ 12.500', preco: 'R$ 8.000',
      escopo: ['Desenvolvimento completo da plataforma', 'Painel administrativo para a equipe', 'Versões em português, inglês e espanhol', 'Integração com Google Agenda', 'Configuração e publicação', 'Servidores, backup e recuperação de dados inclusos'],
      condicoes: [{ k: 'Condição de pagamento', v: 'Somente à vista no Pix' }],
      proximos: ['Aprovação da proposta', 'Pagamento à vista no Pix', 'Reunião de início do projeto'],
      assinaturaCliente: 'Bio Amazon Summit'
    });
  }

  const PG = '/assets/img/propostas/pacto/', PACTO = 'Pacto Global Rede Brasil';
  function pacto() {
    const d = nova();
    return Object.assign(d, {
      modelo: 'pacto',
      tipoId: 'portal', tipo: 'Portal ou hub de conteúdo', rotulo: 'Proposta comercial para hub de conteúdo', titulo: 'Portal Pacto Global', cliente: PACTO, logo: PG + 'logo.svg',
      data: '23 de novembro de 2026', codigo: 'PCF23112026', prazo: 'Até 10 dias',
      objetivo: 'Todas as frentes de engajamento da Rede Brasil em um único portal.',
      objetivoTexto: ['Um hub que reúne Plataformas de Ação, Movimentos, GTs & HUBs e Programas do Pacto Global da ONU no Brasil, com navegação por tema, tipo e nível de compromisso.', 'O portal substitui a comunicação dispersa por e-mails e PDFs e conduz a empresa por uma jornada clara: descobrir, entender, manifestar interesse e acompanhar. Desenvolvido em Next.js, com conteúdo estruturado para crescer sem retrabalho no código.'],
      publico: ['Empresas participantes da Rede Brasil', 'Pontos focais de sustentabilidade e ESG', 'Empresas em processo de adesão', 'Pequenas e médias empresas (SPARK)', 'Lideranças e C-level dos Movimentos', 'Time interno do Pacto Global'],
      estruturaTag: 'Estrutura do projeto',
      estrutura: [
        { t: 'Diagnóstico e conteúdo', itens: ['Levantamento de materiais', 'Padronização das iniciativas', 'Regras do diagnóstico'] },
        { t: 'Arquitetura do hub', itens: ['6 páginas do portal', 'Página modelo de iniciativa', 'Filtros por tema, tipo e compromisso', 'Painel administrativo (CMS)'] },
        { t: 'Design e desenvolvimento', itens: ['Layout responsivo por ODS', 'Desenvolvimento em Next.js', 'Formulário e LGPD', 'Performance e SEO'] },
        { t: 'Entrega e ajustes', itens: ['Duas rodadas de ajustes', 'Ajuste pós-publicação', '30 dias de suporte técnico'] }
      ],
      funcionalidades: ['Responsivo (celular, tablet e desktop)', 'Painel de edição (CMS)', 'Segurança (SSL e LGPD)', 'Publicação na Vercel'],
      cronogramaTitulo: 'No ar em até 10 dias',
      etapas: [
        { t: 'Planejamento', periodo: '', desc: 'Recebimento do conteúdo, consolidação das informações e aprovação do direcionamento.' },
        { t: 'Desenvolvimento', periodo: '', desc: 'Criação do layout, desenvolvimento do portal e ajustes solicitados pelo cliente.' },
        { t: 'Publicação e suporte', periodo: '', desc: 'Testes, validação do DPO, publicação e suporte técnico por 30 dias.' }
      ],
      cronogramaNota: 'Prazo de 10 dias contado a partir da aprovação da proposta, com suporte técnico por 30 dias após a publicação.',
      beneficiosTitulo: 'O que a Rede Brasil ganha',
      beneficios: ['Visão única do ecossistema de engajamento da Rede Brasil', 'Menos dúvidas recorrentes e trocas manuais de e-mail', 'Recomendação de iniciativas conforme a maturidade ESG da empresa', 'Leads qualificados, já com o contexto da iniciativa de interesse', 'Novas iniciativas, temas e eventos sem desenvolvimento adicional', 'Experiência alinhada à identidade do Pacto Global e dos ODS'],
      parceiro: false, precoTabela: 'R$ 8.600', preco: 'R$ 7.500',
      escopo: ['Planejamento e validação do conteúdo', 'Layout das 6 páginas e do modelo de iniciativa', 'Desenvolvimento em Next.js com filtros, diagnóstico e formulário', 'Testes, validação do DPO e publicação na Vercel', 'Ajustes finais e 30 dias de suporte'],
      condicoes: [{ k: 'Entrada', v: '50% na aprovação' }, { k: 'Restante', v: 'Na entrega do projeto' }, { k: 'No cartão', v: 'Até 12x (juros da operadora)' }, { k: 'À vista no Pix', v: '10% de desconto' }],
      assinaturaCliente: PACTO
    });
  }

  // site da clínica LUME Sorrisos (Nova Iguaçu): o site já está pronto em lumesorrisos.pages.dev; a proposta cobre ajustes, domínio oficial e suporte
  const LU = '/assets/img/propostas/lume/', LUME = 'LUME Sorrisos Personalizados';
  function lume() {
    const d = nova();
    return Object.assign(d, {
      modelo: 'lume',
      tipoId: 'landing', tipo: 'Landing page', rotulo: 'Proposta comercial para site', titulo: 'Site oficial da LUME', cliente: LUME, logo: LU + 'logo.svg',
      data: '24 de novembro de 2026', codigo: 'PCF24112026', prazo: 'Até 7 dias',
      objetivo: 'Um site à altura dos sorrisos que a LUME devolve.',
      objetivoTexto: ['O site apresenta a clínica, os tratamentos e a equipe, mostra resultados reais e leva o paciente direto para o agendamento, pelo formulário ou pelo WhatsApp. Foi pensado primeiro para o celular, onde a maioria dos pacientes pesquisa.', 'Feito sob medida, leve e rápido, com o sorriso em 3D para explorar, galeria de vídeos da clínica e estrutura pronta para o Google e para as buscas por IA. A versão completa já está no ar para avaliação em lumesorrisos.pages.dev.'],
      publico: ['Pacientes de Nova Iguaçu e região', 'Quem busca lentes, facetas ou clareamento', 'Quem pensa em alinhadores ou ortodontia', 'Quem precisa de reabilitação oral', 'Pacientes que chegam pelo Google e pelo Instagram', 'Quem prefere agendar pelo WhatsApp'],
      estruturaTag: 'Estrutura do site', estruturaTitulo: 'O que já está pronto',
      estrutura: [
        { t: 'Primeira impressão', itens: ['Abertura com o antes e depois do sorriso', 'Os 6 tratamentos explicados', 'Depoimentos e nota 5,0 no Google'] },
        { t: 'A clínica', itens: ['História da LUME', 'Equipe e doutores, com o Instagram de cada um', 'Galeria com 8 vídeos da clínica'] },
        { t: 'Planejamento e resultados', itens: ['Sorriso em 3D para explorar', 'Etapas do planejamento', 'Antes e depois de clareamento', 'Dúvidas frequentes'] },
        { t: 'Agendamento', itens: ['Formulário que abre em qualquer botão do site', 'Pedido enviado direto no WhatsApp', 'Mapa e como chegar', 'Política de privacidade (LGPD)'] }
      ],
      funcionalidades: ['Responsivo (celular, tablet e desktop)', 'Menu de acessibilidade', 'SEO e buscas por IA', 'Segurança (SSL e LGPD)', 'Publicação na Cloudflare'],
      cronogramaTitulo: 'No ar em até 7 dias',
      etapas: [
        { t: 'Ajustes', periodo: '', desc: 'Revisão do site com a equipe da LUME, com até 2 rodadas de ajustes em textos, fotos e tratamentos.' },
        { t: 'Domínio e publicação', periodo: '', desc: 'Ligação do lumesorrisos.com.br, certificado de segurança (SSL) e publicação no domínio oficial.' },
        { t: 'Google e suporte', periodo: '', desc: 'Cadastro no Google Search Console, link do site no Perfil da Empresa no Google e suporte técnico por 30 dias.' }
      ],
      cronogramaNota: 'Prazo de 7 dias contado a partir da aprovação da proposta e do pagamento da entrada. O domínio fica registrado no Registro.br em nome da clínica.',
      beneficiosTitulo: 'O que a LUME ganha',
      beneficios: ['Presença profissional no Google e nas buscas por IA', 'Pedidos de avaliação direto no WhatsApp da clínica', 'Pacientes que já chegam entendendo o tratamento', 'Menos dúvidas repetidas, com as respostas no site', 'A nota 5,0 do Google à vista de quem pesquisa', 'Site leve, que abre rápido no celular'],
      parceiro: false, precoTabela: 'R$ 4.375', preco: 'R$ 3.500', selo: 'Black Friday · 20% de desconto', // valor cheio com 20% de desconto da Black Friday da Fyw (novembro de 2026)
      escopo: ['Site completo e sob medida, já pronto', 'Sorriso em 3D, galeria de vídeos e antes e depois', 'Agendamento pelo formulário e pelo WhatsApp', 'SEO, dados estruturados e política de privacidade', 'Publicação no domínio oficial e 30 dias de suporte'],
      condicoes: [{ k: 'Entrada', v: '50% na aprovação' }, { k: 'Restante', v: 'Na publicação do site' }, { k: 'No cartão', v: 'Até 12x (juros da operadora)' }, { k: 'À vista no Pix', v: '10% de desconto' }],
      proximos: ['Aprovação da proposta', 'Pagamento da entrada', 'Ajustes e publicação do site'],
      assinaturaCliente: LUME
    });
  }

  // Impacta Mais 2027 (Fórum de Economia de Impacto, organizado com a Yellow Eventos): mesmo combo website + plataforma da edição 2026
  const IMG = '/assets/img/propostas/impacta/', IMPACTA = 'Impacta Mais';
  function impacta() {
    const d = nova();
    return Object.assign(d, {
      modelo: 'impacta',
      tipoId: 'combo', tipo: 'Website + plataforma juntos', rotulo: 'Proposta comercial para website e plataforma', titulo: 'Site oficial e plataforma do Impacta Mais 2027', cliente: IMPACTA, logo: IMG + 'logo.svg',
      data: '25 de novembro de 2026', codigo: 'PCF25112026', prazo: 'Lançamento em 14/12',
      objetivo: 'O site e a plataforma do Impacta Mais 2027, do lançamento ao encerramento.',
      objetivoTexto: ['Uma nova versão do site oficial, só em português, com abas de conteúdo na mesma estrutura da edição 2026, e a plataforma em que a equipe cadastra palestrantes e sessões.', 'O projeto acompanha a edição inteira: lançamento com local, data e convocatória de conteúdo, abertura das vendas, programação completa durante o evento e ajustes finais até o encerramento, em junho de 2027.'],
      publico: ['Investidores', 'Empreendedores de impacto', 'Aceleradoras', 'Lideranças corporativas', 'Lideranças periféricas', 'Institutos e fundações', 'Academia', 'Gestores públicos'],
      demo: { ativo: true, titulo: 'A agenda de 2026, pronta para 2027', nota: 'Exemplo real da agenda do Impacta Mais 2026, desenvolvida pela Fyw.', sessoes: bas().demo.sessoes },
      estruturaTag: 'Estrutura do projeto',
      estrutura: [
        { t: 'Site oficial', itens: ['Página inicial com local, data e chamadas', 'Abas de conteúdo como no site de 2026', 'Informações práticas e como chegar', 'Contato e imprensa'] },
        { t: 'Plataforma de programação', itens: ['Cadastro de palestrantes e sessões pela equipe', 'Agenda com busca e filtros', 'Perfil de cada palestrante', 'Atualização em tempo real'] },
        { t: 'Patrocinadores', itens: ['Logos dos patrocinadores e apoiadores', 'Links para os sites das marcas', 'Novas marcas entram ao longo do projeto'] },
        { t: 'Manutenção e administração', itens: ['Atualizações até o encerramento do projeto', 'Acompanhamento das demandas com a equipe', 'Servidores, backup e segurança'] }
      ],
      funcionalidades: ['Site em português', 'Responsivo (celular, tablet e desktop)', 'Painel de edição para a equipe', 'Segurança (SSL e LGPD)', 'Integração com a plataforma de vendas'],
      cronogramaTitulo: 'No ar em 14 de dezembro',
      etapas: [
        { t: 'Lançamento do site', periodo: 'Até 14/12/2026', desc: 'Local, data e conteúdo básico para a convocatória de conteúdo, com a identidade visual recebida até 04/12.' },
        { t: 'Abertura das vendas', periodo: 'Até 15/02/2027', desc: 'Página de vendas no ar e conteúdo do evento construído junto com a equipe.' },
        { t: 'Evento e encerramento', periodo: 'Até o fim de junho de 2027', desc: 'Programação completa na plataforma durante o evento e ajustes finais até o encerramento.' }
      ],
      cronogramaNota: 'Datas combinadas com a equipe do Impacta Mais. O evento deve acontecer entre a última semana de maio e a primeira semana de junho de 2027.',
      beneficiosTitulo: 'O que o Impacta Mais ganha',
      beneficios: ['Todas as informações do evento em um só lugar', 'Atualização contínua até o encerramento', 'Equipe com autonomia para cadastrar palestrantes e sessões', 'Mais visibilidade para patrocinadores e parceiros', 'Estrutura já testada na edição 2026', 'Site e plataforma com o mesmo time, num só contrato'],
      parceiro: true, precoTabela: 'R$ 20.000', preco: 'R$ 16.000',
      escopo: ['Site oficial da edição 2027, em português', 'Plataforma de palestrantes e sessões', 'Área de patrocinadores com os logos', 'Manutenção e administração até o encerramento', 'Servidores, backup e segurança inclusos'],
      condicoes: [{ k: 'Entrada (50%)', v: 'R$ 8.000 na aprovação' }, { k: 'Restante', v: '3x de R$ 2.666,67' }, { k: 'No cartão', v: 'Até 12x (juros da operadora)' }, { k: 'À vista no Pix', v: '10% de desconto' }],
      assinaturaCliente: IMPACTA
    });
  }

  // ZVY: loja de perfumes com app (Android e iOS) e uma segunda loja de produtos de limpeza; proposta em inglês
  const ZV = '/assets/img/propostas/zvy/', ZVY = 'ZVY';
  function zvy() {
    const d = nova();
    return Object.assign(d, {
      modelo: 'zvy', en: true,
      tipoId: '', tipo: 'E-commerce, 3D and mobile app', rotulo: 'Commercial proposal for e-commerce, 3D and mobile app', titulo: 'Two online stores, 3D and the ZVY app', cliente: ZVY, logo: ZV + 'logo.svg',
      data: 'November 26, 2026', codigo: 'PCF26112026', prazo: 'Up to 90 days',
      objetivo: 'Two online stores, 3D product visuals and a mobile app, built as one digital ecosystem for ZVY.',
      objetivoTexto: ['ZVY gets an online perfume store and a second online store for cleaning products, such as laundry detergent. Each store has its own catalog, checkout and admin panel.', 'The products come to life with 3D modeling and animations, and the perfume store also gets its own app for Android and iOS, so customers can browse and buy from their phones.'],
      publicoTitulo: 'Who we are building for',
      publico: ['Perfume shoppers', 'Households buying cleaning products', 'Customers who shop on their phones', 'Repeat buyers', 'The ZVY team managing products and orders'],
      estruturaTag: 'Project structure', estruturaTitulo: 'What we will build',
      estrutura: [
        { t: 'ZVY perfume store', itens: ['Product catalog and collections', 'Product pages with sizes and details', 'Cart and secure checkout', 'Admin panel for products and orders'] },
        { t: 'Cleaning products store', itens: ['Catalog by category', 'Product pages with sizes and quantities', 'Cart and secure checkout', 'Admin panel for products and orders'] },
        { t: '3D modeling and animation', itens: ['3D models of the products', 'Product animations for the stores', '3D viewing on the product pages', 'Renders for social media and ads'] },
        { t: 'ZVY app for Android and iOS', itens: ['Perfume catalog and search', 'Cart, checkout and order tracking', 'Push notifications', 'Publishing on Google Play and the App Store'] }
      ],
      funcionalidades: ['Responsive (mobile, tablet and desktop)', 'Payments with Pix and credit card', 'Security (SSL and LGPD)', 'SEO and analytics'],
      cronogramaTitulo: 'Live in up to 90 days',
      etapas: [
        { t: 'Planning and design', periodo: 'Weeks 1 to 3', desc: 'Requirements, store and app layouts, the product list for the 3D work and scope approval.' },
        { t: 'Development and 3D', periodo: 'Weeks 4 to 10', desc: 'Both stores, the app, the 3D models and animations, and the payment integrations.' },
        { t: 'Testing and launch', periodo: 'Weeks 11 to 13', desc: 'Testing, store publishing, app submission to Google Play and the App Store, and launch.' }
      ],
      cronogramaNota: 'Timeline counted from proposal approval, scope definition and receipt of brand materials and product content. App store review times depend on Google and Apple.',
      beneficiosTitulo: 'What ZVY gains',
      beneficios: ['Two stores selling online, each with its own identity', 'Products shown in 3D, closer to the real thing', 'An app that brings perfume customers back', 'One team for the stores, the 3D work and the app', 'Autonomy to manage products and orders', 'A structure ready to grow with new products'],
      parceiro: false, precoTabela: '', preco: '$70,000', precoObs: '', selo: '',
      valores: [{ k: 'ZVY online perfume store', v: '$20,000' }, { k: 'Online cleaning products store', v: '$20,000' }, { k: 'ZVY app for Android and iOS', v: '$30,000' }, { k: '3D modeling and animations', v: 'Included' }, { k: 'Publishing and 30 days of support', v: 'Included' }],
      escopo: ['ZVY online perfume store', 'Online cleaning products store', '3D modeling and animations', 'ZVY app for Android and iOS', 'Publishing and 30 days of support'],
      condicoes: [{ k: 'Down payment', v: '50% on approval' }, { k: 'Balance', v: 'On delivery' }, { k: 'Credit card', v: 'Up to 12 monthly installments (card fees apply)' }, { k: 'Paid upfront', v: '10% discount' }],
      proximos: ['Proposal approval', 'Down payment', 'Project kickoff meeting'],
      assinaturaCliente: ZVY,
      legal: 'The information in this proposal is formal and illustrative. Timelines, resources and prices may be adjusted in later meetings or due to needs identified during the project. By signing, both parties agree to all the terms described here. This proposal is confidential and intended solely for the requesting company; it may not be shared without the express authorization of Fyw.'
    });
  }

  const ZVY_PT = 'Duas lojas virtuais, 3D e o app da ZVY';
  function zvyPt() {
    const d = nova();
    return Object.assign(d, {
      modelo: 'zvypt', en: false,
      tipoId: '', tipo: 'Lojas virtuais, 3D e aplicativo', rotulo: 'Proposta comercial para lojas virtuais, 3D e aplicativo', titulo: ZVY_PT, cliente: ZVY, logo: ZV + 'logo.svg',
      data: '26 de novembro de 2026', codigo: 'PCF26112026', prazo: 'Até 90 dias',
      objetivo: 'Duas lojas virtuais, produtos em 3D e um aplicativo, num único ecossistema digital para a ZVY.',
      objetivoTexto: ['A ZVY ganha uma loja virtual de perfumes e uma segunda loja virtual de produtos de limpeza, como sabão em pó. Cada loja tem seu próprio catálogo, checkout e painel administrativo.', 'Os produtos ganham vida com modelagem e animações em 3D, e a loja de perfumes ganha também um aplicativo próprio para Android e iOS, para o cliente navegar e comprar pelo celular.'],
      publicoTitulo: 'Para quem estamos construindo',
      publico: ['Quem compra perfumes', 'Famílias que compram produtos de limpeza', 'Clientes que compram pelo celular', 'Clientes que voltam a comprar', 'A equipe da ZVY que cuida de produtos e pedidos'],
      estruturaTag: 'Estrutura do projeto', estruturaTitulo: 'O que vamos construir',
      estrutura: [
        { t: 'Loja de perfumes da ZVY', itens: ['Catálogo de produtos e coleções', 'Páginas de produto com tamanhos e detalhes', 'Carrinho e checkout seguro', 'Painel administrativo de produtos e pedidos'] },
        { t: 'Loja de produtos de limpeza', itens: ['Catálogo por categoria', 'Páginas de produto com tamanhos e quantidades', 'Carrinho e checkout seguro', 'Painel administrativo de produtos e pedidos'] },
        { t: 'Modelagem e animação 3D', itens: ['Modelos 3D dos produtos', 'Animações dos produtos para as lojas', 'Visualização em 3D nas páginas de produto', 'Imagens para redes sociais e anúncios'] },
        { t: 'App da ZVY para Android e iOS', itens: ['Catálogo de perfumes e busca', 'Carrinho, checkout e acompanhamento do pedido', 'Notificações push', 'Publicação no Google Play e na App Store'] }
      ],
      funcionalidades: ['Responsivo (celular, tablet e desktop)', 'Pagamento com Pix e cartão de crédito', 'Segurança (SSL e LGPD)', 'SEO e análise de dados'],
      cronogramaTitulo: 'No ar em até 90 dias',
      etapas: [
        { t: 'Planejamento e design', periodo: 'Semanas 1 a 3', desc: 'Requisitos, layouts das lojas e do app, lista de produtos para o 3D e aprovação do escopo.' },
        { t: 'Desenvolvimento e 3D', periodo: 'Semanas 4 a 10', desc: 'As duas lojas, o app, os modelos e animações em 3D e as integrações de pagamento.' },
        { t: 'Testes e lançamento', periodo: 'Semanas 11 a 13', desc: 'Testes, publicação das lojas, envio do app ao Google Play e à App Store e lançamento.' }
      ],
      cronogramaNota: 'Prazo contado a partir da aprovação da proposta, da definição do escopo e do recebimento dos materiais da marca e do conteúdo dos produtos. O tempo de análise das lojas de aplicativos depende do Google e da Apple.',
      beneficiosTitulo: 'O que a ZVY ganha',
      beneficios: ['Duas lojas vendendo online, cada uma com sua identidade', 'Produtos em 3D, mais perto do real', 'Um app que traz o cliente de perfumes de volta', 'Um só time para as lojas, o 3D e o app', 'Autonomia para cuidar de produtos e pedidos', 'Estrutura pronta para crescer com novos produtos'],
      parceiro: false, precoTabela: '', preco: 'R$ 100.000', precoObs: '', selo: '',
      valores: [{ k: 'Loja virtual de perfumes da ZVY', v: 'R$ 25.000' }, { k: 'Loja virtual de produtos de limpeza', v: 'R$ 25.000' }, { k: 'App da ZVY para Android e iOS', v: 'R$ 50.000' }, { k: 'Modelagem e animações em 3D', v: 'Incluso' }, { k: 'Publicação e 30 dias de suporte', v: 'Incluso' }],
      escopo: ['Loja virtual de perfumes da ZVY', 'Loja virtual de produtos de limpeza', 'Modelagem e animações em 3D', 'App da ZVY para Android e iOS', 'Publicação e 30 dias de suporte'],
      condicoes: [{ k: 'Entrada', v: '50% na aprovação' }, { k: 'Restante', v: 'Na entrega' }, { k: 'No cartão', v: 'Até 12x (juros da operadora)' }, { k: 'À vista no Pix', v: '10% de desconto' }],
      proximos: ['Aprovação da proposta', 'Pagamento da entrada', 'Reunião de início do projeto'],
      assinaturaCliente: ZVY
    });
  }

  /* ---------- documento (HTML igual ao modelo de página única do Figma) ---------- */
  const IC = {
    clock: '<svg class="ico" width="16" height="16" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    mic: '<svg class="ico" width="16" height="16" viewBox="0 0 24 24" style="margin-top:3px"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
    cal: '<svg class="ico" width="18" height="18" viewBox="0 0 24 24"><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4M12 13v4M10 15h4"/></svg>',
    check: '<svg class="ck" viewBox="0 0 28 28"><circle cx="14" cy="14" r="14" fill="#C8F53C"/><path d="M9 14.5l3.2 3.2L19 11" fill="none" stroke="#0B0B0B" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };
  const logoFyw = '<svg viewBox="0 0 804 513" aria-label="Fyw"><use href="#fyw-logo"/></svg>';
  const glows = '<i class="gl" style="left:660px;top:-300px;width:760px;height:680px;background:#C8F53C;--c:rgba(200,245,60,.36);opacity:.36"></i><i class="gl" style="left:-340px;top:440px;width:760px;height:700px;background:#7B5CFF;--c:rgba(123,92,255,.42);opacity:.42"></i><i class="gl" style="left:720px;top:640px;width:640px;height:520px;background:#2F6BFF;--c:rgba(47,107,255,.3);opacity:.3"></i>';
  const chips = a => '<div class="chips">' + L(a).map(x => '<span class="chip co"><i class="dot"></i>' + esc(x) + '</span>').join('') + '</div>';
  const br = s => esc(s).replace(/\n/g, '<br>');

  const TXT = {
    pt: { obj: 'Objetivo', pub: 'Público-alvo', demo: 'Demonstração', est: 'Estrutura do projeto', func: 'Funcionalidades', crono: 'Cronograma', ben: 'Benefícios', inv: 'Investimento', invT: 'Investimento total', parc: 'Valor exclusivo para parceiros Fyw', normal: 'Valor normal', desc: 'Desconto de ', ant: 'Valor anterior', esc: 'Escopo da entrega', vals: 'Valores por item', prox: 'Próximos passos', contr: 'Contratante', data: 'Data', cod: 'Código', prazo: 'Prazo', cont: 'Contato', prop: 'Proposta comercial', logo: 'Logo do cliente', para: 'Preparada para ' },
    en: { obj: 'Objective', pub: 'Target audience', demo: 'Demo', est: 'Project structure', func: 'Features', crono: 'Timeline', ben: 'Benefits', inv: 'Investment', invT: 'Total investment', parc: 'Exclusive Fyw partner price', normal: 'Regular price', desc: 'Discount of ', ant: 'Previous price', esc: 'Delivery scope', vals: 'Itemized pricing', prox: 'Next steps', contr: 'Client', data: 'Date', cod: 'Code', prazo: 'Delivery', cont: 'Contact', prop: 'Commercial proposal', logo: 'Client logo', para: 'Prepared for ' }
  };
  function doc(d) {
    let n = 0; const T = TXT[d.en ? 'en' : 'pt'];
    const tag = nome => '<div class="tag"><b class="rot">' + String(++n).padStart(2, '0') + '</b><span class="rot">' + esc(nome) + '</span></div>';
    const S = [];
    const obj = L(d.objetivoTexto);
    if (d.objetivo || obj.length) S.push('<section class="sec">' + tag(T.obj) + (d.objetivo ? '<h2 class="t1">' + br(d.objetivo) + '</h2>' : '') + (obj.length ? '<div class="two co">' + obj.map(p => '<p>' + br(p) + '</p>').join('') + '</div>' : '') + '</section>');
    if (L(d.publico).length) S.push('<section class="sec">' + tag(T.pub) + '<h2 class="t1">' + br(d.publicoTitulo) + '</h2>' + chips(d.publico) + '</section>');
    const dm = d.demo || {};
    if (dm.ativo && (dm.sessoes || []).length) {
      S.push('<section class="sec">' + tag(T.demo) + '<h2 class="t1">' + br(dm.titulo) + '</h2><div class="demo">' + dm.sessoes.map(s => {
        const c = s.cor || '#FF6A2B', f = L(s.fotos);
        return '<div class="hora cp">' + IC.clock + '<span>' + esc(s.hora) + '</span></div>' +
          '<div class="ss" style="--c:' + esc(c) + '">' + (f.length ? '<div class="av">' + f.map(u => '<img src="' + esc(u) + '" alt="">').join('') + '</div>' : '') +
          '<div class="si"><p class="t3">' + esc(s.titulo) + '</p>' + (s.pessoas ? '<p class="pp cp">' + IC.mic + '<span>' + esc(s.pessoas) + '</span></p>' : '') + (s.dur ? '<p class="du cp">' + IC.clock + '<span>' + esc(s.dur) + '</span></p>' : '') + '</div>' +
          '<div class="st">' + (s.trilha ? '<span class="et cp" style="background:color-mix(in srgb,' + esc(c) + ' 14%,#fff);color:color-mix(in srgb,' + esc(c) + ' 78%,#000)">' + esc(s.trilha) + '</span>' : '') + (s.local ? '<span class="et cp">' + esc(s.local) + '</span>' : '') + '<span class="cal">' + IC.cal + '</span></div></div>';
      }).join('') + '</div>' + (dm.nota ? '<p class="note cp">' + esc(dm.nota) + '</p>' : '') + '</section>');
    }
    const est = (d.estrutura || []).filter(c => c.t || L(c.itens).length), fn = L(d.funcionalidades);
    if (est.length || fn.length) S.push('<section class="sec">' + tag(d.estruturaTag || T.est) + '<h2 class="t1">' + br(d.estruturaTitulo) + '</h2>' +
      (est.length ? '<div class="grid" style="--n:' + (est.length % 3 === 0 && est.length % 2 ? 3 : est.length === 1 ? 1 : 2) + '">' + est.map(c => '<div class="card"><i class="dot"></i><p class="t3">' + esc(c.t) + '</p><ul class="cp">' + L(c.itens).map(x => '<li>' + esc(x) + '</li>').join('') + '</ul></div>').join('') + '</div>' : '') +
      (fn.length ? '<p class="rot flab">' + T.func + '</p>' + chips(fn) : '') + '</section>');
    const et = (d.etapas || []).filter(e => e.t || e.desc);
    if (et.length) S.push('<section class="sec">' + tag(T.crono) + '<h2 class="t1">' + br(d.cronogramaTitulo) + '</h2><div class="tl">' + et.map((e, i) => '<div><b class="n rot">' + String(i + 1).padStart(2, '0') + '</b><p class="t3">' + esc(e.t) + '</p>' + (e.periodo ? '<p class="rot mut">' + esc(e.periodo) + '</p>' : '') + (e.desc ? '<p class="cp mut">' + esc(e.desc) + '</p>' : '') + '</div>').join('') + '</div>' + (d.cronogramaNota ? '<p class="note cp">' + esc(d.cronogramaNota) + '</p>' : '') + '</section>');
    if (L(d.beneficios).length) S.push('<section class="sec">' + tag(T.ben) + '<h2 class="t1">' + br(d.beneficiosTitulo) + '</h2><div class="ben" style="--r:' + Math.ceil(L(d.beneficios).length / 2) + '">' + L(d.beneficios).map(b => '<div>' + IC.check + '<span class="co">' + esc(b) + '</span></div>').join('') + '</div></section>');
    if (d.preco || L(d.escopo).length) {
      const cd = (d.condicoes || []).filter(c => c.k || c.v);
      const num = v => +String(v || '').replace(/[^\d,]/g, '').replace(',', '.') || 0, desc = !d.parceiro && num(d.precoTabela) > num(d.preco) && num(d.preco) ? num(d.precoTabela) - num(d.preco) : 0;
      S.push('<section class="sec">' + tag(T.inv) + '<div class="inv"><div class="vr"><div class="vl"><p class="rot o6">' + T.invT + '</p>' +
        (d.parceiro ? '<span class="sp rot">' + T.parc + '</span>' + (d.precoTabela ? '<p class="co o7">' + T.normal + ': <s>' + esc(d.precoTabela) + '</s></p>' : '') : desc ? '<span class="sp rot">' + (d.selo ? esc(d.selo) : T.desc + R(desc)) + '</span><p class="co o7">' + T.ant + ': <s>' + esc(d.precoTabela) + '</s></p>' : '') +
        '<p class="pg">' + esc(d.preco) + '</p>' + (d.parceiro && d.precoNota ? '<p class="cp o7">' + esc(d.precoNota) + '</p>' : '') + (d.precoObs ? '<p class="cp o7">' + br(d.precoObs) + '</p>' : '') + '</div>' +
        ((d.valores || []).filter(v => v.k || v.v).length ? '<div class="vl"><p class="rot o6">' + T.vals + '</p><dl class="vals">' + d.valores.filter(v => v.k || v.v).map(v => '<div><dt class="co">' + esc(v.k) + '</dt><dd class="co">' + esc(v.v) + '</dd></div>').join('') + '</dl></div>' : L(d.escopo).length ? '<div class="vl"><p class="rot o6">' + T.esc + '</p><ul class="co">' + L(d.escopo).map(x => '<li>' + esc(x) + '</li>').join('') + '</ul></div>' : '<div></div>') + '</div>' +
        (cd.length ? '<div class="cd">' + cd.map(c => '<div><p class="rot o5">' + esc(c.k) + '</p><p class="cv">' + esc(c.v) + '</p></div>').join('') + '</div>' : '') + '</div></section>');
    }
    const px = L(d.proximos);
    const fim = '<section class="sec">' + (px.length ? '<p class="rot pxl">' + T.prox + '</p><div class="nx">' + px.map((p, i) => '<div><i class="co">' + (i + 1) + '</i><span class="co">' + esc(p) + '</span></div>').join('') + '</div>' : '') +
      '<div class="sg"><div><p class="cp">' + esc(d.assinaturaCliente || d.cliente) + '  ·  ' + T.contr + '</p></div><div class="fy"><img class="ass" src="/assets/img/propostas/assinatura-fyw.svg?v=2" alt="Assinatura Fyw" width="314" height="283"><p class="cp">Fyw  ·  CNPJ 27.354.079/0001-05</p></div></div>' +
      (d.legal ? '<p class="lg cp">' + esc(d.legal) + '</p>' : '') + '<div class="ft cp"><span>fyw.com.br  ·  fyw.ggwp@gmail.com</span><span>' + esc(d.codigo) + '</span></div></section>';
    const meta = [[T.data, d.data], [T.cod, d.codigo], [T.prazo, d.prazo], [T.cont, d.contato]].filter(m => m[1]);
    return '<div class="pdoc"><header class="ph">' + glows + '<div class="in"><div class="top">' + logoFyw + '<span class="pill rot"><i></i>' + T.prop + '</span></div><div class="grow"></div>' +
      '<div class="row"><div class="lgbox' + (d.logo ? '' : ' vazio') + '">' + (d.logo ? '<img src="' + esc(d.logo) + '" alt="' + esc(d.cliente) + '">' : '<span class="rot o5">' + T.logo + '</span>') + '</div><i class="div"></i>' +
      '<div class="col"><p class="rot lima">' + esc(d.rotulo) + '</p><h1 class="t1">' + br(d.titulo) + '</h1><p class="co o7">' + T.para + esc(d.cliente) + '</p></div></div>' +
      '<div class="line"></div><div class="meta">' + meta.map(m => '<div><p class="rot o5">' + m[0] + '</p><p class="co">' + esc(m[1]) + '</p></div>').join('') + '</div></div></header>' +
      '<div class="pb">' + S.join('') + fim + '</div></div>';
  }

  function tdoc(T) {
    const grupos = []; for (const x of T.itens) { let g = grupos.find(g => g.n === x.grupo); if (!g) grupos.push(g = { n: x.grupo, it: [] }); g.it.push(x); }
    let n = 0;
    const meses = 'JFMAMJJASOND'.split('').map((m, i) => '<span class="' + (i % 2 ? 'on' : '') + '">' + m + '</span>').join('');
    const pv = pacoteValores(T), pk = T.pacote || {};
    const sv = x => '<div class="sv"><p class="t3">' + esc(x.nome) + '</p><p class="cp">' + esc(x.desc) + '</p><div class="pr"><div class="tb"><span class="rot">Tabela</span><s>' + R(x.tabela) + esc(x.un) + '</s></div><div class="pa"><span class="rot">Parceiro</span><b>' + R(x.parceiro) + esc(x.un) + '</b></div></div></div>';
    const cv = comboValores(T), cb = T.combo || {};
    const cmb = '<div class="cmb"><div class="cl"><span class="bd rot">Combo</span><h3 class="t3">' + esc(cb.titulo) + '</h3><p class="cp">' + esc(cb.texto) + '</p></div>' +
      '<div class="cr"><p class="sep"><span class="rot o5">Separados</span><s class="co o5">' + R(cv.somaTabela) + '</s></p><p class="pg">' + R(cv.tabela) + '</p>' + (cv.economia ? '<span class="off rot">Economia de ' + R(cv.economia) + '</span>' : '') +
      '<div class="pp2"><span class="rot">Parceiro</span><b>' + R(cv.parceiro) + '</b></div></div></div>';
    const grp = nome => '<div class="grp"><b>' + String(++n).padStart(2, '0') + '</b><h2 class="t2">' + esc(nome) + '</h2></div>';
    return '<div class="pdoc tdoc"><header class="ph">' + glows.replace(/top:640px/, 'top:300px') + '<div class="in"><div class="top">' + logoFyw + '<span class="pill rot"><i></i>' + esc(T.titulo) + '</span></div>' +
      '<div class="hx"><p class="rot lima">Valores fixos para 2027</p><h1 class="t1">Preços fixos para sites,<br>sistemas e marcas</h1><p class="co o7">Valor fechado, sem cobrança por hora. Clientes parceiros pagam menos em todos os serviços.</p></div></div></header>' +
      '<div class="pb"><div class="pbox"><div class="hd"><div><p class="rot">Condição parceiro</p><h2 class="t2">Como virar parceiro Fyw</h2></div><span class="bd rot">Preço de parceiro em todos os serviços</span></div>' +
      '<div class="op"><div><p class="rot">Opção 1</p><p class="t3">6 serviços em 12 meses</p><p class="cp">Um serviço fechado a cada 2 meses ao longo do ano.</p><div class="mes">' + meses + '</div></div>' +
      '<div><p class="rot">Opção 2</p><p class="t3">Um ano inteiro de uma vez</p><p class="cp">Fechar uma proposta que cubra os 12 meses do ano.</p><div class="ano"><span>Jan</span><span>12 meses</span><span>Dez</span></div></div></div></div>' +
      grupos.map(g => grp(g.n) + '<div class="svc">' + g.it.map(sv).join('') + '</div>' + (cv.its.length > 1 && g.it.includes(cv.its[cv.its.length - 1]) ? cmb : '')).join('') +
      (pv.its.length ? grp(pk.nome || 'Pacote') + '<div class="pkg">' + '<i class="gl" style="left:560px;top:-260px;width:620px;height:480px;background:#C8F53C;--c:rgba(200,245,60,.3);opacity:.3"></i><i class="gl" style="left:-260px;top:180px;width:600px;height:480px;background:#7B5CFF;--c:rgba(123,92,255,.38);opacity:.38"></i>' +
        '<div class="pl"><p class="rot lima">Os ' + pv.its.length + ' serviços juntos, valor fixo</p><h3 class="t2">' + br(pk.titulo) + '</h3><ul>' + pv.its.map(x => '<li><i></i><span class="co">' + esc(x.nome) + '</span><small class="cp"><s>' + R(x.tabela) + '</s><b>' + R(x.parceiro) + '</b></small></li>').join('') + '</ul></div>' +
        '<div class="pr2"><p class="sep"><span class="rot o5">Separados</span><s class="co o5">' + R(pv.somaTabela) + '</s></p>' + (pv.economia ? '<span class="off rot">Economia de ' + R(pv.economia) + '</span>' : '') + '<p class="rot o6">Valor do pacote</p><p class="pg">' + R(pv.tabela) + '</p>' +
        '<div class="pp2"><p class="rot lima">Parceiro Fyw</p><b>' + R(pv.parceiro) + '</b>' + (pv.economiaParceiro ? '<p class="cp o6">' + R(pv.economiaParceiro) + ' a menos que os serviços separados.</p>' : '') + '</div></div></div>' : '') +
      (T.escopo && L(T.escopo.itens).length ? '<div class="esc"><div><p class="rot">Escopo e limites</p><h2 class="t2">' + br(T.escopo.titulo) + '</h2></div><ul class="cp">' + L(T.escopo.itens).map(x => '<li>' + esc(x) + '</li>').join('') + '</ul></div>' : '') +
      '<div class="pgto"><div><p class="rot lima">Condições de pagamento</p><h2 class="t2">Do mesmo jeito em<br>todos os serviços</h2></div><ul class="cp">' + L(T.pagamento).map(x => '<li>' + esc(x) + '</li>').join('') + '</ul></div>' +
      '<div class="ft cp"><span>fyw.com.br  ·  fyw.ggwp@gmail.com</span><span>CNPJ 27.354.079/0001-05</span></div></div></div>';
  }

  /* ---------- prévia em escala e PDF ---------- */
  function preview(html) {
    const box = $('#pvs'), pv = $('#pv');
    box.innerHTML = html;
    const el = box.firstElementChild;
    const fit = () => { const w = Math.min(1240, pv.clientWidth - 2 * parseFloat(getComputedStyle(pv).paddingLeft)); const k = w / 1240; el.style.transform = 'scale(' + k + ')'; box.style.width = w + 'px'; box.style.height = el.offsetHeight * k + 'px'; };
    fit(); el.querySelectorAll('img').forEach(i => i.complete || i.addEventListener('load', fit)); document.fonts && document.fonts.ready.then(fit);
    preview.fit = fit;
  }
  addEventListener('resize', () => preview.fit && preview.fit());
  // No PDF o Chrome guarda cada brilho como uma imagem recortada com transparência, e alguns leitores mostram as bordas
  // dessas imagens como linhas finas. Aqui os brilhos de cada bloco viram um fundo único e opaco, do tamanho do bloco.
  function achataBrilhos(raiz) {
    const blocos = [...new Set([...raiz.querySelectorAll('.gl')].map(g => g.parentElement))];
    for (const b of blocos) {
      const R = b.getBoundingClientRect(), k = 2, cv = document.createElement('canvas');
      cv.width = Math.round(R.width * k); cv.height = Math.round(R.height * k);
      const x = cv.getContext('2d'); x.fillStyle = getComputedStyle(b).backgroundColor || '#0B0B0B'; x.fillRect(0, 0, cv.width, cv.height);
      for (const g of b.querySelectorAll(':scope > .gl')) {
        const r = g.getBoundingClientRect(), c = getComputedStyle(g).getPropertyValue('--c').trim(), m = c.match(/rgba?\(([^)]+)\)/);
        if (!m) continue; const [cr, cg, cb] = m[1].split(',').map(s => s.trim()), cor = c, zero = 'rgba(' + cr + ',' + cg + ',' + cb + ',0)';
        x.save(); x.translate((r.left - R.left + r.width / 2) * k, (r.top - R.top + r.height / 2) * k); x.scale(r.width / 2 * k, r.height / 2 * k);
        const gr = x.createRadialGradient(0, 0, 0, 0, 0, 1); gr.addColorStop(0, cor); gr.addColorStop(.6, cor); gr.addColorStop(1, zero);
        x.fillStyle = gr; x.fillRect(-1, -1, 2, 2); x.restore();
      }
      b.querySelectorAll(':scope > .gl').forEach(g => g.remove());
      b.style.backgroundImage = 'url(' + cv.toDataURL('image/jpeg', .95) + ')'; b.style.backgroundSize = '100% 100%';
    }
  }
  async function pdf(html, nome) {
    const p = $('#print'); p.innerHTML = html;
    // mede com o documento renderizado fora da tela (escondido, a altura sai zerada e o rodapé cai numa 2ª página)
    p.style.cssText = 'display:block;position:absolute;left:-99999px;top:0;width:1240px';
    await (document.fonts ? document.fonts.ready : Promise.resolve());
    await Promise.all([...p.querySelectorAll('img')].map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; })));
    await new Promise(r => setTimeout(r, 80));
    achataBrilhos(p);
    const h = Math.ceil(p.firstElementChild.getBoundingClientRect().height) + 2; // 2 px de folga: nunca sobra conteúdo para outra página
    p.style.cssText = '';
    let st = $('#pagesz'); if (!st) { st = document.createElement('style'); st.id = 'pagesz'; document.head.appendChild(st); }
    st.textContent = '@page { size: 1240px ' + h + 'px; margin: 0 }';
    const t = document.title; document.title = nome.replace(/[\\/:*?"<>|]/g, '-');
    setTimeout(() => { window.print(); document.title = t; }, 60);
  }
  // o #print precisa ter altura medida: fica fora da tela, mas com layout
  $('#print').style.cssText = 'position:absolute;left:-99999px;top:0;display:block';
  const nomePdf = d => (d.en ? 'Fyw Commercial Proposal - ' : 'Proposta Fyw - ') + (d.cliente || 'Cliente') + ' - ' + (d.titulo || 'Projeto').replace(/\n/g, ' ');

  /* ---------- imagens enviadas (logo e fotos) ---------- */
  const lerArquivo = f => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(f); });
  const reduz = (src, max, quadrado) => new Promise(ok => {
    const im = new Image(); im.onload = () => {
      let w = im.naturalWidth, h = im.naturalHeight, sx = 0, sy = 0, sw = w, sh = h;
      if (quadrado) { const m = Math.min(w, h); sx = (w - m) / 2; sy = (h - m) / 2; sw = sh = m; w = h = Math.min(max, m); }
      else { const k = Math.min(1, max / Math.max(w, h)); w = Math.round(w * k); h = Math.round(h * k); }
      const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(im, sx, sy, sw, sh, 0, 0, w, h);
      ok(c.toDataURL(quadrado ? 'image/jpeg' : 'image/png', .86));
    }; im.onerror = () => ok(src); im.src = src;
  });
  async function imagem(f, tipo) {
    if (!f) return '';
    if (f.size > 3e6) { alert('Imagem muito pesada (máx. 3 MB).'); return ''; }
    const src = await lerArquivo(f);
    if (/svg/.test(f.type)) return src;                 // SVG entra como está (fica nítido no PDF)
    return tipo === 'foto' ? reduz(src, 160, true) : reduz(src, 900, false);
  }

  /* ---------- editor da proposta ---------- */
  let ID = null, D = null, salvo = true, fila = Promise.resolve(), tSalvar = 0, tPrev = 0;
  const get = (o, p) => p.split('.').reduce((a, k) => a == null ? a : a[k], o);
  const set = (o, p, v) => { const ks = p.split('.'); const last = ks.pop(); const t = ks.reduce((a, k) => a[k] == null ? (a[k] = {}) : a[k], o); t[last] = v; };
  const vin = (lab, k, o = {}) => '<label class="f"><span>' + lab + '</span>' + (o.area ? '<textarea data-k="' + k + '" rows="' + (o.rows || 3) + '">' + esc(get(D, k)) + '</textarea>' : '<input data-k="' + k + '" value="' + esc(get(D, k)) + '"' + (o.ph ? ' placeholder="' + esc(o.ph) + '"' : '') + '>') + (o.dica ? '<small>' + o.dica + '</small>' : '') + '</label>';
  const vls = (lab, k, dica, rows) => '<label class="f"><span>' + lab + '</span><textarea data-l="' + k + '" rows="' + (rows || 4) + '">' + esc(L(get(D, k)).join('\n')) + '</textarea><small>' + (dica || 'Um item por linha.') + '</small></label>';
  const box = (num, t, html, open, pad) => '<details class="bx"' + (open ? ' open' : '') + '><summary><i>' + num + '</i>' + t + '</summary><div class="bd">' + html + (pad ? '<div class="rs"><button class="x" type="button" ' + pad + '>Voltar ao padrão</button></div>' : '') + '</div></details>';
  // campos de cada seção da proposta (para "Voltar ao padrão" por seção)
  const SECOES = {
    capa: ['logo', 'tipoId', 'tipo', 'rotulo', 'titulo', 'cliente', 'data', 'codigo', 'prazo', 'contato'],
    objetivo: ['objetivo', 'objetivoTexto'], publico: ['publicoTitulo', 'publico'], demo: ['demo'],
    estrutura: ['estruturaTag', 'estruturaTitulo', 'estrutura', 'funcionalidades'], crono: ['cronogramaTitulo', 'etapas', 'cronogramaNota'],
    ben: ['beneficiosTitulo', 'beneficios'], inv: ['parceiro', 'precoTabela', 'preco', 'precoObs', 'selo', 'precoNota', 'escopo', 'valores', 'condicoes'], fim: ['proximos', 'assinaturaCliente', 'legal']
  };
  const modeloDe = d => d.modelo === 'bas' ? bas() : d.modelo === 'pacto' ? pacto() : d.modelo === 'lume' ? lume() : d.modelo === 'impacta' ? impacta() : d.modelo === 'zvy' ? zvy() : d.modelo === 'zvypt' ? zvyPt() : nova();
  let antes = null, tAntes = null, tUndo = 0;
  const mostraDesfazer = () => { const u = $('#undo'); if (!u) return; u.hidden = false; clearTimeout(tUndo); tUndo = setTimeout(() => { const v = $('#undo'); if (v) v.hidden = true; }, 20000); };
  const agora = () => new Date().toISOString();
  const quando = iso => { try { const d = new Date(iso); return d.toLocaleDateString('pt-BR') + ' às ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } };
  const rep = (t, del, html) => '<div class="rep"><div class="rh"><span>' + t + '</span><button class="x" type="button" data-del="' + del + '">Remover</button></div>' + html + '</div>';

  /* ---------- idioma: PT | EN na mesma proposta ---------- */
  function idiomaUI() {
    const box = $('#lang'); if (!box) return;
    if (!D) { box.hidden = true; return; }
    box.hidden = false; const at = D.en ? 'en' : 'pt';
    box.innerHTML = [['pt', 'PT'], ['en', 'EN']].map(([k, t]) => '<button type="button" data-lang="' + k + '" class="' + (k === at ? 'on' : '') + '" title="' + (k === at ? 'Idioma atual' : (D.outro ? 'Trocar para ' : 'Criar versão em ') + t) + '">' + t + '</button>').join('');
  }
  function trocaIdioma(para) {
    if (!D || (D.en ? 'en' : 'pt') === para) return;
    if (!D.outro) {
      if (!confirm('Criar a versão em ' + (para === 'en' ? 'inglês' : 'português') + ' desta proposta? Ela começa com o mesmo texto, para você traduzir.')) return;
      const c = clone(D); c.en = para === 'en'; c.pdfs = []; D.outro = c;
    }
    const o = D.outro, cur = clone(D); delete cur.outro; delete o.outro; o.outro = cur; D = o;
    mudou(true);
  }
  document.addEventListener('click', e => { const b = e.target.closest('#lang [data-lang]'); if (b) trocaIdioma(b.dataset.lang); });
  function form() {
    idiomaUI();
    const abertos = [...document.querySelectorAll('#form details')].map(x => x.open);
    const tp = tipos();
    const capa =
      '<div class="up"><div class="th">' + (D.logo ? '<img src="' + esc(D.logo) + '" alt="">' : '<span>Sem logo</span>') + '</div><div class="bt"><label class="btn">Enviar logo<input type="file" accept="image/svg+xml,image/png,image/webp,image/jpeg" data-up="logo"></label>' + (D.logo ? '<button class="x" type="button" data-nologo>Tirar logo</button>' : '') + '</div></div>' +
      '<label class="f"><span>Tipo de projeto</span><select data-tipo>' + '<option value="">Personalizado (sem tabela)</option>' + tp.map(x => '<option value="' + esc(x.id) + '"' + (x.id === D.tipoId ? ' selected' : '') + '>' + esc(x.nome) + ' · ' + R(x.tabela) + esc(x.un || '') + '</option>').join('') + '</select><small>Puxa o valor da tabela de preços. Dá para mudar o valor depois, em Investimento.</small></label>' +
      '<label class="chk"><input type="checkbox" data-k="parceiro"' + (D.parceiro ? ' checked' : '') + '>Cliente parceiro Fyw (preço de parceiro)</label>' +
      vin('Nome do projeto', 'titulo', { area: true, rows: 2 }) + vin('Cliente (para quem é a proposta)', 'cliente') + vin('Frase acima do nome do projeto', 'rotulo') +
      '<div class="g2">' + vin('Data', 'data') + vin('Código', 'codigo') + vin('Prazo', 'prazo') + vin('Contato', 'contato') + '</div>';
    const objetivo = vin('Objetivo (título grande)', 'objetivo', { area: true, rows: 2 }) + vin('Texto 1', 'objetivoTexto.0', { area: true }) + vin('Texto 2', 'objetivoTexto.1', { area: true });
    const publico = vin('Título', 'publicoTitulo') + vls('Para quem estamos construindo', 'publico', 'Um público por linha.', 6);
    const dm = D.demo;
    const demo = '<label class="chk"><input type="checkbox" data-k="demo.ativo"' + (dm.ativo ? ' checked' : '') + '>Mostrar demonstração na proposta</label>' + vin('Título', 'demo.titulo') +
      dm.sessoes.map((s, i) => rep('Sessão ' + (i + 1), 'demo.sessoes.' + i,
        '<div class="g3">' + vin('Horário', 'demo.sessoes.' + i + '.hora') + vin('Duração', 'demo.sessoes.' + i + '.dur') + '<label class="f"><span>Cor</span><input type="color" data-k="demo.sessoes.' + i + '.cor" value="' + esc(s.cor || '#FF6A2B') + '"></label></div>' +
        vin('Título da sessão', 'demo.sessoes.' + i + '.titulo', { area: true, rows: 2 }) + vin('Palestrantes', 'demo.sessoes.' + i + '.pessoas') +
        '<div class="g2">' + vin('Trilha', 'demo.sessoes.' + i + '.trilha') + vin('Local', 'demo.sessoes.' + i + '.local') + '</div>' +
        '<div class="f"><span>Fotos dos palestrantes</span><div class="fotos">' + L(s.fotos).map((u, j) => '<span class="ft"><img src="' + esc(u) + '" alt=""><button type="button" data-fdel="' + i + '.' + j + '" aria-label="Tirar foto">×</button></span>').join('') + '<label class="btn">Adicionar<input type="file" accept="image/*" multiple data-up="foto.' + i + '"></label></div></div>')).join('') +
      '<button class="add" type="button" data-add="demo.sessoes">+ Adicionar sessão</button>' + vin('Nota abaixo', 'demo.nota');
    const estrutura = vin('Etiqueta da seção', 'estruturaTag') + vin('Título', 'estruturaTitulo') +
      D.estrutura.map((c, i) => rep('Bloco ' + (i + 1), 'estrutura.' + i, vin('Nome do bloco', 'estrutura.' + i + '.t') + vls('Itens', 'estrutura.' + i + '.itens'))).join('') +
      '<button class="add" type="button" data-add="estrutura">+ Adicionar bloco</button>' + vls('Funcionalidades', 'funcionalidades');
    const crono = vin('Título', 'cronogramaTitulo') + D.etapas.map((e, i) => rep('Etapa ' + (i + 1), 'etapas.' + i, '<div class="g2">' + vin('Nome', 'etapas.' + i + '.t') + vin('Período', 'etapas.' + i + '.periodo') + '</div>' + vin('O que acontece', 'etapas.' + i + '.desc', { area: true, rows: 2 }))).join('') +
      '<button class="add" type="button" data-add="etapas">+ Adicionar etapa</button>' + vin('Nota', 'cronogramaNota', { area: true, rows: 2 });
    const ben = vin('Título', 'beneficiosTitulo') + vls('Benefícios', 'beneficios', 'Um por linha. Fica melhor com número par (2 colunas).', 6);
    const inv = '<div class="g2">' + vin('Valor final', 'preco', { ph: 'R$ 10.000' }) + vin('Valor anterior (riscado)', 'precoTabela', { ph: 'R$ 12.500', dica: 'Aparece riscado sempre que for maior que o valor final, com o desconto ao lado.' }) + '</div>' + vin('Observação do valor (ex.: conversão de moeda)', 'precoObs', { area: true, rows: 2 }) + vin('Selo do desconto', 'selo', { ph: 'Desconto de R$ 2.500', dica: 'Em branco, o selo mostra o valor do desconto. Ex.: Black Friday · 20% de desconto.' }) + vin('Nota do valor de parceiro', 'precoNota', { area: true, rows: 2 }) +
      vls('Escopo da entrega', 'escopo', 'Um item por linha.', 6) +
      (D.valores = D.valores || []).map((c, i) => rep('Item ' + (i + 1), 'valores.' + i, '<div class="g2">' + vin('Item', 'valores.' + i + '.k') + vin('Valor', 'valores.' + i + '.v') + '</div>')).join('') +
      '<button class="add" type="button" data-add="valores">+ Adicionar item com valor</button>' +
      D.condicoes.map((c, i) => rep('Condição ' + (i + 1), 'condicoes.' + i, '<div class="g2">' + vin('Título', 'condicoes.' + i + '.k') + vin('Valor', 'condicoes.' + i + '.v') + '</div>')).join('') +
      '<button class="add" type="button" data-add="condicoes">+ Adicionar condição</button>';
    const fim = vls('Próximos passos', 'proximos', 'Um por linha (até 3 ficam lado a lado).', 3) + vin('Nome na assinatura do cliente', 'assinaturaCliente', { ph: D.cliente }) + vin('Texto legal', 'legal', { area: true, rows: 5 });
    $('#form').innerHTML = '<div class="eh"><a class="btn" href="#/"><svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg>Propostas</a><button class="btn" type="button" data-padrao="tudo">Voltar tudo ao padrão</button><button class="btn del" type="button" data-excluir>Excluir</button><button class="x" type="button" id="undo" data-desfazer hidden>Desfazer</button><span class="st" id="st"></span></div>' +
      box('01', 'Capa e tipo', capa, true, 'data-padrao="capa"') + box('02', 'Objetivo', objetivo, false, 'data-padrao="objetivo"') + box('03', 'Público-alvo', publico, false, 'data-padrao="publico"') +
      box('04', 'Demonstração', demo, false, 'data-padrao="demo"') + box('05', 'Estrutura', estrutura, false, 'data-padrao="estrutura"') + box('06', 'Cronograma', crono, false, 'data-padrao="crono"') +
      box('07', 'Benefícios', ben, false, 'data-padrao="ben"') + box('08', 'Investimento', inv, false, 'data-padrao="inv"') + box('09', 'Fechamento', fim, false, 'data-padrao="fim"');
    document.querySelectorAll('#form details').forEach((x, i) => { if (abertos.length) x.open = !!abertos[i]; });
    status();
  }
  const status = (m) => { const s = $('#st'); if (!s) return; s.className = 'st' + (salvo && !m ? ' ok' : ''); s.textContent = m || (salvo ? (MODO === 'local' ? 'Salvo neste navegador' : 'Salvo') : 'Salvando…'); };
  function mudou(refazForm) {
    salvo = false; status();
    if (refazForm) form();
    clearTimeout(tPrev); tPrev = setTimeout(() => preview(doc(D)), refazForm ? 0 : 120);
    clearTimeout(tSalvar); tSalvar = setTimeout(salvar, 700);
  }
  function salvar() {
    const dados = clone(D);
    fila = fila.then(async () => {
      try { const id = await store.save(ID, dados); if (id && id !== ID) { ID = id; try { history.replaceState(null, '', '#/p/' + id); } catch (e) {} } salvo = true; status(); }
      catch (e) { status('Não salvou: ' + e.message); }
    });
    return fila;
  }
  function aplicaTipo() {
    const x = tipos().find(t => t.id === D.tipoId); if (!x) return;
    D.tipo = x.nome;
    D.precoTabela = R(x.tabela) + (x.un || '');
    D.preco = (D.parceiro ? R(x.parceiro) : R(x.tabela)) + (x.un || '');
  }
  $('#form').addEventListener('input', e => {
    if (!D) return;
    const t = e.target, k = t.dataset.k, l = t.dataset.l;
    if (k) { set(D, k, t.type === 'checkbox' ? t.checked : t.value); if (k === 'parceiro') { aplicaTipo(); form(); } if (k === 'cliente' && $('[data-k=assinaturaCliente]')) $('[data-k=assinaturaCliente]').placeholder = t.value; mudou(k === 'parceiro'); }
    else if (l) { set(D, l, t.value.split('\n').map(s => s.trim()).filter(Boolean)); mudou(); }
  });
  $('#form').addEventListener('change', async e => {
    if (!D) return;
    const t = e.target;
    if (t.matches('[data-tipo]')) {
      D.tipoId = t.value; const x = tipos().find(y => y.id === t.value);
      if (x) { D.rotulo = x.rotulo || ('Proposta comercial para ' + x.nome.charAt(0).toLowerCase() + x.nome.slice(1)); aplicaTipo(); }
      return mudou(true);
    }
    const up = t.dataset.up; if (!up) return;
    const files = [...t.files]; t.value = '';
    if (up === 'logo') { const v = await imagem(files[0], 'logo'); if (v) { D.logo = v; mudou(true); } return; }
    const i = +up.split('.')[1], s = D.demo.sessoes[i];
    for (const f of files) { const v = await imagem(f, 'foto'); if (v) s.fotos = L(s.fotos).concat(v); }
    mudou(true);
  });
  const NOVOS = { 'demo.sessoes': () => ({ hora: '', titulo: '', pessoas: '', fotos: [], dur: '', trilha: '', local: '', cor: '#FF6A2B' }), estrutura: () => ({ t: '', itens: [] }), etapas: () => ({ t: '', periodo: '', desc: '' }), valores: () => ({ k: '', v: '' }), condicoes: () => ({ k: '', v: '' }) };
  $('#form').addEventListener('click', async e => {
    if (!D) return;
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.add) { get(D, b.dataset.add).push(NOVOS[b.dataset.add]()); return mudou(true); }
    if (b.dataset.del) { const p = b.dataset.del.split('.'), i = +p.pop(); get(D, p.join('.')).splice(i, 1); return mudou(true); }
    if (b.dataset.fdel) { const [i, j] = b.dataset.fdel.split('.').map(Number); D.demo.sessoes[i].fotos.splice(j, 1); return mudou(true); }
    if (b.hasAttribute('data-nologo')) { D.logo = ''; return mudou(true); }
    if (b.dataset.padrao) {
      const k = b.dataset.padrao, M = modeloDe(D);
      if (k === 'tudo') { if (!confirm('Voltar a proposta inteira ao modelo padrão? Tudo o que foi escrito nela será trocado.')) return; antes = clone(D); M.pdfs = L(D.pdfs); D = M; }
      else { antes = clone(D); for (const f of SECOES[k]) D[f] = clone(M[f]); if (k === 'inv' && D.tipoId) aplicaTipo(); }
      mudou(true); mostraDesfazer(); return;
    }
    if (b.hasAttribute('data-desfazer')) { if (antes) { D = antes; antes = null; mudou(true); } return; }
    if (b.hasAttribute('data-excluir')) { if (!confirm('Excluir a proposta "' + (D.titulo || '') + '"? Não dá para desfazer.')) return; clearTimeout(tSalvar); await fila; if (ID) await store.del(ID); ID = null; location.hash = '#/'; }
  });

  /* ---------- tabela de preços (editável) ---------- */
  let tTab = 0;
  const fmtN = v => (+v || 0) ? (+v).toLocaleString('pt-BR') : '';
  const pctTxt = x => (+x.tabela && +x.parceiro && +x.parceiro < +x.tabela) ? 'Parceiro paga ' + Math.round((1 - x.parceiro / x.tabela) * 100) + '% a menos (economia de ' + R(x.tabela - x.parceiro) + (x.un || '') + ')' : '';
  const money = (lab, k, v) => '<label class="f"><span>' + lab + '</span><span class="money"><i>R$</i><input data-t="' + k + '" data-m value="' + esc(fmtN(v)) + '" inputmode="numeric"></span></label>';
  function tform() {
    const abertos = [...document.querySelectorAll('#form details')].map(x => x.open);
    const grupos = [...new Set(TAB.itens.map(x => x.grupo))], g0 = new Set(TAB0.itens.map(x => x.grupo));
    const pv = pacoteValores(TAB), pk = TAB.pacote;
    const svc = i => {
      const x = TAB.itens[i], k = 'itens.' + i;
      return '<div class="svx"><div class="sh"><input class="nm" data-t="' + k + '.nome" value="' + esc(x.nome) + '" aria-label="Nome do serviço"><button class="x" type="button" data-del="' + k + '">Remover</button></div>' +
        '<div class="g3">' + money('Tabela', k + '.tabela', x.tabela) + money('Parceiro', k + '.parceiro', x.parceiro) +
        '<label class="f"><span>Cobrança</span><select data-t="' + k + '.un"><option value=""' + (x.un ? '' : ' selected') + '>Valor único</option><option value="/mês"' + (x.un === '/mês' ? ' selected' : '') + '>Por mês</option></select></label></div>' +
        '<small class="pct" data-pct="' + i + '">' + pctTxt(x) + '</small>' +
        '<label class="f"><span>Descrição</span><textarea data-t="' + k + '.desc" rows="2">' + esc(x.desc) + '</textarea></label>' +
        '<label class="f"><span>Grupo</span><select data-grupo="' + i + '">' + grupos.map(g => '<option' + (g === x.grupo ? ' selected' : '') + '>' + esc(g) + '</option>').join('') + '<option value="__novo">Novo grupo…</option></select></label></div>';
    };
    let n = 0; const num = () => String(++n).padStart(2, '0');
    const blocos = grupos.map(g => box(num(), esc(g) + ' <small>' + TAB.itens.filter(x => x.grupo === g).length + '</small>',
      '<label class="f"><span>Nome do grupo</span><input data-gnome="' + esc(g) + '" value="' + esc(g) + '"></label>' +
      TAB.itens.map((x, i) => x.grupo === g ? svc(i) : '').join('') +
      '<button class="add" type="button" data-tadd="' + esc(g) + '">+ Serviço em ' + esc(g) + '</button>', false, g0.has(g) ? 'data-tpadrao="g:' + esc(g) + '"' : '')).join('');
    $('#form').innerHTML = '<div class="eh"><a class="btn" href="#/"><svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg>Propostas</a><button class="btn" type="button" data-tpadrao="tudo">Voltar tudo ao padrão</button><button class="x" type="button" id="undo" data-tdesfazer hidden>Desfazer</button><span class="st" id="st"></span></div>' +
      '<p class="soma">Os valores ficam salvos e aparecem na hora na prévia. Cada seção tem o botão <b>Voltar ao padrão</b> (valores de 2027).</p>' +
      blocos + '<button class="add" type="button" data-tgrupo>+ Novo grupo</button>' +
      box(num(), 'Pacote completo <small>fim da tabela</small>', tin('Nome', 'pacote.nome', pk.nome) + '<label class="f"><span>Título</span><textarea data-t="pacote.titulo" rows="2">' + esc(pk.titulo) + '</textarea></label>' +
        '<div class="f"><span>Serviços do pacote</span>' + TAB.itens.map(x => '<label class="chk"><input type="checkbox" data-pk="' + esc(x.id) + '"' + (pk.itens.includes(x.id) ? ' checked' : '') + '>' + esc(x.nome) + '</label>').join('') + '</div>' +
        '<div class="g2">' + money('Valor fixo do pacote', 'pacote.preco', pk.preco) + money('Valor para parceiro', 'pacote.parceiro', pk.parceiro) + '</div>' +
        '<p class="soma" data-pv>' + resumoPacote(pv) + '</p>', false, 'data-tpadrao="pacote"') +
      box(num(), 'Combo <small>' + esc(TAB.combo.titulo) + '</small>', tin('Título', 'combo.titulo', TAB.combo.titulo) + '<label class="f"><span>Texto</span><textarea data-t="combo.texto" rows="2">' + esc(TAB.combo.texto) + '</textarea></label>' +
        '<div class="f"><span>Serviços do combo</span>' + TAB.itens.map(x => '<label class="chk"><input type="checkbox" data-cb="' + esc(x.id) + '"' + (TAB.combo.itens.includes(x.id) ? ' checked' : '') + '>' + esc(x.nome) + '</label>').join('') + '</div>' +
        '<div class="g2">' + money('Valor do combo', 'combo.preco', TAB.combo.preco) + money('Valor para parceiro', 'combo.parceiro', TAB.combo.parceiro) + '</div>' +
        '<p class="soma" data-cv>' + resumoCombo(comboValores(TAB)) + '</p>', false, 'data-tpadrao="combo"') +
      box(num(), 'Escopo e limites', '<label class="f"><span>Título</span><textarea data-t="escopo.titulo" rows="2">' + esc(TAB.escopo.titulo) + '</textarea></label><label class="f"><span>Itens</span><textarea data-tl="escopo.itens" rows="5">' + esc(L(TAB.escopo.itens).join('\n')) + '</textarea><small>Um por linha.</small></label>', false, 'data-tpadrao="escopo"') +
      box(num(), 'Condições de pagamento', '<label class="f"><span>Condições</span><textarea data-tl="pagamento" rows="4">' + esc(L(TAB.pagamento).join('\n')) + '</textarea><small>Uma por linha.</small></label>', false, 'data-tpadrao="pagamento"');
    const ds = document.querySelectorAll('#form details');
    ds.forEach((x, i) => { x.open = abertos.length ? !!abertos[i] : i === 0; });
    status();
  }
  const resumoPacote = pv => 'Separados: ' + R(pv.somaTabela) + ' · Pacote: <b>' + R(pv.tabela) + '</b>' + (pv.economia ? ' (economia de ' + R(pv.economia) + ')' : '') + '<br>Pacote para parceiro: <b>' + R(pv.parceiro) + '</b>';
  const resumoCombo = cv => 'Separados: ' + R(cv.somaTabela) + ' · Combo: <b>' + R(cv.tabela) + '</b>' + (cv.economia ? ' (economia de ' + R(cv.economia) + ')' : '') + '<br>Separados para parceiro: ' + R(cv.somaParceiro) + ' · Combo parceiro: <b>' + R(cv.parceiro) + '</b>';
  const tin = (lab, k, v, extra) => '<label class="f"><span>' + lab + '</span><input data-t="' + k + '" value="' + esc(v == null ? '' : v) + '" ' + (extra || '') + '></label>';
  const NUM = /\.(tabela|parceiro|preco|parceiroDesconto)$/;
  let VISTA = 'lista';
  function tmudou(refaz) {
    salvo = false; status(); if (refaz) tform();
    clearTimeout(tPrev); tPrev = setTimeout(() => preview(tdoc(TAB)), refaz ? 0 : 120);
    clearTimeout(tTab); tTab = setTimeout(salvarTabela, 700);
  }
  function salvarTabela() {
    clearTimeout(tTab); TAB.atualizado = agora(); const t = clone(TAB);
    fila = fila.then(() => store.tabelaSave(t)).then(() => { salvo = true; status(); }, e => status('Não salvou: ' + e.message));
    return fila;
  }
  function tabelaEventos(on) {
    const f = $('#form');
    const atualizaResumo = () => { const s = document.querySelector('#form [data-pv]'); if (s) s.innerHTML = resumoPacote(pacoteValores(TAB)); const c = document.querySelector('#form [data-cv]'); if (c) c.innerHTML = resumoCombo(comboValores(TAB)); };
    f.oninput = !on ? null : e => {
      const t = e.target;
      if (t.dataset.t) {
        const k = t.dataset.t, v = NUM.test(k) ? +String(t.value).replace(/\D/g, '') || 0 : t.value; set(TAB, k, v);
        const m = /^itens\.(\d+)\./.exec(k); if (m) { const c = document.querySelector('#form [data-pct="' + m[1] + '"]'); if (c) c.textContent = pctTxt(TAB.itens[+m[1]]); }
        atualizaResumo(); tmudou(false);
      }
      else if (t.dataset.tl) { set(TAB, t.dataset.tl, t.value.split('\n').map(s => s.trim()).filter(Boolean)); tmudou(false); }
      else if (t.dataset.cb) { const id = t.dataset.cb, a = TAB.combo.itens; if (t.checked) { if (!a.includes(id)) a.push(id); } else a.splice(a.indexOf(id), 1); tmudou(true); }
      else if (t.dataset.pk) { const id = t.dataset.pk, a = TAB.pacote.itens; if (t.checked) { if (!a.includes(id)) a.push(id); } else a.splice(a.indexOf(id), 1); tmudou(true); }
    };
    f.onchange = !on ? null : e => {
      const t = e.target;
      if (t.hasAttribute('data-m')) t.value = fmtN(get(TAB, t.dataset.t));
      if (t.dataset.grupo != null) {
        const x = TAB.itens[+t.dataset.grupo]; let g = t.value;
        if (g === '__novo') { g = (prompt('Nome do novo grupo:') || '').trim(); if (!g) { t.value = x.grupo; return; } }
        x.grupo = g; const resto = TAB.itens.filter(y => y !== x), at = resto.map(y => y.grupo).lastIndexOf(g);
        resto.splice(at < 0 ? resto.length : at + 1, 0, x); TAB.itens = resto; tmudou(true);
      }
      if (t.dataset.gnome != null) { const de = t.dataset.gnome, para = t.value.trim(); if (!para || para === de) { t.value = de; return; } TAB.itens.forEach(x => { if (x.grupo === de) x.grupo = para; }); tmudou(true); }
    };
    f.onclick = !on ? null : e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.tadd != null) { const g = b.dataset.tadd, at = TAB.itens.map(x => x.grupo).lastIndexOf(g); TAB.itens.splice(at + 1, 0, { id: 's' + Date.now().toString(36), grupo: g, nome: 'Novo serviço', desc: '', tabela: 0, parceiro: 0, un: '' }); return tmudou(true); }
      if (b.hasAttribute('data-tgrupo')) { const g = (prompt('Nome do novo grupo:') || '').trim(); if (!g) return; TAB.itens.push({ id: 's' + Date.now().toString(36), grupo: g, nome: 'Novo serviço', desc: '', tabela: 0, parceiro: 0, un: '' }); return tmudou(true); }
      if (b.dataset.del && b.dataset.del.startsWith('itens.')) { const i = +b.dataset.del.split('.')[1], x = TAB.itens[i]; if (!confirm('Tirar "' + x.nome + '" da tabela?')) return; tAntes = clone(TAB); TAB.itens.splice(i, 1); TAB.pacote.itens = TAB.pacote.itens.filter(id => id !== x.id); TAB.combo.itens = TAB.combo.itens.filter(id => id !== x.id); tmudou(true); return mostraDesfazer(); }
      if (b.dataset.tpadrao) {
        const k = b.dataset.tpadrao;
        if (k === 'tudo') { if (!confirm('Voltar a tabela inteira para os valores padrão de 2027?')) return; tAntes = clone(TAB); TAB = Object.assign(clone(TAB0), { pdfs: L(TAB.pdfs) }); }
        else if (k === 'pacote') { tAntes = clone(TAB); TAB.pacote = clone(TAB0.pacote); }
        else if (k === 'combo') { tAntes = clone(TAB); TAB.combo = clone(TAB0.combo); }
        else if (k === 'escopo') { tAntes = clone(TAB); TAB.escopo = clone(TAB0.escopo); }
        else if (k === 'pagamento') { tAntes = clone(TAB); TAB.pagamento = clone(TAB0.pagamento); }
        else if (k.startsWith('g:')) {
          const g = k.slice(2), novos = clone(TAB0.itens.filter(x => x.grupo === g)), ids = new Set(novos.map(x => x.id));
          tAntes = clone(TAB);
          const at = TAB.itens.findIndex(x => x.grupo === g);
          TAB.itens = TAB.itens.filter(x => x.grupo !== g && !ids.has(x.id));
          TAB.itens.splice(at < 0 ? TAB.itens.length : Math.min(at, TAB.itens.length), 0, ...novos);
        }
        tmudou(true); return mostraDesfazer();
      }
      if (b.hasAttribute('data-tdesfazer')) { if (tAntes) { TAB = tAntes; tAntes = null; tmudou(true); } }
    };
  }

  /* ---------- lista ---------- */
  const pdfChip = a => { a = L(a); return a.length ? '<span class="chipx">PDF baixado em ' + dataCurta(a[a.length - 1]) + (a.length > 1 ? ' · ' + a.length + 'x' : '') + '</span>' : ''; };
  async function lista() {
    const c = $('#cards'); c.innerHTML = '<p class="vazio">Carregando…</p>';
    let rows;
    try { rows = await store.list(); } catch (e) { c.innerHTML = '<p class="vazio">' + esc(e.message) + '</p>'; return; }
    // a proposta do BAS entra uma vez, de exemplo
    if (!rows.some(r => r.cliente === 'Bio Amazon Summit') && !lget(LSEM, false)) { await store.save(null, bas()); lset(LSEM, true); rows = await store.list(); }
    // BAS: de R$ 10.000 para R$ 8.000 (entrada de 50% e o resto em 2x de R$ 2.000)
    for (const r of rows.filter(r => r.cliente === 'Bio Amazon Summit')) { try { const p = await store.get(r.id), d = p.dados; if (d.codigo === 'PCF12112026' && d.preco === 'R$ 10.000') { d.preco = 'R$ 8.000'; (d.condicoes || []).forEach(c => { if (c && c.k === 'Restante' && /R\$ 2\.500/.test(c.v || '')) c.v = '2x de R$ 2.000 nos meses seguintes'; }); await store.save(r.id, d); rows = await store.list(); } } catch (e) {} }
    // BAS: R$ 8.000 só à vista no Pix (sem entrada, parcelas ou cartão)
    for (const r of rows.filter(r => r.cliente === 'Bio Amazon Summit')) { try { const p = await store.get(r.id), d = p.dados; if (d.codigo === 'PCF12112026' && d.preco === 'R$ 8.000' && (d.condicoes || []).some(c => c && c.k === 'Entrada')) { d.condicoes = bas().condicoes; d.proximos = (d.proximos || bas().proximos).map(x => x === 'Pagamento da entrada' ? 'Pagamento à vista no Pix' : x); await store.save(r.id, d); } } catch (e) {} }
    for (const r of rows.filter(r => r.cliente === PACTO)) { try { const p = await store.get(r.id), d = p.dados; if (d.codigo === 'PCF23112026' && d.prazo === 'Até 30 dias') { Object.assign(d, { prazo: 'Até 10 dias', cronogramaTitulo: 'No ar em até 10 dias', cronogramaNota: pacto().cronogramaNota, precoTabela: 'R$ 8.600', preco: 'R$ 7.500' }); await store.save(r.id, d); } } catch (e) {} }
    if (!rows.some(r => r.cliente === PACTO) && !lget(LSEM2, false)) { await store.save(null, pacto()); lset(LSEM2, true); rows = await store.list(); }
    // a proposta da LUME que já entrou no banco antes do selo da Black Friday ganha o selo uma vez
    for (const r of rows.filter(r => r.cliente === LUME)) { try { const p = await store.get(r.id), d = p.dados; if (d.codigo === 'PCF24112026' && d.selo === undefined) { d.selo = lume().selo; await store.save(r.id, d); } } catch (e) {} }
    if (!rows.some(r => r.cliente === LUME) && !lget(LSEM3, false)) { await store.save(null, lume()); lset(LSEM3, true); rows = await store.list(); }
    if (!rows.some(r => r.cliente === IMPACTA) && !lget(LSEM4, false)) { await store.save(null, impacta()); lset(LSEM4, true); rows = await store.list(); }
    for (const r of rows.filter(r => r.cliente === ZVY)) { try { const p = await store.get(r.id), d = p.dados; if (d.codigo === 'PCF26112026' && !d.valores) { const z = d.en ? zvy() : zvyPt(); if (/^(R\$ 65[.,]000|US\$ 11,028|\$12,000)$/.test(d.preco || '')) { d.preco = z.preco; d.precoObs = z.precoObs; d.valores = z.valores; d.condicoes = z.condicoes; await store.save(r.id, d); } } } catch (e) {} }
    // a versão em português da ZVY (aberta ou guardada em "outro") passa a R$ 25.000 por loja e R$ 50.000 o app
    for (const r of rows.filter(r => r.cliente === ZVY)) { try { const p = await store.get(r.id), d = p.dados, z = zvyPt(); let mud = false; for (const x of [d, d.outro]) if (x && !x.en && x.preco === 'R$ 402.500') { x.preco = z.preco; x.precoObs = z.precoObs; x.valores = z.valores; mud = true; } if (mud) await store.save(r.id, d); } catch (e) {} }
    // as versões em inglês e em português da ZVY viram uma proposta só (a em português fica dentro, em "outro")
    { const zs = rows.filter(r => r.cliente === ZVY); if (zs.length > 1) { try { const ps = await Promise.all(zs.map(r => store.get(r.id))); const en = ps.find(p => p.dados.en && !p.dados.outro), pt = ps.find(p => !p.dados.en && p !== en);
      if (en && pt) { const o = clone(pt.dados); delete o.outro; en.dados.outro = o; await store.save(en.id, en.dados); await store.del(pt.id); rows = await store.list(); } } catch (e) {} } }
    if (!rows.some(r => r.cliente === ZVY) && !lget(LSEM5, false)) { const z = zvy(); z.outro = zvyPt(); await store.save(null, z); lset(LSEM5, true); rows = await store.list(); }
    $('#lsub').textContent = rows.length ? rows.length + (rows.length === 1 ? ' proposta salva.' : ' propostas salvas.') + ' Tudo fica aqui até você excluir.' : 'Tudo o que você gerar fica salvo aqui até você excluir.';
    c.innerHTML = !rows.length ? '<div class="vazio">Nenhuma proposta ainda. Clique em <b>Nova proposta</b>.</div>' : rows.map(r => '<article class="pc" data-id="' + esc(r.id) + '"><div class="lg" data-ed>' + (r.logo ? '<img src="' + esc(r.logo) + '" alt="">' : '<span>Sem logo</span>') + '</div>' +
      '<div class="in"><h3>' + esc(r.titulo) + '</h3><p class="cl">' + esc(r.cliente) + '</p><div class="mt">' + (r.tipo ? '<span class="chipx">' + esc(r.tipo) + '</span>' : '') + (r.preco ? '<span class="chipx acc">' + esc(r.preco === 'R$ 6.500' && /agenda/i.test(r.tipo || '') ? 'R$ 10.000' : r.preco) + '</span>' : '') + '<span class="chipx">Editada em ' + dataCurta(r.atualizado) + '</span>' + pdfChip(r.pdfs) + '</div></div>' +
      '<div class="ac"><button class="btn" type="button" data-ed>Editar</button><button class="btn" type="button" data-pdf>Baixar PDF</button><button class="btn" type="button" data-dup>Duplicar</button><button class="btn del" type="button" data-del>Excluir</button></div></article>').join('');
    // tabela de preços
    const pv = pacoteValores(TAB);
    $('#tabcard').innerHTML = '<article class="pc"><div class="lg" data-ted><span class="tt">Tabela de preços<b>' + esc(String(TAB.titulo).replace(/\D+/g, '') || '2027') + '</b></span></div>' +
      '<div class="in"><h3>' + esc(TAB.titulo) + '</h3><p class="cl">' + TAB.itens.length + ' serviços' + (pv.its.length ? ' + pacote da edição' : '') + '</p><div class="mt">' + (pv.its.length ? '<span class="chipx acc">Pacote ' + R(pv.tabela) + '</span>' : '') + (TAB.atualizado ? '<span class="chipx">Editada em ' + dataCurta(TAB.atualizado) + '</span>' : '<span class="chipx">Valores padrão 2027</span>') + pdfChip(TAB.pdfs) + '</div></div>' +
      '<div class="ac"><button class="btn" type="button" data-ted>Editar</button><button class="btn" type="button" data-tpdf>Baixar PDF</button></div></article>';
    // PDFs baixados
    const hist = [];
    rows.forEach(r => L(r.pdfs).forEach(d => hist.push({ d, nome: r.titulo + ' · ' + r.cliente, id: r.id })));
    L(TAB.pdfs).forEach(d => hist.push({ d, nome: TAB.titulo, id: 'tabela' }));
    hist.sort((a, b) => a.d < b.d ? 1 : -1);
    $('#hist').innerHTML = hist.length ? '<ul class="hist">' + hist.slice(0, 30).map(h => '<li><svg viewBox="0 0 24 24"><path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 14h6M10 17h4"/></svg><div><b>' + esc(h.nome) + '</b><small>Baixado em ' + quando(h.d) + '</small></div><button class="btn" type="button" data-hpdf="' + esc(h.id) + '">Baixar de novo</button></li>').join('') + '</ul><p class="hnota">"Baixar de novo" gera o PDF com a versão atual da proposta.</p>' : '<p class="vazio">Os PDFs que você baixar aparecem aqui, com data e hora.</p>';
  }
  $('#cards').addEventListener('click', async e => {
    const card = e.target.closest('.pc'); if (!card) return; const id = card.dataset.id;
    const b = e.target.closest('[data-ed],[data-pdf],[data-dup],[data-del]'); if (!b) return;
    if (b.hasAttribute('data-ed')) return void (location.hash = '#/p/' + id);
    try {
      if (b.hasAttribute('data-pdf')) return pdfProposta(id);
      if (b.hasAttribute('data-dup')) { const p = await store.get(id); const d = clone(p.dados); d.titulo = d.titulo + ' (cópia)'; d.pdfs = []; const nid = await store.save(null, d); return void (location.hash = '#/p/' + nid); }
      if (b.hasAttribute('data-del')) { if (!confirm('Excluir esta proposta? Não dá para desfazer.')) return; await store.del(id); lista(); }
    } catch (x) { alert(x.message); }
  });
  $('#tabcard').addEventListener('click', e => {
    if (e.target.closest('[data-ted]')) location.hash = '#/tabela';
    else if (e.target.closest('[data-tpdf]')) { pdfTabela(); setTimeout(lista, 800); }
  });
  $('#hist').addEventListener('click', async e => {
    const b = e.target.closest('[data-hpdf]'); if (!b) return;
    try { if (b.dataset.hpdf === 'tabela') { pdfTabela(); setTimeout(lista, 800); } else await pdfProposta(b.dataset.hpdf); } catch (x) { alert(x.message); }
  });

  /* ---------- telas ---------- */
  const tela = v => { $('#vlista').hidden = v !== 'lista'; $('#ved').hidden = v === 'lista'; document.querySelectorAll('.tabs a').forEach(a => a.classList.toggle('on', a.dataset.v === (v === 'tabela' ? 'tabela' : 'lista'))); };
  $('#ved').addEventListener('click', e => {
    if (!e.target.closest('[data-pdf]')) return;
    if (D) { D.pdfs = L(D.pdfs).concat(agora()).slice(-30); mudou(); pdf(doc(D), nomePdf(D)); }
    else pdfTabela();
  });
  function pdfTabela() { TAB.pdfs = L(TAB.pdfs).concat(agora()).slice(-30); salvarTabela(); pdf(tdoc(TAB), 'Fyw - ' + TAB.titulo); }
  async function pdfProposta(id) {
    const p = await store.get(id); agendaNova(p.dados);
    p.dados.pdfs = L(p.dados.pdfs).concat(agora()).slice(-30);
    await store.save(id, p.dados);
    await pdf(doc(p.dados), nomePdf(p.dados));
    setTimeout(lista, 800);
  }
  async function rota() {
    const h = location.hash.replace(/^#\/?/, '');
    clearTimeout(tSalvar);
    if (!salvo) { if (D) await salvar(); else if (VISTA === 'tabela') await salvarTabela(); }
    clearTimeout(tTab);
    D = null; ID = null; salvo = true;
    await carregaTabela();
    VISTA = h === 'tabela' ? 'tabela' : 'outra';
    if (h === 'tabela') { if ($('#lang')) $('#lang').hidden = true; tela('tabela'); tabelaEventos(true); $('#pinfo').textContent = 'Prévia da tabela de preços (página única)'; tform(); preview(tdoc(TAB)); return; }
    tabelaEventos(false);
    if (h === 'nova') { tela('ed'); D = nova(); $('#pinfo').textContent = 'Prévia do PDF (página única, 1240 px de largura)'; form(); preview(doc(D)); await salvar(); return; }
    const m = /^p\/(.+)$/.exec(h);
    if (m) {
      tela('ed'); $('#form').innerHTML = '<p class="vazio">Carregando…</p>';
      try { const p = await store.get(decodeURIComponent(m[1])); ID = p.id; D = Object.assign(nova(), { modelo: p.dados.cliente === 'Bio Amazon Summit' ? 'bas' : p.dados.cliente === PACTO ? 'pacto' : p.dados.cliente === LUME ? 'lume' : p.dados.cliente === IMPACTA ? 'impacta' : p.dados.cliente === ZVY ? (p.dados.en ? 'zvy' : 'zvypt') : 'nova' }, agendaNova(p.dados)); }
      catch (e) { $('#form').innerHTML = '<p class="vazio">' + esc(e.message) + '</p>'; return; }
      $('#pinfo').textContent = 'Prévia do PDF (página única, 1240 px de largura)'; form(); preview(doc(D)); return;
    }
    tela('lista'); lista();
  }
  let tabOk = false;
  async function carregaTabela() {
    if (tabOk) return; tabOk = true;
    try { const t = await store.tabela(); if (t && Array.isArray(t.itens)) { TAB = Object.assign(clone(TAB0), t); if (!TAB.pacote || TAB.pacote.preco == null) TAB.pacote = Object.assign(clone(TAB0.pacote), TAB.pacote ? { nome: TAB.pacote.nome, titulo: TAB.pacote.titulo, itens: TAB.pacote.itens } : {}); delete TAB.pacote.desconto; if ((+t.versao || 1) < 2) { const outros = TAB.itens.filter(x => !TAB0.itens.some(y => y.id === x.id)); TAB.itens = clone(TAB0.itens).concat(outros); TAB.versao = 2; } if (!TAB.combo) TAB.combo = clone(TAB0.combo);
      if ((+t.versao || 1) < 3) { const w = TAB.itens.find(x => x.id === 'website'); if (w && +w.tabela === 16000 && +w.parceiro === 12500) { w.tabela = 11000; w.parceiro = 8500; } if (+TAB.combo.preco === 25000 && +TAB.combo.parceiro === 20000) { TAB.combo.preco = 21000; TAB.combo.parceiro = 16500; } if (TAB.pacote && +TAB.pacote.preco === 35000) TAB.pacote.preco = 32500; TAB.versao = 3; }
      if ((+t.versao || 1) < 4) { TAB.itens = TAB.itens.filter(x => x.id !== 'encerramento'); if (TAB.pacote) { TAB.pacote.itens = (TAB.pacote.itens || []).filter(id => id !== 'encerramento'); if ([32500, 35000].includes(+TAB.pacote.preco)) TAB.pacote.preco = 27500; } TAB.versao = 4; }
      if ((+t.versao || 1) < 5) { TAB.itens.forEach(x => { if ((x.id === 'branding' || x.id === 'rebranding') && +x.tabela === 10700) x.tabela = 10000; }); TAB.versao = 5; }
      if ((+t.versao || 1) < 6) { const b = TAB.itens.find(x => x.id === 'branding'), r = TAB.itens.find(x => x.id === 'rebranding'); if (b) Object.assign(b, { nome: 'Branding ou rebranding completo', desc: 'Marca criada do zero ou renovada: diagnóstico, estratégia, logo, identidade visual, manual da marca e arquivos finais editáveis.', tabela: 12500, parceiro: 10000 }); if (r) { TAB.itens = TAB.itens.filter(x => x !== r); if (TAB.pacote) TAB.pacote.itens = (TAB.pacote.itens || []).filter(id => id !== 'rebranding'); if (TAB.combo) TAB.combo.itens = (TAB.combo.itens || []).filter(id => id !== 'rebranding'); } TAB.versao = 6; }
      if ((+t.versao || 1) < 7) { const m = TAB.itens.find(x => x.id === 'manutencao'), c = TAB.itens.find(x => x.id === 'mensal'); if (m && +m.tabela === 2000 && +m.parceiro === 1500) { m.tabela = 2500; m.parceiro = 2000; } if (c && +c.tabela === 7000 && +c.parceiro === 5500) { c.tabela = 9000; c.parceiro = 7000; } TAB.versao = 7; }
      if ((+t.versao || 1) < 8) { const o = TAB.itens.find(x => x.id === 'portal'); if (o && +o.tabela === 8600) o.tabela = 9000; if (TAB.pacote && +TAB.pacote.preco === 27500) TAB.pacote.preco = 25000; TAB.versao = 8; }
      if ((+t.versao || 1) < 9) { if (TAB.combo && +TAB.combo.preco === 21000 && +TAB.combo.parceiro === 16500) { TAB.combo.preco = 20000; TAB.combo.parceiro = 16000; } TAB.versao = 9; }
      if ((+t.versao || 1) < 10) { const a = TAB.itens.find(x => x.id === 'agenda'); if (a && a.desc === 'Sistemas sob medida: agenda e programação de eventos, áreas restritas, painéis administrativos e apps, em até 3 idiomas.') a.desc = 'Sistemas sob medida: áreas restritas, painéis administrativos, agendas, cadastros e apps, em até 3 idiomas.'; if (TAB.pacote) { if (TAB.pacote.nome === 'Pacote da edição') TAB.pacote.nome = 'Pacote completo'; if (/edição do evento|Hotsite, website e plataforma/.test(TAB.pacote.titulo || '')) TAB.pacote.titulo = 'Do site à plataforma,\nem um só contrato'; } TAB.versao = 10; }
      if ((+t.versao || 1) < 11) { if (TAB.pacote && /Hotsite, website e plataforma/.test(TAB.pacote.titulo || '')) TAB.pacote.titulo = 'Do site à plataforma,\nem um só contrato'; TAB.versao = 11; }
      if ((+t.versao || 1) < 12) { if (TAB.pacote && +TAB.pacote.preco === 25000) TAB.pacote = Object.assign(TAB.pacote, clone(TAB0.pacote)); TAB.versao = 12; }
      if (!TAB.escopo) TAB.escopo = clone(TAB0.escopo);
      if ((+t.versao || 1) < 14) { const b = TAB.itens.find(x => x.id === 'branding'); if (b && b.nome === 'Branding ou rebranding completo') b.nome = 'Branding'; TAB.versao = 14; } const ag = TAB.itens.find(x => x.id === 'agenda'); if (ag && +ag.tabela === 8500 && +ag.parceiro === 6500) { ag.tabela = 12500; ag.parceiro = 10000; } } } catch (e) {}
  }
  addEventListener('hashchange', rota);
  addEventListener('beforeunload', e => { if (!salvo) { e.preventDefault(); e.returnValue = ''; } });

  /* tema (o mesmo do painel) */
  try { const t = localStorage.getItem('fyw-painel-tema'); if (t) document.documentElement.dataset.theme = t; } catch (e) {}
  $('#theme').addEventListener('click', () => { const t = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light'; document.documentElement.dataset.theme = t; try { localStorage.setItem('fyw-painel-tema', t); } catch (e) {} });

  rota();
})();
