// Verificación de correo.
//  - enviarVerificacion(usuario): crea un token de un solo uso (24 h) y
//    manda el enlace /verificar?token=... al correo del usuario.
//  - POST /auth/verificar               { token } → marca el correo verificado.
//  - POST /auth/reenviar-verificacion   (con sesión) → manda un enlace nuevo.
const crypto = require('crypto');
const express = require('express');
const rateLimit = require('express-rate-limit');
const pool = require('./db');
const { conSesion } = require('./auth');
const { enviarCorreo, plantilla } = require('./correo');

const VIGENCIA_HORAS = 24;
const sha256 = (t) => crypto.createHash('sha256').update(t).digest('hex');
const frontend = () => (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, '');

async function enviarVerificacion({ id, username, email }) {
  const token = crypto.randomBytes(32).toString('hex');
  const cliente = await pool.connect();
  try {
    await cliente.query('BEGIN');
    // Un enlace nuevo invalida los anteriores que no se hayan usado.
    await cliente.query(
      `UPDATE tokens_usuario SET usado_en = now()
        WHERE usuario_id = $1 AND tipo = 'verificacion_email' AND usado_en IS NULL`,
      [id]
    );
    await cliente.query(
      `INSERT INTO tokens_usuario (usuario_id, tipo, token_hash, expira_en)
       VALUES ($1, 'verificacion_email', $2, now() + make_interval(hours => $3))`,
      [id, sha256(token), VIGENCIA_HORAS]
    );
    await cliente.query('COMMIT');
  } catch (err) {
    await cliente.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    cliente.release();
  }

  const enlace = `${frontend()}/verificar?token=${token}`;
  const nombre = username.split(' ')[0];
  await enviarCorreo({
    para: email,
    asunto: 'Confirma tu correo en AddyShop',
    texto: `Hola ${nombre}, confirma tu correo abriendo este enlace (vence en ${VIGENCIA_HORAS} horas): ${enlace}\n\nSi no creaste una cuenta en AddyShop, ignora este mensaje.`,
    html: plantilla({
      titulo: 'Confirma tu correo',
      saludo: `Hola ${nombre},`,
      parrafo: 'Gracias por registrarte en AddyShop. Confirma que este correo es tuyo con el botón:',
      boton: 'Confirmar mi correo',
      enlace,
      nota: `El enlace vence en ${VIGENCIA_HORAS} horas. Si no creaste una cuenta en AddyShop, ignora este mensaje.`,
    }),
  });
}

const router = express.Router();
const limiteVerificar = rateLimit({ windowMs: 15 * 60 * 1000, max: 30, message: { error: 'Demasiados intentos. Espera unos minutos.' } });
const limiteReenviar = rateLimit({ windowMs: 60 * 60 * 1000, max: 5, message: { error: 'Ya enviamos varios correos. Espera un rato antes de pedir otro.' } });

router.post('/auth/verificar', limiteVerificar, async (req, res) => {
  const token = typeof req.body?.token === 'string' ? req.body.token : '';
  if (!/^[a-f0-9]{64}$/.test(token)) return res.status(400).json({ error: 'El enlace no es válido.' });

  try {
    // Marca el token como usado y verifica al usuario en un solo paso:
    // si dos pestañas abren el mismo enlace a la vez, solo una lo "gasta".
    const { rows } = await pool.query(
      `WITH t AS (
         UPDATE tokens_usuario SET usado_en = now()
          WHERE token_hash = $1 AND tipo = 'verificacion_email'
            AND usado_en IS NULL AND expira_en > now()
          RETURNING usuario_id
       )
       UPDATE users SET verified = true FROM t WHERE users.id = t.usuario_id
       RETURNING users.id`,
      [sha256(token)]
    );
    if (rows.length === 0) {
      return res.status(410).json({ error: 'El enlace ya se usó o venció. Pide uno nuevo desde tu cuenta.' });
    }
    res.json({ ok: true, usuarioId: rows[0].id });
  } catch (err) {
    console.error('Error verificando correo:', err);
    res.status(500).json({ error: 'Error interno del servidor.' });
  }
});

router.post('/auth/reenviar-verificacion', limiteReenviar, conSesion, async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT id, username, email, verified FROM users WHERE id = $1', [req.usuarioId]);
    const usuario = rows[0];
    if (!usuario) return res.status(404).json({ error: 'Usuario no encontrado.' });
    if (usuario.verified) return res.json({ ok: true, yaVerificado: true });
    await enviarVerificacion(usuario);
    res.json({ ok: true });
  } catch (err) {
    console.error('Error reenviando verificación:', err);
    res.status(502).json({ error: 'No se pudo enviar el correo. Intenta más tarde.' });
  }
});

module.exports = router;
module.exports.enviarVerificacion = enviarVerificacion;
