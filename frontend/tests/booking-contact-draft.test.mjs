import test from 'node:test';
import assert from 'node:assert/strict';
import { clearContactDraft, contactDraftKey, readContactDraft, saveContactDraft } from '../src/features/booking/contactDraft.ts';

test('navigation draft preserves partial contact edits and whitelists only the three form fields', () => {
  const values = new Map();
  const storage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key) };
  const contact = { fullName: 'An', email: 'unfinished@', phone: '' };
  saveContactDraft(storage, { ...contact, password: 'secret', role: 'admin' });
  assert.deepEqual(JSON.parse(values.get(contactDraftKey)), contact);
  assert.deepEqual(readContactDraft(storage), contact);
  clearContactDraft(storage);
  assert.equal(readContactDraft(storage), null);
});

test('broken or unavailable contact drafts do not prevent opening confirmation', () => {
  for (const value of ['null', '{}', 'invalid json', '[]', '{"fullName":1,"email":"a@b.c","phone":"0912345678"}']) {
    assert.equal(readContactDraft({ getItem: () => value }), null);
  }
  assert.equal(readContactDraft({ getItem() { throw new Error('blocked'); } }), null);
  assert.throws(() => saveContactDraft({ setItem() { throw new Error('blocked'); } }, { fullName: '', email: '', phone: '' }), /blocked/);
  assert.throws(() => clearContactDraft({ removeItem() { throw new Error('blocked'); } }), /blocked/);
});
