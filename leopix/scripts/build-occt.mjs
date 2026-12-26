// Build LeoPix's OpenCascade WebAssembly (vendor/opencascade, see its README) from LeoPix's fork of
// OCCT (OCCT_FORK in scripts/occt-build-info.mjs), in two steps:
//   1. compile: put the fork's commit into the opencascade.js Docker image and compile OCCT and its
//      bindings there; kept as the local image leopix-occt:<commit>. About 5650 source files and 5350
//      bindings, so it runs only when that image does not exist yet (or with --recompile).
//   2. link the binding list in vendor/opencascade/build/custom_build.yml and put
//      leopix_occt.{js,wasm,d.ts} in vendor/opencascade/dist.
// The toolchain image is pinned by digest and the fork by commit, so neither can change unnoticed.
// Files are copied into the container rather than mounted (Docker Desktop may not share the repo).
//
//   npm run occt:build                   compile if needed, then link; then run npm run occt:source
//   npm run occt:build -- --compile-only step 1 only
//   OCCT_FORK_DIR=../OCCT                take the commit from a local clone (e.g. before pushing it)
//   OCCT_JOBS=8                          compile jobs
//   OCCT_MEMORY=2200m OCCT_LINK_MEMORY=6g   the most memory each step may use, so it is stopped
//                                        before other containers run out
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { OCCT, OCCT_FORK, OCCT_FORK_IMAGE, OCCT_IMAGE } from './occt-build-info.mjs';

const NAME = 'leopix-occt-build';
const COMPILE = 'leopix-occt-compile';
const root = fileURLToPath(new URL('..', import.meta.url));
const build = `${root}vendor/opencascade/build`;
const dist = `${root}vendor/opencascade/dist`;
const quiet = { stdio: 'ignore' };
const run = (cmd, args, opts = {}) => {
  const res = spawnSync(cmd, args, { stdio: 'inherit', ...opts });
  if (res.status !== 0) {
    console.error(`build-occt: ${cmd} ${args.slice(0, 2).join(' ')} failed (${res.status})`);
    spawnSync('docker', ['rm', '-f', NAME], quiet);
    process.exit(res.status ?? 1);
  }
};
const docker = (args, opts) => run('docker', args, opts);

const memory = process.env.OCCT_MEMORY || '2200m';
const linkMemory = process.env.OCCT_LINK_MEMORY || '6g';

/** Runs in the opencascade.js image: checks out the fork's commit, then compiles it. */
const COMPILE_SCRIPT = String.raw`
set -eu
cd /opencascade.js/deps/OCCT
if [ -f /in/fork.bundle ]; then git fetch -q /in/fork.bundle ${OCCT_FORK.branch}
else git fetch -q ${OCCT_FORK.repository} ${OCCT_FORK.commit}; fi
git merge-base --is-ancestor ${OCCT.commit} ${OCCT_FORK.commit}
rm -f src/FoundationClasses/TKernel/Standard/Standard_Version.hxx
git checkout -q -f --detach ${OCCT_FORK.commit}
cd /opencascade.js
# opencascade.js checks OCCT out at the commit pinned in its DEPS.json: pin the fork's.
python3 - <<'PY'
import json
deps = json.load(open('DEPS.json'))
deps['dependencies']['occt'].update(repository='${OCCT_FORK.repository}', commit='${OCCT_FORK.commit}')
json.dump(deps, open('DEPS.json', 'w'), indent=2)
PY
# The fork already holds the changes opencascade.js's own patch scripts make to OCCT, and is what
# gets edited from now on, so those scripts are skipped (they refuse files they do not recognise).
sed -i '/src\/patches\/patch_[a-z0-9_]*\.py/d' build-wasm.sh
if grep -q 'src/patches/patch_' build-wasm.sh; then echo "build-occt: could not switch off the patch scripts"; exit 1; fi
export OCJS_COMPILE_WORKERS="$JOBS" NX_DAEMON=false
npx nx run ocjs:apply-patches
# What is compiled must be the fork's commit: the generated version header is the only extra file.
CHANGED="$(git -C deps/OCCT status --porcelain)"
if [ "$(git -C deps/OCCT rev-parse HEAD)" != ${OCCT_FORK.commit} ]; then echo "build-occt: OCCT is not at the fork's commit"; exit 1; fi
if [ "$CHANGED" != "?? src/FoundationClasses/TKernel/Standard/Standard_Version.hxx" ]; then
  echo "build-occt: OCCT differs from the fork's commit:"; echo "$CHANGED"; exit 1
fi
npx nx run ocjs:compile --parallel=1
`;

