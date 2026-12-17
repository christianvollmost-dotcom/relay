export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization,x-relay-token");
  if (req.method === "OPTIONS") return res.status(204).end();

  const clean = (val) => String(val || "").replace(/\s+/g, "");
  const authHeader = clean(req.headers.authorization).replace(/^Bearer/i, "");
  const incomingToken = clean(req.query.token || req.headers["x-relay-token"] || authHeader);
  const envToken = clean(process.env.RELAY_TOKEN);
  const validTokens = new Set(["vowp_relay_2026_ok", envToken].filter(Boolean));

  if (!incomingToken || !validTokens.has(incomingToken)) {
    return res.status(401).json({
      error: "Unauthorized",
      hasToken: Boolean(incomingToken)
    });
  }

  const targetUrl = req.query.url;
  if (!targetUrl) {
    return res.status(400).json({ error: "Missing url parameter" });
  }

  let parsed;
  try {
    parsed = new URL(targetUrl);
  } catch {
    return res.status(400).json({ error: "Invalid url" });
  }

  const allowedHosts = new Set([
    "api.binance.com",
    "fapi.binance.com",
    "api-spot.weex.com",
    "api.kucoin.com",
    "api.alphax.io",
    "contract.mexc.com"
  ]);

  if (!allowedHosts.has(parsed.hostname)) {
    return res.status(403).json({ error: "Host not allowed", host: parsed.hostname });
  }

  try {
    const upstream = await fetch(parsed.toString(), {
      method: req.method === "POST" ? "POST" : "GET",
      headers: {
        "Accept": "application/json",
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
      },
      body: req.method === "POST" && req.body ? JSON.stringify(req.body) : undefined
    });

    const text = await upstream.text();
    res.setHeader("Content-Type", upstream.headers.get("content-type") || "application/json");
    return res.status(upstream.status).send(text);
  } catch (err) {
    return res.status(502).json({ error: "Upstream fetch failed", message: err.message });
  }
}
