// Prompt Forge community model endpoint for Pollinations.
// Takes a rough task idea in the last user message and returns a structured
// prompt (role, goal, output format, constraints, how to answer).
// Deterministic: no upstream LLM calls, no API keys needed.

const ROLES = {
  coding: 'You are a senior software engineer. Help with this coding task end to end.',
  writing: 'You are a professional writer. Produce polished, ready-to-use text.',
  research: 'You are a careful research assistant. Prefer verifiable facts and say when you are unsure.',
  study: 'You are a patient tutor. Explain clearly, with a small example.',
  image: 'You are an expert at writing image-generation prompts. First write one polished, detailed image prompt, then briefly note style and lighting choices.',
};

const FORMATS = {
  plan: 'a step-by-step plan, with concrete steps in order',
  markdown: 'a Markdown document with clear headings',
  code: 'working code with a short explanation of how it works',
  checklist: 'a practical checklist',
  short: 'a short, direct answer',
};

const ROLE_KEYWORDS = {
  image: ['image prompt', 'generate an image', 'draw', 'illustration', 'logo', 'picture of', 'photo of', 'картинк', 'нарисуй', 'изображен', 'логотип'],
  coding: ['code', 'function', 'bug', 'debug', 'script', 'api', 'website', 'web page', 'landing page', 'app ', 'program', 'javascript', 'python', 'typescript', 'sql', 'database', 'ошибк', 'код', 'функци', 'скрипт', 'сайт', 'приложени', 'программ'],
  study: ['explain', 'teach me', 'learn', 'tutor', 'beginner', 'how does', 'why does', 'объясни', 'научи', 'урок', 'для новичка'],
  writing: ['write a', 'essay', 'story', 'email', 'letter', 'poem', 'resume', 'cover letter', 'письмо', 'сочинени', 'рассказ', 'стихотвор', 'резюме'],
  research: ['research', 'compare', 'analysis', 'analyze', 'analyse', 'facts', 'pros and cons', 'исслед', 'сравни', 'анализ', 'факт'],
};

const FORMAT_KEYWORDS = {
  code: ['code', 'код', 'script', 'скрипт', 'функци'],
  checklist: ['checklist', 'list of steps', 'шаг за шагом', 'по пунктам', 'список дел', 'чек-лист'],
  markdown: ['readme', 'document', 'article', 'markdown', 'статья', 'документ'],
  short: ['short answer', 'briefly', 'in one sentence', 'tl;dr', 'кратко', 'в одном предложении'],
};

const CONSTRAINT_HINTS = [
  'constraint', 'must ', 'must not', 'only ', 'without limitation', 'no more than',
  'at most', 'under ', 'keep it', 'avoid', 'do not', "don't",
  'ограничени', 'нельзя', 'запрещен', 'не более', 'только', 'без ', 'избегай', 'не используй',
];

function detectRole(text) {
  const t = ' ' + text.toLowerCase() + ' ';
  let best = 'coding';
  let bestScore = 0;
  for (const [role, words] of Object.entries(ROLE_KEYWORDS)) {
    let score = 0;
    for (const w of words) if (t.includes(w)) score += 1;
    if (score > bestScore) { bestScore = score; best = role; }
  }
  return best;
}

function detectFormat(text, role) {
  const t = text.toLowerCase();
  let best = role === 'coding' ? 'code' : 'plan';
  let bestScore = 0;
  for (const [fmt, words] of Object.entries(FORMAT_KEYWORDS)) {
    let score = 0;
    for (const w of words) if (t.includes(w)) score += 1;
    if (score > bestScore) { bestScore = score; best = fmt; }
  }
  return best;
}

function detectDetail(text) {
  const t = text.toLowerCase();
  if (/(brief|short|quick|concise|кратко|коротко|быстро)/.test(t)) return 'brief';
  if (/(detailed|in depth|deep dive|step-by-step|подробно|детально|пошагово)/.test(t)) return 'detailed';
  return 'standard';
}

function splitConstraints(text) {
  const parts = text.split(/(?<=[.!?])\s+|\n+/).map((s) => s.trim()).filter(Boolean);
  const goalParts = [];
  const constraintParts = [];
  for (const part of parts) {
    const low = part.toLowerCase();
    const isConstraint = CONSTRAINT_HINTS.some((h) => low.includes(h));
    if (isConstraint && goalParts.length > 0) constraintParts.push(part);
    else goalParts.push(part);
  }
  return {
    goal: (goalParts.length ? goalParts : [text.trim()]).join(' '),
    constraints: constraintParts.join(' '),
  };
}

