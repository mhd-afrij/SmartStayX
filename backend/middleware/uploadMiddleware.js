// uploadMiddleware.js — Multer-based file upload handling with MIME, extension, and magic-byte validation
import fs from "node:fs";
import path from "node:path";
import multer from "multer";

const ALLOWED_IMAGE_MIMES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/gif",
]);
const ALLOWED_IMAGE_EXTS = new Set([".jpg", ".jpeg", ".png", ".webp", ".avif", ".gif"]);

const EXT_TO_MIME = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".gif": "image/gif",
};

/**
 * Inspect the leading magic bytes of an image buffer and return the detected MIME type or null.
 * Rejects SVG/HTML/XML, scripts, executables, and arbitrary non-raster payloads.
 */
export const detectImageSignature = (buf) => {
  if (!Buffer.isBuffer(buf) || buf.length < 12) return null;

  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return "image/jpeg";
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
    return "image/png";
  }

  // GIF: GIF87a or GIF89a
  const ascii6 = buf.subarray(0, 6).toString("ascii");
  if (ascii6 === "GIF87a" || ascii6 === "GIF89a") {
    return "image/gif";
  }

  // WebP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "image/webp";
  }

  // AVIF: ISO BMFF ....ftyp(avif|avis|mif1)
  if (buf.subarray(4, 8).toString("ascii") === "ftyp") {
    const brand = buf.subarray(8, 12).toString("ascii");
    if (brand === "avif" || brand === "avis") {
      return "image/avif";
    }
    if (brand === "mif1" && buf.subarray(12, Math.min(buf.length, 64)).includes("avif")) {
      return "image/avif";
    }
  }

  return null;
};

export const validateUploadedImageFile = async (file) => {
  if (!file || !file.path) return { valid: false, reason: "Missing uploaded file" };
  const ext = path.extname(String(file.originalname || "")).toLowerCase();
  const claimedMime = String(file.mimetype || "").toLowerCase();
  const expectedMime = EXT_TO_MIME[ext];
  if (!expectedMime || !ALLOWED_IMAGE_MIMES.has(claimedMime) || claimedMime !== expectedMime) {
    return { valid: false, reason: "File extension and MIME type do not match an allowed image" };
  }

  let handle;
  try {
    handle = await fs.promises.open(file.path, "r");
    const buf = Buffer.alloc(64);
    const { bytesRead } = await handle.read(buf, 0, 64, 0);
    const detected = detectImageSignature(buf.subarray(0, bytesRead));
    if (!detected || detected !== expectedMime) {
      return { valid: false, reason: "Invalid or spoofed image file signature" };
    }
    return { valid: true, mime: detected };
  } catch {
    return { valid: false, reason: "Unable to read uploaded file" };
  } finally {
    if (handle) await handle.close().catch(() => {});
  }
};

const cleanupFiles = async (files) => {
  await Promise.all(
    files
      .filter((f) => f?.path)
      .map((f) => fs.promises.unlink(f.path).catch(() => {}))
  );
};

const withSignatureCheck = (multerMiddleware) => (req, res, next) => {
  multerMiddleware(req, res, async (err) => {
    if (err) {
      return res.status(400).json({ success: false, message: err.message || "File upload failed" });
    }
    const files = [...(req.file ? [req.file] : []), ...(Array.isArray(req.files) ? req.files : [])];
    for (const file of files) {
      const check = await validateUploadedImageFile(file);
      if (!check.valid) {
        await cleanupFiles(files);
        return res.status(400).json({ success: false, message: check.reason });
      }
    }
    return next();
  });
};

// Disk storage is kept so controllers can pass req.file.path to Cloudinary.
// Limits stop one request from filling the disk; only safe raster images are accepted (blocks SVG XSS).
const rawUpload = multer({
  storage: multer.diskStorage({}),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(String(file.originalname || "")).toLowerCase();
    const mime = String(file.mimetype || "").toLowerCase();
    if (!ALLOWED_IMAGE_MIMES.has(mime) || !ALLOWED_IMAGE_EXTS.has(ext) || EXT_TO_MIME[ext] !== mime) {
      return cb(new Error("Only JPEG, PNG, WebP, AVIF, and GIF images are allowed"));
    }
    cb(null, true);
  },
});

const upload = {
  single: (fieldName) => withSignatureCheck(rawUpload.single(fieldName)),
  array: (fieldName, maxCount) => withSignatureCheck(rawUpload.array(fieldName, maxCount)),
};

export default upload;
