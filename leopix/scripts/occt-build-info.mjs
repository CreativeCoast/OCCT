// What LeoPix's OpenCascade WebAssembly build (vendor/opencascade) is made from, in one place:
// scripts/build-occt.mjs builds with it, scripts/package-occt-source.ts publishes the source of
// exactly this build, and scripts/notices-assets.mjs names it in Help › About. Change it only together with
// a rebuild (npm run occt:build) and its published source (npm run occt:source).

/**
 * The opencascade.js build image, pinned by digest (the tag alone could be moved to another build).
 * The digest is the image index the tag pointed at when the shipped wasm was built (checked on
 * 2026-12-21: `docker buildx imagetools inspect ghcr.io/taucad/opencascade.js:3.1.0-single-threaded`
 * and the local copy's RepoDigests agree). To move to a newer image: pull it, put its digest here
 * (`docker image inspect <repo>:<tag> --format '{{json .RepoDigests}}'`), rebuild, re-package.
 */
export const OCCT_IMAGE_REPO = 'ghcr.io/taucad/opencascade.js';
export const OCCT_IMAGE_TAG = '3.1.0-single-threaded';
export const OCCT_IMAGE_DIGEST = 'sha256:d7bf97ada840afb0f0e0f6bba04b1b55dd0d276e1679a3e40c1431a2cf44900b';
/** What `docker` pulls and runs: the digest wins, the tag is only a label. */
export const OCCT_IMAGE = `${OCCT_IMAGE_REPO}:${OCCT_IMAGE_TAG}@${OCCT_IMAGE_DIGEST}`;

/** The official Open CASCADE Technology release the fork below starts from (also the image's own checkout). */
export const OCCT = {
  version: '8.0.1',
  tag: 'V8_0_1',
  commit: 'b8f597c677811d1f9f4d8a97f5ae2825c0353a42',
  repository: 'https://github.com/Open-Cascade-SAS/OCCT',
};

/**
 * LeoPix's fork of OCCT: the source the shipped kernel is compiled from (APP-1149). `branch` is the
 * official tag above plus LeoPix's changes, one commit each; `commit` is what gets built. To change
 * the kernel: commit to the branch, push it, put the new commit here, then npm run occt:build and
 * npm run occt:source. Never move or delete a commit that was shipped: people must be able to get it.
 */
export const OCCT_FORK = {
  branch: 'leopix/8.0.1',
  commit: '432df74c2fc6dd0ceecb0bbfcbaed4603e2cde98',
  repository: 'https://github.com/CreativeCoast/OCCT',
};
/** The local Docker image scripts/build-occt.mjs compiles the fork into. */
export const OCCT_FORK_IMAGE = `leopix-occt:${OCCT_FORK.commit.slice(0, 12)}`;

/** The opencascade.js toolchain in the image (label org.opencontainers.image.revision). */
export const OPENCASCADE_JS = {
  version: '3.1.0',
  commit: '341fa789f49ce73db76a0209d89ae518cc64a52d',
  repository: 'https://github.com/taucad/opencascade.js',
};

/** Emscripten in the image (/emsdk/upstream/emscripten/emscripten-version.txt and -revision.txt). */
export const EMSCRIPTEN = { version: '6.0.5', revision: '1db513782be24469589d7cb8a1f1834e9a33f271' };

/** replicad's binding list and C++ wrappers the build config started from (vendor/opencascade/build). */
export const REPLICAD_OPENCASCADEJS = {
  version: '1.2.1',
  commit: '5e4ad9bb5a35bb9ae0571e91c25fa1897ba0570c',
  repository: 'https://github.com/sgenoud/replicad',
  path: 'packages/replicad-opencascadejs/build-config',
};

/**
 * Where the complete source of a shipped build is: a tag of the public fork (npm run occt:source),
 * whose leopix/ folder holds the toolchain, build config, wrappers and scripts. `id` is
 * `<OCCT version>-<first 12 hex of the wasm's sha256>`.
 */
export const sourceTag = (id) => `leopix-occt-${id}`;
export const sourceUrl = (id) => `${OCCT_FORK.repository}/tree/${sourceTag(id)}/leopix`;
export const sourceZipUrl = (id) => `${OCCT_FORK.repository}/archive/refs/tags/${sourceTag(id)}.zip`;
/** The mirror of that tag in the public R2 bucket, packed from it so the two cannot differ. */
export const MIRROR_BUCKET = 'leopix-public-assets';
export const mirrorKeyPrefix = (id) => `source/occt/${id}`;
export const mirrorFileName = (id) => `${sourceTag(id)}.tar.xz`;
export const mirrorUrl = (id) => `https://assets.leopix.app/${mirrorKeyPrefix(id)}/${mirrorFileName(id)}`;

/** Who makes the offer (packages/leopix/src/core/about/product.ts COMPANY and ORIGIN; a test keeps them equal). */
export const OFFER_COMPANY = { name: 'Creative Coast Limited', place: 'Island Bay, Wellington, New Zealand', url: 'https://www.creativecoast.co.nz' };

/**
 * The written offer of the library's source (GNU LGPL 2.1 section 6(c)), shown in Help › About,
 * the shipped cad README and the fork's leopix/README.md. `id` is the build id of SOURCE.json.
 */
export function writtenOffer(id) {
  return (
    `Written offer: for at least three years after we last distribute this build of the library (build ${id}), ` +
    `${OFFER_COMPANY.name} (${OFFER_COMPANY.place}, ${OFFER_COMPANY.url}) will give anyone who asks a complete ` +
    'machine-readable copy of its corresponding source code (Open CASCADE Technology with the changes made for this build, ' +
    "the opencascade.js toolchain source, the binding list and C++ wrappers, and the scripts used to build it), on a medium " +
    'customarily used for software interchange or as a download, for a charge no more than our cost of physically performing ' +
    `the distribution. Ask through the contact details at ${OFFER_COMPANY.url}, quoting the build id. ` +
    `The same source is free to download now: ${sourceUrl(id)}`
  );
}
