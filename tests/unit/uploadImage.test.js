const test = require('node:test');
const assert = require('node:assert/strict');
const { detectImageMime, parseMultipartSingleFile } = require('../../src/middlewares/uploadImage');

const VALID_PNG = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);

function buildMultipart(boundary, filename, contentType, dataBuf) {
  const head = Buffer.from(
    `--${boundary}\r\nContent-Disposition: form-data; name="imagen"; filename="${filename}"\r\nContent-Type: ${contentType}\r\n\r\n`
  );
  const tail = Buffer.from(`\r\n--${boundary}--\r\n`);
  return Buffer.concat([head, dataBuf, tail]);
}

test('detectImageMime identifica JPEG, PNG y WEBP y rechaza ejecutables', () => {
  assert.equal(detectImageMime(VALID_PNG), 'image/png');
  assert.equal(detectImageMime(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0])), 'image/jpeg');
  assert.equal(detectImageMime(Buffer.from('RIFF1234WEBP')), 'image/webp');
  assert.equal(detectImageMime(Buffer.from('MZ\x90\x00\x03\x00\x00\x00\x04\x00\x00\x00')), null);
});

test('parseMultipartSingleFile acepta PNG válido y rechaza extensión/contenido/tamaño inválido', () => {
  const boundary = '----TestBoundary123';
  const okBody = buildMultipart(boundary, '../../evil.png', 'image/png', VALID_PNG);
  const parsed = parseMultipartSingleFile(okBody, boundary, 1024 * 1024);
  assert.equal(parsed.mimeType, 'image/png');
  assert.equal(parsed.ext, '.png');
  assert.equal(parsed.originalName, 'evil.png');

  // Extensión no permitida (.exe)
  const exeBody = buildMultipart(boundary, 'malware.exe', 'application/octet-stream', Buffer.from('MZ1234567890'));
  assert.throws(() => parseMultipartSingleFile(exeBody, boundary, 1024 * 1024), /Extensión de archivo no permitida/);

  // Contenido falso con extensión .png
  const spoofBody = buildMultipart(boundary, 'fake.png', 'image/png', Buffer.from('#!/bin/sh\nrm -rf /'));
  assert.throws(() => parseMultipartSingleFile(spoofBody, boundary, 1024 * 1024), /no corresponde a una imagen válida/);

  // Supera límite de tamaño
  const largeBuf = Buffer.concat([VALID_PNG, Buffer.alloc(5000, 0x00)]);
  const bigBody = buildMultipart(boundary, 'big.png', 'image/png', largeBuf);
  assert.throws(() => parseMultipartSingleFile(bigBody, boundary, 1024), /supera el tamaño máximo/);
});
