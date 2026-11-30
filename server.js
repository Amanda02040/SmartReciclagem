const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

app.use(cors());
app.use(express.json());
app.use(express.static(__dirname));

const db = mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: 'Azul@2025', // <-- COLOQUE A SUA SENHA DO MYSQL AQUI
    database: 'smart_reciclagem'
});

db.connect((err) => {
    if (err) console.error('Erro no MySQL:', err);
    else console.log('Banco de dados conectado!');
});

// 1. NOVA ROTA: Dados Dinâmicos da Visão Geral (Cidadão vs Dono de EcoPonto)
app.get('/api/dashboard/:idUsuario', (req, res) => {
    const idUsuario = req.params.idUsuario;

    // Verifica primeiro se o usuário é dono de algum EcoPonto
    db.query('SELECT * FROM Ponto_Coleta WHERE ID_Proprietario = ? LIMIT 1', [idUsuario], (err, ecoResults) => {
        if (err) return res.status(500).json({ erro: 'Erro no servidor' });

        // CASO A: O usuário É DONO de um EcoPonto
        if (ecoResults.length > 0) {
            const ponto = ecoResults[0];

            // Busca histórico de descartes recebidos neste EcoPonto
            db.query('SELECT Peso_Total_Kg, Pontos_Gerados FROM Transacao_Descarte WHERE ID_Ponto = ?', [ponto.ID_Ponto], (err, transacoes) => {
                if (err) return res.status(500).json({ erro: 'Erro ao buscar transações do ecoponto' });

                const totalPeso = transacoes.reduce((acc, item) => acc + parseFloat(item.Peso_Total_Kg || 0), 0);
                const totalEntregas = transacoes.length;
                const ultimoDescarte = totalEntregas > 0 ? transacoes[totalEntregas - 1] : null;

                // Busca a lotação atual somando todas as categorias da caçamba
                db.query('SELECT COALESCE(SUM(Peso_Atual_Kg), 0) AS atual, COALESCE(SUM(Capacidade_Max_Kg), 0) AS maximo FROM Capacidade_Ecoponto WHERE ID_Ponto = ?', [ponto.ID_Ponto], (err, capResults) => {
                    const atual = parseFloat(capResults?.[0]?.atual || 0);
                    const maximo = parseFloat(capResults?.[0]?.maximo || 0);
                    const porcentagem = maximo > 0 ? Math.min(100, Math.round((atual / maximo) * 100)) : 0;

                    return res.json({
                        tipo: 'proprietario',
                        nomeLocal: ponto.Nome_Local,
                        ativo: ponto.Ativo,
                        totalPeso: Number(totalPeso.toFixed(2)),
                        totalEntregas,
                        lotacaoPorcentagem: porcentagem,
                        pesoAtual: Number(atual.toFixed(2)),
                        capacidadeMax: Number(maximo.toFixed(2)),
                        ultimoDescarte
                    });
                });
            });

        } else {
            // CASO B: O usuário É CIDADÃO COMUM (apenas recicla)
            db.query('SELECT Saldo_Pontos FROM Cidadao WHERE ID_Cidadao = ?', [idUsuario], (err, userResults) => {
                if (err || userResults.length === 0) return res.status(404).json({ erro: 'Usuário não encontrado' });

                const saldoPontos = userResults[0].Saldo_Pontos || 0;

                // Conta quantos EcoPontos ativos existem na rede
                db.query('SELECT COUNT(*) AS totalAtivos FROM Ponto_Coleta WHERE Ativo = 1', (err, countResults) => {
                    const pontosAtivos = countResults?.[0]?.totalAtivos || 0;

                    // Busca os descartes feitos por este cidadão
                    db.query('SELECT Peso_Total_Kg, Pontos_Gerados FROM Transacao_Descarte WHERE ID_Cidadao = ?', [idUsuario], (err, transacoes) => {
                        const totalDescartes = transacoes ? transacoes.length : 0;
                        const ultimoDescarte = totalDescartes > 0 ? transacoes[totalDescartes - 1] : null;

                        return res.json({
                            tipo: 'cidadao',
                            saldoPontos,
                            pontosAtivos,
                            totalDescartes,
                            ultimoDescarte
                        });
                    });
                });
            });
        }
    });
});

