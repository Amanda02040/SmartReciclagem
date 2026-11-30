-- ============================================================================
-- 02. ÍNDICES, VIEWS, TRIGGERS E STORED PROCEDURES
-- Projeto: Smart Reciclagem
-- ============================================================================

USE smart_reciclagem;

-- 1. Índices para otimização de consultas
CREATE INDEX idx_ponto_ativo ON ponto_coleta(Ativo);
CREATE INDEX idx_capacidade_ponto_residuo ON capacidade_ecoponto(ID_Ponto, Tipo_Residuo);
CREATE INDEX idx_transacao_cidadao ON transacao_descarte(ID_Cidadao);
CREATE INDEX idx_transacao_ponto ON transacao_descarte(ID_Ponto);
CREATE INDEX idx_transacao_data ON transacao_descarte(Data_Descarte);
CREATE INDEX idx_resgate_cidadao ON historico_resgates(ID_Cidadao);

-- 2. View 1: Consolida a lotação percentual de cada EcoPonto em tempo real
CREATE OR REPLACE VIEW vw_lotacao_ecopontos AS
SELECT
    p.ID_Ponto,
    p.Nome_Local,
    p.Endereco,
    p.Ativo,
    c.Nome AS Nome_Proprietario,
    COALESCE(SUM(cap.Peso_Atual_Kg), 0) AS Peso_Total_Atual_Kg,
    COALESCE(SUM(cap.Capacidade_Max_Kg), 0) AS Capacidade_Total_Max_Kg,
    CASE
        WHEN COALESCE(SUM(cap.Capacidade_Max_Kg), 0) > 0
        THEN ROUND((SUM(cap.Peso_Atual_Kg) / SUM(cap.Capacidade_Max_Kg)) * 100, 1)
        ELSE 0
    END AS Percentual_Lotacao
FROM ponto_coleta p
INNER JOIN cidadao c ON p.ID_Proprietario = c.ID_Cidadao
LEFT JOIN capacidade_ecoponto cap ON p.ID_Ponto = cap.ID_Ponto
GROUP BY p.ID_Ponto, p.Nome_Local, p.Endereco, p.Ativo, c.Nome;

-- 3. View 2: Relatório consolidado de impacto ambiental por cidadão
CREATE OR REPLACE VIEW vw_impacto_cidadaos AS
SELECT
    c.ID_Cidadao,
    c.Nome,
    c.CPF,
    c.Saldo_Pontos,
    COUNT(t.ID_Transacao) AS Total_Descartes,
    COALESCE(SUM(t.Peso_Total_Kg), 0) AS Total_Kg_Reciclados,
    COALESCE(SUM(t.Pontos_Gerados), 0) AS Total_Pontos_Acumulados
FROM cidadao c
LEFT JOIN transacao_descarte t ON c.ID_Cidadao = t.ID_Cidadao
GROUP BY c.ID_Cidadao, c.Nome, c.CPF, c.Saldo_Pontos;

-- 4. Triggers de Integridade e Regras de Negócio
DELIMITER //

-- Trigger 1: Bloqueia no nível do banco qualquer tentativa de autopontuação pelo dono do EcoPonto
CREATE TRIGGER trg_before_insert_descarte_antifraude
BEFORE INSERT ON transacao_descarte
FOR EACH ROW
BEGIN
    DECLARE v_id_proprietario INT;
    SELECT ID_Proprietario INTO v_id_proprietario
    FROM ponto_coleta
    WHERE ID_Ponto = NEW.ID_Ponto;

    IF v_id_proprietario = NEW.ID_Cidadao THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Operação bloqueada: o proprietário do EcoPonto não pode pontuar no próprio ponto.';
    END IF;
END //

-- Trigger 2: Atualiza automaticamente o status textual do EcoPonto conforme a lotação após cada descarte
CREATE TRIGGER trg_after_insert_descarte_status
AFTER INSERT ON transacao_descarte
FOR EACH ROW
BEGIN
    DECLARE v_atual DECIMAL(10,2);
    DECLARE v_max DECIMAL(10,2);
    DECLARE v_pct DECIMAL(5,2);

    SELECT COALESCE(SUM(Peso_Atual_Kg), 0), COALESCE(SUM(Capacidade_Max_Kg), 0)
    INTO v_atual, v_max
    FROM capacidade_ecoponto
    WHERE ID_Ponto = NEW.ID_Ponto;

    IF v_max > 0 THEN
        SET v_pct = (v_atual / v_max) * 100;
        UPDATE ponto_coleta
        SET Status_Capacidade = CASE
            WHEN v_pct >= 90 THEN 'Lotado (90%+)'
            WHEN v_pct >= 70 THEN 'Quase Cheio'
            ELSE 'Disponível'
        END
        WHERE ID_Ponto = NEW.ID_Ponto;
    END IF;
END //

-- 5. Stored Procedure para Resgate Atômico de Recompensas
CREATE PROCEDURE sp_registrar_resgate_recompensa(
    IN p_id_cidadao INT,
    IN p_id_recompensa INT,
    IN p_codigo_voucher VARCHAR(30)
)
BEGIN
    DECLARE v_saldo INT;
    DECLARE v_custo INT;
    DECLARE v_estoque INT;

    START TRANSACTION;

    SELECT Saldo_Pontos INTO v_saldo
    FROM cidadao WHERE ID_Cidadao = p_id_cidadao FOR UPDATE;

    SELECT Pontos_Necessarios, Estoque INTO v_custo, v_estoque
    FROM recompensa WHERE ID_Recompensa = p_id_recompensa FOR UPDATE;

    IF v_estoque <= 0 THEN
        ROLLBACK;
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Recompensa esgotada no estoque.';
    ELSEIF v_saldo < v_custo THEN
        ROLLBACK;
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Saldo de pontos insuficiente para o resgate.';
    ELSE
        UPDATE cidadao SET Saldo_Pontos = Saldo_Pontos - v_custo WHERE ID_Cidadao = p_id_cidadao;
        UPDATE recompensa SET Estoque = Estoque - 1 WHERE ID_Recompensa = p_id_recompensa;
        INSERT INTO historico_resgates (ID_Cidadao, ID_Recompensa, Pontos_Gastos, Codigo_Voucher)
        VALUES (p_id_cidadao, p_id_recompensa, v_custo, p_codigo_voucher);
        COMMIT;
    END IF;
END //

DELIMITER ;
