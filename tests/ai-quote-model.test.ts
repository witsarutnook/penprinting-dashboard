import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { QUOTE_MODEL } from '@/lib/ai-quote/model';

// The quote engine's model is named in one module. The customer chat (LINE +
// Messenger) and the staff assistant in the dashboard both read it from there,
// so the two can never drift apart again.
describe('quote engine model — named in one place', () => {
  it('is Claude Sonnet 5.6 (a change goes through eval/pp-customer before this line moves)', () => {
    expect(QUOTE_MODEL).toBe('claude-sonnet-5-6');
  });

  it.each([
    ['the customer chat', 'lib/ai-quote/customer-deps.ts'],
    ['the staff assistant', 'app/api/ai-quote/route.ts'],
  ])('%s takes the model from lib/ai-quote/model.ts and names no chat model of its own', (_who, file) => {
    const src = readFileSync(file, 'utf8');
    expect(src).toMatch(/import \{[^}]*\bQUOTE_MODEL\b[^}]*\} from ['"](?:\.\/model|@\/lib\/ai-quote\/model)['"]/);
    // A quoted model id in the file would be a second place to keep in step.
    expect(src).not.toMatch(/['"]claude-(?:sonnet|opus|fable)-\d/);
  });
});
