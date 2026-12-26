// From replicad (https://github.com/sgenoud/replicad), packages/replicad-opencascadejs/build-config/
// wrappers/geom2d-io.cpp at commit 5e4ad9bb5a35bb9ae0571e91c25fa1897ba0570c (replicad-opencascadejs 1.2.1).
// Added to replicad by Richard Fontein (replicad PR #263); replicad is by Steve Genoud and contributors. Licensed
// under the GNU Lesser General Public License 2.1 only (LGPL-2.1-only, ../../LICENSE). Unchanged apart from this
// header, which LeoPix added. Compiled into LeoPix's OpenCascade WebAssembly library, not into LeoPix.
//
// Geom2d curve Read/Write wrapper -- exposes GeomTools::Read/Write to JS
// via std::string round-trip. Mirrors BRepToolsWrapper for 2D parametric
// curves; replicad uses this to persist sketch geometry alongside BREP
// data in the same string-blob storage path.

class GeomToolsWrapper {
public:
  static std::string Write(const opencascade::handle<Geom2d_Curve>& geometry) {
    std::ostringstream oss(std::ios::binary);
    oss << std::setprecision(17);
    GeomTools::Write(geometry, oss);
    return oss.str();
  }
  static opencascade::handle<Geom2d_Curve> Read(const std::string& data) {
    std::istringstream iss(data, std::ios::binary);
    opencascade::handle<Geom2d_Curve> geometry;
    GeomTools::Read(geometry, iss);
    return geometry;
  }
};