// 2. Login
app.post('/api/login', (req, res) => {
    const { email, senha } = req.body;
    const queryUsuario = 'SELECT ID_Cidadao, Nome FROM Cidadao WHERE Email = ? AND Senha = ?';
    
    db.query(queryUsuario, [email, senha], (err, results) => {
        if (err) return res.status(500).json({ erro: 'Erro no servidor' });
        
        if (results.length > 0) {
            const usuario = results[0];
            const queryEcoponto = 'SELECT ID_Ponto, Nome_Local FROM Ponto_Coleta WHERE ID_Proprietario = ? LIMIT 1';
            
            db.query(queryEcoponto, [usuario.ID_Cidadao], (err, ecoResults) => {
                const ecoponto = (!err && ecoResults.length > 0) ? ecoResults[0] : null;
                
                res.json({ 
                    sucesso: true, 
                    usuario: usuario, 
                    ecopontoId: ecoponto ? ecoponto.ID_Ponto : null,
                    ecopontoNome: ecoponto ? ecoponto.Nome_Local : null
                });
            });
        } else {
            res.status(401).json({ sucesso: false, mensagem: 'E-mail ou senha incorretos' });
        }
    });
});

// 3. Buscar EcoPontos Ativos com Status Dinâmico de Lotação
app.get('/api/pontos/busca', (req, res) => {
    const termo = req.query.endereco || '';
    const query = `
        SELECT 
            p.ID_Ponto,
            p.Nome_Local,
            p.Endereco,
            COALESCE(SUM(c.Peso_Atual_Kg), 0) AS Peso_Atual,
            COALESCE(SUM(c.Capacidade_Max_Kg), 0) AS Capacidade_Max
        FROM Ponto_Coleta p
        LEFT JOIN Capacidade_Ecoponto c ON p.ID_Ponto = c.ID_Ponto
        WHERE p.Ativo = 1 AND (p.Endereco LIKE ? OR p.Nome_Local LIKE ?)
        GROUP BY p.ID_Ponto, p.Nome_Local, p.Endereco
    `;

    db.query(query, [`%${termo}%`, `%${termo}%`], (err, results) => {
        if (err) return res.status(500).json({ erro: 'Erro no servidor' });

        const pontosFormatados = results.map((ponto) => {
            const atual = parseFloat(ponto.Peso_Atual) || 0;
            const maximo = parseFloat(ponto.Capacidade_Max) || 0;
            const porcentagem = maximo > 0 ? Math.min(100, Math.round((atual / maximo) * 100)) : 0;

            let statusCalculado = 'Normal';
            if (porcentagem >= 95) {
                statusCalculado = 'Lotado';
            } else if (porcentagem >= 75) {
                statusCalculado = 'Quase Cheio';
            }

            return {
                Nome_Local: ponto.Nome_Local,
                Endereco: ponto.Endereco,
                Status_Capacidade: statusCalculado,
                Porcentagem_Lotacao: porcentagem
            };
        });

        res.json(pontosFormatados);
    });
});

// 4. Cadastrar Cidadão
app.post('/api/cadastro', (req, res) => {
    const { nome, cpf, email, senha } = req.body;
    const query = 'INSERT INTO Cidadao (Nome, CPF, Email, Senha, Saldo_Pontos) VALUES (?, ?, ?, ?, 0)';
    
    db.query(query, [nome, cpf, email, senha], (err) => {
        if (err) {
            if (err.code === 'ER_DUP_ENTRY') {
                return res.status(400).json({ sucesso: false, mensagem: 'CPF ou E-mail já estão cadastrados.' });
            }
            return res.status(500).json({ erro: 'Erro no servidor ao cadastrar.' });
        }
        res.json({ sucesso: true, mensagem: 'Usuário cadastrado com sucesso!' });
    });
});

// 5. Cadastrar EcoPonto
app.post('/api/ecoponto', (req, res) => {
    const { nome_local, endereco, cnpj, id_proprietario } = req.body;
    const query = "INSERT INTO Ponto_Coleta (Nome_Local, Endereco, CNPJ, Status_Capacidade, ID_Proprietario, Ativo) VALUES (?, ?, ?, 'Normal', ?, 1)";
    
    db.query(query, [nome_local, endereco, cnpj, id_proprietario], (err, result) => {
        if (err) {
            if (err.code === 'ER_DUP_ENTRY') {
                return res.status(400).json({ sucesso: false, mensagem: 'Este CNPJ já possui um EcoPonto cadastrado.' });
            }
            return res.status(500).json({ erro: 'Erro no servidor ao registrar ecoponto.' });
        }

        const novoIdPonto = result.insertId;
        const categoriasPadrao = [
            [novoIdPonto, 'Plástico', 0, 100],
            [novoIdPonto, 'Papel e Papelão', 0, 100],
            [novoIdPonto, 'Vidro', 0, 100],
            [novoIdPonto, 'Metal', 0, 100],
            [novoIdPonto, 'Eletrônicos', 0, 50]
        ];

        db.query('INSERT INTO Capacidade_Ecoponto (ID_Ponto, Tipo_Residuo, Peso_Atual_Kg, Capacidade_Max_Kg) VALUES ?', [categoriasPadrao], () => {
            res.json({ 
                sucesso: true, 
                mensagem: 'EcoPonto registrado com sucesso!',
                ecopontoId: novoIdPonto
            });
        });
    });
});

