import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendRoot = path.resolve(__dirname, '..');

test('plannerRoutes and travelController import publicBaseUrl when calling it', async () => {
  const plannerSrc = fs.readFileSync(path.join(backendRoot, 'routes', 'plannerRoutes.js'), 'utf8');
  const travelSrc = fs.readFileSync(path.join(backendRoot, 'controllers', 'travelController.js'), 'utf8');

  assert.match(plannerSrc, /import\s+\{[^}]*\bpublicBaseUrl\b[^}]*\}\s+from\s+['"]\.\.\/utils\/publicUrl\.js['"]/);
  assert.match(travelSrc, /import\s+\{[^}]*\bpublicBaseUrl\b[^}]*\}\s+from\s+['"]\.\.\/utils\/publicUrl\.js['"]/);

  // Also ensure both modules load without ReferenceError
  const plannerMod = await import('../routes/plannerRoutes.js');
  const travelMod = await import('../controllers/travelController.js');
  assert.ok(plannerMod.default);
  assert.equal(typeof travelMod.generateTripItinerary, 'function');
});

test('plannerService falls back to GOOGLE_API_KEY alongside GOOGLE_PLACES_API_KEY', () => {
  const serviceSrc = fs.readFileSync(path.join(backendRoot, 'services', 'planner', 'plannerService.js'), 'utf8');
  assert.match(serviceSrc, /GOOGLE_PLACES_API_KEY\s*\|\|\s*process\.env\.GOOGLE_API_KEY/);
});
