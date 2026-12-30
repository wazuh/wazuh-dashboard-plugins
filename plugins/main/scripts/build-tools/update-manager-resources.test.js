const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const script = path.resolve(__dirname, 'update-manager-resources');

describe('update-manager-resources', () => {
  let dir;

  // Runs the script with fake `git`, `node` and `sleep`. Only the given
  // references exist, and the first `networkErrors` checks fail to connect
  const run = (gitRef, { refs, networkErrors = 0, env = {} }) => {
    const fake = (name, body) =>
      fs.writeFileSync(path.join(dir, name), `#!/bin/bash\n${body}\n`, {
        mode: 0o755,
      });
    fake(
      'git',
      `[ "$1" = "rev-parse" ] && { echo fix/1-some-branch; exit; }
echo >> "${dir}/checks"
[ "$(wc -l < "${dir}/checks")" -le ${networkErrors} ] && exit 128
for ref in ${refs.join(' ')}; do
  [[ " $* " == *" refs/heads/$ref "* ]] && exit 0
done
exit 2`,
    );
    fake('node', '[ "$1" = "-p" ] && echo 5.1.0 || echo "download $2"');
    fake('sleep', '');
    return spawnSync('bash', [script], {
      encoding: 'utf8',
      env: {
        ...process.env,
        PATH: `${dir}:${process.env.PATH}`,
        GIT_REF: gitRef,
        GITHUB_BASE_REF: '',
        SKIP_DOWNLOAD_MANAGER_RESOURCES: '',
        ...env,
      },
    });
  };

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'build-tools-'));
  });

  afterEach(() => {
    fs.rmSync(dir, { recursive: true });
  });

  it.each([
    ['the requested reference', 'v5.1.0-rc1', ['v5.1.0-rc1', '5.1.0', 'main']],
    ['the branch of the version', 'v5.1.0-rc1', ['5.1.0', 'main'], '5.1.0'],
    ['main when the version has no branch yet', '5.1.0', ['main'], 'main'],
  ])('uses %s', (_case, gitRef, refs, expected = gitRef) => {
    const { status, stdout } = run(gitRef, { refs });
    expect(status).toBe(0);
    expect(stdout).toContain(`download --branch=${expected}\n`);
  });

  it('does not take a network error for a missing reference', () => {
    const { status, stdout } = run('v5.1.0', {
      refs: ['v5.1.0', 'main'],
      networkErrors: 2,
    });
    expect(status).toBe(0);
    expect(stdout).toContain('download --branch=v5.1.0\n');
  });

  it('fails without downloading when the repository stays unreachable', () => {
    const { status, stdout } = run('5.1.0', {
      refs: ['main'],
      networkErrors: 6,
    });
    expect(status).toBe(1);
    expect(stdout).not.toContain('download --branch');
  });

  it('can be skipped', () => {
    const { status, stdout } = run('5.1.0', {
      refs: ['main'],
      env: { SKIP_DOWNLOAD_MANAGER_RESOURCES: 'true' },
    });
    expect(status).toBe(0);
    expect(stdout).not.toContain('download --branch');
  });
});
