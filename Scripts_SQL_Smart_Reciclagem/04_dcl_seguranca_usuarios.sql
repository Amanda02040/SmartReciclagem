-- ============================================================================
-- 04. CONTROLE DE ACESSO E SEGURANÇA (DCL)
-- Projeto: Smart Reciclagem
-- ============================================================================

-- Criação dos usuários por perfil de acesso (Princípio do Menor Privilégio)
CREATE USER 'admin_dba'@'localhost' IDENTIFIED BY 'Dba@Smart2026#Strong';
CREATE USER 'app_backend_smart'@'localhost' IDENTIFIED BY 'App@Node2026#Secure';
CREATE USER 'analista_relatorios'@'localhost' IDENTIFIED BY 'Report@View2026#Read';

-- Concessão de privilégios específicos (GRANT)
GRANT ALL PRIVILEGES ON smart_reciclagem.* TO 'admin_dba'@'localhost' WITH GRANT OPTION;

GRANT SELECT, INSERT, UPDATE, DELETE, EXECUTE
ON smart_reciclagem.* TO 'app_backend_smart'@'localhost';

GRANT SELECT ON smart_reciclagem.vw_lotacao_ecopontos TO 'analista_relatorios'@'localhost';
GRANT SELECT ON smart_reciclagem.vw_impacto_cidadaos TO 'analista_relatorios'@'localhost';

-- Revogação preventiva de privilégios destrutivos da conta da aplicação (REVOKE)
REVOKE DROP, ALTER, CREATE ON smart_reciclagem.* FROM 'app_backend_smart'@'localhost';

FLUSH PRIVILEGES;
