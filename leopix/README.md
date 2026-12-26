# The OpenCascade build in LeoPix

This repository is the complete corresponding source of the OpenCascade library LeoPix ships as
`leopix_occt.wasm` and `leopix_occt.js`. The tag [`leopix-occt-8.0.1-9297f6ce266d`](https://github.com/CreativeCoast/OCCT/tree/leopix-occt-8.0.1-9297f6ce266d/leopix) is the
source of build `8.0.1-9297f6ce266d` (sha256 of the wasm: `9297f6ce266d63cecc00798443266c307e18f656c23fd47b0039e85326d5cd29`); [download it as one file](https://github.com/CreativeCoast/OCCT/archive/refs/tags/leopix-occt-8.0.1-9297f6ce266d.zip),
or the same files [from LeoPix](https://assets.leopix.app/source/occt/8.0.1-9297f6ce266d/leopix-occt-8.0.1-9297f6ce266d.tar.xz).
Every shipped build has its own tag.

The library is Open CASCADE Technology (OCCT) 8.0.1, **modified**, compiled to WebAssembly with
opencascade.js 3.1.0 and Emscripten 6.0.5, with C++ wrappers from replicad's
replicad-opencascadejs 1.2.1 and LeoPix. It is licensed under the GNU Lesser General Public
License 2.1 with the Open CASCADE exception (`../LICENSE_LGPL_21.txt`, `../OCCT_LGPL_EXCEPTION.txt`),
without any warranty.

| Where | What |
| --- | --- |
| everything outside `leopix/` | OCCT as compiled: https://github.com/Open-Cascade-SAS/OCCT, tag `V8_0_1`, plus the changes in branch `leopix/8.0.1` up to commit `432df74c2fc6dd0ceecb0bbfcbaed4603e2cde98`, one commit per change ([all of them](https://github.com/CreativeCoast/OCCT/compare/b8f597c677811d1f9f4d8a97f5ae2825c0353a42...432df74c2fc6dd0ceecb0bbfcbaed4603e2cde98)). Every changed file says so at its top |
| `generated/` | the one source file the build generates, `src/FoundationClasses/TKernel/Standard/Standard_Version.hxx` |
| `opencascade.js/` | the toolchain and binding generator (https://github.com/taucad/opencascade.js, commit `341fa789f49ce73db76a0209d89ae518cc64a52d`, LGPL-2.1) as used; its OCCT patch scripts are switched off because the changes are already here. `build-records/` are the build's flags and manifests |
| `vendor/opencascade/build/` | the build config (`custom_build.yml`) and the C++ wrappers (`wrappers/`: replicad's, from https://github.com/sgenoud/replicad commit `5e4ad9bb5a35bb9ae0571e91c25fa1897ba0570c`, and LeoPix's `leopix-cad-io.cpp`) |
| `scripts/` | the build scripts |

## Rebuilding

With Docker and Node.js, from this folder:

```bash
node scripts/build-occt.mjs
```

It compiles this repository in the opencascade.js image, pinned by digest (`ghcr.io/taucad/opencascade.js:3.1.0-single-threaded@sha256:d7bf97ada840afb0f0e0f6bba04b1b55dd0d276e1679a3e40c1431a2cf44900b`), and puts the
library in `vendor/opencascade/dist/`. To build your own changes, commit them to the branch
`leopix/8.0.1` of your clone, put your commit in `OCCT_FORK` in `scripts/occt-build-info.mjs`, and run
`OCCT_FORK_DIR=<your clone> node scripts/build-occt.mjs`. Keep the classes listed in
`custom_build.yml`: LeoPix uses them.

## Using your build in LeoPix

Replace `leopix_occt.wasm` and `leopix_occt.js`: `vendor/opencascade/README.md` says how for the web
editor, Windows, Linux and macOS.

## Written offer

Written offer: for at least three years after we last distribute this build of the library (build 8.0.1-9297f6ce266d), Creative Coast Limited (Island Bay, Wellington, New Zealand, https://www.creativecoast.co.nz) will give anyone who asks a complete machine-readable copy of its corresponding source code (Open CASCADE Technology with the changes made for this build, the opencascade.js toolchain source, the binding list and C++ wrappers, and the scripts used to build it), on a medium customarily used for software interchange or as a download, for a charge no more than our cost of physically performing the distribution. Ask through the contact details at https://www.creativecoast.co.nz, quoting the build id. The same source is free to download now: https://github.com/CreativeCoast/OCCT/tree/leopix-occt-8.0.1-9297f6ce266d/leopix
