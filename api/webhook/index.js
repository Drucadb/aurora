// api/webhook/index.js
// Formato ES Module (compatível com "type": "module")

export default async function handler(req, res) {
  // Headers CORS — permite preflight OPTIONS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Content-Type', 'application/json');

  // 🔑 Trata o preflight OPTIONS (o navegador manda isso antes do POST)
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  // 🔑 Aceita POST, GET (retorna info) e tudo o resto
  if (req.method === 'GET') {
    return res.status(200).json({ 
      status: 'online', 
      message: 'Aurora Webhook API',
      accepts: 'POST',
      timestamp: new Date().toISOString()
    });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ 
      error: 'Método não permitido',
      received: req.method,
      expected: 'POST'
    });
  }

  // 1. Verifica origem (mais permissivo — aceita sem origin também)
  const origin = req.headers.origin || req.headers.referer || '';
  const allowedOrigins = [
    'https://aurora-plum.vercel.app',
    'http://localhost:3000',
    'http://127.0.0.1:5500'
  ];

  // Só bloqueia se a origem existir E não estiver na lista
  if (origin && !allowedOrigins.some(allowed => origin.includes(allowed))) {
    return res.status(403).json({ error: 'Origem não autorizada', origin });
  }

  // 2. URL da webhook
  const WEBHOOK_URL = process.env.DISCORD_WEBHOOK_URL 
    || 'https://discord.com/api/webhooks/1577813241508401284/sKdB0LyT9pRZ83zkC5hCU4yc5gzhmtz8cH8O1_EwkJQQfJ575PrC8SLL6hHb0OboWrQF';

  // 3. Valida payload
  let payload = req.body;
  if (typeof payload === 'string') {
    try { payload = JSON.parse(payload); } catch (e) {}
  }

  if (!payload || typeof payload !== 'object') {
    return res.status(400).json({ 
      error: 'Payload inválido',
      receivedType: typeof payload,
      preview: String(req.body).substring(0, 200)
    });
  }

  // 4. Anti-@everyone
  payload.allowed_mentions = { parse: [] };
  if (payload.content && payload.content.length > 2000) {
    payload.content = payload.content.substring(0, 1990) + '... [CORTADO]';
  }

  // 5. Envia para o Discord
  try {
    const response = await fetch(WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Discord error:', response.status, errorText);
      return res.status(502).json({ 
        error: 'Erro ao enviar para o Discord', 
        discordStatus: response.status,
        details: errorText.substring(0, 500)
      });
    }

    return res.status(200).json({ success: true, message: 'Enviado com sucesso' });

  } catch (error) {
    console.error('Fetch error:', error);
    return res.status(500).json({ 
      error: 'Erro interno no fetch', 
      details: error.message 
    });
  }
}