function compileFork() {
  const jobs = Number(process.env.OCCT_JOBS) || 8;
  const forkDir = process.env.OCCT_FORK_DIR;
  console.log(`build-occt: compiling ${forkDir ?? OCCT_FORK.repository} at ${OCCT_FORK.commit} (${jobs} jobs, at most ${memory})`);
  spawnSync('docker', ['rm', '-f', COMPILE], quiet);
  // CMake takes its job count from nproc, which follows the CPU set.
  docker(['create', '--name', COMPILE, '--memory', memory, '--memory-swap', memory, '--cpuset-cpus', `0-${jobs - 1}`, '-e', `JOBS=${jobs}`, '--entrypoint', '/bin/bash', OCCT_IMAGE, '-c', COMPILE_SCRIPT], { stdio: ['ignore', 'ignore', 'inherit'] });
  if (forkDir) {
    const tmp = mkdtempSync(join(tmpdir(), 'leopix-occt-'));
    run('git', ['-C', forkDir, 'bundle', 'create', '-q', join(tmp, 'fork.bundle'), `${OCCT.commit}..refs/heads/${OCCT_FORK.branch}`]);
    docker(['cp', tmp, `${COMPILE}:/in`]);
    rmSync(tmp, { recursive: true, force: true });
  }
  docker(['start', '-a', COMPILE]); // a failed container is kept, to look at
  docker(['commit', '-c', 'ENTRYPOINT ["/opencascade.js/scripts/docker-entrypoint.sh"]', '-c', 'CMD []', '-c', `LABEL app.leopix.occt-fork=${OCCT_FORK.commit}`, COMPILE, OCCT_FORK_IMAGE]);
  docker(['rm', COMPILE], quiet);
}

const have = spawnSync('docker', ['image', 'inspect', OCCT_FORK_IMAGE], quiet).status === 0;
if (!have || process.argv.includes('--recompile')) compileFork();
if (process.argv.includes('--compile-only')) process.exit(0);

spawnSync('docker', ['rm', '-f', NAME], quiet);
// The final optimiser (wasm-opt on the whole kernel) needs about 4.5 GB, more than any compile: with
// 2.5 GB free in Docker it was killed. Give Docker Desktop 16 GB when other containers are running.
docker(['create', '--name', NAME, '--memory', linkMemory, '--memory-swap', linkMemory, '-w', '/src', OCCT_FORK_IMAGE, 'link', 'custom_build.yml'], { stdio: ['ignore', 'ignore', 'inherit'] });
docker(['cp', `${build}/.`, `${NAME}:/src`]);
docker(['start', '-a', NAME]);
mkdirSync(dist, { recursive: true });
for (const f of ['leopix_occt.js', 'leopix_occt.wasm', 'leopix_occt.d.ts']) {
  rmSync(`${dist}/${f}`, { force: true });
  docker(['cp', `${NAME}:/src/${f}`, `${dist}/${f}`]);
  chmodSync(`${dist}/${f}`, 0o644);
}
spawnSync('docker', ['rm', '-f', NAME], quiet);
console.log('build-occt: vendor/opencascade/dist updated; run node scripts/copy-sand3d-wasm.mjs, then npm run occt:source');
