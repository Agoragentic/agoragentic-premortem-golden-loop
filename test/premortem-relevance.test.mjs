import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runAudit, runPremortem, runPremortemSession, writeAuditArtifacts } from '../src/core.mjs';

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

test('repository readiness checks use the decision text and ignore reference-only changes', async t => {
  const repo = await mkdtemp(join(tmpdir(), 'loop-repo-'));
  t.after(() => rm(repo, { recursive: true, force: true }));
  async function inspect(text) {
    await writeFile(join(repo, 'README.md'), text);
    const result = await runPremortem({ repo });
    assert.equal(result.no_spend, true);
    return {
      summary: result.summary,
      checks: result.checks.map(c => [c.id, c.status]),
      risks: result.risks.map(r => [r.id, r.severity]),
    };
  }
  const base = 'The studio has twelve seats.';
  const reference = 'https://agoragentic.com/configuration/approval/receipt/health';
  const plain = await inspect(base);
  for (const link of [reference, '[Read the docs](' + reference + ')', 'www.agoragentic.com/approval/receipt']) {
    assert.deepEqual(await inspect(base + '\n\n' + link), plain);
  }
  const updated = await inspect(base + '\n' + reference + '\nRequire budget approval before booking.');
  assert.ok(plain.risks.some(([id]) => id === 'spend-boundary-missing'));
  assert.ok(updated.checks.some(([id, status]) => id === 'spend-boundary-present' && status === 'pass'));
  assert.deepEqual(updated.risks, plain.risks.filter(([id]) => id !== 'spend-boundary-missing'));
});

test('repeating an audit in a project subfolder does not count its own advice as evidence', async t => {
  const repo = await mkdtemp(join(tmpdir(), 'loop-repeat-'));
  t.after(() => rm(repo, { recursive: true, force: true }));
  await writeFile(join(repo, 'README.md'), 'The studio has twelve seats.');
  const out = join(repo, 'plans');
  const inspect = () => runAudit({ repo, plan, audience: 'neighbours', success: 'ten attendees', skipNetwork: true });
  const first = await inspect();
  await writeAuditArtifacts(out, first);
  const repeat = await inspect();
  const readiness = audit => audit.effective_audit.premortem;
  assert.deepEqual(readiness(repeat).summary, readiness(first).summary);
  assert.deepEqual(readiness(repeat).checks, readiness(first).checks);
  assert.deepEqual(ranks(repeat.premortem_session), ranks(first.premortem_session));
  assert.deepEqual(repeat.premortem_session.context.workspace_context, first.premortem_session.context.workspace_context);
  assert.ok(readiness(repeat).source_files_read.includes('plans/summary.md'));

  // A real note, even with a report filename, must still be included.
  await writeFile(join(out, 'summary.md'), '# Meeting notes\nRequire paid wallet approval before booking.');
  const revised = await inspect();
  assert.ok(readiness(revised).checks.some(c => c.id === 'spend-boundary-present'));
  assert.notDeepEqual(ranks(revised.premortem_session), ranks(first.premortem_session));
  assert.ok(revised.premortem_session.context.workspace_context.some(s => s.file === 'plans/summary.md'));
});
