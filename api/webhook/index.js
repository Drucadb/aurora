// api/webhook/index.js

module.exports = async (req, res) => {
  try {
    // 1. Verifica o método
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

    // 3. Pega a URL (com fallback caso a env não esteja configurada)
    const WEBHOOK_URL = process.env.DISCORD_WEBHOOK_URL || 'https://discord.com/api/webhooks/1577813241508401284/sKdB0LyT9pRZ83zkC5hCU4yc5gzhmtz8cH8O1_EwkJQQfJ575PrC8SLL6hHb0OboWrQF';
    
    // 4. Validação do payload
    let payload = req.body;
    
    // Na Vercel, se o body for enviado como string (parse falhou), tenta converter
    if (typeof payload === 'string') {
      try { payload = JSON.parse(payload); } catch(e) {}
    }

    if (!payload || typeof payload !== 'object') {
      return res.status(400).json({ error: 'Payload inválido' });
    }

    // 5. Proteção Anti-Spam / Anti-@everyone
    payload.allowed_mentions = { parse: [] }; // Impede que hackers marquem @everyone
    
    // Limita tamanho do conteúdo (se existir)
    if (payload.content && payload.content.length > 2000) {
      payload.content = payload.content.substring(0, 1990) + '... [CORTADO]';
    }

    // 6. Envia para o Discord
    const response = await fetch(WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    // Se o Discord rejeitar
    if (!response.ok) {
      const errorText = await response.text();
      console.error('Discord Error:', errorText);
      return res.status(502).json({ error: 'Erro ao enviar para o Discord', details: errorText });
    }

    // 7. Sucesso
    return res.status(200).json({ success: true, message: 'Enviado com sucesso' });

  } catch (error) {
    // Se der algum erro no código, ele cai aqui e retorna um JSON amigável em vez de crashar
    console.error('Server Error:', error);
    return res.status(500).json({ error: 'Erro interno', details: error.message });
  }
};