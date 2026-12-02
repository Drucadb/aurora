// api/webhook/index.js
// Formato ES Module (compatível com "type": "module")

export default async function handler(req, res) {
  // Headers de resposta
  res.setHeader('Content-Type', 'application/json');

  // 1. Aceita apenas POST
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método não permitido' });
  }

  // 2. Verifica a origem
  const origin = req.headers.origin || req.headers.referer || '';
  const allowedOrigins = [
    'https://aurora-plum.vercel.app',
    'http://localhost:3000',
    'http://127.0.0.1:5500'
  ];

  if (origin && !allowedOrigins.some(allowed => origin.includes(allowed))) {
    return res.status(403).json({ error: 'Origem não autorizada' });
  }

  // 3. URL da webhook
  const WEBHOOK_URL = process.env.DISCORD_WEBHOOK_URL 
    || 'https://discord.com/api/webhooks/1577813241508401284/sKdB0LyT9pRZ83zkC5hCU4yc5gzhmtz8cH8O1_EwkJQQfJ575PrC8SLL6hHb0OboWrQF';

  // 4. Valida payload
  let payload = req.body;
  if (typeof payload === 'string') {
    try { payload = JSON.parse(payload); } catch (e) {}
  }

  if (!payload || typeof payload !== 'object') {
    return res.status(400).json({ error: 'Payload inválido' });
  }

  // 5. Anti-@everyone + limite de tamanho
  payload.allowed_mentions = { parse: [] };
  if (payload.content && payload.content.length > 2000) {
    payload.content = payload.content.substring(0, 1990) + '... [CORTADO]';
  }

  // 6. Envia para o Discord
  try {
    const response = await fetch(WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errorText = await response.text();
      return res.status(502).json({ 
        error: 'Erro ao enviar para o Discord', 
        details: errorText 
      });
    }

    return res.status(200).json({ success: true, message: 'Enviado com sucesso' });

  } catch (error) {
    return res.status(500).json({ 
      error: 'Erro interno', 
      details: error.message 
    });
  }
}