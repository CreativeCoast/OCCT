# OpenCascade for LeoPix (LGPL-2.1)

LeoPix's CAD Parts, STEP / IGES import and export, product machining, hidden-line drawings,
clearance checks, offsets, sweeps and lofts run on **Open CASCADE Technology (OCCT) 8.0.1**,
compiled to WebAssembly. OCCT is licensed under the GNU Lesser General Public License 2.1 with
the Open CASCADE exception (`LICENSE`, `OCCT_LGPL_EXCEPTION.txt`). This folder is everything that
makes the shipped build.

The library is two files, loaded by LeoPix at run time and never compiled into LeoPix's own code,
so you can replace them with your own build:

| File | What |
| --- | --- |
| `dist/leopix_occt.wasm` | the kernel (WebAssembly) |
| `dist/leopix_occt.js` | its loader (an ES module whose default export initialises the kernel) |
| `dist/leopix_occt.d.ts` | TypeScript declarations (for building LeoPix, not shipped) |

On the web they are served from `/cad/`; in the desktop app they are resource files in its `cad`
folder (`LeoPix.app/Contents/Resources/cad` on macOS, `cad` next to `LeoPix.exe` on Windows,
usually `/usr/lib/LeoPix/cad` on Linux), together with `LICENSE.txt`, `OCCT_LGPL_EXCEPTION.txt`,
`LICENSE-emscripten.txt` and the `build` folder (this README, `SOURCE.json`, the build config and
the wrappers).

## Source

The complete source of the shipped build is public on GitHub, in LeoPix's fork of OCCT (OCCT exactly
as compiled, the opencascade.js toolchain, the build config, wrappers and scripts), one tag per build:

