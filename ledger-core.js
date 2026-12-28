/* DormLedger core — pure logic, no DOM. Money is integer cents everywhere. */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.DormLedgerCore = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const CATEGORIES = ['水电', '餐饮', '日用品', '网络', '出行', '娱乐', '学习', '其他'];

  function parseAmountToCents(input) {
    if (typeof input === 'number') input = String(input);
    if (typeof input !== 'string') return null;
    const s = input.trim().replace(/[¥￥,，\s]/g, '');
    if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
    const [yuan, frac = ''] = s.split('.');
    const cents = parseInt(yuan, 10) * 100 + parseInt((frac + '00').slice(0, 2), 10);
    if (!Number.isSafeInteger(cents) || cents <= 0 || cents > 100000000) return null;
    return cents;
  }
  function formatCents(cents) {
    const sign = cents < 0 ? '-' : '';
    const abs = Math.abs(Math.round(cents));
    return sign + '¥' + Math.floor(abs / 100) + '.' + String(abs % 100).padStart(2, '0');
  }
  /* Largest-remainder allocation: shares always sum exactly to totalCents. */
  function allocate(totalCents, weights) {
    const w = weights.map(x => Math.max(0, Number(x) || 0));
    const sumW = w.reduce((a, b) => a + b, 0);
    if (!w.length || sumW <= 0 || totalCents < 0) return w.map(() => 0);
    const raw = w.map(x => (totalCents * x) / sumW);
    const base = raw.map(Math.floor);
    let rest = totalCents - base.reduce((a, b) => a + b, 0);
    const order = raw.map((r, i) => [r - base[i], i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
    for (let k = 0; rest > 0; k = (k + 1) % order.length) { base[order[k][1]]++; rest--; }
    return base;
  }
  function validateMemberName(name, members) {
    const n = String(name || '').trim();
    if (!n) return '名字不能为空';
    if (n.length > 12) return '名字最多 12 个字';
    if (members.some(m => m.name === n)) return '「' + n + '」已经在名单里了';
    return null;
  }
  function validateExpense(e, members) {
    if (!e || !members.some(m => m.id === e.payerId)) return '请选择付款人';
    if (!Number.isInteger(e.cents) || e.cents <= 0) return '金额要大于 0，最多两位小数';
    if (!Array.isArray(e.participants) || !e.participants.length) return '至少选一位参与分摊的人';
    for (const p of e.participants) {
      if (!members.some(m => m.id === p.id)) return '参与人不在成员名单里';
      if (!(Number(p.weight) > 0) || Number(p.weight) > 99) return '份数要在 0.5–99 之间';
    }
    if (new Set(e.participants.map(p => p.id)).size !== e.participants.length) return '参与人不能重复';
    return null;
  }
  /* balances: paid - owed, in cents. Sum is always 0 for valid data. */
  function computeBalances(members, expenses) {
    const bal = {}; const paid = {}; const owed = {};
    members.forEach(m => { bal[m.id] = 0; paid[m.id] = 0; owed[m.id] = 0; });
    for (const e of expenses) {
      if (!(e.payerId in bal)) continue;
      const parts = e.participants.filter(p => p.id in bal);
      if (!parts.length) continue;
      const shares = allocate(e.cents, parts.map(p => p.weight));
      bal[e.payerId] += e.cents; paid[e.payerId] += e.cents;
      parts.forEach((p, i) => { bal[p.id] -= shares[i]; owed[p.id] += shares[i]; });
    }
    return { balances: bal, paid, owed };
  }
  /* Greedy settlement: at most (non-zero members - 1) transfers. */
  function settle(balances) {
    const debtors = [], creditors = [];
    Object.entries(balances).forEach(([id, v]) => {
      if (v < 0) debtors.push({ id, amt: -v });
      else if (v > 0) creditors.push({ id, amt: v });
    });
    debtors.sort((a, b) => b.amt - a.amt); creditors.sort((a, b) => b.amt - a.amt);
    const transfers = []; let i = 0, j = 0;
    while (i < debtors.length && j < creditors.length) {
      const pay = Math.min(debtors[i].amt, creditors[j].amt);
      if (pay > 0) transfers.push({ fromId: debtors[i].id, toId: creditors[j].id, cents: pay });
      debtors[i].amt -= pay; creditors[j].amt -= pay;
      if (debtors[i].amt === 0) i++;
      if (creditors[j].amt === 0) j++;
    }
    return transfers;
  }
  function stats(members, expenses, now) {
    const total = expenses.reduce((a, e) => a + e.cents, 0);
    const d = now || new Date(); const ym = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
    const monthTotal = expenses.filter(e => String(e.date || '').slice(0, 7) === ym)
      .reduce((a, e) => a + e.cents, 0);
    const byCategory = {};
    expenses.forEach(e => { byCategory[e.category] = (byCategory[e.category] || 0) + e.cents; });
    return { total, monthTotal, count: expenses.length,
      perCapita: members.length ? Math.round(total / members.length) : 0, byCategory };
  }
  function settlementText(members, expenses, transfers, title) {
    const name = id => (members.find(m => m.id === id) || {}).name || '?';
    const { balances } = computeBalances(members, expenses);
    const s = stats(members, expenses);
    const lines = ['【' + (title || '寝账清结算单') + '】',
      '共 ' + s.count + ' 笔 · 总支出 ' + formatCents(s.total) + ' · 人均约 ' + formatCents(s.perCapita), ''];
    members.forEach(m => {
      const b = balances[m.id];
      lines.push(m.name + '：' + (b > 0 ? '应收 ' + formatCents(b) : b < 0 ? '应付 ' + formatCents(-b) : '已结清'));
    });
    lines.push('', transfers.length ? '最少转账方案（' + transfers.length + ' 笔）：' : '大家都结清了，不用转账。');
    transfers.forEach((t, i) => lines.push((i + 1) + '. ' + name(t.fromId) + ' → ' + name(t.toId) + '  ' + formatCents(t.cents)));
    lines.push('', '（寝账清 DormLedger 本地生成，请自行核对后转账）');
    return lines.join('\n');
  }
  /* Duty rotation: deterministic by day index unless manually advanced. */
  function dutyForDay(members, tasks, dayIndex) {
    if (!members.length || !tasks.length) return [];
    return tasks.map((task, i) => ({ task, memberId: members[(dayIndex + i) % members.length].id }));
  }
  function sanitizeState(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const members = (Array.isArray(raw.members) ? raw.members : [])
      .filter(m => m && typeof m.id === 'string' && typeof m.name === 'string' && m.name.trim())
      .slice(0, 12).map(m => ({ id: m.id.slice(0, 40), name: m.name.trim().slice(0, 12) }));
    const ids = new Set(members.map(m => m.id));
    if (ids.size !== members.length || !members.length) return null;
    const expenses = (Array.isArray(raw.expenses) ? raw.expenses : [])
      .filter(e => e && ids.has(e.payerId) && Number.isInteger(e.cents) && e.cents > 0 &&
        Array.isArray(e.participants) && e.participants.length &&
        e.participants.every(p => ids.has(p.id) && Number(p.weight) > 0))
      .slice(0, 2000).map(e => ({
        id: String(e.id || Math.random().toString(36).slice(2)).slice(0, 40),
        payerId: e.payerId, cents: Math.min(e.cents, 100000000),
        category: CATEGORIES.includes(e.category) ? e.category : '其他',
        note: String(e.note || '').slice(0, 60),
        date: /^\d{4}-\d{2}-\d{2}$/.test(e.date || '') ? e.date : new Date().toISOString().slice(0, 10),
        recurring: !!e.recurring, participants: e.participants.map(p => ({ id: p.id, weight: Math.min(99, Number(p.weight)) }))
      }));
    const tasks = (Array.isArray(raw.dutyTasks) ? raw.dutyTasks : ['地面', '垃圾', '卫浴', '阳台'])
      .filter(t => typeof t === 'string' && t.trim()).slice(0, 8).map(t => t.trim().slice(0, 10));
    return { version: 1, members, expenses, dutyTasks: tasks.length ? tasks : ['地面'],
      dutyOffset: Number.isInteger(raw.dutyOffset) ? raw.dutyOffset : 0,
      dutyDone: (raw.dutyDone && typeof raw.dutyDone === 'object') ? Object.fromEntries(Object.entries(raw.dutyDone).slice(0, 500)) : {} };
  }
  /* Clone recurring bills into target month (YYYY-MM), skipping ones already
     present that month with same note+payer+amount. Returns new expenses. */
  function generateRecurring(expenses, targetYm, makeId) {
    const existing = new Set(expenses.filter(e => String(e.date).slice(0, 7) === targetYm)
      .map(e => e.note + '|' + e.payerId + '|' + e.cents));
    const seen = new Set(); const out = [];
    for (const e of expenses) {
      if (!e.recurring) continue;
      const key = e.note + '|' + e.payerId + '|' + e.cents;
      if (existing.has(key) || seen.has(key)) continue;
      seen.add(key);
      const day = Math.min(28, parseInt(String(e.date).slice(8, 10), 10) || 1);
      out.push({ ...e, id: makeId(), date: targetYm + '-' + String(day).padStart(2, '0'),
        participants: e.participants.map(x => ({ ...x })) });
    }
    return out;
  }
  return { CATEGORIES, generateRecurring, parseAmountToCents, formatCents, allocate, validateMemberName,
    validateExpense, computeBalances, settle, stats, settlementText, dutyForDay, sanitizeState };
});
