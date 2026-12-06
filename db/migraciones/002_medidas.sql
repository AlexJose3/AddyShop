-- =====================================================================
-- 002: guía de medidas por producto (equivale a producto_medidas de MySQL
-- y a la columna productos.nota_ajuste).
-- Se puede ejecutar más de una vez sin romper nada.
-- =====================================================================
BEGIN;

-- Texto libre que se muestra en la guía, ej. "Talla de la modelo: S".
ALTER TABLE productos
    ADD COLUMN IF NOT EXISTS nota_ajuste VARCHAR(255);

-- Una fila por talla del producto. La clave foránea compuesta apunta a
-- producto_tallas: no se pueden guardar medidas de una talla que el
-- producto no tiene, y si se quita la talla, sus medidas se borran solas.
CREATE TABLE IF NOT EXISTS producto_medidas (
    id          INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    -- Esta referencia directa a productos permite a Hasura crear la relación.
    producto_id INT          NOT NULL REFERENCES productos(id) ON DELETE CASCADE,
    talla       TEXT         NOT NULL,
    busto       NUMERIC(4,1) CHECK (busto   > 0 AND busto   <= 300),
    cintura     NUMERIC(4,1) CHECK (cintura > 0 AND cintura <= 300),
    cadera      NUMERIC(4,1) CHECK (cadera  > 0 AND cadera  <= 300),
    largo       NUMERIC(4,1) CHECK (largo   > 0 AND largo   <= 300),
    UNIQUE (producto_id, talla),
    FOREIGN KEY (producto_id, talla)
        REFERENCES producto_tallas (producto_id, talla) ON DELETE CASCADE
        -- Se revisa al final de la transacción: así Hasura puede insertar
        -- tallas y medidas en la misma mutación sin importar el orden.
        DEFERRABLE INITIALLY DEFERRED,
    -- Una fila sin ninguna medida no sirve: mejor no guardarla.
    CHECK (COALESCE(busto, cintura, cadera, largo) IS NOT NULL)
);

COMMIT;
