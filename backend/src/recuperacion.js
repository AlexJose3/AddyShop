// Recuperación de contraseña.
//  - POST /auth/olvide        { correo } → si existe la cuenta, manda un enlace
//    /restablecer?token=... que vence en 1 hora. Responde SIEMPRE lo mismo,
//    para no revelar qué correos están registrados.
//  - POST /auth/restablecer   { token, password, confirmar } → guarda la nueva
//    contraseña y gasta el token (un solo uso).
// Los tokens viven en tokens_usuario (tipo 'reset_password'); solo se guarda su hash.
const crypto = require('crypto');
const express = require('express');
const rateLimit = require('express-rate-limit');
const bcrypt = require('bcryptjs');
const pool = require('./db');
const { enviarCorreo, plantilla } = require('./correo');
const { REGLA_PASSWORD } = require('./registro');

const VIGENCIA_MINUTOS = 60;
const sha256 = (t) => crypto.createHash('sha256').update(t).digest('hex');
const frontend = () => (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, '');
const texto = (v) => (typeof v === 'string' ? v : '');
const primerNombre = (username) => (username || '').split(' ')[0] || 'hola';

const RESPUESTA_OLVIDE = {
  ok: true,
  mensaje: 'Si ese correo está registrado, te enviamos un enlace para crear una nueva contraseña. Revisa también la carpeta de spam.',
};

async function enviarEnlace({ id, username, email }) {
  const token = crypto.randomBytes(32).toString('hex');
  const cliente = await pool.connect();
  try {
    await cliente.query('BEGIN');
    // Un enlace nuevo invalida los anteriores que no se hayan usado.
    await cliente.query(
      `UPDATE tokens_usuario SET usado_en = now()
        WHERE usuario_id = $1 AND tipo = 'reset_password' AND usado_en IS NULL`,
      [id]
    );
    await cliente.query(
      `INSERT INTO tokens_usuario (usuario_id, tipo, token_hash, expira_en)
       VALUES ($1, 'reset_password', $2, now() + make_interval(mins => $3))`,
      [id, sha256(token), VIGENCIA_MINUTOS]
    );
    await cliente.query('COMMIT');
  } catch (err) {
    await cliente.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    cliente.release();
  }

  const enlace = `${frontend()}/restablecer?token=${token}`;
  const nombre = primerNombre(username);
  await enviarCorreo({
    para: email,
    asunto: 'Recupera tu contraseña de AddyShop',
    texto: `Hola ${nombre}, para crear una nueva contraseña abre este enlace (vence en ${VIGENCIA_MINUTOS} minutos): ${enlace}\n\nSi no pediste este cambio, ignora este mensaje: tu contraseña sigue igual.`,
    html: plantilla({
      titulo: 'Recupera tu contraseña',
      saludo: `Hola ${nombre},`,
      parrafo: 'Recibimos una solicitud para cambiar la contraseña de tu cuenta en AddyShop. Crea una nueva con el botón:',
      boton: 'Crear nueva contraseña',
      enlace,
      nota: `El enlace vence en ${VIGENCIA_MINUTOS} minutos y sirve una sola vez. Si no pediste este cambio, ignora este mensaje: tu contraseña sigue igual.`,
    }),
  });
}

async function avisarCambio({ username, email }) {
  await enviarCorreo({
    para: email,
    asunto: 'Tu contraseña de AddyShop cambió',
    texto: `Hola ${primerNombre(username)}, la contraseña de tu cuenta en AddyShop se cambió. Si no fuiste tú, recupera tu cuenta en ${frontend()}/olvide-contrasena y escríbenos.`,
    html: plantilla({
      titulo: 'Tu contraseña cambió',
      saludo: `Hola ${primerNombre(username)},`,
      parrafo: 'Te confirmamos que la contraseña de tu cuenta en AddyShop se cambió correctamente.',
      boton: 'Iniciar sesión',
      enlace: `${frontend()}/login`,
      nota: 'Si no fuiste tú, pide un nuevo enlace en «¿Olvidaste tu contraseña?» y escríbenos de inmediato.',
    }),
  });
}

const router = express.Router();
const limiteOlvide = rateLimit({ windowMs: 60 * 60 * 1000, max: 5, message: { error: 'Ya pediste varios enlaces. Espera un rato antes de pedir otro.' } });
const limiteRestablecer = rateLimit({ windowMs: 15 * 60 * 1000, max: 20, message: { error: 'Demasiados intentos. Espera unos minutos.' } });

router.post('/auth/olvide', limiteOlvide, async (req, res) => {
  const correo = texto(req.body?.correo).trim();
  if (!correo || correo.length > 254) return res.status(400).json({ error: 'Escribe tu correo.' });

  try {
    const { rows } = await pool.query('SELECT id, username, email FROM users WHERE lower(email) = lower($1)', [correo]);
    // Se responde antes de mandar el correo: así tarda lo mismo exista o no la cuenta.
    res.json(RESPUESTA_OLVIDE);
    if (rows[0]) {
      enviarEnlace(rows[0]).catch((err) => console.error('Error enviando recuperación:', err));
    }
  } catch (err) {
    console.error('Error en /auth/olvide:', err);
    res.status(500).json({ error: 'Error interno del servidor.' });
  }
});

router.post('/auth/restablecer', limiteRestablecer, async (req, res) => {
  const token = texto(req.body?.token);
  const password = texto(req.body?.password);
  const confirmar = texto(req.body?.confirmar);

  if (!/^[a-f0-9]{64}$/.test(token)) return res.status(400).json({ error: 'El enlace no es válido.' });
  if (password !== confirmar) return res.status(400).json({ error: 'Las contraseñas no coinciden.', campo: 'confirmar' });
  if (!REGLA_PASSWORD.test(password)) {
    return res.status(400).json({
      error: 'La contraseña debe tener entre 8 y 72 caracteres, una mayúscula, una minúscula, un número y un carácter especial.',
      campo: 'password',
    });
  }

  const cliente = await pool.connect();
  try {
    const hash = await bcrypt.hash(password, 12);
    await cliente.query('BEGIN');
    // Gasta el token en el mismo paso en que lo valida: si el enlace se abre
    // dos veces a la vez, solo uno lo puede usar.
    const { rows } = await cliente.query(
      `UPDATE tokens_usuario SET usado_en = now()
        WHERE token_hash = $1 AND tipo = 'reset_password'
          AND usado_en IS NULL AND expira_en > now()
        RETURNING usuario_id`,
      [sha256(token)]
    );
    if (rows.length === 0) {
      await cliente.query('ROLLBACK');
      return res.status(410).json({ error: 'El enlace ya se usó o venció. Pide uno nuevo.' });
    }
    // Abrir el enlace del correo también demuestra que el correo es suyo.
    const { rows: usuarios } = await cliente.query(
      'UPDATE users SET password = $1, verified = true WHERE id = $2 RETURNING username, email',
      [hash, rows[0].usuario_id]
    );
    await cliente.query(
      `UPDATE tokens_usuario SET usado_en = now()
        WHERE usuario_id = $1 AND tipo = 'reset_password' AND usado_en IS NULL`,
      [rows[0].usuario_id]
    );
    await cliente.query('COMMIT');
    res.json({ ok: true });
    if (usuarios[0]) avisarCambio(usuarios[0]).catch((err) => console.error('Error avisando cambio de contraseña:', err));
  } catch (err) {
    await cliente.query('ROLLBACK').catch(() => {});
    console.error('Error en /auth/restablecer:', err);
    res.status(500).json({ error: 'Error interno del servidor.' });
  } finally {
    cliente.release();
  }
});

module.exports = router;