// 6. Registrar Descarte (Cálculo Autorizado no Servidor + Antifraude)
app.post('/api/descarte', (req, res) => {
    const { id_proprietario, cpf_cliente, peso, tipo_residuo } = req.body;
    const categoria = tipo_residuo || 'Plástico';
    const pesoNumerico = parseFloat(peso);

    if (!pesoNumerico || pesoNumerico <= 0) {
        return res.status(400).json({ sucesso: false, mensagem: 'O peso deve ser maior que zero.' });
    }

    const TABELA_PONTOS_KG = {
        'Plástico': 20,
        'Papel e Papelão': 15,
        'Vidro': 10,
        'Metal': 30,
        'Eletrônicos': 50
    };

    const multiplicador = TABELA_PONTOS_KG[categoria] || 10;
    const pontosCalculados = Math.round(pesoNumerico * multiplicador);

    const cpfLimpo = (cpf_cliente || '').replace(/\D/g, '');

    db.query(
        "SELECT ID_Cidadao, Nome FROM Cidadao WHERE REPLACE(REPLACE(CPF, '.', ''), '-', '') = ?",
        [cpfLimpo],
        (err, resCliente) => {
        if (err || resCliente.length === 0) {
            return res.status(404).json({ sucesso: false, mensagem: 'Cidadão não encontrado com este CPF.' });
        }
        
        const idCliente = resCliente[0].ID_Cidadao;
        const nomeCliente = resCliente[0].Nome;

        if (idCliente === parseInt(id_proprietario)) {
            return res.status(403).json({ sucesso: false, mensagem: 'Ação bloqueada: Você não pode registrar descartes no seu próprio CPF.' });
        }

        db.query('SELECT ID_Ponto, Ativo FROM Ponto_Coleta WHERE ID_Proprietario = ?', [id_proprietario], (err, resPonto) => {
            if (err || resPonto.length === 0) {
                return res.status(403).json({ sucesso: false, mensagem: 'Você não possui nenhum EcoPonto registrado.' });
            }
            if (resPonto[0].Ativo === 0) {
                return res.status(403).json({ sucesso: false, mensagem: 'Seu EcoPonto está desativado. Ative-o no painel admin para registrar descartes.' });
            }
            
            const idPonto = resPonto[0].ID_Ponto;

            db.query('INSERT INTO Transacao_Descarte (ID_Cidadao, ID_Ponto, Peso_Total_Kg, Pontos_Gerados, Tipo_Residuo) VALUES (?, ?, ?, ?, ?)', 
            [idCliente, idPonto, pesoNumerico, pontosCalculados, categoria], (err) => {
                if (err) return res.status(500).json({ erro: 'Erro ao salvar transação' });

                db.query('UPDATE Cidadao SET Saldo_Pontos = Saldo_Pontos + ? WHERE ID_Cidadao = ?', [pontosCalculados, idCliente]);
                db.query('UPDATE Capacidade_Ecoponto SET Peso_Atual_Kg = Peso_Atual_Kg + ? WHERE ID_Ponto = ? AND Tipo_Residuo = ?', 
                [pesoNumerico, idPonto, categoria]);

                res.json({ 
                    sucesso: true, 
                    mensagem: `Descarte de ${pesoNumerico}kg de ${categoria} registrado! ${pontosCalculados} pontos enviados automaticamente para ${nomeCliente}.` 
                });
            });
        });
    });
});

// ================= ROTAS DA TELA ADMIN =================

