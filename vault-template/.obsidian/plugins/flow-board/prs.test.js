const assert = require('node:assert/strict');
const test = require('node:test');
const Module = require('node:module');

const originalLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === 'obsidian') return { ItemView: class {}, Modal: class {}, Plugin: class {} };
  return originalLoad.call(this, request, parent, isMain);
};
const { extractPrs, splitPrs } = require('./main.js');
Module._load = originalLoad;

const gh = (repo, n) => `https://github.com/acme/${repo}/pull/${n}`;

test('reads target branch and state from every line format, →main first', () => {
  const card = [
    '---', 'pr: 见「关联 PR」', '---', '', '## 关联 PR',
    `- api-server · feat-open-x · [#576 feat: a](${gh('api-server', 576)}) · merged → dev`,
    `- web-app · feat-x · [#853](${gh('web-app', 853)}) · closed（和 dev 冲突，由 #854 取代）`,
    `- api-server · feat-x · [#578 → main](${gh('api-server', 578)}) · merged`,
    `- admin-console · feat-x · →main · [#568 open the panel](${gh('admin-console', 568)}) · open`,
    '', '## 背景', `- unrelated ${gh('other', 1)}`,
  ].join('\n');
  const prs = extractPrs(card);
  assert.deepEqual(prs.map(pr => [pr.number, pr.base, pr.state]), [
    ['578', 'main', 'merged'],
    ['568', 'main', 'open'],
    ['576', 'dev', 'merged'],
    ['853', '', 'closed'],
  ]);
  const { primary, rest } = splitPrs(prs);
  assert.deepEqual(primary.map(pr => pr.number), ['578', '568']);
  assert.deepEqual(rest.map(pr => pr.number), ['576', '853']);
});

test('without a →main PR nothing is folded', () => {
  const prs = extractPrs(`## 关联 PR\n- r · b · →dev · [#1](${gh('r', 1)}) · open\n`);
  assert.deepEqual(splitPrs(prs), { primary: prs, rest: [] });
});

test('frontmatter-only PR still shows', () => {
  const prs = extractPrs(`---\npr: ${gh('r', 9)}\n---\n# T\n`);
  assert.deepEqual(prs, [{ url: gh('r', 9), repo: 'r', number: '9', base: '', state: '' }]);
});