<!-- occt-source:start (written by npm run occt:source) -->
Source of this build (`8.0.1-9297f6ce266d`): <https://github.com/CreativeCoast/OCCT/tree/leopix-occt-8.0.1-9297f6ce266d/leopix>
(as one file: <https://github.com/CreativeCoast/OCCT/archive/refs/tags/leopix-occt-8.0.1-9297f6ce266d.zip>, or the same files from LeoPix: <https://assets.leopix.app/source/occt/8.0.1-9297f6ce266d/leopix-occt-8.0.1-9297f6ce266d.tar.xz>).

Written offer: for at least three years after we last distribute this build of the library (build 8.0.1-9297f6ce266d), Creative Coast Limited (Island Bay, Wellington, New Zealand, https://www.creativecoast.co.nz) will give anyone who asks a complete machine-readable copy of its corresponding source code (Open CASCADE Technology with the changes made for this build, the opencascade.js toolchain source, the binding list and C++ wrappers, and the scripts used to build it), on a medium customarily used for software interchange or as a download, for a charge no more than our cost of physically performing the distribution. Ask through the contact details at https://www.creativecoast.co.nz, quoting the build id. The same source is free to download now: https://github.com/CreativeCoast/OCCT/tree/leopix-occt-8.0.1-9297f6ce266d/leopix
<!-- occt-source:end -->

What it is made from (`scripts/occt-build-info.mjs` keeps these in one place):

- **LeoPix's fork of OCCT**: <https://github.com/CreativeCoast/OCCT>, branch `leopix/8.0.1`, at the
  commit in `scripts/occt-build-info.mjs` (`OCCT_FORK`; also in `SOURCE.json` from the first build
  made from the fork). It is OCCT 8.0.1 (<https://github.com/Open-Cascade-SAS/OCCT>, tag `V8_0_1`,
  commit `b8f597c677811d1f9f4d8a97f5ae2825c0353a42`), **modified** in 26 files, one commit per
  change. The changes come from opencascade.js's patch scripts (`src/patches/` there): `noexcept`
  destructors and forwarding methods that Embind needs, and fixes in the STEP writer, offsets, 2D
  tangent circles and NURBS conversion. Every changed file says so at its top, with the date. The
  build adds one generated file, `Standard_Version.hxx` (a copy is in the fork's `leopix/generated/`).
- The WebAssembly toolchain and binding generator: opencascade.js 3.1.0
  (<https://github.com/taucad/opencascade.js>, commit `341fa789f49ce73db76a0209d89ae518cc64a52d`,
  LGPL-2.1), as the Docker image `ghcr.io/taucad/opencascade.js:3.1.0-single-threaded`, pinned by
  digest `sha256:d7bf97ada840afb0f0e0f6bba04b1b55dd0d276e1679a3e40c1431a2cf44900b`
  (Emscripten 6.0.5). Emscripten's runtime (MIT / University of Illinois NCSA,
  with musl libc and libc++) is part of both files: `LICENSE-emscripten.txt`.
- The build config `build/custom_build.yml` and the C++ wrappers in `build/wrappers/`: the binding
  list and wrappers of replicad's `replicad-opencascadejs` 1.2.1
  (<https://github.com/sgenoud/replicad>, commit `5e4ad9bb5a35bb9ae0571e91c25fa1897ba0570c`,
  `packages/replicad-opencascadejs/build-config`, LGPL-2.1; the wrappers were added to replicad by
  Richard Fontein and are unchanged apart from a licence header), plus LeoPix's additions: STEP and IGES
  reading and writing with part names, colours and assemblies (`build/wrappers/leopix-cad-io.cpp`,
  classes `LeopixCadReader` / `LeopixCadWriter`), IGES, shape healing (`ShapeFix_Shape`,
  `ShapeFix_Shell`), point-in-solid tests, polygons and interpolation arrays, and general
  transforms (`BRepBuilderAPI_GTransform`, `BRepBuilderAPI_NurbsConvert`) for parts scaled
  unevenly.

## Rebuilding

With Docker running:

```bash
npm run occt:build    # compile the fork in the pinned image (first time only), then link dist/
npm run occt:source -- --fork <clone>   # commit and tag the build's source in the fork, update SOURCE.json
```

(`scripts/build-occt.mjs`: checks the fork's commit out inside the image, compiles OCCT and its
bindings, keeps that as the local image `leopix-occt:<commit>`, then links `build/custom_build.yml`
and puts the three files in `dist/`. It compiles again only when the commit changes.) Then
`node scripts/copy-sand3d-wasm.mjs` copies them to `public/cad` and the desktop resources. A
rebuilt wasm needs its source published: `tests/about/occtSource.test.ts` fails until `SOURCE.json`
names the wasm in `dist/`. `npm run occt:source` prints the `git push` that publishes it; run that,
then `npm run occt:source -- --upload` to copy an archive of the same tag to
`assets.leopix.app/source/occt/<build id>/`, and `npm run occt:source -- --check`, which compares the
shipped wasm, the tag on GitHub and the mirror. Do all three before shipping the build. Keep the fork public, and every tag and
archive of a build that shipped, for at least three years after the last release that ships it.

To change OCCT itself, commit to the fork's branch (add a dated notice to each file you change),
put the new commit in `OCCT_FORK`, and run both commands again. `OCCT_FORK_DIR=<clone>` builds from
a local clone, so a change can be tried before it is pushed. Push it before the build ships, and
never rewrite a commit that shipped.

## Replacing the library in LeoPix

LeoPix calls the loader's default export with `{ locateFile, print, printErr }` and uses the
classes listed in `build/custom_build.yml`; a replacement must keep them and the two file names.
An update of LeoPix puts the shipped files back.

- **Web editor**: your browser downloads the files from `/cad/leopix_occt.wasm` and
  `/cad/leopix_occt.js` on the editor's address, so make it use yours instead: in Chrome or Edge,
  open the developer tools, turn on Sources › Overrides with a folder of your own, and put your two
  files at the same path in it (`<editor host>/cad/`). A browser extension or local proxy that
  redirects those two addresses does the same. Keep the developer tools open while you work
  (overrides apply only then) and reload the page. This changes only your browser.
- **Windows**: replace the two files in the `cad` folder next to `LeoPix.exe` (by default
  `%LOCALAPPDATA%\LeoPix\cad` for the setup .exe, `C:\Program Files\LeoPix\cad` for the .msi,
  which needs an administrator). Nothing else to do: Windows does not check resource files.
- **Linux** (.deb / .rpm): replace them in the app's `cad` resource folder, usually
  `/usr/lib/LeoPix/cad`, with `sudo`. The package manager's verify (`dpkg --verify`, `rpm -V`)
  then reports them as changed; reinstalling the package puts the shipped files back.
- **macOS**: `LeoPix.app/Contents/Resources/cad` (Finder: right-click LeoPix › Show Package
  Contents). Changing a file breaks the app's code signature, and macOS may then refuse to open
  it. Re-sign it with its entitlements, or it loses them (the microphone, for dictation and voice
  mode; `src-tauri/Entitlements.plist`):

  ```bash
  codesign -d --entitlements - --xml /Applications/LeoPix.app > /tmp/LeoPix.entitlements
  cp leopix_occt.wasm leopix_occt.js /Applications/LeoPix.app/Contents/Resources/cad/
  codesign --force --sign - --options runtime --entitlements /tmp/LeoPix.entitlements /Applications/LeoPix.app
  codesign --verify --strict --verbose=2 /Applications/LeoPix.app
  ```

  Save the entitlements first (the first line), before anything changes, and don't add `--deep`,
  which would put them on every nested binary too. This replaces Creative Coast's Developer ID
  signature and notarization with your own ad-hoc signature, so macOS asks again for the
  microphone; macOS asks again before the app reads what it keeps in the Keychain (the Claude
  panel's key and linked-billing tokens); and the app is no longer notarized, so another Mac's Gatekeeper
  blocks a copy of it. Installing an update restores the original signature and files.
