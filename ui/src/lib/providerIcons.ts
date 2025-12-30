export interface ProviderMeta {
  id: string;
  label: string;
  color: string;
  /** SVG inner markup on a 24x24 viewBox using currentColor */
  svgInner: string;
}

const PROVIDERS: Record<string, ProviderMeta> = {
  anthropic: {
    id: 'anthropic',
    label: 'Anthropic',
    color: '#d97757',
    svgInner:
      '<path d="M14.7 4h2.9L23 20h-3l-1.2-3.6h-5.3L12.3 20h-3L14.7 4zm1.4 4.2-1.8 5.4h3.6l-1.8-5.4zM6.4 4h2.9L4.2 20H1.3L6.4 4z" fill="currentColor"/>',
  },
  google: {
    id: 'google',
    label: 'Google Gemini',
    color: '#2563eb',
    svgInner:
      '<path d="M12 2c.7 5.2 4.8 9.3 10 10-5.2.7-9.3 4.8-10 10-.7-5.2-4.8-9.3-10-10 5.2-.7 9.3-4.8 10-10z" fill="currentColor"/>',
  },
  openai: {
    id: 'openai',
    label: 'OpenAI',
    color: '#10a37f',
    svgInner:
      '<path d="M12 2.5a4.5 4.5 0 0 1 4.1 2.7 4.5 4.5 0 0 1 5.2 4.4 4.5 4.5 0 0 1-1.9 3.7 4.5 4.5 0 0 1-2.3 6 4.5 4.5 0 0 1-5.1 1.5A4.5 4.5 0 0 1 7.9 19a4.5 4.5 0 0 1-5.2-4.4 4.5 4.5 0 0 1 1.9-3.7 4.5 4.5 0 0 1 2.3-6A4.5 4.5 0 0 1 12 2.5zm0 4.2a5.3 5.3 0 1 0 0 10.6 5.3 5.3 0 0 0 0-10.6z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="2.2" fill="currentColor"/>',
  },
  deepseek: {
    id: 'deepseek',
    label: 'DeepSeek',
    color: '#4d6bfe',
    svgInner:
      '<path d="M3.5 14.5C5.2 9 9.5 6 14.8 6c2.7 0 4.9 1.2 6.2 3.1-1.8-.3-3.2.5-3.9 1.8 1.5.5 2.7 1.6 3.2 3.1-2.1 2.6-5.2 4-8.8 4-3.7 0-6.5-1.3-8-3.5zm8.3-4.2a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6z" fill="currentColor"/>',
  },
  zhipu: {
    id: 'zhipu',
    label: 'Zhipu GLM',
    color: '#3b82f6',
    svgInner:
      '<path d="M4 5h16v3.2L10.4 16H20v3H4v-3.2L13.6 8H4V5z" fill="currentColor"/>',
  },
  qwen: {
    id: 'qwen',
    label: 'Qwen',
    color: '#6366f1',
    svgInner:
      '<path d="M12 3 20 7.6v8.8L12 21l-8-4.6V7.6L12 3zm0 3.4L7 9.3v5.4l5 2.9 5-2.9V9.3l-5-2.9z" fill="currentColor"/><path d="M14.5 14.5 19.5 19.5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
  },
  meta: {
    id: 'meta',
    label: 'Meta',
    color: '#0668e1',
    svgInner:
      '<path d="M3.5 14.8c0-3.7 2.2-7.3 4.8-7.3 1.7 0 2.9 1.3 3.7 3.2.8-1.9 2-3.2 3.7-3.2 2.6 0 4.8 3.6 4.8 7.3 0 2.1-1.2 3.2-2.8 3.2-1.9 0-3.2-1.6-5.7-5.6-2.5 4-3.8 5.6-5.7 5.6-1.6 0-2.8-1.1-2.8-3.2z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/>',
  },
  mistral: {
    id: 'mistral',
    label: 'Mistral',
    color: '#f97316',
    svgInner:
      '<rect x="3" y="4" width="4" height="4" fill="currentColor"/><rect x="17" y="4" width="4" height="4" fill="currentColor"/><rect x="3" y="9" width="8" height="4" fill="currentColor"/><rect x="13" y="9" width="8" height="4" fill="currentColor"/><rect x="3" y="14" width="4" height="6" fill="currentColor"/><rect x="10" y="14" width="4" height="6" fill="currentColor"/><rect x="17" y="14" width="4" height="6" fill="currentColor"/>',
  },
  xai: {
    id: 'xai',
    label: 'xAI',
    color: '#0f172a',
    svgInner:
      '<path d="M4 19 15.5 5H20L8.5 19H4zm2-14h4.2l9.8 14h-4.2L6 5z" fill="currentColor"/>',
  },
  generic: {
    id: 'generic',
    label: 'AI Model',
    color: '#64748b',
    svgInner:
      '<rect x="5" y="5" width="14" height="14" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="2.5" fill="currentColor"/>',
  },
};

export function detectProvider(modelName: string): ProviderMeta {
  const m = modelName.toLowerCase();
  if (m.includes('claude') || m.includes('anthropic') || m.includes('fable') || m.includes('sonnet') || m.includes('opus') || m.includes('haiku')) {
    return PROVIDERS.anthropic;
  }
  if (m.includes('gemini') || m.includes('gemma') || m.includes('google') || m.includes('palm')) {
    return PROVIDERS.google;
  }
  if (m.includes('gpt') || m.includes('openai') || m.includes('codex') || /^o[134](-|$)/.test(m) || m.includes('/o1') || m.includes('/o3') || m.includes('/o4')) {
    return PROVIDERS.openai;
  }
  if (m.includes('deepseek')) {
    return PROVIDERS.deepseek;
  }
  if (m.includes('glm') || m.includes('zhipu') || m.includes('chatglm')) {
    return PROVIDERS.zhipu;
  }
  if (m.includes('qwen') || m.includes('qwq')) {
    return PROVIDERS.qwen;
  }
  if (m.includes('llama') || m.includes('meta')) {
    return PROVIDERS.meta;
  }
  if (m.includes('mistral') || m.includes('codestral') || m.includes('devstral') || m.includes('mixtral')) {
    return PROVIDERS.mistral;
  }
  if (m.includes('grok') || m.includes('xai')) {
    return PROVIDERS.xai;
  }
  return PROVIDERS.generic;
}

export function providerSvgString(
  modelName: string,
  x: number,
  y: number,
  size: number,
  overrideColor?: string,
): string {
  const p = detectProvider(modelName);
  const color = overrideColor ?? p.color;
  return `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 24 24" color="${color}">${p.svgInner}</svg>`;
}
