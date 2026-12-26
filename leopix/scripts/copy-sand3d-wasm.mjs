// Copy the WebAssembly kernels to public/ so the editor can load them: manifold-3d (sand3d, booleans), OpenCascade (CAD Parts) and the libwebp WebP encoder.
import { copyFileSync, cpSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
mkdirSync('apps/editor/public/sand3d', { recursive: true });
copyFileSync(require.resolve('manifold-3d/manifold.wasm'), 'apps/editor/public/sand3d/manifold.wasm');
// OpenCascade (LGPL-2.1, LeoPix's own WebAssembly build in vendor/opencascade) for CAD Parts,
// loaded on first use (packages/leopix/src/core/cad/kernel.ts). The LGPL lets users swap in their own build, so the
// kernel stays two plain files the app loads at run time, never bundled into our code: the
// WebAssembly and its JavaScript loader. With them go the licences, the build config the files
// were made with (the "scripts used to control compilation" the LGPL asks for) and SOURCE.json,
// the address of the build's complete source (a tag of LeoPix's public OCCT fork).
// public/cad serves them on the web; the desktop app ships them as resource files next to the
// executable (src-tauri/resources/cad, served by src-tauri/src/libraries.rs) and
// scripts/build-desktop.mjs keeps them out of the web files compiled into the executable.
for (const dir of ['apps/editor/public/cad', 'src-tauri/resources/cad']) {
  mkdirSync(dir, { recursive: true });
  for (const name of ['leopix_occt.wasm', 'leopix_occt.js']) copyFileSync(`vendor/opencascade/dist/${name}`, `${dir}/${name}`);
  copyFileSync('vendor/opencascade/LICENSE', `${dir}/LICENSE.txt`);
  copyFileSync('vendor/opencascade/OCCT_LGPL_EXCEPTION.txt', `${dir}/OCCT_LGPL_EXCEPTION.txt`);
  copyFileSync('vendor/opencascade/LICENSE-emscripten.txt', `${dir}/LICENSE-emscripten.txt`);
  cpSync('vendor/opencascade/build', `${dir}/build`, { recursive: true });
  copyFileSync('vendor/opencascade/README.md', `${dir}/build/README.md`);
  // Which build this is and where its complete source is (npm run occt:source).
  copyFileSync('vendor/opencascade/SOURCE.json', `${dir}/build/SOURCE.json`);
}
// WebP encoder (libwebp compiled to WebAssembly, @jsquash/webp) for Safari / the macOS app, which
// cannot encode WebP themselves: public/webp, loaded on first use (packages/leopix/src/engine/render/webpEncoder.ts).
mkdirSync('apps/editor/public/webp', { recursive: true });
for (const f of ['webp_enc.wasm', 'webp_enc_simd.wasm']) copyFileSync(require.resolve(`@jsquash/webp/codec/enc/${f}`), `apps/editor/public/webp/${f}`);
