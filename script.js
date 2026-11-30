document.addEventListener('DOMContentLoaded', () => {
    let usuarioLogadoId = localStorage.getItem('smart_user_id');
    let usuarioNome = localStorage.getItem('smart_user_nome');
    let ecopontoId = localStorage.getItem('smart_eco_id');
    let ecopontoNome = localStorage.getItem('smart_eco_nome');

    // ---- 1. LÓGICA DO MENU LATERAL ----
    const openBtn = document.getElementById('menu-open-btn');
    const closeBtn = document.getElementById('menu-close-btn');
    const drawer = document.getElementById('side-drawer');
    const overlay = document.getElementById('menu-overlay');

    const openMenu = () => {
        if (overlay && drawer) {
            overlay.classList.remove('hidden');
            setTimeout(() => overlay.classList.remove('opacity-0'), 10);
            drawer.classList.remove('-translate-x-full');
            document.body.style.overflow = 'hidden';
        }
    };

    const closeMenu = () => {
        if (overlay && drawer) {
            drawer.classList.add('-translate-x-full');
            overlay.classList.add('opacity-0');
            setTimeout(() => overlay.classList.add('hidden'), 300);
            document.body.style.overflow = '';
        }
    };

    if (openBtn) openBtn.addEventListener('click', openMenu);
    if (closeBtn) closeBtn.addEventListener('click', closeMenu);
    if (overlay) overlay.addEventListener('click', closeMenu);

    // ---- FUNÇÃO PARA ATUALIZAR A INTERFACE QUANDO ESTIVER LOGADO ----
    function aplicarEstadoLogado(id, nome, ecoId, ecoNome) {
        usuarioLogadoId = id;
        usuarioNome = nome;
        ecopontoId = ecoId;
        ecopontoNome = ecoNome;

        const btnLogin = document.getElementById('btn-abrir-login');
        if (btnLogin) {
            btnLogin.innerText = "Olá, " + nome.split(' ')[0];
            btnLogin.classList.remove('border', 'border-white/50', 'hover:bg-white/10');
            btnLogin.classList.add('bg-eco-button', 'hover:bg-black', 'shadow-sm');
        }

        const btnRegistrar = document.getElementById('btn-registrar');
        if (btnRegistrar) btnRegistrar.classList.add('hidden');

        const dashCards = document.getElementById('dashboard-cards');
        const msgLogin = document.getElementById('msg-facalogin');
        if (dashCards) dashCards.classList.remove('hidden');
        if (msgLogin) msgLogin.classList.add('hidden');

        // Carrega os dados reais da Visão Geral direto do MySQL
        carregarDashboard(id);

        const btnMenuEcoponto = document.getElementById('menu-btn-registrar-ecoponto');
        const btnMenuDescarte = document.getElementById('menu-btn-registrar-descarte');

        if (btnMenuEcoponto) {
            btnMenuEcoponto.classList.remove('hidden');
            const textoMenuEcoponto = document.getElementById('texto-menu-ecoponto');

            if (ecoNome && ecoId) {
                // É DONO DE ECOPONTO: mostra painel admin e libera o botão de Registrar Descarte
                if (textoMenuEcoponto) textoMenuEcoponto.innerText = ecoNome + " (Admin)";
                btnMenuEcoponto.classList.replace('bg-blue-50', 'bg-green-50');
                btnMenuEcoponto.classList.replace('text-blue-700', 'text-green-700');
                btnMenuEcoponto.classList.replace('border-blue-200', 'border-green-200');

                if (btnMenuDescarte) btnMenuDescarte.classList.remove('hidden');
            } else {
                // É CIDADÃO COMUM: mostra opção de criar ecoponto e ESCONDE o Registrar Descarte
                if (textoMenuEcoponto) textoMenuEcoponto.innerText = "Registrar ecoponto";
                btnMenuEcoponto.classList.replace('bg-green-50', 'bg-blue-50');
                btnMenuEcoponto.classList.replace('text-green-700', 'text-blue-700');
                btnMenuEcoponto.classList.replace('border-green-200', 'border-blue-200');

                if (btnMenuDescarte) btnMenuDescarte.classList.add('hidden');
            }
        }
        
    }

    if (usuarioLogadoId && usuarioNome) {
        aplicarEstadoLogado(usuarioLogadoId, usuarioNome, ecopontoId, ecopontoNome);
    }

    // Trava de login ao clicar em "Histórico" no menu lateral
    document.getElementById('menu-btn-historico')?.addEventListener('click', (e) => {
        if (!usuarioLogadoId) {
            e.preventDefault();
            closeMenu();
            alert('Faça login para visualizar o seu histórico!');
            modalLogin.classList.remove('hidden');
        }
    });

    // ---- 2. LÓGICA DO LOGIN ----
    const modalLogin = document.getElementById('modal-login');

    document.getElementById('btn-abrir-login')?.addEventListener('click', () => {
        if (usuarioLogadoId) {
            abrirMinhaConta();
        } else {
            modalLogin?.classList.remove('hidden');
        }
    });

    document.getElementById('btn-fechar-login')?.addEventListener('click', () => {
        modalLogin.classList.add('hidden');
        document.getElementById('msg-login')?.classList.add('hidden');
    });

    document.getElementById('btn-entrar')?.addEventListener('click', async () => {
        const email = document.getElementById('login-email').value;
        const senha = document.getElementById('login-senha').value;

        try {
            const resposta = await fetch('/api/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, senha })
            });

            const dados = await resposta.json();

            if (dados.sucesso) {
                localStorage.setItem('smart_user_id', dados.usuario.ID_Cidadao);
                localStorage.setItem('smart_user_nome', dados.usuario.Nome);
                if (dados.ecopontoId) {
                    localStorage.setItem('smart_eco_id', dados.ecopontoId);
                    localStorage.setItem('smart_eco_nome', dados.ecopontoNome);
                } else {
                    localStorage.removeItem('smart_eco_id');
                    localStorage.removeItem('smart_eco_nome');
                }

                modalLogin.classList.add('hidden');
                alert(`Bem-vindo, ${dados.usuario.Nome}!`);
                aplicarEstadoLogado(dados.usuario.ID_Cidadao, dados.usuario.Nome, dados.ecopontoId, dados.ecopontoNome);
            } else {
                document.getElementById('msg-login')?.classList.remove('hidden');
            }
        } catch (erro) {
            console.error(erro);
            alert("Erro! Verifique se o servidor Node.js está rodando (node server.js).");
        }
    });

    // ---- 3. CARREGAR VISÃO GERAL DINÂMICA (CIDADÃO OU DONO DE ECOPONTO) ----
    async function carregarDashboard(id) {
        try {
            const resposta = await fetch(`/api/dashboard/${id}`);
            if (!resposta.ok) return;

            const dados = await resposta.json();
            const dashCards = document.getElementById('dashboard-cards');
            if (!dashCards) return;

            // Localiza o título e subtítulo acima dos cards
            const secaoDash = dashCards.closest('section');
            const tituloEl = secaoDash?.querySelector('h2');
            const subtituloEl = secaoDash?.querySelector('p');

            if (dados.tipo === 'proprietario') {
                // ===== VISÃO DO DONO DE ECOPONTO =====
                if (tituloEl) tituloEl.innerText = `Visão Geral — ${dados.nomeLocal}`;
                if (subtituloEl) {
                    const statusTexto = dados.ativo === 1 ? 'EcoPonto Ativo' : 'EcoPonto Desativado';
                    subtituloEl.innerText = `Acompanhe o desempenho, entregas recebidas e lotação do seu ponto (${statusTexto}).`;
                }

                const corBarra = dados.lotacaoPorcentagem >= 90 ? 'bg-red-500' : (dados.lotacaoPorcentagem >= 70 ? 'bg-yellow-500' : 'bg-green-500');
                const textoUltimo = dados.ultimoDescarte
                    ? `${dados.ultimoDescarte.Peso_Total_Kg} <span class="text-base font-medium text-gray-500">kg</span>`
                    : `0 <span class="text-base font-medium text-gray-500">kg</span>`;
                const detalheUltimo = dados.ultimoDescarte
                    ? `+${dados.ultimoDescarte.Pontos_Gerados} pontos gerados ao cidadão`
                    : `Nenhuma entrega recebida ainda`;

                dashCards.innerHTML = `
                    <!-- Card 1: Total Reciclado no EcoPonto -->
                    <div class="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 hover:shadow-md transition group">
                        <div class="flex items-center justify-between mb-4">
                            <h3 class="text-lg font-semibold text-gray-700">Total Coletado</h3>
                            <div class="p-3 bg-green-100 rounded-lg text-eco-dark group-hover:scale-110 transition-transform">
                                <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 6l3 1m0 0l-3 9a5.002 5.002 0 006.001 0M6 7l3 9M6 7l6-2m6 2l3-1m-3 1l-3 9a5.002 5.002 0 006.001 0M18 7l3 9m-3-9l-6-2m0-2v2m0 16V5m0 16H9m3 0h3"></path></svg>
                            </div>
                        </div>
                        <div class="text-4xl font-bold text-gray-900 mb-2">${dados.totalPeso} <span class="text-base font-medium text-gray-500">kg</span></div>
                        <p class="text-sm text-green-600 font-medium">${dados.totalEntregas} ${dados.totalEntregas === 1 ? 'entrega registrada' : 'entregas registradas'} no local</p>
                    </div>

                    <!-- Card 2: Lotação Atual do EcoPonto -->
                    <div class="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 hover:shadow-md transition group">
                        <div class="flex items-center justify-between mb-4">
                            <h3 class="text-lg font-semibold text-gray-700">Lotação do Ponto</h3>
                            <div class="p-3 bg-blue-100 rounded-lg text-blue-600 group-hover:scale-110 transition-transform">
                                <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"></path></svg>
                            </div>
                        </div>
                        <div class="text-4xl font-bold text-gray-900 mb-2">${dados.lotacaoPorcentagem}% <span class="text-base font-medium text-gray-500">cheio</span></div>
                        <div class="w-full bg-gray-200 rounded-full h-2 mb-2">
                            <div class="${corBarra} h-2 rounded-full" style="width: ${dados.lotacaoPorcentagem}%"></div>
                        </div>
                        <p class="text-xs text-gray-500 font-medium">${dados.pesoAtual} kg de ${dados.capacidadeMax} kg de capacidade total</p>
                    </div>

                    <!-- Card 3: Última Coleta Recebida -->
                    <div class="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 hover:shadow-md transition group">
                        <div class="flex items-center justify-between mb-4">
                            <h3 class="text-lg font-semibold text-gray-700">Última Coleta Recebida</h3>
                            <div class="p-3 bg-yellow-100 rounded-lg text-yellow-600 group-hover:scale-110 transition-transform">
                                <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"></path></svg>
                            </div>
                        </div>
                        <div class="text-4xl font-bold text-gray-900 mb-2">${textoUltimo}</div>
                        <p class="text-sm text-gray-600 font-medium">${detalheUltimo}</p>
                    </div>
                `;
            } else {
                // ===== VISÃO DO CIDADÃO QUE RECICLA =====
                if (tituloEl) tituloEl.innerText = 'Visão Geral da sua Conta';
                if (subtituloEl) subtituloEl.innerText = 'Acompanhe seu impacto e resgate suas recompensas.';

                const textoUltimo = dados.ultimoDescarte
                    ? `${dados.ultimoDescarte.Peso_Total_Kg} <span class="text-base font-medium text-gray-500">kg</span>`
                    : `0 <span class="text-base font-medium text-gray-500">kg</span>`;
                const detalheUltimo = dados.ultimoDescarte
                    ? `+${dados.ultimoDescarte.Pontos_Gerados} pontos ganhos na última entrega`
                    : `Nenhum descarte registrado ainda`;

                dashCards.innerHTML = `
                    <!-- Card 1: Saldo de Pontos -->
                    <div class="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 hover:shadow-md transition group flex flex-col justify-between">
                        <div>
                            <div class="flex items-center justify-between mb-4">
                                <h3 class="text-lg font-semibold text-gray-700">Saldo de Pontos</h3>
                                <div class="p-3 bg-green-100 rounded-lg text-eco-dark group-hover:scale-110 transition-transform">
                                    <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
                                </div>
                            </div>
                            <div id="saldo-pontos" class="text-4xl font-bold text-gray-900 mb-2">${dados.saldoPontos} <span class="text-base font-medium text-gray-500">pts</span></div>
                            <p class="text-sm text-green-600 font-medium">${dados.totalDescartes} ${dados.totalDescartes === 1 ? 'reciclagem realizada' : 'reciclagens realizadas'}</p>
                        </div>
                        <a href="recompensas.html" class="mt-4 pt-3 border-t border-gray-100 text-xs font-bold text-eco-dark hover:text-green-800 flex items-center justify-between">
                            <span>Trocar pontos por benefícios</span>
                            <span>→</span>
                        </a>
                    </div>

                    <!-- Card 2: EcoPontos Disponíveis -->
                    <div class="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 hover:shadow-md transition group">
                        <div class="flex items-center justify-between mb-4">
                            <h3 class="text-lg font-semibold text-gray-700">EcoPontos Ativos</h3>
                            <div class="p-3 bg-blue-100 rounded-lg text-blue-600 group-hover:scale-110 transition-transform">
                                <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"></path><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"></path></svg>
                            </div>
                        </div>
                        <div class="text-4xl font-bold text-gray-900 mb-2">${dados.pontosAtivos} <span class="text-base font-medium text-gray-500">Ecopontos</span></div>
                        <p class="text-sm text-gray-500 font-medium">Disponíveis para coleta na rede</p>
                    </div>

                    <!-- Card 3: Último Descarte -->
                    <div class="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 hover:shadow-md transition group">
                        <div class="flex items-center justify-between mb-4">
                            <h3 class="text-lg font-semibold text-gray-700">Último Descarte</h3>
                            <div class="p-3 bg-yellow-100 rounded-lg text-yellow-600 group-hover:scale-110 transition-transform">
                                <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"></path></svg>
                            </div>
                        </div>
                        <div class="text-4xl font-bold text-gray-900 mb-2">${textoUltimo}</div>
                        <p class="text-sm text-gray-600 font-medium">${detalheUltimo}</p>
                    </div>
                `;
            }
        } catch (erro) {
            console.error('Erro ao carregar dashboard:', erro);
        }
    }

    // ---- 4. BUSCAR ECOPONTO (LISTA DE ATIVOS + ROTA DIRETA NO GOOGLE MAPS) ----
    const modalPontos = document.getElementById('modal-pontos');

    async function carregarListaEcopontos(termo = '') {
        const listaResultados = document.getElementById('lista-resultados');
        if (!listaResultados) return;

        listaResultados.innerHTML = '<p class="text-gray-500 text-sm">Carregando EcoPontos ativos...</p>';

        try {
            const resposta = await fetch(`/api/pontos/busca?endereco=${encodeURIComponent(termo)}`);
            const pontos = await resposta.json();
            listaResultados.innerHTML = '';

            if (pontos.length === 0) {
                listaResultados.innerHTML = '<p class="text-red-500 font-medium text-sm">Nenhum EcoPonto ativo encontrado.</p>';
                return;
            }

            pontos.forEach((ponto) => {
                const status = ponto.Status_Capacidade || 'Normal';
                const porcentagem = ponto.Porcentagem_Lotacao ?? 0;

                let corStatus = 'text-green-700 bg-green-100';
                if (status === 'Lotado') {
                    corStatus = 'text-red-700 bg-red-100';
                } else if (status === 'Quase Cheio') {
                    corStatus = 'text-amber-800 bg-amber-100';
                }

                const urlGoogleMaps = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(ponto.Endereco)}`;

                const card = document.createElement('div');
                card.className = 'card-ponto-resultado p-4 border-2 border-gray-200 rounded-xl hover:border-green-500 transition cursor-pointer bg-white';
                card.innerHTML = `
                    <div class="flex justify-between items-start gap-2">
                        <div>
                            <h4 class="font-bold text-gray-900">${ponto.Nome_Local}</h4>
                            <p class="text-sm text-gray-600 mt-1">${ponto.Endereco}</p>
                        </div>
                        <span class="text-xs font-bold px-2.5 py-1 rounded-full whitespace-nowrap ${corStatus}">
                            ${status} (${porcentagem}%)
                        </span>
                    </div>

                    <div class="acao-gps hidden mt-4 pt-3 border-t border-gray-100 flex items-center justify-between">
                        <span class="text-xs text-green-700 font-semibold">✓ Ponto selecionado</span>
                        <a href="${urlGoogleMaps}" target="_blank" rel="noopener noreferrer"
                           class="inline-flex items-center gap-2 px-4 py-2 bg-eco-dark text-white text-xs font-bold rounded-lg hover:bg-green-800 transition shadow-sm">
                            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"></path><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"></path></svg>
                            Ir com GPS (Google Maps)
                        </a>
                    </div>
                `;

                card.addEventListener('click', () => {
                    document.querySelectorAll('.card-ponto-resultado').forEach(el => {
                        el.classList.remove('border-green-600', 'bg-green-50/40');
                        el.classList.add('border-gray-200', 'bg-white');
                        el.querySelector('.acao-gps')?.classList.add('hidden');
                    });

                    card.classList.remove('border-gray-200', 'bg-white');
                    card.classList.add('border-green-600', 'bg-green-50/40');
                    card.querySelector('.acao-gps')?.classList.remove('hidden');
                });

                listaResultados.appendChild(card);
            });
        } catch (erro) {
            listaResultados.innerHTML = '';
            alert("Erro ao buscar EcoPontos! Verifique se o servidor Node.js está rodando.");
        }
    }

    function abrirModalEcopontos(e) {
        if (e) e.preventDefault();
        closeMenu();
        const campoBusca = document.getElementById('busca-endereco');
        if (campoBusca) campoBusca.value = '';
        modalPontos?.classList.remove('hidden');
        carregarListaEcopontos('');
    }

    document.getElementById('btn-comece-reciclar')?.addEventListener('click', abrirModalEcopontos);
    document.getElementById('menu-btn-ecopontos')?.addEventListener('click', abrirModalEcopontos);

    document.getElementById('btn-fechar-pontos')?.addEventListener('click', () => {
        modalPontos?.classList.add('hidden');
    });

    document.getElementById('btn-buscar-ponto')?.addEventListener('click', () => {
        const termo = document.getElementById('busca-endereco')?.value || '';
        carregarListaEcopontos(termo);
    });

    document.getElementById('busca-endereco')?.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            carregarListaEcopontos(e.target.value || '');
        }
    });

    // ---- 5. CADASTRO DE USUÁRIO ----
    const modalCadastro = document.getElementById('modal-cadastro');

    document.getElementById('btn-registrar')?.addEventListener('click', () => {
        modalCadastro.classList.remove('hidden');
    });

    document.getElementById('btn-fechar-cadastro')?.addEventListener('click', () => {
        modalCadastro.classList.add('hidden');
    });

    document.getElementById('btn-cadastrar')?.addEventListener('click', async () => {
        const nome = document.getElementById('cad-nome').value;
        const cpf = document.getElementById('cad-cpf').value;
        const email = document.getElementById('cad-email').value;
        const senha = document.getElementById('cad-senha').value;

        if (!nome || !cpf || !email || !senha) return alert("Preencha todos os campos!");

        try {
            const resposta = await fetch('/api/cadastro', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ nome, cpf, email, senha })
            });
            const dados = await resposta.json();

            if (dados.sucesso) {
                alert('Conta criada com sucesso! Você já pode fazer login.');
                modalCadastro.classList.add('hidden');
                document.getElementById('login-email').value = email;
                document.getElementById('modal-login').classList.remove('hidden');
            } else {
                alert(dados.mensagem);
            }
        } catch (erro) {
            alert('Erro ao conectar ao servidor.');
        }
    });

    // ---- 6. BOTÃO DO ECOPONTO NO MENU + VALIDAÇÃO DE ENDEREÇO REAL (VIACEP) ----
    const modalEcoponto = document.getElementById('modal-ecoponto');
    const btnMenuEcoponto = document.getElementById('menu-btn-registrar-ecoponto');
    let cepValidado = false;

    btnMenuEcoponto?.addEventListener('click', (e) => {
        e.preventDefault();
        closeMenu();

        if (ecopontoId) {
            window.location.href = 'admin.html';
        } else {
            modalEcoponto.classList.remove('hidden');
        }
    });

    document.getElementById('btn-fechar-ecoponto')?.addEventListener('click', () => {
        modalEcoponto.classList.add('hidden');
    });

    // Se o usuário alterar o CEP após validar, exige nova validação para impedir burla
    document.getElementById('eco-cep')?.addEventListener('input', () => {
        cepValidado = false;
        const statusCep = document.getElementById('status-cep');
        if (statusCep) statusCep.classList.add('hidden');
    });

    // Consulta a API ViaCEP para garantir que o endereço existe
    async function validarCepReal() {
        const cepInput = document.getElementById('eco-cep').value.replace(/\D/g, '');
        const statusCep = document.getElementById('status-cep');
        const campoRua = document.getElementById('eco-rua');
        const campoCidade = document.getElementById('eco-cidade');

        if (cepInput.length !== 8) {
            cepValidado = false;
            statusCep.innerText = 'Digite um CEP válido com 8 números.';
            statusCep.className = 'text-xs font-medium text-red-600 block';
            return false;
        }

        statusCep.innerText = 'Consultando endereço oficial...';
        statusCep.className = 'text-xs font-medium text-blue-600 block';

        try {
            const resp = await fetch(`https://viacep.com.br/ws/${cepInput}/json/`);
            const data = await resp.json();

            if (data.erro) {
                cepValidado = false;
                campoRua.value = '';
                campoCidade.value = '';
                statusCep.innerText = 'CEP inexistente! Informe um endereço real.';
                statusCep.className = 'text-xs font-medium text-red-600 block';
                return false;
            }

            // Preenche com os dados oficiais dos Correios/ViaCEP
            if (data.logradouro) {
                campoRua.value = `${data.logradouro} - ${data.bairro}`;
                campoRua.readOnly = true;
                campoRua.classList.add('bg-gray-100', 'cursor-not-allowed');
            } else {
                // Caso seja CEP único de cidade pequena sem rua específica
                campoRua.value = '';
                campoRua.readOnly = false;
                campoRua.classList.remove('bg-gray-100', 'cursor-not-allowed');
                campoRua.placeholder = 'Digite o nome da rua';
            }

            campoCidade.value = `${data.localidade} - ${data.uf}`;
            cepValidado = true;

            statusCep.innerText = `✓ Endereço oficial confirmado (${data.localidade}/${data.uf})`;
            statusCep.className = 'text-xs font-medium text-green-600 block';
            return true;
        } catch (erro) {
            cepValidado = false;
            statusCep.innerText = 'Erro ao consultar serviço de CEP. Verifique sua internet.';
            statusCep.className = 'text-xs font-medium text-red-600 block';
            return false;
        }
    }

    document.getElementById('btn-validar-cep')?.addEventListener('click', validarCepReal);

    // Salva o EcoPonto apenas se o endereço real foi validado
    document.getElementById('btn-salvar-ecoponto')?.addEventListener('click', async () => {
        const nome_local = document.getElementById('eco-nome').value.trim();
        const cnpj = document.getElementById('eco-cnpj').value.trim();
        const cep = document.getElementById('eco-cep').value.replace(/\D/g, '');
        const rua = document.getElementById('eco-rua').value.trim();
        const cidade = document.getElementById('eco-cidade').value.trim();
        const numero = document.getElementById('eco-numero').value.trim();

        if (!usuarioLogadoId) return alert("Faça o login antes de registrar um EcoPonto!");
        if (!nome_local || !cnpj) return alert("Preencha o nome do local e o CNPJ!");

        // Se ainda não clicou em "Validar CEP", valida automaticamente antes de salvar
        if (!cepValidado) {
            const ok = await validarCepReal();
            if (!ok) return alert("Não é possível cadastrar: informe um CEP real e válido.");
        }

        if (!rua || !numero) {
            return alert("Informe o número do imóvel para completar o endereço real.");
        }

        const cepFormatado = `${cep.slice(0, 5)}-${cep.slice(5)}`;
        const enderecoCompletoReal = `${rua}, ${numero} - ${cidade} (CEP: ${cepFormatado})`;

        try {
            const resposta = await fetch('/api/ecoponto', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    nome_local,
                    endereco: enderecoCompletoReal,
                    cnpj,
                    id_proprietario: usuarioLogadoId
                })
            });

            const dados = await resposta.json();

            if (dados.sucesso) {
                alert('EcoPonto registrado com sucesso com endereço oficial!');
                modalEcoponto.classList.add('hidden');

                localStorage.setItem('smart_eco_id', dados.ecopontoId);
                localStorage.setItem('smart_eco_nome', nome_local);
                aplicarEstadoLogado(usuarioLogadoId, usuarioNome, dados.ecopontoId, nome_local);
            } else {
                alert(dados.mensagem || "Erro ao salvar EcoPonto.");
            }
        } catch (erro) {
            alert('Erro ao conectar ao servidor para registrar o EcoPonto.');
        }
    });

   // ---- 7. REGISTRAR DESCARTE (EXCLUSIVO PARA DONOS + CÁLCULO AUTOMÁTICO) ----
    const modalDescarte = document.getElementById('modal-descarte');
    const selectTipoDescarte = document.getElementById('desc-tipo');
    const inputPesoDescarte = document.getElementById('desc-peso');
    const inputPontosDescarte = document.getElementById('desc-pontos');

    const TABELA_PONTOS_KG = {
        'Plástico': 20,
        'Papel e Papelão': 15,
        'Vidro': 10,
        'Metal': 30,
        'Eletrônicos': 50
    };

    function calcularPontosAutomaticos() {
        const tipo = selectTipoDescarte?.value || 'Plástico';
        const peso = parseFloat(inputPesoDescarte?.value);

        if (!peso || peso <= 0) {
            if (inputPontosDescarte) inputPontosDescarte.value = '0 pts';
            return 0;
        }

        const multiplicador = TABELA_PONTOS_KG[tipo] || 10;
        const totalPontos = Math.round(peso * multiplicador);
        if (inputPontosDescarte) inputPontosDescarte.value = `${totalPontos} pts`;
        return totalPontos;
    }

    selectTipoDescarte?.addEventListener('change', calcularPontosAutomaticos);
    inputPesoDescarte?.addEventListener('input', calcularPontosAutomaticos);

    document.getElementById('menu-btn-registrar-descarte')?.addEventListener('click', (e) => {
        e.preventDefault();
        closeMenu();

        if (!ecopontoId) {
            return alert('Acesso restrito: apenas proprietários de EcoPontos podem registrar descartes.');
        }

        calcularPontosAutomaticos();
        modalDescarte.classList.remove('hidden');
    });

    document.getElementById('btn-fechar-descarte')?.addEventListener('click', () => {
        modalDescarte.classList.add('hidden');
    });

    document.getElementById('btn-salvar-descarte')?.addEventListener('click', async () => {
        const cpf_cliente = document.getElementById('desc-cpf').value.trim();
        const peso = parseFloat(inputPesoDescarte.value);
        const tipo_residuo = selectTipoDescarte?.value || 'Plástico';
        const pontos = calcularPontosAutomaticos();

        if (!cpf_cliente || !peso || peso <= 0) {
            return alert("Informe o CPF do cidadão e um peso válido maior que zero!");
        }

        try {
            const resposta = await fetch('/api/descarte', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    id_proprietario: usuarioLogadoId,
                    cpf_cliente,
                    peso,
                    tipo_residuo
                })
            });

            const dados = await resposta.json();

            if (dados.sucesso) {
                alert(dados.mensagem);
                modalDescarte.classList.add('hidden');
                document.getElementById('desc-cpf').value = '';
                inputPesoDescarte.value = '';
                inputPontosDescarte.value = '0 pts';

                carregarDashboard(usuarioLogadoId);
            } else {
                alert(dados.mensagem);
            }
        } catch (erro) {
            alert('Erro ao conectar ao servidor para registrar o descarte.');
        }
    });
    // ---- 8. LÓGICA DO MODAL "ENTENDA O PROJETO" ----
    const modalProjeto = document.getElementById('modal-projeto');

    const abrirModalProjeto = (e) => {
        if (e) e.preventDefault();
        closeMenu(); // Fecha o menu lateral caso tenha sido clicado por lá
        modalProjeto?.classList.remove('hidden');
    };

    const fecharModalProjeto = () => {
        modalProjeto?.classList.add('hidden');
    };

    // Os dois botões acionam exatamente a mesma tela
    document.getElementById('btn-entenda-projeto')?.addEventListener('click', abrirModalProjeto);
    document.getElementById('menu-btn-entenda-projeto')?.addEventListener('click', abrirModalProjeto);

    // Botões de fechar
    document.getElementById('btn-fechar-projeto')?.addEventListener('click', fecharModalProjeto);
    document.getElementById('btn-fechar-projeto-x')?.addEventListener('click', fecharModalProjeto);

    // Fecha ao clicar no fundo escuro fora da janela
    modalProjeto?.addEventListener('click', (e) => {
        if (e.target === modalProjeto) fecharModalProjeto();
    });

    // Botão de ação dentro do modal que já leva direto para a busca de EcoPontos
    document.getElementById('btn-projeto-ir-reciclar')?.addEventListener('click', () => {
        fecharModalProjeto();
        modalPontos?.classList.remove('hidden');
    });

    document.getElementById('menu-btn-recompensas')?.addEventListener('click', (e) => {
        if (!usuarioLogadoId) {
            e.preventDefault();
            closeMenu();
            alert('Faça login para acessar o catálogo de recompensas!');
            modalLogin.classList.remove('hidden');
        }
    });
    // ---- 9. LÓGICA DO MODAL "MINHA CONTA" (PERFIL, EDIÇÃO E LOGOUT) ----
    const modalConta = document.getElementById('modal-minha-conta');

    async function abrirMinhaConta() {
        closeMenu();

        if (!usuarioLogadoId) {
            alert('Faça login para acessar os dados da sua conta!');
            modalLogin?.classList.remove('hidden');
            return;
        }

        try {
            const resposta = await fetch(`/api/usuario/${usuarioLogadoId}`);
            const dados = await resposta.json();

            if (!dados.sucesso) {
                alert(dados.mensagem || 'Erro ao carregar dados do perfil.');
                return;
            }

            const u = dados.usuario;
            const partesNome = u.Nome.trim().split(' ');
            const iniciais = partesNome.length > 1
                ? (partesNome[0][0] + partesNome[partesNome.length - 1][0]).toUpperCase()
                : u.Nome.slice(0, 2).toUpperCase();

            document.getElementById('conta-avatar').innerText = iniciais;
            document.getElementById('conta-titulo-nome').innerText = u.Nome;
            document.getElementById('conta-subtitulo-saldo').innerText = `Saldo atual: ${u.Saldo_Pontos || 0} pts`;
            document.getElementById('conta-badge-perfil').innerText = ecopontoId ? 'Proprietário de EcoPonto' : 'Cidadão Reciclador';

            document.getElementById('conta-nome').value = u.Nome;
            document.getElementById('conta-cpf').value = u.CPF;
            document.getElementById('conta-email').value = u.Email;
            document.getElementById('conta-senha').value = '';

            modalConta?.classList.remove('hidden');
        } catch (erro) {
            alert('Erro ao conectar com o servidor Node.js.');
        }
    }

    document.getElementById('menu-btn-minha-conta')?.addEventListener('click', abrirMinhaConta);

    document.getElementById('btn-fechar-conta-x')?.addEventListener('click', () => {
        modalConta?.classList.add('hidden');
    });

    modalConta?.addEventListener('click', (e) => {
        if (e.target === modalConta) modalConta.classList.add('hidden');
    });

    // Salvar alterações do perfil
    document.getElementById('btn-salvar-conta')?.addEventListener('click', async () => {
        const nome = document.getElementById('conta-nome').value.trim();
        const email = document.getElementById('conta-email').value.trim();
        const senha = document.getElementById('conta-senha').value;

        if (!nome || !email) {
            return alert('Preencha o nome e o e-mail.');
        }

        try {
            const resposta = await fetch(`/api/usuario/${usuarioLogadoId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ nome, email, senha })
            });
            const resJson = await resposta.json();

            if (resJson.sucesso) {
                localStorage.setItem('smart_user_nome', nome);
                aplicarEstadoLogado(usuarioLogadoId, nome, ecopontoId, ecopontoNome);
                modalConta?.classList.add('hidden');
                alert(resJson.mensagem);
            } else {
                alert(resJson.mensagem);
            }
        } catch (erro) {
            alert('Erro ao salvar alterações da conta.');
        }
    });

    // Sair da conta (Logout)
    document.getElementById('btn-sair-conta')?.addEventListener('click', () => {
        if (confirm('Deseja realmente sair da sua conta?')) {
            localStorage.clear();
            window.location.reload();
        }
    });
    // ---- 10. MÁSCARAS AUTOMÁTICAS DE CPF, CNPJ E CEP ----
    function formatarCPFInput(valor) {
        return valor
            .replace(/\D/g, '')
            .slice(0, 11)
            .replace(/(\d{3})(\d)/, '$1.$2')
            .replace(/(\d{3})(\d)/, '$1.$2')
            .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
    }

    function formatarCNPJInput(valor) {
        return valor
            .replace(/\D/g, '')
            .slice(0, 14)
            .replace(/^(\d{2})(\d)/, '$1.$2')
            .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
            .replace(/\.(\d{3})(\d)/, '.$1/$2')
            .replace(/(\d{4})(\d)/, '$1-$2');
    }

    function formatarCEPInput(valor) {
        return valor
            .replace(/\D/g, '')
            .slice(0, 8)
            .replace(/^(\d{5})(\d)/, '$1-$2');
    }

    // Aplica máscara de CPF no cadastro de usuário e no registro de descarte
    document.querySelectorAll('#cad-cpf, #reg-cpf, #desc-cpf').forEach((campo) => {
        campo.maxLength = 14;
        campo.addEventListener('input', (e) => {
            e.target.value = formatarCPFInput(e.target.value);
        });
    });

    // Aplica máscara de CNPJ no cadastro de EcoPonto
    const campoCnpj = document.getElementById('eco-cnpj');
    if (campoCnpj) {
        campoCnpj.maxLength = 18;
        campoCnpj.addEventListener('input', (e) => {
            e.target.value = formatarCNPJInput(e.target.value);
        });
    }

    // Aplica máscara de CEP na validação de endereço
    const campoCep = document.getElementById('eco-cep');
    if (campoCep) {
        campoCep.maxLength = 9;
        campoCep.addEventListener('input', (e) => {
            e.target.value = formatarCEPInput(e.target.value);
        });
    }

    // ---- 11. ATALHOS DO RODAPÉ INSTITUCIONAL ----
    document.getElementById('footer-btn-projeto')?.addEventListener('click', abrirModalProjeto);
    document.getElementById('footer-btn-ecopontos')?.addEventListener('click', abrirModalEcopontos);
});