app.get('/api/admin/ecoponto/:idProprietario', (req, res) => {
    const idProprietario = req.params.idProprietario;

    db.query('SELECT * FROM Ponto_Coleta WHERE ID_Proprietario = ? LIMIT 1', [idProprietario], (err, pontos) => {
        if (err) return res.status(500).json({ erro: 'Erro no servidor' });
        if (pontos.length === 0) {
            return res.status(404).json({ sucesso: false, mensagem: 'Acesso negado: Você não é dono de um EcoPonto.' });
        }

        const ecoponto = pontos[0];

        db.query('SELECT * FROM Capacidade_Ecoponto WHERE ID_Ponto = ? ORDER BY ID_Capacidade ASC', [ecoponto.ID_Ponto], (err, capacidades) => {
            if (err) return res.status(500).json({ erro: 'Erro ao carregar capacidades' });
            res.json({ sucesso: true, ecoponto, capacidades });
        });
    });
});

app.put('/api/admin/ecoponto/:idPonto', (req, res) => {
    const { nome_local, endereco } = req.body;
    const idPonto = req.params.idPonto;

    db.query('UPDATE Ponto_Coleta SET Nome_Local = ?, Endereco = ? WHERE ID_Ponto = ?', [nome_local, endereco, idPonto], (err) => {
        if (err) return res.status(500).json({ sucesso: false, mensagem: 'Erro ao atualizar dados.' });
        res.json({ sucesso: true, mensagem: 'Nome e endereço atualizados com sucesso!' });
    });
});

app.patch('/api/admin/ecoponto/:idPonto/status', (req, res) => {
    const { ativo } = req.body;
    const idPonto = req.params.idPonto;

    db.query('UPDATE Ponto_Coleta SET Ativo = ? WHERE ID_Ponto = ?', [ativo, idPonto], (err) => {
        if (err) return res.status(500).json({ sucesso: false, mensagem: 'Erro ao alterar status.' });
        res.json({ sucesso: true, mensagem: ativo ? 'EcoPonto ATIVADO com sucesso!' : 'EcoPonto DESATIVADO com sucesso!' });
    });
});

app.put('/api/admin/ecoponto/:idPonto/capacidades', (req, res) => {
    const { capacidades } = req.body;

    if (!capacidades || capacidades.length === 0) {
        return res.status(400).json({ sucesso: false, mensagem: 'Nenhuma capacidade enviada.' });
    }

    const promessas = capacidades.map(item => {
        return new Promise((resolve, reject) => {
            db.query(
                'UPDATE Capacidade_Ecoponto SET Capacidade_Max_Kg = ?, Peso_Atual_Kg = ? WHERE ID_Capacidade = ?',
                [item.Capacidade_Max_Kg, item.Peso_Atual_Kg, item.ID_Capacidade],
                (err) => err ? reject(err) : resolve()
            );
        });
    });

    Promise.all(promessas)
        .then(() => res.json({ sucesso: true, mensagem: 'Capacidades máximas salvas no banco de dados!' }))
        .catch(() => res.status(500).json({ sucesso: false, mensagem: 'Erro ao salvar capacidades.' }));
});

app.delete('/api/admin/ecoponto/:idPonto', (req, res) => {
    const idPonto = req.params.idPonto;

    db.query('DELETE FROM Transacao_Descarte WHERE ID_Ponto = ?', [idPonto], () => {
        db.query('DELETE FROM Capacidade_Ecoponto WHERE ID_Ponto = ?', [idPonto], () => {
            db.query('DELETE FROM Ponto_Coleta WHERE ID_Ponto = ?', [idPonto], (err) => {
                if (err) return res.status(500).json({ sucesso: false, mensagem: 'Erro ao excluir EcoPonto.' });
                res.json({ sucesso: true, mensagem: 'EcoPonto excluído permanentemente.' });
            });
        });
    });
});

