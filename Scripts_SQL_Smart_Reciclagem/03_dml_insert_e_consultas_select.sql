-- ============================================================================
-- 03. POPULAÇÃO DE DADOS DE TESTE (DML) E CONSULTAS ANALÍTICAS (DQL)
-- Projeto: Smart Reciclagem
-- ============================================================================

USE smart_reciclagem;

-- Inserção de dados de teste
INSERT INTO cidadao (Nome, CPF, Email, Senha, Saldo_Pontos) VALUES
('Gabriel Oliveira', '123.456.789-00', 'gabriel@email.com', '123456', 450),
('Mariana Souza', '234.567.890-11', 'mariana@email.com', '123456', 320),
('Carlos Mendes', '345.678.901-22', 'carlos.gestor@email.com', '123456', 100);

INSERT INTO ponto_coleta (Nome_Local, Endereco, CNPJ, Status_Capacidade, ID_Proprietario, Ativo) VALUES
('EcoPonto Vila Olímpia Sustentável', 'Rua Funchal, 500 - Vila Olímpia, São Paulo - SP', '12.345.678/0001-90', 'Disponível', 3, 1);

INSERT INTO capacidade_ecoponto (ID_Ponto, Tipo_Residuo, Peso_Atual_Kg, Capacidade_Max_Kg) VALUES
(1, 'Plástico', 35.50, 200.00),
(1, 'Papel', 60.00, 250.00),
(1, 'Metal', 22.00, 150.00),
(1, 'Vidro', 40.00, 200.00);

INSERT INTO transacao_descarte (ID_Cidadao, ID_Ponto, Tipo_Residuo, Peso_Total_Kg, Pontos_Gerados) VALUES
(1, 1, 'Plástico', 12.50, 125),
(2, 1, 'Metal', 8.00, 120),
(1, 1, 'Papel', 20.00, 160);

INSERT INTO recompensa (Titulo, Descricao, Categoria, Parceiro, Pontos_Necessarios, Estoque) VALUES
('Vale Café Orgânico 300ml', 'Válido em qualquer unidade da rede parceira.', 'Alimentação', 'Café Verde SP', 150, 25),
('Crédito Bilhete Único R$ 15', 'Recarga promocional de mobilidade urbana.', 'Transporte', 'Mobilidade Verde', 300, 15),
('Ingresso Cinema Sustentável', 'Entrada inteira válida de segunda a quinta.', 'Lazer', 'CineEco', 400, 10);

INSERT INTO historico_resgates (ID_Cidadao, ID_Recompensa, Pontos_Gastos, Codigo_Voucher) VALUES
(1, 1, 150, 'SMART-8492-BR');

-- ============================================================================
-- CONSULTAS SELECT (JOINs, Filtros, Agrupamentos e Subconsultas)
-- ============================================================================

-- Consulta 1: Histórico auditável de descartes de um EcoPonto específico (INNER JOIN + ORDER BY)
SELECT
    t.ID_Transacao,
    t.Data_Descarte,
    c.Nome AS Nome_Cidadao,
    c.CPF AS CPF_Cidadao,
    t.Tipo_Residuo,
    t.Peso_Total_Kg,
    t.Pontos_Gerados
FROM transacao_descarte t
INNER JOIN cidadao c ON t.ID_Cidadao = c.ID_Cidadao
WHERE t.ID_Ponto = 1
ORDER BY t.Data_Descarte DESC;

-- Consulta 2: Total de resíduos coletados e pontos distribuídos por tipo de material (GROUP BY + HAVING)
SELECT
    Tipo_Residuo,
    COUNT(*) AS Quantidade_Entregas,
    SUM(Peso_Total_Kg) AS Peso_Total_Coletado_Kg,
    SUM(Pontos_Gerados) AS Total_Pontos_Gerados
FROM transacao_descarte
GROUP BY Tipo_Residuo
HAVING SUM(Peso_Total_Kg) > 5.00
ORDER BY Peso_Total_Coletado_Kg DESC;

-- Consulta 3: Subconsulta para identificar cidadãos com saldo acima da média geral da plataforma
SELECT
    Nome,
    Email,
    Saldo_Pontos
FROM cidadao
WHERE Saldo_Pontos > (
    SELECT AVG(Saldo_Pontos) FROM cidadao
)
ORDER BY Saldo_Pontos DESC;

-- Consulta 4: Relatório de vouchers resgatados com junção tripla (cidadao + historico_resgates + recompensa)
SELECT
    hr.Codigo_Voucher,
    hr.Data_Resgate,
    c.Nome AS Cidadao,
    r.Titulo AS Recompensa,
    r.Parceiro,
    hr.Pontos_Gastos
FROM historico_resgates hr
INNER JOIN cidadao c ON hr.ID_Cidadao = c.ID_Cidadao
INNER JOIN recompensa r ON hr.ID_Recompensa = r.ID_Recompensa
ORDER BY hr.Data_Resgate DESC;
