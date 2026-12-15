import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { runPremortem } from '../src/core.mjs';

async function inspect(t, files) {
  const repo = await fs.mkdtemp(path.join(os.tmpdir(), 'golden-assignments-'));
  t.after(() => fs.rm(repo, { recursive: true, force: true }));
  for (const [name, body] of Object.entries(files)) await fs.writeFile(path.join(repo, name), body);
  const report = await runPremortem({ repo });
  return report.risks.find(({ id }) => id === 'secret-hygiene-failed');
}

test('runtime inputs and destructured names are not literal secrets', async (t) => {
  const risk = await inspect(t, {
    'service.cjs': [
      'const token = crypto.randomBytes(24);',
      'const token = checkGithubToken(input);',
      'const token = nativeAccounts?.linked();',
      'session({ token: server.token, secret: a.clientSecret });',
      'function setup({ token:requestedToken, peer }) {}',
      'const { privateKey: signingKeyAliases } = pair;',
      'const token = requestedToken || randomBytes(32);',
      'const token = ++generation;',
      'return { token: generatedValue };',
      'send({ secret: runtimeSecret });',
      'const token = SOME_CONSTANT;',
      'const token = SOME_LONG_CONSTANT;',
      'send({ "api_key": generatedValue });',
      (function endpoints() {
        const PUBLIC_OAUTH_URL = "https://issuer.invalid/oauth";
        return { token: PUBLIC_OAUTH_URL };
      }).toString(),
      '// ' + ['amk', 'your_api_key_here'].join('_')
    ].join('\n')
  });
  assert.equal(risk, undefined);
});

test('literal assignments stay visible in source, fixtures, config and mixed lines without leaking values', async (t) => {
  const value = 'synthetic' + 'OnlyForThisRun';
  const risk = await inspect(t, {
    'app.js': [
      'call({token: config.token, secret: "' + value + '"});',
      'const token = ' + JSON.stringify('config.token.primary') + ';',
      'const token = "' + value + '"; // placeholder example'
    ].join('\n'),
    'worker.test.cjs': 'const password = "' + value + '";',
    '.env': 'TOKEN=config.token.primary\nPASSWORD=' + value,
    'settings.json': JSON.stringify({ api_key: value }),
    'install.sh': 'TOKEN=' + value
  });
  assert.equal(risk?.severity, 'blocker');
  assert.deepEqual(risk.evidence.map(x => x.split(' ')[0]).sort(), [
    '.env:1', '.env:2', 'app.js:1', 'app.js:2', 'app.js:3',
    'install.sh:1', 'settings.json:1', 'worker.test.cjs:1'
  ]);
  assert.ok(!JSON.stringify(risk).includes(value));
});

test('an explicit sample does not mask a provider-shaped value on the same line', async (t) => {
  const sample = ['amk', 'your_api_key_here'].join('_');
  const signal = ['amk', 'syntheticOnlyForThisRun'].join('_');
  const risk = await inspect(t, { 'notes.md': sample + ' ' + signal });
  assert.equal(risk?.severity, 'blocker');
  assert.equal(risk.evidence.length, 1);
  assert.ok(!JSON.stringify(risk).includes(signal));
});

test('runtime entropy in a Node installer is distinct from a shell variable value', async (t) => {
  const body = 'write(JSON.stringify({token:crypto.randomBytes(32).toString("hex")}));';
  const risk = await inspect(t, { 'setup.sh': body + '\nTOKEN=' + 'syntheticOnlyForThisRun' });
  assert.deepEqual(risk.evidence.map(x => x.split(' ')[0]), ['setup.sh:2']);
});
