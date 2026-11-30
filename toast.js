(function () {
    function garantirContainer() {
        let container = document.getElementById('smart-toast-container');
        if (!container && document.body) {
            container = document.createElement('div');
            container.id = 'smart-toast-container';
            container.className = 'fixed top-5 right-5 z-[100] flex flex-col gap-3 max-w-sm w-full px-4 sm:px-0 pointer-events-none';
            document.body.appendChild(container);
        }
        return container;
    }

    function detectarTipo(mensagem) {
        const texto = String(mensagem).toLowerCase();

        const palavrasErro = [
            'erro', 'bloqueada', 'não encontrado', 'insuficiente', 'inválido',
            'obrigatório', 'obrigatórios', 'esgotada', 'inexistente', 'restrito',
            'não é possível', 'desativado', 'não possui', 'já está em uso', 'incorretos'
        ];

        const palavrasAviso = [
            'faça login', 'faça o login', 'preencha', 'informe', 'digite', 'atenção'
        ];

        if (palavrasErro.some((p) => texto.includes(p))) return 'erro';
        if (palavrasAviso.some((p) => texto.includes(p))) return 'aviso';
        return 'sucesso';
    }

    window.mostrarToast = function (mensagem, tipoForcado = null) {
        const container = garantirContainer();
        if (!container) return;

        const tipo = tipoForcado || detectarTipo(mensagem);

        const estilos = {
            sucesso: {
                borda: 'border-green-600',
                iconeBg: 'bg-green-100 text-green-700',
                titulo: 'Tudo certo!',
                svg: '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M5 13l4 4L19 7"></path>'
            },
            erro: {
                borda: 'border-red-500',
                iconeBg: 'bg-red-100 text-red-600',
                titulo: 'Atenção',
                svg: '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M6 18L18 6M6 6l12 12"></path>'
            },
            aviso: {
                borda: 'border-amber-500',
                iconeBg: 'bg-amber-100 text-amber-700',
                titulo: 'Aviso',
                svg: '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M12 9v2m0 4h.01M12 3a9 9 0 100 18 9 9 0 000-18z"></path>'
            }
        };

        const cfg = estilos[tipo] || estilos.sucesso;

        const toast = document.createElement('div');
        toast.className = `pointer-events-auto bg-white border-l-4 ${cfg.borda} rounded-2xl shadow-xl p-4 flex items-start gap-3.5 transform translate-x-full opacity-0 transition-all duration-300 border border-gray-100`;

        toast.innerHTML = `
            <div class="w-8 h-8 rounded-xl ${cfg.iconeBg} flex items-center justify-center shrink-0 mt-0.5">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">${cfg.svg}</svg>
            </div>
            <div class="flex-1 min-w-0">
                <p class="text-xs font-extrabold uppercase tracking-wider text-gray-400">${cfg.titulo}</p>
                <p class="text-sm font-medium text-gray-800 leading-snug mt-0.5 break-words">${mensagem}</p>
            </div>
            <button type="button" class="text-gray-400 hover:text-gray-700 text-sm font-bold px-1 cursor-pointer transition" aria-label="Fechar">
                ✕
            </button>
        `;

        const fecharToast = () => {
            toast.classList.add('translate-x-full', 'opacity-0');
            setTimeout(() => toast.remove(), 300);
        };

        toast.querySelector('button').addEventListener('click', fecharToast);
        container.appendChild(toast);

        // Animação de entrada suave
        requestAnimationFrame(() => {
            toast.classList.remove('translate-x-full', 'opacity-0');
        });

        // Desaparece sozinho após 4,5 segundos
        setTimeout(fecharToast, 4500);
    };

    // Substitui o alert() padrão pelo novo sistema de notificações
    window.alert = function (mensagem) {
        window.mostrarToast(mensagem);
    };
})();