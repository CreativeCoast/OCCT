// From replicad (https://github.com/sgenoud/replicad), packages/replicad-opencascadejs/build-config/
// wrappers/shape-hasher.cpp at commit 5e4ad9bb5a35bb9ae0571e91c25fa1897ba0570c (replicad-opencascadejs 1.2.1).
// Added to replicad by Richard Fontein (replicad PR #263); replicad is by Steve Genoud and contributors. Licensed
// under the GNU Lesser General Public License 2.1 only (LGPL-2.1-only, ../../LICENSE). Unchanged apart from this
// header, which LeoPix added. Compiled into LeoPix's OpenCascade WebAssembly library, not into LeoPix.
//
// Bounded, runtime-local topology labels used by Replicad's public hashCode,
// face groups, and edge groups. This preserves the pre-OCCT-8 API contract:
// TShape plus location, orientation ignored, result in [1, upperBound].
//
#include <cstdint>
#include <limits>

constexpr int32_t ReplicadShapeHashUpperBound = std::numeric_limits<int32_t>::max();

inline int32_t ReplicadShapeHashCode(const TopoDS_Shape& shape, int32_t upperBound) {
  return static_cast<int32_t>(
    TopTools_ShapeMapHasher{}(shape) % static_cast<std::size_t>(upperBound) + 1);
}

class ReplicadShapeHasher {
public:
  static int32_t HashCode(const TopoDS_Shape& shape, int32_t upperBound) {
    return ReplicadShapeHashCode(shape, upperBound);
  }
};
