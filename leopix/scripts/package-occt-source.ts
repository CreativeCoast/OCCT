/**
 * Publish the complete corresponding source of the shipped OpenCascade build (vendor/opencascade/dist,
 * GNU LGPL 2.1 with the Open CASCADE exception) in LeoPix's public fork of OCCT (APP-1149), so
 * LeoPix can link it and honour its written offer (scripts/occt-build-info.mjs). The fork's branch
 * already holds OCCT with LeoPix's changes; this adds everything else the build is made from:
 *
 *   leopix/README.md, SOURCE.json   what this is, how to rebuild and replace the library
 *   leopix/opencascade.js/          the opencascade.js toolchain as it is in the image the kernel was
 *                                   compiled in, plus its Dockerfile and licences from GitHub
 *   leopix/vendor, scripts, …       LeoPix's build config, C++ wrappers, build scripts, licences and
 *                                   the macOS entitlements needed to re-sign the app
 *   leopix/generated/               the one source file the build generates (Standard_Version.hxx)
 *
 * and tags it leopix-occt-<build id>, the address users are given.
 *
 *   npm run occt:source -- --fork ../OCCT   commit and tag in a local clone of the fork, and point
 *                                           vendor/opencascade/SOURCE.json and README.md at the tag
 *
 *   npm run occt:source -- --upload         then, once the tag is pushed: copy the archive of the tag
 *                                           to the public R2 bucket (assets.leopix.app/source/occt/<id>/)
 *   npm run occt:source -- --check          compare the shipped files, the tag on GitHub and the
 *                                           mirror with SOURCE.json; fails when one is missing or differs
 *
 * The archive is packed from the tag itself, so the mirror cannot hold anything else. It never pushes
 * to GitHub: it prints the command. Publish both before the build ships, keep the fork public, and
 * never move or delete a tag or archive of a build that shipped. Needs Docker, the image npm run
 * occt:build made, and network access; --upload needs R2_ACCOUNT_ID, R2_PUBLIC_ASSETS_ACCESS_KEY_ID
 * and R2_PUBLIC_ASSETS_SECRET_ACCESS_KEY in .env.local (or ENV_LOCAL=<file>).
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  EMSCRIPTEN,
  MIRROR_BUCKET,
  OCCT,
  OCCT_FORK,
  OCCT_FORK_IMAGE,
  OCCT_IMAGE,
  OPENCASCADE_JS,
  REPLICAD_OPENCASCADEJS,
  mirrorFileName,
  mirrorKeyPrefix,
  mirrorUrl,
  sourceTag,
  sourceUrl,
  sourceZipUrl,
  writtenOffer,
} from './occt-build-info.mjs';
import { loadEnvLocal, r2Bucket } from './rocketbox/r2';

const root = fileURLToPath(new URL('..', import.meta.url));
const NAME = 'leopix-occt-source';
const VERSION_HEADER = 'src/FoundationClasses/TKernel/Standard/Standard_Version.hxx';
const sha256 = (b: Uint8Array) => createHash('sha256').update(b).digest('hex');
/** The part of vendor/opencascade/README.md this script writes. */
const SOURCE_BLOCK = /<!-- occt-source:start[\s\S]*?<!-- occt-source:end -->/;

/** Files of the LeoPix repo that go into the fork's leopix/ (paths relative to the repo). */
const LEOPIX_FILES = [
  'vendor/opencascade/README.md',
  'vendor/opencascade/SOURCE.json',
  'vendor/opencascade/LICENSE',
  'vendor/opencascade/OCCT_LGPL_EXCEPTION.txt',
  'vendor/opencascade/LICENSE-emscripten.txt',
  'vendor/opencascade/build',
  'scripts/occt-build-info.mjs',
  'scripts/occt-build-info.d.mts',
  'scripts/build-occt.mjs',
  'scripts/copy-sand3d-wasm.mjs',
  'scripts/package-occt-source.ts',
  'src-tauri/Entitlements.plist',
  'src-tauri/resources/cad/README.txt',
];

/** opencascade.js files that are in its repository but not in the image. */
const OCJS_REPO_FILES = ['Dockerfile', 'LICENSE', 'LICENSE.OCCT-Exception'];

function run(cmd: string, args: string[], quiet = false): string {
  const res = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', quiet ? 'pipe' : 'inherit'] });
  if (res.status !== 0) throw new Error(`${cmd} ${args.slice(0, 4).join(' ')} failed (${res.status}): ${res.stderr ?? res.error ?? ''}`);
  return res.stdout;
}

