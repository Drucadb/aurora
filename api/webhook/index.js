// api/webhook/index.js
// Vercel Serverless Function - ES Module

const ALLOWED_ORIGINS = new Set([
  'https://aurora-plum.vercel.app',
  'http://localhost:3000',
  'http://127.0.0.1:5500'
]);

function getRequestOrigin(req) {
  const origin = req.headers.origin;

  if (origin) {
    return origin;
  }

  const referer = req.headers.referer;

  if (referer) {
    try {
      return new URL(referer).origin;
    } catch {
      return '';
    }
  }

  return '';
}

function getWebhookUrl() {
  // A variável da Vercel tem prioridade. A URL abaixo é o fallback solicitado.
  const webhookUrl =
    process.env.DISCORD_WEBHOOK_URL ||
    'https://discord.com/api/webhooks/1577813241508401284/sKdB0LyT9pRZ83zkC5hCU4yc5gzhmtz8cH8O1_EwkJQQfJ575PrC8SLL6hHb0OboWrQF';

  let parsedUrl;

  try {
    parsedUrl = new URL(webhookUrl);
  } catch {
    throw new Error('A URL do webhook possui um formato inválido');
  }

  const isDiscordWebhook =
    parsedUrl.protocol === 'https:' &&
    (parsedUrl.hostname === 'discord.com' ||
      parsedUrl.hostname === 'discordapp.com') &&
    parsedUrl.pathname.startsWith('/api/webhooks/');

  if (!isDiscordWebhook) {
    throw new Error('A URL configurada não é um webhook válido do Discord');
  }

  return parsedUrl;
}

function normalizePayload(body) {
  let payload = body;

  if (typeof payload === 'string') {
    try {
      payload = JSON.parse(payload);
    } catch {
      return null;
    }
  }

  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return null;
  }

  const normalizedPayload = {
    ...payload,
    allowed_mentions: {
      parse: []
    }
  };

  if (
    typeof normalizedPayload.content === 'string' &&
    normalizedPayload.content.length > 2000
  ) {
    normalizedPayload.content =
      normalizedPayload.content.substring(0, 1990) + '... [CORTADO]';
  }

  return normalizedPayload;
}

function hasMessageContent(payload) {
  return Boolean(
    (typeof payload.content === 'string' && payload.content.trim()) ||
      (Array.isArray(payload.embeds) && payload.embeds.length > 0) ||
      (Array.isArray(payload.components) && payload.components.length > 0) ||
      payload.poll
  );
}

export default async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Access-Control-Allow-Origin', 'https://aurora-plum.vercel.app');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Vary', 'Origin');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({
      error: 'Método não permitido'
    });
  }

  const requestOrigin = getRequestOrigin(req);

  if (requestOrigin && !ALLOWED_ORIGINS.has(requestOrigin)) {
    return res.status(403).json({
      error: 'Origem não autorizada'
    });
  }

  let webhookUrl;

  try {
    webhookUrl = getWebhookUrl();
  } catch (error) {
    return res.status(500).json({
      error: 'Webhook do Discord não configurado corretamente',
      details: error.message
    });
  }

  const payload = normalizePayload(req.body);

  if (!payload) {
    return res.status(400).json({
      error: 'Payload inválido. Envie um JSON válido.'
    });
  }

  if (!hasMessageContent(payload)) {
    return res.status(400).json({
      error:
        'O payload precisa conter pelo menos content, embeds, components ou poll.'
    });
  }

  try {
    webhookUrl.searchParams.set('wait', 'true');

    const discordResponse = await fetch(webhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json'
      },
      body: JSON.stringify(payload)
    });

    const responseText = await discordResponse.text();

    if (!discordResponse.ok) {
      let details = responseText;

      try {
        details = JSON.parse(responseText);
      } catch {
        // Mantém a resposta como texto quando não for JSON.
      }

      return res.status(502).json({
        error: 'Erro ao enviar mensagem para o Discord',
        discordStatus: discordResponse.status,
        details
      });
    }

    let discordData = null;

    if (responseText) {
      try {
        discordData = JSON.parse(responseText);
      } catch {
        discordData = responseText;
      }
    }

    return res.status(200).json({
      success: true,
      message: 'Mensagem enviada com sucesso',
      discord: discordData
    });
  } catch (error) {
    return res.status(500).json({
      error: 'Erro interno ao chamar o Discord',
      details: error.message
    });
  }
}
