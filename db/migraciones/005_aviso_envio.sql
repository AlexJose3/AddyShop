-- =====================================================================
-- 005: correo "tu pedido va en camino".
-- aviso_envio_en guarda cuándo se le avisó al cliente: así el correo sale
-- una sola vez aunque el administrador cambie el estado varias veces.
-- =====================================================================
BEGIN;

ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS aviso_envio_en TIMESTAMPTZ;

COMMIT;
