-- ============================================================
-- Fases de una prueba de fondeo confirmadas por el usuario
--
-- Llegar al objetivo de una fase ya no la da por superada: las operaciones que aún faltan por
-- registrar pueden ser pérdidas que lo deshagan. El usuario confirma el paso a la siguiente
-- fase, y aquí se guarda cuándo: un instante por cada fase confirmada, en orden. Es el cierre
-- de esa fase: lo anterior (inclusive) cuenta para ella y lo posterior, para la siguiente.
--
-- Confirmar la última fase aprueba la prueba (la cuenta pasa a 'fondeada').
-- Idempotente: se puede ejecutar más de una vez.
-- ============================================================

alter table public.trading_accounts
  add column if not exists prueba_fases_confirmadas timestamptz[] not null default '{}';
