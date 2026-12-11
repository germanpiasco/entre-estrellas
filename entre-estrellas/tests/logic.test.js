import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizePhone, rouletteCounts } from '../src/logic.js';
test('mobile formats normalize to same id',()=>{
  for (const p of ['2615550123','0261 15 5550123','+54 9 261 555 0123']) assert.equal(normalizePhone(p),'+5492615550123');
});
test('roulette has one slot per eligible employee',()=>{
  assert.deepEqual(rouletteCounts(50,30), {awards:30,blanks:20,excess:0});
  assert.deepEqual(rouletteCounts(20,30), {awards:20,blanks:0,excess:10});
});
