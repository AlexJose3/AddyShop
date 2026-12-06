-- =====================================================================
-- 006: se quita el estado de envío "en_reparto".
-- La tienda no sabe cuándo la transportadora sale a repartir: ese detalle
-- lo ve el cliente en la página de rastreo de Coordinadora con su guía.
-- El historial viejo se conserva tal cual.
-- =====================================================================
BEGIN;

UPDATE pedidos SET estado_envio = 'enviado' WHERE estado_envio = 'en_reparto';

ALTER TABLE pedidos DROP CONSTRAINT IF EXISTS pedidos_estado_envio_check;
ALTER TABLE pedidos ADD CONSTRAINT pedidos_estado_envio_check
    CHECK (estado_envio IN ('preparando', 'enviado', 'entregado'));

COMMIT;
