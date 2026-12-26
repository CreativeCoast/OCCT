// From replicad (https://github.com/sgenoud/replicad), packages/replicad-opencascadejs/build-config/
// wrappers/brep-io.cpp at commit 5e4ad9bb5a35bb9ae0571e91c25fa1897ba0570c (replicad-opencascadejs 1.2.1).
// Added to replicad by Richard Fontein (replicad PR #263); replicad is by Steve Genoud and contributors. Licensed
// under the GNU Lesser General Public License 2.1 only (LGPL-2.1-only, ../../LICENSE). Unchanged apart from this
// header, which LeoPix added. Compiled into LeoPix's OpenCascade WebAssembly library, not into LeoPix.
//
// BREP file Read/Write wrapper -- exposes BRepTools::Read/Write to JS via
// std::string round-trip (BRepTools' own stream API isn't directly
// embind-friendly). Used by replicad to serialise shapes for the
// off-thread CAD worker and for project save/load.

class BRepToolsWrapper {
public:
  static std::string Write(const TopoDS_Shape& shape) {
    std::ostringstream oss(std::ios::binary);
    oss << std::setprecision(17);
    BRepTools::Write(shape, oss);
    return oss.str();
  }
  static TopoDS_Shape Read(const std::string& data) {
    std::istringstream iss(data, std::ios::binary);
    TopoDS_Shape shape;
    BRep_Builder builder;
    Message_ProgressRange progress;
    BRepTools::Read(shape, iss, builder, progress);
    return shape;
  }
};
