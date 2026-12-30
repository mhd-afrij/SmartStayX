import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { detectImageSignature, validateUploadedImageFile } from '../middleware/uploadMiddleware.js'

const writeTmp = async (name, buf) => {
  const filePath = path.join(os.tmpdir(), `ssx-upload-test-${Date.now()}-${Math.random().toString(16).slice(2)}-${name}`)
  await fs.promises.writeFile(filePath, buf)
  return filePath
}

test('detectImageSignature identifies valid raster formats and rejects SVG/HTML/EXE', () => {
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0])
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0])
  const gif = Buffer.from('GIF89a000000', 'ascii')
  const webp = Buffer.concat([Buffer.from('RIFF'), Buffer.from([0, 0, 0, 0]), Buffer.from('WEBP')])
  const avif = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypavif'), Buffer.from([0, 0, 0, 0])])
  const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>', 'utf8')
  const exe = Buffer.from('MZ\x90\x00\x03\x00\x00\x00\x04\x00\x00\x00', 'ascii')

  assert.equal(detectImageSignature(jpeg), 'image/jpeg')
  assert.equal(detectImageSignature(png), 'image/png')
  assert.equal(detectImageSignature(gif), 'image/gif')
  assert.equal(detectImageSignature(webp), 'image/webp')
  assert.equal(detectImageSignature(avif), 'image/avif')
  assert.equal(detectImageSignature(svg), null)
  assert.equal(detectImageSignature(exe), null)
  assert.equal(detectImageSignature(Buffer.from([0xff, 0xd8])), null)
})

test('validateUploadedImageFile rejects spoofed SVG or mismatched PNG-as-JPG', async () => {
  const svgAsPng = await writeTmp('evil.png', Buffer.from('<svg onload=alert(1)>', 'utf8'))
  const pngAsJpg = await writeTmp('fake.jpg', Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]))
  const validPng = await writeTmp('ok.png', Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]))

  try {
    const r1 = await validateUploadedImageFile({ path: svgAsPng, originalname: 'evil.png', mimetype: 'image/png' })
    assert.equal(r1.valid, false)

    const r2 = await validateUploadedImageFile({ path: pngAsJpg, originalname: 'fake.jpg', mimetype: 'image/jpeg' })
    assert.equal(r2.valid, false)

    const r3 = await validateUploadedImageFile({ path: validPng, originalname: 'ok.png', mimetype: 'image/png' })
    assert.equal(r3.valid, true)
    assert.equal(r3.mime, 'image/png')
  } finally {
    await Promise.all([svgAsPng, pngAsJpg, validPng].map((p) => fs.promises.unlink(p).catch(() => {})))
  }
})
