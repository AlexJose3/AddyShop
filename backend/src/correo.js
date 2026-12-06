const nodemailer = require('nodemailer');

let transporte;
function obtenerTransporte() {
  if (!transporte) {
    if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
      throw new Error('Faltan SMTP_USER y SMTP_PASS en el .env del backend.');
    }
    const puerto = Number(process.env.SMTP_PORT || 587);
    transporte = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: puerto,
      secure: puerto === 465, // 587 usa STARTTLS
      requireTLS: puerto !== 465, // nunca enviar la clave sin cifrar
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
  }
  return transporte;
}

// Escapa texto que va dentro del HTML del correo (p. ej. el nombre).
const escapar = (t) =>
  String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// detalles (opcional): líneas cortas que van en un recuadro gris (guía, productos...).
// secundario (opcional): { texto, enlace } para un enlace sencillo bajo el botón.
function plantilla({ titulo, saludo, parrafo, detalles = [], boton, enlace, secundario = null, nota }) {
  const recuadro = detalles.length
    ? `<tr><td style="padding-bottom:24px"><div style="background:#f6f6f6;border-radius:8px;padding:14px 16px;font-size:14px;line-height:1.7">${detalles.map(escapar).join('<br>')}</div></td></tr>`
    : '';
  const otroEnlace = secundario
    ? `<tr><td align="center" style="padding-bottom:24px;font-size:14px"><a href="${escapar(secundario.enlace)}" style="color:#000">${escapar(secundario.texto)}</a></td></tr>`
    : '';
  return `<!doctype html>
<html lang="es"><body style="margin:0;background:#f4f4f4;font-family:Arial,sans-serif;color:#222">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 12px">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#fff;border-radius:10px;padding:32px">
        <tr><td style="font-size:26px;font-weight:bold;padding-bottom:20px">Addy<span style="color:#999">Shop</span></td></tr>
        <tr><td style="font-size:20px;font-weight:bold;padding-bottom:12px">${escapar(titulo)}</td></tr>
        <tr><td style="font-size:15px;line-height:1.5;padding-bottom:8px">${escapar(saludo)}</td></tr>
        <tr><td style="font-size:15px;line-height:1.5;padding-bottom:24px">${escapar(parrafo)}</td></tr>
        ${recuadro}
        <tr><td align="center" style="padding-bottom:24px">
          <a href="${escapar(enlace)}" style="background:#000;color:#fff;text-decoration:none;padding:12px 28px;border-radius:999px;font-weight:bold;display:inline-block">${escapar(boton)}</a>
        </td></tr>
        ${otroEnlace}
        <tr><td style="font-size:13px;color:#777;line-height:1.5">${escapar(nota)}<br><br>Si el botón no funciona, copia este enlace en tu navegador:<br><span style="word-break:break-all">${escapar(enlace)}</span></td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;
}

async function enviarCorreo({ para, asunto, texto, html }) {
  const remitente = process.env.SMTP_FROM || process.env.SMTP_USER;
  await obtenerTransporte().sendMail({ from: `"AddyShop" <${remitente}>`, to: para, subject: asunto, text: texto, html });
}

module.exports = { enviarCorreo, plantilla, obtenerTransporte };