// 12. NOVA ROTA: Histórico Dinâmico (Cidadão vs Dono de EcoPonto)
app.get('/api/historico/:idUsuario', (req, res) => {
    const idUsuario = req.params.idUsuario;

    // Verifica se o usuário é dono de um EcoPonto
    db.query('SELECT ID_Ponto, Nome_Local, Endereco FROM Ponto_Coleta WHERE ID_Proprietario = ? LIMIT 1', [idUsuario], (err, ecoResults) => {
        if (err) return res.status(500).json({ sucesso: false, mensagem: 'Erro no servidor.' });

        // PERFIL 1: DONO DE ECOPONTO (Lista todas as entregas recebidas no seu ponto)
        if (ecoResults.length > 0) {
            const ponto = ecoResults[0];
            const queryDono = `
                SELECT 
                    t.Peso_Total_Kg,
                    t.Pontos_Gerados,
                    t.Tipo_Residuo,
                    t.Data_Descarte,
                    c.Nome AS Nome_Cidadao,
                    c.CPF AS CPF_Cidadao
                FROM Transacao_Descarte t
                INNER JOIN Cidadao c ON t.ID_Cidadao = c.ID_Cidadao
                WHERE t.ID_Ponto = ?
                ORDER BY t.Data_Descarte DESC
            `;

            db.query(queryDono, [ponto.ID_Ponto], (err, registros) => {
                if (err) return res.status(500).json({ sucesso: false, mensagem: 'Erro ao buscar histórico do EcoPonto.' });

                return res.json({
                    sucesso: true,
                    tipo: 'proprietario',
                    nomeLocal: ponto.Nome_Local,
                    enderecoLocal: ponto.Endereco,
                    registros
                });
            });

        } else {
            // PERFIL 2: USUÁRIO COMUM (Lista todas as reciclagens feitas por ele)
            db.query('SELECT Saldo_Pontos FROM Cidadao WHERE ID_Cidadao = ?', [idUsuario], (err, userResults) => {
                if (err || userResults.length === 0) {
                    return res.status(404).json({ sucesso: false, mensagem: 'Usuário não encontrado.' });
                }

                const queryCidadao = `
                    SELECT 
                        t.Peso_Total_Kg,
                        t.Pontos_Gerados,
                        t.Tipo_Residuo,
                        t.Data_Descarte,
                        COALESCE(p.Nome_Local, 'EcoPonto Removido') AS Nome_Local,
                        COALESCE(p.Endereco, 'Endereço indisponível') AS Endereco
                    FROM Transacao_Descarte t
                    LEFT JOIN Ponto_Coleta p ON t.ID_Ponto = p.ID_Ponto
                    WHERE t.ID_Cidadao = ?
                    ORDER BY t.Data_Descarte DESC
                `;

                db.query(queryCidadao, [idUsuario], (err, registros) => {
                    if (err) return res.status(500).json({ sucesso: false, mensagem: 'Erro ao buscar histórico do cidadão.' });

                    return res.json({
                        sucesso: true,
                        tipo: 'cidadao',
                        saldoAtual: userResults[0].Saldo_Pontos || 0,
                        registros
                    });
                });
            });
        }
    });
});

// 13. NOVA ROTA: Carregar Catálogo de Recompensas, Saldo e Vouchers do Cidadão
app.get('/api/recompensas/:idUsuario', (req, res) => {
    const idUsuario = req.params.idUsuario;

    db.query('SELECT Saldo_Pontos FROM Cidadao WHERE ID_Cidadao = ?', [idUsuario], (err, userResults) => {
        if (err || userResults.length === 0) {
            return res.status(404).json({ sucesso: false, mensagem: 'Usuário não encontrado.' });
        }

        const saldoAtual = userResults[0].Saldo_Pontos || 0;

        db.query('SELECT * FROM Recompensa ORDER BY Pontos_Necessarios ASC', (err, recompensas) => {
            if (err) return res.status(500).json({ sucesso: false, mensagem: 'Erro ao carregar recompensas.' });

            const queryResgates = `
                SELECT 
                    h.ID_Resgate,
                    h.Pontos_Gastos,
                    h.Codigo_Voucher,
                    h.Data_Resgate,
                    r.Titulo,
                    r.Parceiro,
                    r.Categoria
                FROM Historico_Resgates h
                INNER JOIN Recompensa r ON h.ID_Recompensa = r.ID_Recompensa
                WHERE h.ID_Cidadao = ?
                ORDER BY h.Data_Resgate DESC
            `;

            db.query(queryResgates, [idUsuario], (err, resgates) => {
                if (err) return res.status(500).json({ sucesso: false, mensagem: 'Erro ao carregar vouchers.' });

                res.json({
                    sucesso: true,
                    saldoAtual,
                    recompensas,
                    resgates
                });
            });
        });
    });
});

