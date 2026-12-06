const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { env } = require('../config/env');
const { AppError } = require('../utils/errors');

const ALLOWED_MIME_TO_EXT = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const ALLOWED_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp']);

function detectImageMime(buf) {
  if (!buf || buf.length < 12) return null;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'image/jpeg';
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return 'image/png';
  }
  // WEBP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

function parseMultipartSingleFile(bodyBuffer, boundary, maxFileBytes) {
  const boundaryBuf = Buffer.from(`--${boundary}`);
  const parts = [];
  let start = bodyBuffer.indexOf(boundaryBuf);

  while (start !== -1) {
    const nextStart = bodyBuffer.indexOf(boundaryBuf, start + boundaryBuf.length);
    if (nextStart === -1) break;

    const part = bodyBuffer.subarray(start + boundaryBuf.length, nextStart);
    const headerEnd = part.indexOf(Buffer.from('\r\n\r\n'));
    if (headerEnd !== -1) {
      const headerStr = part.subarray(0, headerEnd).toString('utf8');
      // Trim trailing \r\n before next boundary
      let data = part.subarray(headerEnd + 4);
      if (data.length >= 2 && data[data.length - 2] === 0x0d && data[data.length - 1] === 0x0a) {
        data = data.subarray(0, data.length - 2);
      }

      const filenameMatch = /filename="([^"]*)"/i.exec(headerStr);
      const mimeMatch = /Content-Type:\s*([^\r\n;]+)/i.exec(headerStr);
      if (filenameMatch) {
        parts.push({
          originalName: path.basename(filenameMatch[1] || 'upload'),
          declaredMime: mimeMatch ? mimeMatch[1].trim().toLowerCase() : '',
          data,
        });
      }
    }
    start = nextStart;
  }

  if (parts.length === 0) {
    throw new AppError(400, 'No se adjuntó ninguna imagen en la petición', 'MISSING_IMAGE_FILE');
  }

  const file = parts[0];
  if (file.data.length === 0) {
    throw new AppError(400, 'El archivo de imagen está vacío', 'EMPTY_IMAGE_FILE');
  }
  if (file.data.length > maxFileBytes) {
    throw new AppError(
      413,
      `La imagen supera el tamaño máximo permitido (${Math.round(maxFileBytes / (1024 * 1024))} MB)`,
      'IMAGE_TOO_LARGE'
    );
  }

  const ext = path.extname(file.originalName).toLowerCase();
  if (!ALLOWED_EXTS.has(ext)) {
    throw new AppError(400, 'Extensión de archivo no permitida. Usa JPG, JPEG, PNG o WEBP', 'INVALID_IMAGE_EXTENSION');
  }

  if (!ALLOWED_MIME_TO_EXT[file.declaredMime]) {
    throw new AppError(400, 'Tipo MIME no permitido. Usa image/jpeg, image/png o image/webp', 'INVALID_IMAGE_MIME');
  }

  const detectedMime = detectImageMime(file.data);
  if (!detectedMime || detectedMime !== (file.declaredMime === 'image/jpg' ? 'image/jpeg' : file.declaredMime)) {
    throw new AppError(400, 'El contenido del archivo no corresponde a una imagen válida (JPG, PNG o WEBP)', 'INVALID_IMAGE_CONTENT');
  }

  return {
    originalName: file.originalName.slice(0, 120),
    mimeType: detectedMime,
    ext: ALLOWED_MIME_TO_EXT[detectedMime],
    buffer: file.data,
  };
}

function readAndParseImage(req, onParsed, next) {
  const contentType = req.headers['content-type'] || '';
  const boundaryMatch = /boundary=(?:"([^"]+)"|([^;\s]+))/i.exec(contentType);
  if (!contentType.toLowerCase().startsWith('multipart/form-data') || !boundaryMatch) {
    return next(new AppError(400, 'Se requiere Content-Type multipart/form-data', 'INVALID_CONTENT_TYPE'));
  }

  const boundary = boundaryMatch[1] || boundaryMatch[2];
  const maxFileBytes = env.maxImageSizeBytes;
  const maxBodyBytes = maxFileBytes + 128 * 1024;
  const chunks = [];
  let total = 0;
  let aborted = false;

  req.on('data', (chunk) => {
    if (aborted) return;
    total += chunk.length;
    if (total > maxBodyBytes) {
      aborted = true;
      req.destroy();
      return next(
        new AppError(
          413,
          `La imagen supera el tamaño máximo permitido (${Math.round(maxFileBytes / (1024 * 1024))} MB)`,
          'IMAGE_TOO_LARGE'
        )
      );
    }
    chunks.push(chunk);
  });

  req.on('end', () => {
    if (aborted) return;
    try {
      const parsed = parseMultipartSingleFile(Buffer.concat(chunks), boundary, maxFileBytes);
      onParsed(parsed);
      return next();
    } catch (err) {
      return next(err);
    }
  });

  req.on('error', (err) => {
    if (!aborted) next(err);
  });
}

function uploadProductImage(req, res, next) {
  return readAndParseImage(
    req,
    (parsed) => {
      const targetDir = path.join(env.uploadDir, 'productos');
      fs.mkdirSync(targetDir, { recursive: true });

      const safeFilename = `${crypto.randomUUID()}${parsed.ext}`;
      const targetPath = path.join(targetDir, safeFilename);
      fs.writeFileSync(targetPath, parsed.buffer);

      req.uploadedImage = {
        filename: safeFilename,
        originalName: parsed.originalName,
        mimeType: parsed.mimeType,
        size: parsed.buffer.length,
        url: `/uploads/productos/${safeFilename}`,
      };
    },
    next
  );
}

function parseMemoryImage(req, res, next) {
  return readAndParseImage(
    req,
    (parsed) => {
      req.memoryImage = {
        originalName: parsed.originalName,
        mimeType: parsed.mimeType,
        size: parsed.buffer.length,
        buffer: parsed.buffer,
      };
    },
    next
  );
}

module.exports = { uploadProductImage, parseMemoryImage, detectImageMime, parseMultipartSingleFile };
