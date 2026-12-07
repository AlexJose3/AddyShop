-- =====================================================================
-- 007: cancelación automática de pedidos sin pagar.
-- El backend (src/vencimiento.js) cancela los pedidos que siguen
-- "pendiente" 24 horas después de creados y deja el motivo aquí.
-- =====================================================================
BEGIN;

ALTER TABLE pedidos
    ADD COLUMN IF NOT EXISTS cancelado_en       TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS motivo_cancelacion TEXT
        CHECK (motivo_cancelacion IN ('sin_pago'));

-- La tarea busca seguido los pendientes viejos: índice solo sobre esos.
CREATE INDEX IF NOT EXISTS idx_pedidos_pendientes ON pedidos (fecha) WHERE estado = 'pendiente';

COMMIT;