// 14. NOVA ROTA: Resgatar Recompensa e Gerar Voucher
app.post('/api/recompensas/resgatar', (req, res) => {
    const { id_cidadao, id_recompensa } = req.body;

    db.query('SELECT Saldo_Pontos FROM Cidadao WHERE ID_Cidadao = ?', [id_cidadao], (err, userRes) => {
        if (err || userRes.length === 0) {
            return res.status(404).json({ sucesso: false, mensagem: 'Cidadão não encontrado.' });
        }

        const saldoAtual = userRes[0].Saldo_Pontos || 0;

        db.query('SELECT * FROM Recompensa WHERE ID_Recompensa = ?', [id_recompensa], (err, recRes) => {
            if (err || recRes.length === 0) {
                return res.status(404).json({ sucesso: false, mensagem: 'Recompensa não encontrada.' });
            }

            const item = recRes[0];

            if (item.Estoque <= 0) {
                return res.status(400).json({ sucesso: false, mensagem: 'Esta recompensa está esgotada no momento.' });
            }

            if (saldoAtual < item.Pontos_Necessarios) {
                return res.status(400).json({ sucesso: false, mensagem: 'Saldo de pontos insuficiente para este resgate.' });
            }

            const novoSaldo = saldoAtual - item.Pontos_Necessarios;
            const codigoVoucher = 'SMART-' + Math.floor(1000 + Math.random() * 9000) + '-BR';

            db.query('UPDATE Cidadao SET Saldo_Pontos = ? WHERE ID_Cidadao = ?', [novoSaldo, id_cidadao], (err) => {
                if (err) return res.status(500).json({ sucesso: false, mensagem: 'Erro ao descontar pontos.' });

                db.query('UPDATE Recompensa SET Estoque = Estoque - 1 WHERE ID_Recompensa = ?', [id_recompensa]);

                db.query(
                    'INSERT INTO Historico_Resgates (ID_Cidadao, ID_Recompensa, Pontos_Gastos, Codigo_Voucher) VALUES (?, ?, ?, ?)',
                    [id_cidadao, id_recompensa, item.Pontos_Necessarios, codigoVoucher],
                    (err) => {
                        if (err) return res.status(500).json({ sucesso: false, mensagem: 'Erro ao gerar voucher.' });

                        res.json({
                            sucesso: true,
                            mensagem: `Resgate confirmado! Seu voucher para "${item.Titulo}" foi gerado.`,
                            codigoVoucher,
                            novoSaldo
                        });
                    }
                );
            });
        });
    });
});

// 15. NOVA ROTA: Buscar Dados do Perfil do Usuário (Minha Conta)
app.get('/api/usuario/:id', (req, res) => {
    const idUsuario = req.params.id;
    const query = 'SELECT ID_Cidadao, Nome, CPF, Email, Saldo_Pontos FROM Cidadao WHERE ID_Cidadao = ?';

    db.query(query, [idUsuario], (err, results) => {
        if (err) return res.status(500).json({ sucesso: false, mensagem: 'Erro ao buscar dados da conta.' });
        if (results.length === 0) return res.status(404).json({ sucesso: false, mensagem: 'Usuário não encontrado.' });

        res.json({ sucesso: true, usuario: results[0] });
    });
});

// 16. NOVA ROTA: Atualizar Dados do Perfil (Nome, E-mail e Senha opcional)
app.put('/api/usuario/:id', (req, res) => {
    const idUsuario = req.params.id;
    const { nome, email, senha } = req.body;

    if (!nome || !email) {
        return res.status(400).json({ sucesso: false, mensagem: 'Nome e e-mail são obrigatórios.' });
    }

    // Se o usuário digitou uma nova senha, atualiza junto; caso contrário, mantém a atual
    const query = senha && senha.trim() !== ''
        ? 'UPDATE Cidadao SET Nome = ?, Email = ?, Senha = ? WHERE ID_Cidadao = ?'
        : 'UPDATE Cidadao SET Nome = ?, Email = ? WHERE ID_Cidadao = ?';

    const params = senha && senha.trim() !== ''
        ? [nome.trim(), email.trim(), senha.trim(), idUsuario]
        : [nome.trim(), email.trim(), idUsuario];

    db.query(query, params, (err) => {
        if (err) {
            if (err.code === 'ER_DUP_ENTRY') {
                return res.status(400).json({ sucesso: false, mensagem: 'Este e-mail já está em uso por outra conta.' });
            }
            return res.status(500).json({ sucesso: false, mensagem: 'Erro ao atualizar dados da conta.' });
        }

        res.json({ sucesso: true, mensagem: 'Dados da conta atualizados com sucesso!' });
    });
});

app.listen(3000, () => {
    console.log('API rodando na porta 3000');
});