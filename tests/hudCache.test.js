import test from 'node:test';
import assert from 'node:assert/strict';
import { createHudCache } from '../src/hudCache.js';

test('hudCache caches elements and skips redundant text, hidden, and style writes', () => {
  const writes = { text: 0, hidden: 0, style: 0, lookups: 0 };
  const fakeNode = {
    _text: '',
    _hidden: false,
    set textContent(v) { writes.text += 1; this._text = v; },
    get textContent() { return this._text; },
    set hidden(v) { writes.hidden += 1; this._hidden = v; },
    get hidden() { return this._hidden; },
    style: {
      values: new Map(),
      setProperty(prop, val) { writes.style += 1; this.values.set(prop, val); },
    },
  };
  const cache = createHudCache((id) => {
    writes.lookups += 1;
    return id === 'test' ? fakeNode : null;
  });

  assert.equal(cache.setText('test', 'MIST'), true);
  assert.equal(cache.setText('test', 'MIST'), false);
  assert.equal(cache.setText('test', 'STORM'), true);
  assert.equal(cache.setHidden('test', true), true);
  assert.equal(cache.setHidden('test', true), false);
  assert.equal(cache.setStyleProp('test', '--alpha', '0.5'), true);
  assert.equal(cache.setStyleProp('test', '--alpha', '0.5'), false);
  assert.equal(writes.lookups, 1);
  assert.equal(writes.text, 2);
  assert.equal(writes.hidden, 1);
  assert.equal(writes.style, 1);

  cache.clear();
  assert.equal(cache.setText('test', 'STORM'), true);
  assert.equal(writes.lookups, 2);
});
