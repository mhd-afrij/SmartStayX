import test from "node:test";
import assert from "node:assert/strict";
import { callMlService } from "../services/mlClient.js";

test("callMlService returns null when ML_SERVICE_URL is unset", async () => {
  const prev = process.env.ML_SERVICE_URL;
  delete process.env.ML_SERVICE_URL;
  try {
    const res = await callMlService("/api/ml/dynamic-pricing", { basePrice: 100 });
    assert.equal(res, null);
  } finally {
    if (prev !== undefined) process.env.ML_SERVICE_URL = prev;
  }
});

test("callMlService returns null gracefully when ML service is unreachable", async () => {
  const prevUrl = process.env.ML_SERVICE_URL;
  const prevTimeout = process.env.ML_SERVICE_TIMEOUT_MS;
  process.env.ML_SERVICE_URL = "http://127.0.0.1:59999";
  process.env.ML_SERVICE_TIMEOUT_MS = "300";
  try {
    const res = await callMlService("/api/ml/recommendations", { candidates: [] });
    assert.equal(res, null);
  } finally {
    if (prevUrl !== undefined) process.env.ML_SERVICE_URL = prevUrl;
    else delete process.env.ML_SERVICE_URL;
    if (prevTimeout !== undefined) process.env.ML_SERVICE_TIMEOUT_MS = prevTimeout;
    else delete process.env.ML_SERVICE_TIMEOUT_MS;
  }
});