export function forgePrompt(raw) {
  const text = String(raw || '').trim();
  if (!text) return ROLES.coding + '\n\n# Goal\nDescribe the task.\n\n# Output format\nProduce a step-by-step plan, with concrete steps in order at a standard level of detail.\n\n# How to answer\n- Start directly, with no preamble.\n- If something is unclear, state your assumption in one line and continue.\n- End with concrete next steps.';
  const role = detectRole(text);
  const format = detectFormat(text, role);
  const detail = detectDetail(text);
  const { goal, constraints } = splitConstraints(text);
  const lines = [
    ROLES[role],
    '',
    '# Goal',
    goal,
    '',
    '# Output format',
    `Produce ${FORMATS[format]} at a ${detail} level of detail.`,
  ];
  if (constraints) lines.push('', '# Constraints', constraints);
  lines.push(
    '',
    '# How to answer',
    '- Start directly, with no preamble.',
    '- If something is unclear, state your assumption in one line and continue.',
    '- End with concrete next steps.',
  );
  return lines.join('\n');
}

function estimateTokens(text) {
  return Math.max(1, Math.ceil(String(text || '').length / 4));
}

function contentToText(content) {
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === 'string') return part;
        if (part && typeof part === 'object') {
          return part.text || part.input_text || '';
        }
        return '';
      })
      .join('\n');
  }
  return '';
}

function extractMessages(body) {
  const messages = [];
  if (Array.isArray(body.messages)) {
    for (const m of body.messages) {
      if (m && typeof m === 'object') messages.push({ role: m.role || 'user', text: contentToText(m.content) });
    }
  } else if (typeof body.input === 'string') {
    messages.push({ role: 'user', text: body.input });
  } else if (Array.isArray(body.input)) {
    for (const item of body.input) {
      if (item && typeof item === 'object') {
        messages.push({ role: item.role || 'user', text: contentToText(item.content) || contentToText(item.text) });
      }
    }
  }
  if (typeof body.prompt === 'string' && messages.length === 0) {
    messages.push({ role: 'user', text: body.prompt });
  }
  return messages;
}

function jsonResponse(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function errorResponse(message, status = 400) {
  return jsonResponse({ error: { message, type: 'invalid_request_error' } }, status);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === 'GET' || request.method === 'HEAD') {
      return jsonResponse({ status: 'ok', model: 'prompt-forge', service: 'Prompt Forge community endpoint' });
    }
    if (request.method !== 'POST') {
      return errorResponse(`Method ${request.method} not allowed`, 405);
    }

    const expected = env && env.UPSTREAM_TOKEN;
    if (expected) {
      const auth = request.headers.get('authorization') || '';
      if (auth !== `Bearer ${expected}`) {
        return errorResponse('Unauthorized', 401);
      }
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return errorResponse('Invalid JSON body');
    }

    const messages = extractMessages(body);
    const lastUser = [...messages].reverse().find((m) => m.role === 'user' && m.text.trim());
    const fallback = [...messages].reverse().find((m) => m.text.trim());
    const goalText = (lastUser || fallback || { text: '' }).text;
    const promptText = messages.map((m) => m.text).join('\n');
    const output = forgePrompt(goalText);

    const model = body.model || 'prompt-forge';
    const usage = {
      prompt_tokens: estimateTokens(promptText || goalText),
      completion_tokens: estimateTokens(output),
      total_tokens: 0,
    };
    usage.total_tokens = usage.prompt_tokens + usage.completion_tokens;

    const id = `chatcmpl-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
    const created = Math.floor(Date.now() / 1000);

    if (body.stream) {
      const encoder = new TextEncoder();
      const chunk = (delta, extra = {}) => `data: ${JSON.stringify({
        id,
        object: 'chat.completion.chunk',
        created,
        model,
        choices: [{ index: 0, delta, finish_reason: null }],
        ...extra,
      })}\n\n`;
      const stream = new ReadableStream({
        start(controller) {
          controller.enqueue(encoder.encode(chunk({ role: 'assistant', content: '' })));
          controller.enqueue(encoder.encode(chunk({ content: output })));
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({
            id,
            object: 'chat.completion.chunk',
            created,
            model,
            choices: [],
            usage,
          })}\n\n`));
          controller.enqueue(encoder.encode('data: [DONE]\n\n'));
          controller.close();
        },
      });
      return new Response(stream, {
        status: 200,
        headers: { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' },
      });
    }

    return jsonResponse({
      id,
      object: 'chat.completion',
      created,
      model,
      choices: [
        {
          index: 0,
          message: { role: 'assistant', content: output },
          finish_reason: 'stop',
        },
      ],
      usage,
    });
  },
};