/** Runs inside the image the kernel was compiled in: gathers the toolchain in /out. */
const GATHER = String.raw`
set -eu
mkdir -p /out/opencascade.js/build-records /out/generated
cd /opencascade.js
[ "$(git -c safe.directory='*' -C deps/OCCT rev-parse HEAD)" = ${OCCT_FORK.commit} ]
tar --exclude=./node_modules --exclude=./.venv --exclude=./deps --exclude=./build --exclude=./.nx --exclude='__pycache__' -cf - . | tar -C /out/opencascade.js -xf -
cp build/build-flags.json build/patches-applied.json build/bindings-manifest.json /out/opencascade.js/build-records/
cp deps/OCCT/${VERSION_HEADER} /out/generated/
python3 - <<'PY'
import json
path = '/out/opencascade.js/DEPS.json'
deps = json.load(open(path))
assert deps['dependencies']['occt']['commit'] == '${OCCT_FORK.commit}', 'the image was compiled from another commit'
deps['dependencies']['occt']['repository'] = '${OCCT_FORK.repository}'
json.dump(deps, open(path, 'w'), indent=2)
PY
`;

function forkReadme(id: string, wasmSha256: string): string {
  return `# The OpenCascade build in LeoPix

This repository is the complete corresponding source of the OpenCascade library LeoPix ships as
\`leopix_occt.wasm\` and \`leopix_occt.js\`. The tag [\`${sourceTag(id)}\`](${sourceUrl(id)}) is the
source of build \`${id}\` (sha256 of the wasm: \`${wasmSha256}\`); [download it as one file](${sourceZipUrl(id)}),
or the same files [from LeoPix](${mirrorUrl(id)}).
Every shipped build has its own tag.

The library is Open CASCADE Technology (OCCT) ${OCCT.version}, **modified**, compiled to WebAssembly with
opencascade.js ${OPENCASCADE_JS.version} and Emscripten ${EMSCRIPTEN.version}, with C++ wrappers from replicad's
replicad-opencascadejs ${REPLICAD_OPENCASCADEJS.version} and LeoPix. It is licensed under the GNU Lesser General Public
License 2.1 with the Open CASCADE exception (\`../LICENSE_LGPL_21.txt\`, \`../OCCT_LGPL_EXCEPTION.txt\`),
without any warranty.

| Where | What |
| --- | --- |
| everything outside \`leopix/\` | OCCT as compiled: ${OCCT.repository}, tag \`${OCCT.tag}\`, plus the changes in branch \`${OCCT_FORK.branch}\` up to commit \`${OCCT_FORK.commit}\`, one commit per change ([all of them](${OCCT_FORK.repository}/compare/${OCCT.commit}...${OCCT_FORK.commit})). Every changed file says so at its top |
| \`generated/\` | the one source file the build generates, \`${VERSION_HEADER}\` |
| \`opencascade.js/\` | the toolchain and binding generator (${OPENCASCADE_JS.repository}, commit \`${OPENCASCADE_JS.commit}\`, LGPL-2.1) as used; its OCCT patch scripts are switched off because the changes are already here. \`build-records/\` are the build's flags and manifests |
| \`vendor/opencascade/build/\` | the build config (\`custom_build.yml\`) and the C++ wrappers (\`wrappers/\`: replicad's, from ${REPLICAD_OPENCASCADEJS.repository} commit \`${REPLICAD_OPENCASCADEJS.commit}\`, and LeoPix's \`leopix-cad-io.cpp\`) |
| \`scripts/\` | the build scripts |

## Rebuilding

With Docker and Node.js, from this folder:

\`\`\`bash
node scripts/build-occt.mjs
\`\`\`

It compiles this repository in the opencascade.js image, pinned by digest (\`${OCCT_IMAGE}\`), and puts the
library in \`vendor/opencascade/dist/\`. To build your own changes, commit them to the branch
\`${OCCT_FORK.branch}\` of your clone, put your commit in \`OCCT_FORK\` in \`scripts/occt-build-info.mjs\`, and run
\`OCCT_FORK_DIR=<your clone> node scripts/build-occt.mjs\`. Keep the classes listed in
\`custom_build.yml\`: LeoPix uses them.

## Using your build in LeoPix

Replace \`leopix_occt.wasm\` and \`leopix_occt.js\`: \`vendor/opencascade/README.md\` says how for the web
editor, Windows, Linux and macOS.

## Written offer

${writtenOffer(id)}
`;
}

/** Point the source block of vendor/opencascade/README.md (shipped as cad/build/README.md) at this build. */
function updateVendorReadme(id: string) {
  const path = join(root, 'vendor/opencascade/README.md');
  const text = readFileSync(path, 'utf8');
  const block = [
    '<!-- occt-source:start (written by npm run occt:source) -->',
    `Source of this build (\`${id}\`): <${sourceUrl(id)}>`,
    `(as one file: <${sourceZipUrl(id)}>, or the same files from LeoPix: <${mirrorUrl(id)}>).`,
    '',
    writtenOffer(id),
    '<!-- occt-source:end -->',
  ].join('\n');
  if (!SOURCE_BLOCK.test(text)) throw new Error('vendor/opencascade/README.md has no <!-- occt-source:start --> ... <!-- occt-source:end --> block');
  writeFileSync(path, text.replace(SOURCE_BLOCK, block));
}

