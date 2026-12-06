-- =====================================================================
-- 004: seguimiento de pedidos.
-- - pedidos.estado_envio: en qué va el envío (solo tiene sentido si está pagado).
-- - pedidos.transportadora / numero_guia: para que el cliente rastree el paquete.
-- - pedido_seguimiento: historial con fecha de cada cambio. Lo llena un
--   trigger, así queda registrado venga el cambio de Wompi, del panel admin
--   o de donde sea, y nadie puede inventar pasos desde el navegador.
-- =====================================================================
BEGIN;

ALTER TABLE pedidos
    ADD COLUMN IF NOT EXISTS estado_envio   TEXT,
    ADD COLUMN IF NOT EXISTS transportadora VARCHAR(60),
    ADD COLUMN IF NOT EXISTS numero_guia    VARCHAR(60);

ALTER TABLE pedidos DROP CONSTRAINT IF EXISTS pedidos_estado_envio_check;
ALTER TABLE pedidos ADD CONSTRAINT pedidos_estado_envio_check
    CHECK (estado_envio IN ('preparando', 'enviado', 'en_reparto', 'entregado'));

CREATE TABLE IF NOT EXISTS pedido_seguimiento (
    id        INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    pedido_id INT         NOT NULL REFERENCES pedidos(id) ON DELETE CASCADE,
    estado    TEXT        NOT NULL,
    creado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_seguimiento_pedido ON pedido_seguimiento (pedido_id, creado_en);

CREATE OR REPLACE FUNCTION registrar_seguimiento() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        INSERT INTO pedido_seguimiento (pedido_id, estado) VALUES (NEW.id, 'recibido');
        IF NEW.estado <> 'pendiente' THEN
            INSERT INTO pedido_seguimiento (pedido_id, estado) VALUES (NEW.id, NEW.estado);
        END IF;
    ELSE
        IF NEW.estado IS DISTINCT FROM OLD.estado THEN
            INSERT INTO pedido_seguimiento (pedido_id, estado) VALUES (NEW.id, NEW.estado);
        END IF;
        IF NEW.estado_envio IS DISTINCT FROM OLD.estado_envio AND NEW.estado_envio IS NOT NULL THEN
            INSERT INTO pedido_seguimiento (pedido_id, estado) VALUES (NEW.id, NEW.estado_envio);
        END IF;
    END IF;
    RETURN NULL;
END $$;

DROP TRIGGER IF EXISTS trg_seguimiento ON pedidos;
CREATE TRIGGER trg_seguimiento
    AFTER INSERT OR UPDATE OF estado, estado_envio ON pedidos
    FOR EACH ROW EXECUTE FUNCTION registrar_seguimiento();

-- Pedidos que ya existían: se arma su historial con lo que se sabe.
INSERT INTO pedido_seguimiento (pedido_id, estado, creado_en)
SELECT p.id, 'recibido', p.fecha FROM pedidos p
WHERE NOT EXISTS (SELECT 1 FROM pedido_seguimiento s WHERE s.pedido_id = p.id);

INSERT INTO pedido_seguimiento (pedido_id, estado, creado_en)
SELECT p.id, p.estado, COALESCE(p.pago_confirmado_en, p.fecha) FROM pedidos p
WHERE p.estado <> 'pendiente'
  AND NOT EXISTS (SELECT 1 FROM pedido_seguimiento s WHERE s.pedido_id = p.id AND s.estado = p.estado);

COMMIT;
