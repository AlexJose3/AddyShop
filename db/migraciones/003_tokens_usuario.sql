-- =====================================================================
-- 003: tokens de un solo uso (verificar correo; luego, recuperar clave).
-- Se guarda el HASH del token, nunca el token: si alguien lee la base,
-- no puede usar los enlaces. Cada token vence y queda marcado al usarse.
-- Solo lo usa el backend: esta tabla NO se registra en Hasura.
-- =====================================================================
BEGIN;

CREATE TABLE IF NOT EXISTS tokens_usuario (
    id         INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    usuario_id INT         NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    tipo       TEXT        NOT NULL CHECK (tipo IN ('verificacion_email', 'reset_password')),
    token_hash CHAR(64)    NOT NULL UNIQUE,
    expira_en  TIMESTAMPTZ NOT NULL,
    usado_en   TIMESTAMPTZ,
    creado_en  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_tokens_usuario ON tokens_usuario (usuario_id, tipo);

-- La columna vieja guardaba el token en texto plano; ya no se usa.
UPDATE users SET verification_token = NULL WHERE verification_token IS NOT NULL;

COMMIT;
