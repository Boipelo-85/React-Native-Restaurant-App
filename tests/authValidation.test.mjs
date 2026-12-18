import assert from 'node:assert/strict';
import test from 'node:test';
import { validateCompleteProfile } from '../src/utils/authValidation.ts';

test('complete profile validation rejects missing and invalid required fields', () => {
  const errors = validateCompleteProfile({
    name: 'A',
    surname: '',
    contact_number: '123',
    address: 'Short',
  });
  assert.ok(errors.name);
  assert.ok(errors.surname);
  assert.ok(errors.contact_number);
  assert.ok(errors.address);
});

test('complete profile validation accepts registration-valid profile details', () => {
  assert.deepEqual(validateCompleteProfile({
    name: 'Ada',
    surname: 'Lovelace',
    contact_number: '+27821234567',
    address: '12 Main Street, Cape Town',
  }), {
    name: undefined,
    surname: undefined,
    contact_number: undefined,
    address: undefined,
  });
});
