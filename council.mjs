const PROVIDERS = [
  { id: 'chatgpt', name: 'ChatGPT', key: 'OPENAI_API_KEY', model: 'OPENAI_MODEL', url: 'https://api.openai.com/v1/chat/completions', kind: 'openai' },
  { id: 'gemini', name: 'Gemini', key: 'GEMINI_API_KEY', model: 'GEMINI_MODEL', url: null, kind: 'gemini' },
  { id: 'claude', name: 'Claude', key: 'ANTHROPIC_API_KEY', model: 'ANTHROPIC_MODEL', url: 'https://api.anthropic.com/v1/messages', kind: 'anthropic' },
  { id: 'grok', name: 'Grok', key: 'XAI_API_KEY', model: 'XAI_MODEL', url: 'https://api.x.ai/v1/chat/completions', kind: 'openai' }
];

const json = (statusCode, body) => ({
  statusCode,
  headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  body: JSON.stringify(body)
});

function getText(data, kind) {
  if (kind === 'anthropic') return (data.content || []).filter(x => x.type === 'text').map(x => x.text).join('\n').trim();
  if (kind === 'gemini') return (data.candidates?.[0]?.content?.parts || []).map(x => x.text || '').join('\n').trim();
  return data.choices?.[0]?.message?.content?.trim() || '';
}

async function askProvider(provider, prompt) {
  const apiKey = process.env[provider.key];
  const model = process.env[provider.model];
  if (!apiKey || !model) {
    return { id: provider.id, name: provider.name, ok: false, text: '', error: 'Not configured yet. A server-side API key and model name are required.' };
  }

  const headers = { 'content-type': 'application/json' };
  let url = provider.url;
  let body;

  if (provider.kind === 'anthropic') {
    headers['x-api-key'] = apiKey;
    headers['anthropic-version'] = '2023-06-01';
    body = { model, max_tokens: 700, messages: [{ role: 'user', content: prompt }] };
  } else if (provider.kind === 'gemini') {
    url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    headers['x-goog-api-key'] = apiKey;
    body = { contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { maxOutputTokens: 700 } };
  } else {
    headers.authorization = `Bearer ${apiKey}`;
    body = { model, messages: [{ role: 'user', content: prompt }], max_tokens: 700 };
  }

  try {
    const response = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body), signal: AbortSignal.timeout(45000) });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const detail = data.error?.message || data.message || `Provider returned HTTP ${response.status}`;
      return { id: provider.id, name: provider.name, ok: false, text: '', error: detail.slice(0, 350) };
    }
    const text = getText(data, provider.kind);
    if (!text) return { id: provider.id, name: provider.name, ok: false, text: '', error: 'The provider returned an empty response.' };
    return { id: provider.id, name: provider.name, ok: true, text };
  } catch (error) {
    return { id: provider.id, name: provider.name, ok: false, text: '', error: error.name === 'TimeoutError' ? 'The request timed out.' : 'Could not reach the provider.' };
  }
}

export default async (request) => {
  if (request.method !== 'POST') return json(405, { error: 'Use POST for council messages.' });

  let input;
  try { input = JSON.parse(request.body || '{}'); }
  catch { return json(400, { error: 'The request body must be valid JSON.' }); }

  const prompt = typeof input.prompt === 'string' ? input.prompt.trim() : '';
  const rounds = Number(input.rounds) === 2 ? 2 : 1;
  if (!prompt) return json(400, { error: 'Write a message before starting the council.' });
  if (prompt.length > 4000) return json(413, { error: 'Messages must be 4,000 characters or fewer.' });

  const openingPrompt = `You are ${'one member of an AI council'}. Answer the user's question independently, clearly and accurately. If uncertain, say so. Do not claim to be another AI.\n\nUSER QUESTION:\n${prompt}`;
  const opening = await Promise.all(PROVIDERS.map(p => askProvider(p, openingPrompt)));
  const successfulOpening = opening.filter(x => x.ok);
  if (!successfulOpening.length) {
    return json(503, { error: 'No AI provider is connected successfully yet. Configure at least one provider in Netlify environment variables.', opening, reviews: [], verdict: null });
  }

  let reviews = [];
  if (rounds === 2 && successfulOpening.length > 1) {
    reviews = await Promise.all(PROVIDERS.map(provider => {
      const own = opening.find(x => x.id === provider.id);
      if (!own?.ok) return Promise.resolve({ id: provider.id, name: provider.name, ok: false, text: '', error: 'No opening answer was available for this assistant.' });
      const others = successfulOpening.filter(x => x.id !== provider.id).map(x => `${x.name}:\n${x.text}`).join('\n\n---\n\n');
      const reviewPrompt = `You are ${provider.name}, participating in a respectful AI council. Review the other assistants' answers to the user's question. Identify useful points, factual errors or unsupported claims, and disagreements. Correct your own answer if needed. Be concise and do not invent citations.\n\nUSER QUESTION:\n${prompt}\n\nYOUR OPENING ANSWER:\n${own.text}\n\nOTHER ASSISTANTS' ANSWERS:\n${others}`;
      return askProvider(provider, reviewPrompt);
    }));
  }

  const allContributions = [...opening, ...reviews].filter(x => x.ok).map(x => `${x.name} (${reviews.some(r => r.id === x.id) && reviews.includes(x) ? 'review' : 'contribution'}):\n${x.text}`).join('\n\n---\n\n');
  const synthesizer = PROVIDERS.find(p => process.env[p.key] && process.env[p.model]);
  let verdict = null;
  if (synthesizer) {
    const synthesisPrompt = `Act as a neutral editor summarizing an AI council. Answer the user's original question using the strongest supported points. State where the assistants agree, where they disagree, and what remains uncertain. Do not pretend consensus exists if it does not. Keep the conclusion clear and useful.\n\nUSER QUESTION:\n${prompt}\n\nCOUNCIL CONTRIBUTIONS:\n${allContributions}`;
    const result = await askProvider(synthesizer, synthesisPrompt);
    verdict = result.ok ? result.text : `The council completed its responses, but the final summary failed: ${result.error}`;
  }

  return json(200, { opening, reviews, verdict, rounds, note: 'AI output can be inaccurate. Verify important claims.' });
};
