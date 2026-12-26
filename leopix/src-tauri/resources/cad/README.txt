OpenCascade CAD kernel (replaceable library)
============================================

LeoPix's CAD Parts (exact solids, STEP and IGES import and export, fillets, chamfers, shells,
sweeps, lofts), product machining, drawings and clearance checks use Open CASCADE Technology
(OCCT) 8.0.1, compiled to WebAssembly in LeoPix's own build. OCCT and this build are licensed under
the GNU Lesser General Public License version 2.1 with the Open CASCADE exception (LICENSE.txt,
OCCT_LGPL_EXCEPTION.txt); the Emscripten runtime inside both files is MIT / NCSA
(LICENSE-emscripten.txt). Help > About in LeoPix lists the licences, the version, where to download
the complete source of this build, and our written offer of that source.

The library is two files in this folder, which LeoPix loads when a scene needs CAD:

  leopix_occt.wasm   the kernel (WebAssembly)
  leopix_occt.js     its JavaScript loader (an ES module whose default export initialises the
                     kernel)

build/ holds the build config and C++ wrappers these files were made with; build/SOURCE.json names
this build and the address of its complete source on GitHub (LeoPix's modified OCCT exactly as
compiled, the toolchain and the scripts), and build/README.md says how to rebuild.

You may replace the two files with your own build of the library, for example a modified OCCT
compiled with the same config. Keep the file names. LeoPix calls the loader's default export with
{ locateFile, print, printErr } and uses the classes listed in build/custom_build.yml.

The easy way is in LeoPix itself: Edit > Preferences... > CAD Kernel > Use My Own..., then reload.
It changes no file here, and Reset to Built In goes back. Or replace the files in this folder:

Where this folder is:
  macOS     LeoPix.app/Contents/Resources/cad   (Finder: right-click LeoPix > Show Package
            Contents). Changing files inside the app breaks its code signature and macOS may
            refuse to open it. Re-sign it keeping its entitlements (the microphone):
              codesign -d --entitlements - --xml /Applications/LeoPix.app > /tmp/LeoPix.entitlements
              (now replace the two files)
              codesign --force --sign - --options runtime --entitlements /tmp/LeoPix.entitlements /Applications/LeoPix.app
            Save the entitlements before changing anything. The app then carries your own ad-hoc
            signature instead of ours: macOS asks again for the microphone and for the Keychain
            items the app stored, and a copy of the app on another Mac is no longer notarized.
  Windows   the cad folder next to LeoPix.exe (%LOCALAPPDATA%\LeoPix\cad by default; the .msi
            installs to C:\Program Files\LeoPix\cad, which needs an administrator)
  Linux     the cad folder in the app's resource directory (usually /usr/lib/LeoPix/cad; use sudo)

An app update puts the shipped files (and on macOS the original signature) back.
