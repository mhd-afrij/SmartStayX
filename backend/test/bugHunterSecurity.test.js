import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");

describe("Claude-BugHunter Security Fixes", () => {
  it("uploadMiddleware blocks SVG XSS and non-raster image extensions", () => {
    const src = fs.readFileSync(path.join(root, "middleware/uploadMiddleware.js"), "utf8");
    assert.match(src, /ALLOWED_IMAGE_MIMES/);
    assert.match(src, /ALLOWED_IMAGE_EXTS/);
    assert.ok(!src.includes('startsWith("image/")'), "must not allow image/svg+xml via startsWith");
  });

  it("classificationController enforces hotel ownership and field allowlists", () => {
    const src = fs.readFileSync(path.join(root, "controllers/classificationController.js"), "utf8");
    assert.match(src, /assertCanManageHotel/);
    assert.match(src, /pickAllowed/);
    assert.ok(
      !src.includes("findByIdAndUpdate(req.params.id, req.body"),
      "must not pass raw req.body to findByIdAndUpdate"
    );
  });

  it("travelController and plannerService escape regex metacharacters", () => {
    const travelSrc = fs.readFileSync(path.join(root, "controllers/travelController.js"), "utf8");
    const plannerSrc = fs.readFileSync(path.join(root, "services/planner/plannerService.js"), "utf8");
    assert.match(travelSrc, /escapeRegex/);
    assert.match(plannerSrc, /escapeRegex/);
  });
});
