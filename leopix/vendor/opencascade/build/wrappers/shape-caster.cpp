// From replicad (https://github.com/sgenoud/replicad), packages/replicad-opencascadejs/build-config/
// wrappers/shape-caster.cpp at commit 5e4ad9bb5a35bb9ae0571e91c25fa1897ba0570c (replicad-opencascadejs 1.2.1).
// Added to replicad by Richard Fontein (replicad PR #263); replicad is by Steve Genoud and contributors. Licensed
// under the GNU Lesser General Public License 2.1 only (LGPL-2.1-only, ../../LICENSE). Unchanged apart from this
// header, which LeoPix added. Compiled into LeoPix's OpenCascade WebAssembly library, not into LeoPix.
//
#include <TopoDS.hxx>
#include <TopoDS_CompSolid.hxx>
#include <TopoDS_Shape.hxx>

class ReplicadShapeCaster {
public:
  static TopoDS_CompSolid CompSolid(const TopoDS_Shape& shape) {
    return TopoDS::CompSolid(shape);
  }
};
