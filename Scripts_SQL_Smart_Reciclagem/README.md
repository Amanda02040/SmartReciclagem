# Smart Reciclagem — Scripts SQL (Banco de Dados)

Repositório oficial dos scripts SQL da solução **Smart Reciclagem — Plataforma Web para Gestão de EcoPontos e Incentivo à Coleta Seletiva**, desenvolvida para a disciplina de **Banco de Dados** (Universidade Anhembi Morumbi — 2026).

- **Autora:** Amanda Vitória Leite (RA: 12525189055)
- **Professora:** Cassia Assis
- **SGBD:** MySQL 8.0 (InnoDB, modelado até a 3ª Forma Normal - 3FN)

## Estrutura e Ordem de Execução dos Scripts

1. **`01_ddl_criacao_banco_tabelas.sql`**: Criação do banco de dados `smart_reciclagem` e das 6 tabelas (`cidadao`, `ponto_coleta`, `capacidade_ecoponto`, `transacao_descarte`, `recompensa` e `historico_resgates`), incluindo chaves primárias, estrangeiras (`ON DELETE CASCADE`), `UNIQUE` e restrições `CHECK`.
2. **`02_indices_views_triggers_procedures.sql`**: Criação dos índices de otimização, `VIEW`s de relatórios (`vw_lotacao_ecopontos` e `vw_impacto_cidadaos`), `TRIGGER`s de antifraude e atualização automática de lotação, além da `STORED PROCEDURE` (`sp_registrar_resgate_recompensa`) para resgate atômico de vouchers.
3. **`03_dml_insert_e_consultas_select.sql`**: Comandos `INSERT` para popular o banco com dados de teste e consultas `SELECT` com `INNER JOIN`, `GROUP BY`, `HAVING`, subconsultas e junção tripla.
4. **`04_dcl_seguranca_usuarios.sql`**: Controle de acesso baseado no princípio do menor privilégio com `CREATE USER`, `GRANT` e `REVOKE`.
