const assert = require('node:assert');
const C = require('../ledger-core.js');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };

// amount parsing
ok(C.parseAmountToCents('86.50') === 8650, 'parse 86.50');
ok(C.parseAmountToCents('¥1,234.5') === 123450, 'parse with symbol/comma');
ok(C.parseAmountToCents('0') === null, 'zero rejected');
ok(C.parseAmountToCents('1.234') === null, '3 decimals rejected');
ok(C.parseAmountToCents('abc') === null && C.parseAmountToCents('-5') === null, 'junk rejected');
ok(C.formatCents(-12345) === '-¥123.45', 'format negative');

// allocation conservation (incl. weighted + random fuzz)
ok(JSON.stringify(C.allocate(10000, [1, 1, 1])) === '[3334,3333,3333]', '100/3 tail');
ok(C.allocate(12000, [1, 1, 1, 0.5]).reduce((a, b) => a + b, 0) === 12000, 'weighted sum');
let seed = 42; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
for (let i = 0; i < 2000; i++) {
  const total = 1 + Math.floor(rnd() * 500000);
  const w = Array.from({ length: 1 + Math.floor(rnd() * 8) }, () => [0.5, 1, 1.5, 2, 3][Math.floor(rnd() * 5)]);
  const shares = C.allocate(total, w);
  assert.strictEqual(shares.reduce((a, b) => a + b, 0), total, 'fuzz conservation #' + i);
}
n++; // fuzz block counts as one suite item, 2000 cases inside

// balances + settlement zero-out, minimal transfers
const members = ['a', 'b', 'c', 'd'].map(id => ({ id, name: id.toUpperCase() }));
const all = members.map(m => ({ id: m.id, weight: 1 }));
const expenses = [
  { id: '1', payerId: 'a', cents: 3000, category: '日用品', note: '', date: '2026-12-28', participants: all },
  { id: '2', payerId: 'b', cents: 8650, category: '餐饮', note: '', date: '2026-12-28', participants: all },
  { id: '3', payerId: 'c', cents: 12000, category: '水电', note: '', date: '2026-12-28',
    participants: [{ id: 'a', weight: 1 }, { id: 'b', weight: 1 }, { id: 'c', weight: 1 }, { id: 'd', weight: 0.5 }] },
  { id: '4', payerId: 'd', cents: 4500, category: '网络', note: '', date: '2026-12-28', participants: all }];
const { balances } = C.computeBalances(members, expenses);
ok(Object.values(balances).reduce((x, y) => x + y, 0) === 0, 'balances sum to 0');
const transfers = C.settle(balances);
const after = { ...balances };
transfers.forEach(t => { after[t.fromId] += t.cents; after[t.toId] -= t.cents; });
ok(Object.values(after).every(v => v === 0), 'settlement zeroes everyone');
ok(transfers.length <= 3, 'at most n-1 transfers');
ok(C.settle({ a: 0, b: 0 }).length === 0, 'already settled -> no transfers');
ok(C.settle({ a: 500, b: -500 }).length === 1, 'pair settles in 1');

// validation
ok(C.validateMemberName('A', members) !== null, 'duplicate name rejected');
ok(C.validateMemberName('  ', members) !== null, 'blank name rejected');
ok(C.validateExpense({ payerId: 'a', cents: 100, participants: [] }, members) !== null, 'no participants rejected');
ok(C.validateExpense({ payerId: 'a', cents: 100, participants: [{ id: 'a', weight: 1 }] }, members) === null, 'valid expense');
ok(C.validateExpense({ payerId: 'zz', cents: 100, participants: [{ id: 'a', weight: 1 }] }, members) !== null, 'unknown payer rejected');

// stats + text + duty + sanitize
const s = C.stats(members, expenses, new Date('2026-12-28T12:00:00Z'));
ok(s.total === 28150 && s.count === 4 && s.byCategory['水电'] === 12000, 'stats totals');
const txt = C.settlementText(members, expenses, transfers);
ok(txt.includes('最少转账方案') && txt.includes('¥'), 'settlement text');
ok(C.dutyForDay(members, ['地面', '垃圾'], 0).length === 2, 'duty assignment');
ok(C.dutyForDay(members, ['地面'], 1)[0].memberId === 'b', 'duty rotates');
ok(C.sanitizeState(null) === null && C.sanitizeState({ members: [] }) === null, 'sanitize rejects junk');
const clean = C.sanitizeState({ members, expenses: [...expenses,
  { payerId: 'ghost', cents: 100, participants: [{ id: 'a', weight: 1 }] },
  { payerId: 'a', cents: -5, participants: [{ id: 'a', weight: 1 }] }] });
ok(clean.expenses.length === 4, 'sanitize drops invalid expenses');
const xss = C.sanitizeState({ members: [{ id: 'x', name: '<script>1</script>' }], expenses: [] });
ok(xss.members[0].name.length <= 12, 'name length capped (UI also escapes)');

const rec = C.generateRecurring([
  { id:'r1', payerId:'a', cents:4500, category:'网络', note:'宽带', date:'2026-11-31', recurring:true, participants:all },
  { id:'r2', payerId:'b', cents:1000, category:'其他', note:'一次', date:'2026-11-05', participants:all }], '2026-12', ()=>'new1');
ok(rec.length===1 && rec[0].date==='2026-12-28' && rec[0].id==='new1', 'recurring clone clamps day, skips non-recurring');
ok(C.generateRecurring([...expenses, {id:'r3',payerId:'d',cents:4500,category:'网络',note:'',date:'2026-11-01',recurring:true,participants:all}], '2026-12', ()=>'x').length===0, 'recurring dedup vs existing month');
console.log('ledger-core tests: ' + n + ' passed (incl. 2000-case allocation fuzz)');
