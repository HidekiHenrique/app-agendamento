-- Revoga as permissões dos papéis públicos do Supabase (anon e authenticated).
--
-- Esses papéis são usados pela API REST automática do Supabase (Data API).
-- O app não usa essa API: o backend conecta como "postgres", dono das
-- tabelas, e não é afetado. O RLS já bloqueia as linhas; isto é uma camada
-- extra, que também fecha o TRUNCATE (que ignora o RLS) e continua valendo
-- se o RLS for desativado por engano.
--
-- Os papéis só existem no Supabase; em outro Postgres o bloco não faz nada.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon')
     AND EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN

    REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
    REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated;
    REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM anon, authenticated;

    -- Tabelas criadas por migrations futuras (donas: postgres) também não
    -- recebem mais essas permissões automaticamente.
    ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated;
    ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon, authenticated;
    ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM anon, authenticated;
  END IF;
END
$$;
