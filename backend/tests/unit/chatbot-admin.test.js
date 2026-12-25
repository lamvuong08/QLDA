import { test } from 'node:test';
import assert from 'node:assert/strict';
import { manageChat } from '../../src/modules/faq/runtime.js';

function fixture() {
  let now = 0, calls = 0;
  const state = { effectiveEnabled: true, revision: 0 };
  const question = 'Làm sao để đặt lịch?';
  const warnings = [];
  const chat = manageChat({
    clock: () => now, logger: { error: text => warnings.push(text) },
    pool: { async getConnection() { throw new Error('private database message'); } },
    controls: { settings: async () => state }, llm: { model: 'test' },
    build: (_, inspect) => ({
      async ask({ message }) {
        calls++;
        inspect({ faqs: [{ cau_hoi: question }] });
        return { kind: 'answer', answer: message, faq_ids: [1], usage: { input: 5, output: 1 } };
      },
    }),
  });
  return { state, warnings, calls: () => calls, advance: ms => { now += ms; },
    ask: (message = question, history = []) => chat.ask({ message, history }) };
}

test('public FAQ cache expires, strips usage and never bypasses disabled state', async () => {
  const f = fixture();
  await f.ask();
  const cached = await f.ask();
  assert.equal(cached.source, 'cache');
  assert.equal(cached.usage, undefined);
  f.advance(60000);
  await f.ask();
  assert.equal(f.calls(), 2);
  f.state.effectiveEnabled = false;
  await assert.rejects(f.ask(), { code: 'CHATBOT_DISABLED' });
  assert.equal(f.calls(), 2);
});

test('private prompts and conversations never populate shared cache, logging errors stay private', async () => {
  const f = fixture();
  await f.ask(undefined, [{ role: 'user', text: 'private' }]);
  await f.ask();
  await f.ask('Khách riêng');
  await f.ask('Khách riêng');
  assert.equal(f.calls(), 4);
  assert.equal(f.warnings.length, 4);
  assert.doesNotMatch(JSON.stringify(f.warnings), /private|Khách/);
});
