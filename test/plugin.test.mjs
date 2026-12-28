import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Claude Code plugin packaging.
 *
 * The plugin lives in plugin/. Users install it from Anthropic's plugin
 * directory with `/plugin install dep-steward`. The repo root is also its own
 * single-plugin marketplace pointing there, so it installs with:
 *   /plugin marketplace add raphaelcm/dep-steward
 *   /plugin install dep-steward@dep-steward
 *
 * Anthropic's plugin directory reads the same plugin/ folder. It scans and
 * ships everything in that folder, which is why the website, tests, and docs
 * live outside it.
 *
 * Every assertion here fails an install for every user, silently, at a moment
 * nothing else is watching: a manifest that does not parse, a marketplace entry
 * naming a plugin that is not this one, or a skill with no description (which
 * loads but never surfaces). `claude plugin validate` catches these locally but
 * needs the CLI, so the same invariants are pinned here where CI already runs.
 */

const REPO = dirname(dirname(fileURLToPath(import.meta.url)));
const PLUGIN = join(REPO, 'plugin');
const readJSON = (...p) => JSON.parse(readFileSync(join(REPO, ...p), 'utf8'));

test('plugin.json is valid and identifies the plugin', () => {
  const m = readJSON('plugin', '.claude-plugin', 'plugin.json');

  assert.equal(m.name, 'dep-steward', 'name is the skill namespace: /dep-steward:<skill>');
  assert.match(m.name, /^[a-z0-9-]+$/, 'name must be kebab-case with no spaces');
  assert.ok(m.description?.length > 20, 'description is what users read when browsing plugins');

  // An explicit version, not SHA versioning: this repo already tags every
  // release, so the bump is part of a ritual that exists. Users only receive a
  // plugin update when this field moves, so it must move with the tag.
  assert.match(m.version, /^\d+\.\d+\.\d+$/, 'version must be semver, bumped with the release tag');
});

test('marketplace.json lists this repo as its own plugin', () => {
  const mk = readJSON('.claude-plugin', 'marketplace.json');
  const plugin = readJSON('plugin', '.claude-plugin', 'plugin.json');

  assert.equal(mk.name, 'dep-steward', 'marketplace name — users type @dep-steward when installing');
  assert.ok(mk.owner?.name, 'owner is a required marketplace field');
  assert.ok(Array.isArray(mk.plugins) && mk.plugins.length === 1, 'exactly one plugin: dep-steward');

  const [entry] = mk.plugins;
  assert.equal(entry.name, plugin.name, 'entry name must match plugin.json, or the install resolves nothing');
  assert.equal(entry.source, './plugin', 'the plugin is the plugin/ folder, the same path the directory submission reads');
  assert.ok(entry.description?.length > 20, 'description shows in the plugin browser');
});

test('every skill has frontmatter with a description', () => {
  const skillsDir = join(PLUGIN, 'skills');
  const skills = readdirSync(skillsDir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name);

  assert.deepEqual(skills.sort(), ['install', 'summary', 'uninstall'], 'the three skills the README documents');

  for (const skill of skills) {
    const path = join(skillsDir, skill, 'SKILL.md');
    assert.ok(existsSync(path), `skills/${skill}/ must contain SKILL.md — the directory name is the skill name`);

    const body = readFileSync(path, 'utf8');
    assert.ok(body.startsWith('---\n'), `skills/${skill}/SKILL.md must open with YAML frontmatter`);

    const frontmatter = body.slice(4, body.indexOf('\n---', 4));
    assert.match(
      frontmatter,
      /^description: \S.*/m,
      `skills/${skill}/SKILL.md needs a description — without one the skill loads but never surfaces`,
    );
  }
});

test('the README points at the summary skill where it actually lives', () => {
  // The summary command moved from templates/ into skills/summary/SKILL.md when
  // this became a plugin. The README offers a raw-URL curl as the no-plugin
  // fallback, so a stale path there 404s for anyone who takes that route.
  const readme = readFileSync(join(REPO, 'README.md'), 'utf8');
  const rawPaths = [...readme.matchAll(/raw\.githubusercontent\.com\/raphaelcm\/dep-steward\/main\/(\S+?)(?=[\s"'\\)]|$)/g)]
    .map((m) => m[1]);

  assert.ok(rawPaths.length > 0, 'the README cites raw file URLs; this test guards them');
  for (const p of rawPaths) {
    assert.ok(existsSync(join(REPO, p)), `README links raw .../main/${p}, which does not exist in the repo`);
  }
});

test('the plugin folder holds only what the plugin runs', () => {
  // Anthropic's directory scans and ships every file under plugin/. The
  // homepage once sat inside the plugin and held the listing in review, because
  // its inlined fonts and images could not be inspected. The pipeline's code
  // lives in actions/ and .github/workflows/, which GitHub runs at a pinned
  // commit; the plugin only installs the files that call it.
  const entries = readdirSync(PLUGIN).sort();
  assert.deepEqual(entries, ['.claude-plugin', 'skills', 'templates'],
    'only the manifest, skills, and caller templates belong in plugin/');
  assert.deepEqual(readdirSync(join(PLUGIN, 'templates')).sort(),
    ['dependabot-automerge.yml', 'dependabot-review.yml', 'dependabot.yml']);
});

test('the skills leave every GitHub setting and secret to the user', () => {
  // Anthropic's directory refused v0.18.2, and upheld that on appeal
  // (CASE-7D687A9C), because the install skill had Claude change repository
  // settings, store tokens, and copy CI secrets into the Dependabot store.
  // The skills now only write and delete files in the working tree (summary
  // only lists PRs); the user does the GitHub side from the README. The seal template, which moves
  // secrets, lives outside plugin/ for the same reason.
  for (const skill of readdirSync(join(PLUGIN, 'skills'))) {
    const body = readFileSync(join(PLUGIN, 'skills', skill, 'SKILL.md'), 'utf8');
    assert.doesNotMatch(body, /\bgh (api|secret|label|auth|workflow|run|repo)\b|\bgh pr (merge|edit|close|create)\b/, `skills/${skill}/SKILL.md runs a GitHub command that changes or reads settings`);
    assert.doesNotMatch(body, /_TOKEN\b|secret set|secret delete|allow_auto_merge|setup-token/, `skills/${skill}/SKILL.md handles a credential or a repo setting`);
    assert.doesNotMatch(body, /dependabot-seal/, `skills/${skill}/SKILL.md installs or runs the seal`);
  }
});

test('skills never download and run code', () => {
  // A skill that pipes a remote script into a shell runs whatever is on main
  // today, not the version that was reviewed and installed.
  for (const skill of readdirSync(join(PLUGIN, 'skills'))) {
    const body = readFileSync(join(PLUGIN, 'skills', skill, 'SKILL.md'), 'utf8');
    assert.doesNotMatch(body, /curl|wget|raw\.githubusercontent|\| *(ba|z)?sh\b/,`skills/${skill}/SKILL.md downloads code`);
  }
  const install = readFileSync(join(PLUGIN, 'skills', 'install', 'SKILL.md'), 'utf8');
  for (const t of ['dependabot-review.yml', 'dependabot-automerge.yml', 'dependabot.yml']) {
    assert.ok(install.includes(t), `the install skill writes templates/${t}`);
  }
});
