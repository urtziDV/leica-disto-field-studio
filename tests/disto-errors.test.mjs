import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DISTO_ERROR_CODES,
  lookupDistoError,
  filterDistoErrors,
  extractErrorCodeFromState,
} from '../disto-errors.js';

test('all error entries have required non-empty fields', () => {
  assert.ok(DISTO_ERROR_CODES.length >= 15);
  for (const entry of DISTO_ERROR_CODES) {
    assert.ok(entry.code && /^\d{3}$/.test(entry.code));
    assert.ok(entry.category.trim().length > 0);
    assert.ok(entry.title.trim().length > 0);
    assert.ok(entry.cause.trim().length > 0);
    assert.ok(entry.solution.trim().length > 0);
  }
});

test('lookupDistoError resolves numbers and formatted strings', () => {
  assert.equal(lookupDistoError(255)?.code, '255');
  assert.equal(lookupDistoError('Err 256')?.code, '256');
  assert.equal(lookupDistoError('@E260')?.code, '260');
  assert.equal(lookupDistoError(999), null);
  assert.equal(lookupDistoError('sin codigo'), null);
});

test('filterDistoErrors supports accent-insensitive text and category filters', () => {
  const withAccent = filterDistoErrors('señal');
  const withoutAccent = filterDistoErrors('senal');
  assert.deepEqual(
    withAccent.map((e) => e.code),
    ['255', '256']
  );
  assert.deepEqual(
    withoutAccent.map((e) => e.code),
    ['255', '256']
  );

  const temps = filterDistoErrors('', 'Temperatura');
  assert.deepEqual(
    temps.map((e) => e.code),
    ['252', '253']
  );
});

test('extractErrorCodeFromState detects known Leica error strings', () => {
  assert.equal(extractErrorCodeFromState('@E255')?.code, '255');
  assert.equal(extractErrorCodeFromState('ERR 240')?.code, '240');
  assert.equal(extractErrorCodeFromState('Error: 260')?.code, '260');
  assert.equal(extractErrorCodeFromState('256')?.code, '256');
  assert.equal(extractErrorCodeFromState('OK'), null);
  assert.equal(extractErrorCodeFromState(''), null);
});
