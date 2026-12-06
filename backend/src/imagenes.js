const crypto = require('crypto');
const fs = require('fs/promises');
const path = require('path');
const express = require('express');
const multer = require('multer');
const { soloAdmin } = require('./auth');

// Carpeta donde se guardan las fotos subidas desde el panel admin.
// En la base queda la ruta "uploads/<archivo>", que el frontend pide en /api/uploads/.
const CARPETA = path.resolve(__dirname, '..', 'uploads');
const MAXIMO_BYTES = 5 * 1024 * 1024;

// El tipo real se decide por los primeros bytes del archivo, no por el
// nombre ni por el Content-Type que manda el navegador (ambos se falsifican).
function detectarTipo(buffer) {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'jpg';
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (buffer.length >= 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') return 'webp';
  return null;
}

const subida = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAXIMO_BYTES, files: 1 },
}).single('imagen');

const router = express.Router();

router.post('/admin/imagenes', soloAdmin, (req, res) => {
  subida(req, res, async (err) => {
    if (err) {
      const mensaje = err.code === 'LIMIT_FILE_SIZE' ? 'La imagen supera 5 MB.' : 'No se pudo recibir la imagen.';
      return res.status(400).json({ error: mensaje });
    }
    if (!req.file) return res.status(400).json({ error: 'Falta el archivo "imagen".' });

    const extension = detectarTipo(req.file.buffer);
    if (!extension) return res.status(400).json({ error: 'Solo se aceptan imágenes JPG, PNG o WEBP.' });

    try {
      // Nombre aleatorio: el nombre original nunca llega al disco.
      const nombre = `${crypto.randomUUID()}.${extension}`;
      await fs.mkdir(CARPETA, { recursive: true });
      await fs.writeFile(path.join(CARPETA, nombre), req.file.buffer, { flag: 'wx' });
      res.status(201).json({ ruta: `uploads/${nombre}` });
    } catch (e) {
      console.error('Error guardando imagen:', e);
      res.status(500).json({ error: 'No se pudo guardar la imagen.' });
    }
  });
});

// Sirve las fotos subidas. Sin listado de carpeta y sin ejecutar nada.
router.use(
  '/uploads',
  express.static(CARPETA, { index: false, dotfiles: 'deny', maxAge: '7d' })
);

module.exports = router;