async function prepare() {
  const at = process.argv.indexOf('--fork');
  const forkArg = at > 0 ? process.argv[at + 1] : process.env.OCCT_FORK_DIR;
  if (!forkArg) throw new Error(`name a local clone of ${OCCT_FORK.repository}: npm run occt:source -- --fork <folder>`);
  const fork = resolve(forkArg);
  const git = (...args: string[]) => run('git', ['-C', fork, ...args], true).trim();

  const wasmSha256 = sha256(readFileSync(join(root, 'vendor/opencascade/dist/leopix_occt.wasm')));
  const jsSha256 = sha256(readFileSync(join(root, 'vendor/opencascade/dist/leopix_occt.js')));
  const id = `${OCCT.version}-${wasmSha256.slice(0, 12)}`;
  const tag = sourceTag(id);

  // The branch must be the OCCT that was compiled; only leopix/ may come on top of it.
  if (git('status', '--porcelain')) throw new Error(`${fork} has uncommitted changes`);
  if (git('branch', '--show-current') !== OCCT_FORK.branch) throw new Error(`${fork} is not on the branch ${OCCT_FORK.branch}`);
  git('merge-base', '--is-ancestor', OCCT_FORK.commit, 'HEAD');
  const other = git('diff', '--name-only', OCCT_FORK.commit, 'HEAD', '--', '.', ':(exclude)leopix');
  if (other) throw new Error(`the branch has OCCT changes this build was not compiled from (set OCCT_FORK.commit and rebuild): ${other}`);
  if (git('tag', '--list', tag)) throw new Error(`the tag ${tag} exists already: this build's source is done`);

  const record = {
    id,
    url: sourceUrl(id),
    download: sourceZipUrl(id),
    mirror: mirrorUrl(id),
    tag,
    built: { wasmSha256, jsSha256 },
    image: OCCT_IMAGE,
    occt: OCCT,
    occtFork: OCCT_FORK,
    opencascadeJs: OPENCASCADE_JS,
    emscripten: EMSCRIPTEN,
    replicadOpencascadejs: REPLICAD_OPENCASCADEJS,
  };
  writeFileSync(join(root, 'vendor/opencascade/SOURCE.json'), `${JSON.stringify(record, null, 2)}\n`);
  updateVendorReadme(id);

  const out = join(fork, 'leopix');
  if (existsSync(out)) rmSync(out, { recursive: true });
  spawnSync('docker', ['rm', '-f', NAME], { stdio: 'ignore' });
  try {
    run('docker', ['create', '--name', NAME, '--entrypoint', '/bin/sh', OCCT_FORK_IMAGE, '-c', GATHER], true);
    run('docker', ['start', '-a', NAME]);
    run('docker', ['cp', `${NAME}:/out`, out], true);
  } finally {
    spawnSync('docker', ['rm', '-f', NAME], { stdio: 'ignore' });
  }
  for (const f of OCJS_REPO_FILES) {
    const url = `https://raw.githubusercontent.com/taucad/opencascade.js/${OPENCASCADE_JS.commit}/${f}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`GET ${url}: HTTP ${res.status}`);
    writeFileSync(join(out, 'opencascade.js', f), Buffer.from(await res.arrayBuffer()));
  }
  for (const f of LEOPIX_FILES) {
    mkdirSync(dirname(join(out, f)), { recursive: true });
    cpSync(join(root, f), join(out, f), { recursive: true });
  }
  writeFileSync(join(out, 'README.md'), forkReadme(id, wasmSha256));

  git('add', '-f', '-A', 'leopix'); // OCCT's .gitignore ignores folders it does not know
  git('commit', '-q', '-m', `LeoPix build ${id}: toolchain, build config, wrappers and scripts`);
  git('tag', '-a', tag, '-m', `Complete source of LeoPix's OpenCascade build ${id} (wasm sha256 ${wasmSha256})`);
  console.log(`occt-source: committed and tagged ${tag} in ${fork}`);

  // Pack the mirror from the tag. SOURCE.json here also records both, which the copy in the tag cannot.
  const file = mirrorFileName(id);
  const outDir = join(root, 'dist-occt-source', id);
  mkdirSync(outDir, { recursive: true });
  const tar = join(outDir, 'source.tar');
  git('archive', '--format=tar', `--prefix=${tag}/`, '-o', tar, tag);
  try {
    run('docker', ['create', '--name', NAME, '--entrypoint', 'xz', OCCT_FORK_IMAGE, '-6', '-T1', '/tmp/source.tar'], true);
    run('docker', ['cp', tar, `${NAME}:/tmp/source.tar`], true);
    run('docker', ['start', '-a', NAME]);
    run('docker', ['cp', `${NAME}:/tmp/source.tar.xz`, join(outDir, file)], true);
  } finally {
    spawnSync('docker', ['rm', '-f', NAME], { stdio: 'ignore' });
    rmSync(tar, { force: true });
  }
  const mirrorSha256 = sha256(readFileSync(join(outDir, file)));
  writeFileSync(join(outDir, `${file}.sha256`), `${mirrorSha256}  ${file}\n`);
  const published = { commit: git('rev-parse', `${tag}^{commit}`), mirrorSha256, mirrorSize: statSync(join(outDir, file)).size };
  writeFileSync(join(root, 'vendor/opencascade/SOURCE.json'), `${JSON.stringify({ ...record, published }, null, 2)}\n`);
  console.log(`occt-source: packed ${join(outDir, file)} (${(published.mirrorSize / 1e6).toFixed(1)} MB)`);
  console.log(`occt-source: vendor/opencascade/SOURCE.json and README.md point at ${record.url}`);
  console.log(`occt-source: publish it before the build ships: git -C ${fork} push origin ${OCCT_FORK.branch} ${tag}`);
  console.log('occt-source: then mirror it: npm run occt:source -- --upload');
}

interface SourceRecord {
  id: string;
  tag: string;
  mirror: string;
  built: { wasmSha256: string; jsSha256: string };
  published?: { commit: string; mirrorSha256: string; mirrorSize: number };
}
const readRecord = () => JSON.parse(readFileSync(join(root, 'vendor/opencascade/SOURCE.json'), 'utf8')) as SourceRecord;

/** The commit the tag points at on GitHub, or null when it isn't pushed. */
function pushedCommit(tag: string): string | null {
  const refs = run('git', ['ls-remote', OCCT_FORK.repository, `refs/tags/${tag}^{}`], true).trim();
  return refs ? refs.split(/\s/)[0]! : null;
}

async function uploadMirror() {
  const { id, tag, mirror, published } = readRecord();
  if (!published) throw new Error('SOURCE.json has no published source: run npm run occt:source -- --fork <folder> first');
  if (pushedCommit(tag) !== published.commit) throw new Error(`push the tag ${tag} to GitHub first: the mirror must match it`);
  const file = mirrorFileName(id);
  const archive = readFileSync(join(root, 'dist-occt-source', id, file));
  if (sha256(archive) !== published.mirrorSha256) throw new Error(`dist-occt-source/${id}/${file} is not the archive SOURCE.json names`);
  loadEnvLocal(process.env.ENV_LOCAL ?? join(root, '.env.local'));
  const bucket = r2Bucket(MIRROR_BUCKET);
  const put = async (name: string, body: Uint8Array, type: string) => {
    const key = `${mirrorKeyPrefix(id)}/${name}`;
    const have = await bucket.head(key);
    if (have && have.size === body.byteLength) return console.log(`occt-source: ${key} already uploaded`);
    if (have) throw new Error(`${key} exists with another size; published source is never overwritten`);
    await bucket.put(key, body, type);
    console.log(`occt-source: uploaded ${key}`);
  };
  await put(file, archive, 'application/x-xz');
  await put(`${file}.sha256`, new TextEncoder().encode(`${published.mirrorSha256}  ${file}\n`), 'text/plain; charset=utf-8');
  console.log(`occt-source: mirrored at ${mirror}`);
  await check();
}

async function check() {
  const { tag, mirror, built, published } = readRecord();
  const problems: string[] = [];
  if (sha256(readFileSync(join(root, 'vendor/opencascade/dist/leopix_occt.wasm'))) !== built.wasmSha256) problems.push('the wasm in dist/ is not the build SOURCE.json describes');
  if (!published) problems.push('SOURCE.json has no published source');
  else {
    const commit = pushedCommit(tag);
    if (commit !== published.commit) problems.push(commit ? `the tag ${tag} on GitHub points at ${commit}, not ${published.commit}` : `the tag ${tag} is not on GitHub`);
    const res = await fetch(mirror);
    if (!res.ok) problems.push(`the mirror ${mirror} answers HTTP ${res.status}`);
    else if (sha256(new Uint8Array(await res.arrayBuffer())) !== published.mirrorSha256) problems.push(`the mirror ${mirror} is not the archive of ${tag}`);
  }
  if (problems.length) throw new Error(`the source is not in sync:\n  ${problems.join('\n  ')}`);
  console.log(`occt-source: in sync: the shipped wasm, ${tag} on GitHub and the mirror`);
}

const mode = process.argv.includes('--upload') ? uploadMirror : process.argv.includes('--check') ? check : prepare;
mode().catch((e) => {
  console.error(`occt-source: ${e instanceof Error ? e.message : String(e)}`);
  process.exit(1);
});
