import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runPremortemSession } from '../src/core.mjs';

const plan = 'Run a pottery workshop';
async function sample(t, readme, extra = {}) {
  const repo = await mkdtemp(join(tmpdir(), 'loop-brief-'));
  t.after(() => rm(repo, { recursive: true, force: true }));
  await writeFile(join(repo, 'README.md'), readme);
  const result = await runPremortemSession({
    repo, plan, audience: 'neighbours', success: 'ten attendees', ...extra
  });
  assert.equal(result.status, 'complete');
  assert.equal(result.no_spend, true);
  return result;
}

function ranks(s) {
  return [s.failure_reasons.map(r => [r.id, r.likelihood, r.severity]),
    s.synthesis.most_likely_failure.id, s.synthesis.most_dangerous_failure.id];
}

test('reference URLs do not steer a non-software decision, but stay visible', async t => {
  const base = 'The studio has twelve seats.';
  const link = 'https://agoragentic.com/repo/receipt/paid/agent#test';
  const plain = await sample(t, base);
  for (const ref of [link, '[GitHub agent repo](' + link + ')', '<' + link + '>', 'www.github.com/agent/receipt',
    '[GitHub agent repo][1]\n\n[1]: ' + link, 'github.com/agent/receipt/paid',
    '[repo][link] [link]: github.com/repo', '[agent](github.com/receipt)']) {
    const cited = await sample(t, base + '\n\n' + ref);
    assert.deepEqual(ranks(cited), ranks(plain));
    assert.ok(cited.context.plan_text.includes(ref.replace(/\s+/g, " ")));
  }
  assert.deepEqual(ranks(await sample(t, base, { plan: plan + ' ' + link })), ranks(plain));
});

test('ordinary words and company names alone do not trigger software terms', async t => {
  const x = await sample(t, 'Agoragentic reports the latest pottery class across the city with clients.');
  assert.deepEqual(ranks(x), ranks(await sample(t, 'The studio has twelve seats.')));
});

test('a real decision constraint changes the ranking even beside a link', async t => {
  const a = await sample(t, 'Read https://example.org/');
  const b = await sample(t, 'Require paid wallet approval. Read https://example.org/');
  const c = await sample(t, 'Install the GitHub package and verify receipts.');
  assert.notDeepEqual(ranks(a), ranks(b));
  assert.equal(b.synthesis.most_dangerous_failure.id, 'trust-safety');
  assert.ok(c.failure_reasons.some(x => x.id === 'onboarding-friction'));
  assert.ok(c.failure_reasons.some(x => x.id === 'proof-gap'));
  assert.ok(c.failure_reasons.some(x => x.id === 'maintenance-drag'));
});
