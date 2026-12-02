// api/webhook/index.js

module.exports = async (req, res) => {
  // 1. Aceita apenas requisições POST (Segurança contra acessos via navegador)
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método não permitido' });
  }

  // 2. Verifica se a requisição veio do seu próprio site (Evita que outros sites usem sua API)
  const origin = req.headers.origin || req.headers.referer || '';
  const allowedOrigins = [
    'https://aurora-plum.vercel.app',
    'http://localhost:3000', // Caso você teste localmente
    'http://127.0.0.1:5500'  // Caso use Live Server no VS Code
  ];

  // Se não for do seu site, bloqueia (opcional: comente isso se for testar fora)
  if (origin && !allowedOrigins.some(allowed => origin.includes(allowed))) {
    return res.status(403).json({ error: 'Origem não autorizada' });
  }

  // 3. A URL da sua nova webhook
  // O ideal é usar process.env.DISCORD_WEBHOOK_URL na Vercel, 
  // mas já deixei a sua nova url aqui como fallback para funcionar imediatamente.
  const WEBHOOK_URL = process.env.DISCORD_WEBHOOK_URL || 'https://discord.com/api/webhooks/1577813241508401284/sKdB0LyT9pRZ83zkC5hCU4yc5gzhmtz8cH8O1_EwkJQQfJ575PrC8SLL6hHb0OboWrQF';
  
  const payload = req.body;

  // 4. Proteção Anti-Spam / Anti-@everyone
  // Impede que hackers manipulem o payload para marcar todo mundo no seu Discord
  if (payload) {
    if (payload.allowed_mentions) {
      payload.allowed_mentions = { parse: [] }; 
    } else {
      payload.allowed_mentions = { parse: [] };
    }
    
    // Limita o tamanho do texto para evitar flood
    if (payload.content && payload.content.length > 2000) {
      payload.content = payload.content.substring(0, 1990) + '... [CORTADO]';
    }
  }

  try {
    // 5. Envia para o Discord
    const response = await fetch(WEBHOOK_URL, {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json' 
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errorText = await response.text();
      return res.status(502).json({ 
        error: 'Erro ao enviar para o Discord', 
        details: errorText 
      });
    }

    // 6. Retorna sucesso silencioso para o frontend
    return res.status(200).json({ success: true, message: 'Enviado com sucesso' });
    
  } catch (error) {
    return res.status(500).json({ 
      error: 'Erro interno no servidor', 
      details: error.message 
    });
  }
};