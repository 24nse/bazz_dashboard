'use strict';
const {randomUUID} = require('node:crypto');

const bucketName = 'lipsak-97e24.firebasestorage.app';
const maxBytes = 5 * 1024 * 1024;
const formats = {
  'image/jpeg': {format: 'jpeg', extensions: ['jpg', 'jpeg']},
  'image/png': {format: 'png', extensions: ['png']},
  'image/webp': {format: 'webp', extensions: ['webp']},
};

async function validateMedia(files, fail, fields) {
  if (!Array.isArray(files) || files.length > 4) fail('invalid-argument', 'Invalid image count');
  const slots = new Set();
  const result = [];
  for (const file of files) {
    if (!file || typeof file !== 'object' || Array.isArray(file)) fail('invalid-argument', 'Invalid image');
    fields(file, ['slot', 'type', 'name', 'base64']);
    const {slot, type, name, base64} = file;
    const known = ['thumbnail', 'gallery-1', 'gallery-2', 'gallery-3'].includes(slot) ||
      (typeof slot === 'string' && /^variation-(?:0|[1-9][0-9]?)$/.test(slot));
    if (!known || slots.has(slot)) {
      fail('invalid-argument', 'Invalid image slot');
    }
    slots.add(slot);
    const rule = typeof type === 'string' && Object.hasOwn(formats, type) ? formats[type] : null;
    const extension = typeof name === 'string' && name.length <= 255 ? name.split('.').at(-1).toLowerCase() : '';
    if (!rule || !rule.extensions.includes(extension) ||
        typeof base64 !== 'string' || !base64.length || base64.length > Math.ceil(maxBytes / 3) * 4) {
      fail('invalid-argument', 'Invalid image type or size');
    }
    const bytes = Buffer.from(base64, 'base64');
    if (!bytes.length || bytes.length > maxBytes || bytes.toString('base64') !== base64) {
      fail('invalid-argument', 'Invalid image bytes');
    }
    const sharp = require('sharp');
    try {
      const image = sharp(bytes, {failOn: 'warning', limitInputPixels: 16_000_000});
      const metadata = await image.metadata();
      if (metadata.format !== rule.format || (metadata.pages ?? 1) !== 1 ||
          !metadata.width || !metadata.height || metadata.width * metadata.height > 16_000_000) {
        throw Error('Invalid dimensions or media format');
      }
      // Force full decoding. Metadata and file signatures alone allow truncated images.
      await image.stats();
    } catch {
      fail('invalid-argument', 'Image could not be decoded');
    }
    result.push({slot, type, extension: rule.extensions[0], bytes});
  }
  return result;
}

function isolatedBucket(app, fail) {
  if (process.env.FIREBASE_STORAGE_EMULATOR_HOST !== '127.0.0.1:9199' ||
      process.env.STORAGE_EMULATOR_HOST !== 'http://127.0.0.1:9199') {
    fail('failed-precondition', 'Storage emulator required');
  }
  return require('firebase-admin/storage').getStorage(app).bucket(bucketName);
}

async function writeMedia(bucket, storeId, productId, media, attempted) {
  const attempt = randomUUID();
  const urls = {};
  for (const {slot, type, extension, bytes} of media) {
    const path = `ProductMedia/${storeId}/${productId}/${attempt}/${slot}.${extension}`;
    const file = bucket.file(path);
    attempted.push(file);
    const token = randomUUID();
    await file.save(bytes, {resumable:false, preconditionOpts:{ifGenerationMatch:0},
      metadata:{contentType:type, metadata:{firebaseStorageDownloadTokens:token}}});
    urls[slot] = 'http://127.0.0.1:9199/v0/b/' + bucketName + '/o/' +
      encodeURIComponent(path) + '?alt=media&token=' + token;
  }
  return urls;
}

async function cleanMedia(files) {
  await Promise.all(files.map(async file => {
    try { await file.delete({ignoreNotFound:true}); }
    catch { console.warn('Product media cleanup required', file.name); }
  }));
}

module.exports = {validateMedia, isolatedBucket, writeMedia, cleanMedia};
