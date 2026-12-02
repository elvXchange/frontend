import assert from 'node:assert/strict';
import test from 'node:test';
import { registrationValue as edit } from '../src/features/users/registration-value';

test('both mobile fields accept local digits and normalize formatted pastes', () => {
  for (const key of ['phone', 'alternate_phone']) {
    assert.equal(edit(key, '+91 98765-43210'), '9876543210');
    for (const invalid of ['1234567890', '98765432101', '98a']) {
      assert.equal(edit(key, invalid, '98'), '98');
    }
    assert.equal(edit(key, '', '98'), '');
  }
});

test('PIN and identity fields enforce their own formats and support edits', () => {
  assert.equal(edit('pin_code', '001234'), '001234');
  assert.equal(edit('pin_code', '0012345', '001234'), '001234');
  assert.equal(edit('pan', 'abcde1234f'), 'ABCDE1234F');
  assert.equal(edit('pan', 'ABC1', 'ABC'), 'ABC');
  assert.equal(edit('pan', 'ABDE1234F', 'ABCDE1234F'), 'ABDE1234F');
  assert.equal(edit('pan', 'ABXDE1234F', 'ABDE1234F'), 'ABXDE1234F');
  assert.equal(edit('gst', '27abcde1234f1z5'), '27ABCDE1234F1Z5');
  assert.equal(edit('gst', '27ABCDE1234F1X', '27ABCDE1234F1'), '27ABCDE1234F1');
});

test('text fields preserve legitimate names, addresses, emails and passwords', () => {
  assert.equal(edit('name', 'आर्या D’Souza'), 'आर्या D’Souza');
  assert.equal(edit('state', 'Delhi2', 'Delhi'), 'Delhi');
  assert.equal(edit('city', 'Sector 62'), 'Sector 62');
  assert.equal(edit('username', 'abc!', 'abc'), 'abc');
  assert.equal(edit('email', 'a+b@'), 'a+b@');
  assert.equal(edit('email', 'a+b@@', 'a+b@'), 'a+b@');
  for (const key of ['address', 'password'])
    assert.equal(edit(key, ' #9! '), ' #9! ');
});
