const assert = require('node:assert/strict');
const test = require('node:test');
const Module = require('node:module');

const originalLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === 'obsidian') return { ItemView: class {}, Modal: class {}, Plugin: class {} };
  return originalLoad.call(this, request, parent, isMain);
};
const { prependLog, markWontdo, setRowPhrase } = require('./main.js');
Module._load = originalLoad;

const card = '---\ntype: exec\nstatus: review\npr:\n---\n\n# T\n\n## 现状\n<!-- note -->\n旧状态\n第二行\n\n## 待你决策\nQ\n\n## 执行记录\n<!-- log -->\n\n### 2026-10-01 · 旧段\n- old\n';

test('prepends a note above older log entries, after template comments', () => {
  const out = prependLog(card, '2026-11-01 · 备注（我）', '多行\n备注');
  assert.match(out, /## 执行记录\n<!-- log -->\n\n### 2026-11-01 · 备注（我）\n多行\n备注\n\n### 2026-10-01 · 旧段/);
});

test('adds a log section when the card has none', () => {
  assert.match(prependLog('# T\n', 'h', 'b'), /# T\n\n## 执行记录\n\n### h\nb\n$/);
});

test('marks wontdo: frontmatter, status snapshot, log, keeps decisions', () => {
  const { source, phrase } = markWontdo(card, { reason: '能力不够', restart: '客户提出', heading: '2026-11-01 · 评估后不做（我）' });
  assert.equal(phrase, '不做：能力不够');
  assert.match(source, /^---\ntype: exec\nstatus: done\nresolution: wontdo\npr:\n---/);
  assert.match(source, /## 现状\n<!-- note -->\n不做：能力不够\n重启条件：客户提出\n\n## 待你决策\nQ/);
  assert.match(source, /### 2026-11-01 · 评估后不做（我）\n- 评估后不做：能力不够\n- 重启条件：客户提出\n- 原现状：旧状态\n/);
  assert.doesNotMatch(source, /第二行/);
});

test('is idempotent on the resolution field', () => {
  const once = markWontdo(card.replace('status: review', 'status: resolution:wontdo\nresolution: wontdo'), { reason: 'r', heading: 'h' }).source;
  assert.equal(once.match(/^resolution:/gm).length, 1);
  assert.equal(once.match(/^status:/gm).length, 1);
});

test('rewrites the board phrase, keeps priority/❓/OKR, and enforces 120 chars', () => {
  const board = '## 👀 待我审\n\n- [ ] [p1] 💭 ❓[[x|标题]] · 旧短语 ｜OKR 1.2\n\n## ✅ Done（本周）\n\n';
  const out = setRowPhrase(board, 'x', '不做：r');
  assert.match(out, /- \[ \] \[p1\] 💭 ❓\[\[x\|标题\]\] · 不做：r ｜OKR 1.2\n/);
  assert.throws(() => setRowPhrase(board, 'x', '不做：' + 'a'.repeat(120)), /超过 120/);
  assert.throws(() => setRowPhrase(board, 'missing', 'p'), /找不到/);
});
