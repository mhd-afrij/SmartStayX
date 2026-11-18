// uploadMIddleware.js — Multer-based file upload handling for images
import multer from "multer"

// Disk storage is kept so controllers can pass req.file.path to Cloudinary.
// Limits stop one request from filling the disk; only images are accepted.
const upload = multer({
  storage: multer.diskStorage({}),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!file.mimetype.startsWith("image/")) return cb(new Error("Only image files are allowed"));
    cb(null, true);
  },
})

export default upload
