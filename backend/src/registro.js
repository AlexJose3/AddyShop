const express = require('express');
const rateLimit = require('express-rate-limit');
const bcrypt = require('bcryptjs');
const pool = require('./db');
const { emitirToken } = require('./auth');
const { enviarVerificacion } = require('./verificacion');

// Mismas reglas que tenía con_registro.php.
const REGLA_PASSWORD = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&.#_-]).{8,72}$/;
// Versión vigente de la política de datos. Debe ser igual a la de
// frontend/src/lib/tienda.js: se guarda como prueba de la autorización.
const POLITICA_VERSION = '2026-12-17';
const REGLA_CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const REGLA_TELEFONO = /^\d{10}$/;

// "maría   josé pérez" -> "María José Pérez" (como mb_convert_case en PHP)
const nombrePropio = (texto) =>
  texto.trim().replace(/\s+/g, ' ').toLocaleLowerCase('es')
    .replace(/(^|\s)(\p{L})/gu, (_, espacio, letra) => espacio + letra.toLocaleUpperCase('es'));

const limiteRegistro = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  message: { error: 'Demasiados registros desde esta conexión. Intenta más tarde.' },
});

const router = express.Router();

router.post('/auth/registro', limiteRegistro, async (req, res) => {
  const cuerpo = req.body || {};
  // Solo se aceptan textos: evita que llegue un objeto o un arreglo.
  const texto = (v) => (typeof v === 'string' ? v : '');
  const nombre = nombrePropio(texto(cuerpo.nombre));
  const correo = texto(cuerpo.correo).trim().toLowerCase();
  const telefono = texto(cuerpo.telefono).replace(/[\s-]/g, '');
  const password = texto(cuerpo.password);
  const confirmar = texto(cuerpo.confirmar);

  if (!nombre || !correo || !telefono || !password || !confirmar) {
    return res.status(400).json({ error: 'Completa todos los campos.' });
  }
  if (nombre.length > 100) return res.status(400).json({ error: 'El nombre es demasiado largo.' });
  if (!REGLA_CORREO.test(correo) || correo.length > 150) {
    return res.status(400).json({ error: 'Escribe un correo válido.', campo: 'correo' });
  }
  if (!REGLA_TELEFONO.test(telefono)) {
    return res.status(400).json({ error: 'El celular debe tener 10 dígitos.', campo: 'telefono' });
  }
  if (password !== confirmar) {
    return res.status(400).json({ error: 'Las contraseñas no coinciden.', campo: 'confirmar' });
  }
  if (!REGLA_PASSWORD.test(password)) {
    return res.status(400).json({
      error: 'La contraseña debe tener entre 8 y 72 caracteres, una mayúscula, una minúscula, un número y un carácter especial.',
      campo: 'password',
    });
  }

  if (!cuerpo.politicaVersion) {
    return res.status(400).json({ error: 'Debes autorizar el tratamiento de tus datos para crear la cuenta.', campo: 'politica' });
  }
  if (cuerpo.politicaVersion !== POLITICA_VERSION) {
    return res.status(400).json({ error: 'La política de datos cambió. Recarga la página y léela de nuevo.', campo: 'politica' });
  }

  try {
    const hash = await bcrypt.hash(password, 12);
    // El rol se fija aquí: nunca se toma de lo que manda el navegador.
    const { rows } = await pool.query(
      `INSERT INTO users (username, email, phone, password, rol, verified, politica_version, politica_aceptada_en)
       VALUES ($1, $2, $3, $4, 'usuario', false, $5, now())
       RETURNING id, username, email, rol`,
      [nombre, correo, telefono, hash, POLITICA_VERSION]
    );
    const usuario = rows[0];

    // Si el correo no sale (Gmail caído, clave vencida), la cuenta igual se
    // crea: la persona puede pedir otro enlace desde el aviso de la tienda.
    let correoEnviado = true;
    try {
      await enviarVerificacion(usuario);
    } catch (e) {
      correoEnviado = false;
      console.error('No se pudo enviar el correo de verificación:', e.message);
    }

    res.status(201).json({
      token: emitirToken(usuario),
      usuario: { id: usuario.id, nombre: usuario.username, rol: usuario.rol, verificado: false },
      correoEnviado,
    });
  } catch (err) {
    // Los índices únicos de la base son la última palabra (evita carreras
    // entre dos registros simultáneos con el mismo correo).
    if (err.code === '23505') {
      if (err.constraint === 'users_phone_uq') {
        return res.status(409).json({ error: 'Ese celular ya está registrado.', campo: 'telefono' });
      }
      return res.status(409).json({ error: 'Ese correo ya está registrado.', campo: 'correo' });
    }
    console.error('Error en registro:', err);
    res.status(500).json({ error: 'Error interno del servidor.' });
  }
});

module.exports = router;
module.exports.REGLA_PASSWORD = REGLA_PASSWORD;
