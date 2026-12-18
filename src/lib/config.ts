import { readFileSync } from 'node:fs';
import type { DeckConfig } from '../types.js';
import { PROVIDER_NAMES } from './providers/index.js';

const DEFAULT_LAYOUT = {
  pageSize: 'letter' as const,
  columns: 3,
  rows: 5,
  marginIn: 0.4,
  gutterIn: 0.15,
  flipAxis: 'long-edge' as const,
};

export function loadConfig(path: string): DeckConfig {
  const raw = JSON.parse(readFileSync(path, 'utf-8'));

  if (!raw.deck) throw new Error(`${path}: missing "deck" section`);
  const { name, count, decades, prompt, provider } = raw.deck;
  if (!name) throw new Error('deck.name is required');
  if (!count || count < 1) throw new Error('deck.count must be a positive integer');
  if (!decades?.start || !decades?.end) throw new Error('deck.decades.start/end are required');
  if (decades.start > decades.end) throw new Error('deck.decades.start must be <= decades.end');
  const resolvedProvider = provider ?? 'youtube-music';
  if (!PROVIDER_NAMES.includes(resolvedProvider)) {
    throw new Error(`deck.provider must be one of: ${PROVIDER_NAMES.join(', ')}`);
  }

  const layout = { ...DEFAULT_LAYOUT, ...(raw.layout ?? {}) };
  if (layout.pageSize !== 'letter' && layout.pageSize !== 'a4') {
    throw new Error('layout.pageSize must be "letter" or "a4"');
  }
  if (layout.flipAxis !== 'long-edge' && layout.flipAxis !== 'short-edge') {
    throw new Error('layout.flipAxis must be "long-edge" or "short-edge"');
  }
  if (layout.columns < 1 || layout.rows < 1) {
    throw new Error('layout.columns and layout.rows must be positive integers');
  }

  let redirect;
  if (raw.redirect) {
    if (!raw.redirect.baseUrl) throw new Error('redirect.baseUrl is required when "redirect" is set');
    redirect = { baseUrl: raw.redirect.baseUrl };
  }

  return {
    deck: { name, count, decades, prompt: prompt ?? '', provider: resolvedProvider },
    layout,
    redirect,
  };
}
