-- ============================================================================
-- 01. CRIAÇÃO DO BANCO DE DADOS E DAS TABELAS (DDL)
-- Projeto: Smart Reciclagem
-- ============================================================================

CREATE DATABASE IF NOT EXISTS smart_reciclagem
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE smart_reciclagem;

-- 1. Tabela de Cidadãos
CREATE TABLE cidadao (
    ID_Cidadao INT AUTO_INCREMENT PRIMARY KEY,
    Nome VARCHAR(150) NOT NULL,
    CPF VARCHAR(14) NOT NULL UNIQUE,
    Email VARCHAR(100) NOT NULL UNIQUE,
    Senha VARCHAR(255) NOT NULL,
    Saldo_Pontos INT NOT NULL DEFAULT 0,
    CONSTRAINT chk_saldo_nao_negativo CHECK (Saldo_Pontos >= 0)
) ENGINE=InnoDB;

-- 2. Tabela de Pontos de Coleta (EcoPontos)
CREATE TABLE ponto_coleta (
    ID_Ponto INT AUTO_INCREMENT PRIMARY KEY,
    Nome_Local VARCHAR(150) NOT NULL,
    Endereco VARCHAR(255) NOT NULL,
    CNPJ VARCHAR(18) NOT NULL UNIQUE,
    Status_Capacidade VARCHAR(50) NOT NULL DEFAULT 'Disponível',
    ID_Proprietario INT NOT NULL,
    Ativo TINYINT(1) NOT NULL DEFAULT 1,
    CONSTRAINT fk_ponto_proprietario FOREIGN KEY (ID_Proprietario)
        REFERENCES cidadao(ID_Cidadao) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 3. Tabela de Capacidade por Tipo de Resíduo em cada EcoPonto
CREATE TABLE capacidade_ecoponto (
    ID_Capacidade INT AUTO_INCREMENT PRIMARY KEY,
    ID_Ponto INT NOT NULL,
    Tipo_Residuo VARCHAR(50) NOT NULL,
    Peso_Atual_Kg DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    Capacidade_Max_Kg DECIMAL(10,2) NOT NULL,
    CONSTRAINT fk_capacidade_ponto FOREIGN KEY (ID_Ponto)
        REFERENCES ponto_coleta(ID_Ponto) ON DELETE CASCADE,
    CONSTRAINT chk_peso_atual_valido CHECK (Peso_Atual_Kg >= 0),
    CONSTRAINT chk_capacidade_max_positiva CHECK (Capacidade_Max_Kg > 0)
) ENGINE=InnoDB;

-- 4. Tabela de Transações de Descarte
CREATE TABLE transacao_descarte (
    ID_Transacao INT AUTO_INCREMENT PRIMARY KEY,
    ID_Cidadao INT NOT NULL,
    ID_Ponto INT NOT NULL,
    Tipo_Residuo VARCHAR(50) NOT NULL,
    Peso_Total_Kg DECIMAL(10,2) NOT NULL,
    Pontos_Gerados INT NOT NULL,
    Data_Descarte DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_transacao_cidadao FOREIGN KEY (ID_Cidadao)
        REFERENCES cidadao(ID_Cidadao) ON DELETE CASCADE,
    CONSTRAINT fk_transacao_ponto FOREIGN KEY (ID_Ponto)
        REFERENCES ponto_coleta(ID_Ponto) ON DELETE CASCADE,
    CONSTRAINT chk_peso_descarte_positivo CHECK (Peso_Total_Kg > 0),
    CONSTRAINT chk_pontos_gerados_positivo CHECK (Pontos_Gerados > 0)
) ENGINE=InnoDB;

-- 5. Tabela de Recompensas
CREATE TABLE recompensa (
    ID_Recompensa INT AUTO_INCREMENT PRIMARY KEY,
    Titulo VARCHAR(100) NOT NULL,
    Descricao VARCHAR(255) NOT NULL,
    Categoria VARCHAR(50) NOT NULL,
    Parceiro VARCHAR(100) NOT NULL,
    Pontos_Necessarios INT NOT NULL,
    Estoque INT NOT NULL DEFAULT 0,
    CONSTRAINT chk_pontos_recompensa CHECK (Pontos_Necessarios > 0),
    CONSTRAINT chk_estoque_nao_negativo CHECK (Estoque >= 0)
) ENGINE=InnoDB;

-- 6. Tabela de Histórico de Resgates (Vouchers)
CREATE TABLE historico_resgates (
    ID_Resgate INT AUTO_INCREMENT PRIMARY KEY,
    ID_Cidadao INT NOT NULL,
    ID_Recompensa INT NOT NULL,
    Pontos_Gastos INT NOT NULL,
    Codigo_Voucher VARCHAR(30) NOT NULL UNIQUE,
    Data_Resgate DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_resgate_cidadao FOREIGN KEY (ID_Cidadao)
        REFERENCES cidadao(ID_Cidadao) ON DELETE CASCADE,
    CONSTRAINT fk_resgate_recompensa FOREIGN KEY (ID_Recompensa)
        REFERENCES recompensa(ID_Recompensa) ON DELETE CASCADE
) ENGINE=InnoDB;
