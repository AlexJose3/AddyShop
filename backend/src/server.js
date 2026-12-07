require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const bcrypt = require('bcryptjs');
const pool = require('./db');
const { emitirToken } = require('./auth');
const rutasImagenes = require('./imagenes');
const rutasRegistro = require('./registro');
const rutasPagos = require('./pagos');
const rutasVerificacion = require('./verificacion');
const rutasEnvios = require('./envios');
const rutasRecuperacion = require('./recuperacion');
const { iniciarVencimiento } = require('./vencimiento');

const app = express();

app.use(helmet());
app.use(
  cors({
    origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  })
);
app.use(express.json({ limit: '100kb' }));
app.use(rutasImagenes);
app.use(rutasRegistro);
app.use(rutasPagos);
app.use(rutasVerificacion);
app.use(rutasEnvios);
app.use(rutasRecuperacion);

const limiteLogin = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { error: 'Demasiados intentos, intenta más tarde.' },
});

app.post('/auth/login', limiteLogin, async (req, res) => {
  try {
    const { usuario, password } = req.body || {};
    const identificador = typeof usuario === 'string' ? usuario.trim() : '';

    if (!identificador || !password) {
      return res.status(400).json({ error: 'Datos incompletos.' });
    }

    const { rows } = await pool.query(
      'SELECT id, username, rol, verified, password FROM users WHERE lower(email) = lower($1::text) OR phone = $1::text',
      [identificador]
    );
    const fila = rows[0];

    const hash = fila?.password?.replace(/^\$2y\$/, '$2a$');
    const ok = hash && (await bcrypt.compare(password, hash));

    if (!ok) {
      return res.status(401).json({ error: 'Credenciales incorrectas.' });
    }

    res.json({
      token: emitirToken(fila),
      usuario: { id: fila.id, nombre: fila.username, rol: fila.rol, verificado: fila.verified },
    });
  } catch (err) {
    console.error('Error en login:', err);
    res.status(500).json({ error: 'Error interno del servidor.' });
  }
});

// Manejo centralizado de errores (por ejemplo JSON mal formado en express.json)
app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ error: 'JSON inválido en la petición.' });
  }
  console.error('Error no controlado:', err);
  res.status(500).json({ error: 'Error interno del servidor.' });
});

const PORT = process.env.PORT || 4000;

app.listen(PORT, () => {
  console.log(`Servidor corriendo en http://localhost:${PORT}`);
  iniciarVencimiento();
});