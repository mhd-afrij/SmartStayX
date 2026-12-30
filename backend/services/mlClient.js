// Optional HTTP client for the Python ML service (ml-service/, port 5001).
// Returns null whenever ML_SERVICE_URL is unset or unreachable so callers fall back safely.

const DEFAULT_TIMEOUT_MS = 2500;

export async function callMlService(path, body = {}) {
  const baseUrl = String(process.env.ML_SERVICE_URL || "").trim().replace(/\/+$/, "");
  if (!baseUrl) return null;

  const timeoutMs = Number(process.env.ML_SERVICE_TIMEOUT_MS) || DEFAULT_TIMEOUT_MS;
  const headers = { "Content-Type": "application/json" };
  const secret = String(process.env.ML_SERVICE_SECRET || "").trim();
  if (secret) headers["X-ML-Service-Key"] = secret;

  try {
    const res = await fetch(`${baseUrl}${path}`, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export const mlDynamicPricing = (payload) => callMlService("/api/ml/dynamic-pricing", payload);
export const mlRecommendations = (payload) => callMlService("/api/ml/recommendations", payload);
export const mlCancellationRisk = (payload) => callMlService("/api/ml/cancellation-risk", payload);
export const mlDemandForecast = (payload) => callMlService("/api/ml/demand-forecast", payload);
