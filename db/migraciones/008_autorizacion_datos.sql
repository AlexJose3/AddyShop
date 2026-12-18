-- =====================================================================
-- 008: prueba de la autorización de tratamiento de datos (Ley 1581/2012).
-- Guarda qué versión de la política aceptó cada persona y cuándo.
-- Las cuentas creadas antes de este cambio quedan en NULL: no la han dado.
-- =====================================================================
BEGIN;

ALTER TABLE users
    ADD COLUMN IF NOT EXISTS politica_version     TEXT,
    ADD COLUMN IF NOT EXISTS politica_aceptada_en TIMESTAMPTZ;

COMMIT;
