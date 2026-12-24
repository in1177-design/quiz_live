// isLiveSite decides by host name: the two live hosts hide three side-nav rows; test site and localhost show them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { isLiveSite } from '../src/ui/shellZones.js';

test('isLiveSite: live hosts true, test site and localhost false', () => {
  assert.equal(isLiveSite('quiz-live-9f18c.web.app'), true);
  assert.equal(isLiveSite('quiz.inithings.net'), true);
  assert.equal(isLiveSite('ini-test.web.app'), false);
  assert.equal(isLiveSite('localhost'), false);
});
