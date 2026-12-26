// LeoPix CAD file exchange: STEP and IGES with part names, colours and the assembly tree, through
// OCCT's XCAF document readers and writers. Written for LeoPix against OCCT's public API; built
// into the OpenCascade WebAssembly library (LGPL-2.1, see ../../README.md), not into LeoPix.
//
// Reading flattens the file's assembly tree into nodes: each node has a parent (-1 for a root), a
// name, an optional colour (sRGB 0..1) and, for leaves, a shape already placed by the locations of
// its assemblies. Writing builds the same kind of tree: assemblies, and parts (shapes in their final
// place) with a name and an optional colour. Units: millimetres both ways.

#include <string>
#include <vector>
#include <cstring>

#include <IFSelect_ReturnStatus.hxx>
#include <IGESCAFControl_Reader.hxx>
#include <IGESCAFControl_Writer.hxx>
#include <Interface_Static.hxx>
#include <Quantity_Color.hxx>
#include <STEPCAFControl_Reader.hxx>
#include <STEPCAFControl_Writer.hxx>
#include <STEPControl_StepModelType.hxx>
#include <TCollection_AsciiString.hxx>
#include <TCollection_ExtendedString.hxx>
#include <TDF_Label.hxx>
#include <TDF_LabelSequence.hxx>
#include <TDataStd_Name.hxx>
#include <TDocStd_Document.hxx>
#include <TopLoc_Location.hxx>
#include <TopoDS_Shape.hxx>
#include <UnitsMethods_LengthUnit.hxx>
#include <XCAFDoc_ColorTool.hxx>
#include <XCAFDoc_ColorType.hxx>
#include <XCAFDoc_DocumentTool.hxx>
#include <XCAFDoc_ShapeTool.hxx>

namespace leopix_cad_io {

inline Handle(TDocStd_Document) newDocument() {
  Handle(TDocStd_Document) doc = new TDocStd_Document("MDTV-XCAF");
  XCAFDoc_DocumentTool::SetLengthUnit(doc, 1.0, UnitsMethods_LengthUnit_Millimeter);
  return doc;
}

inline std::string utf8(const TCollection_ExtendedString& s) {
  const int len = s.LengthOfCString();
  if (len <= 0) return std::string();
  std::vector<char> buf(len + 1, '\0');
  Standard_PCharacter p = buf.data();
  s.ToUTF8CString(p);
  return std::string(buf.data());
}

inline std::string labelName(const TDF_Label& label) {
  Handle(TDataStd_Name) name;
  if (!label.IsNull() && label.FindAttribute(TDataStd_Name::GetID(), name)) return utf8(name->Get());
  return std::string();
}

}  // namespace leopix_cad_io

class LeopixCadReader {
public:
  LeopixCadReader() {}

  // Read a STEP file from the virtual file system. False on failure (see Error()).
  bool ReadStep(const std::string& path) {
    clear();
    try {
      Handle(TDocStd_Document) doc = leopix_cad_io::newDocument();
      STEPCAFControl_Reader reader;
      reader.SetNameMode(true);
      reader.SetColorMode(true);
      reader.SetLayerMode(false);
      if (reader.ReadFile(path.c_str()) != IFSelect_RetDone) return fail("not a readable STEP file");
      if (!reader.Transfer(doc)) return fail("the STEP file could not be converted");
      collect(doc);
      return true;
    } catch (const Standard_Failure& e) {
      return fail(e.GetMessageString());
    } catch (...) {
      return fail("reading the STEP file failed");
    }
  }

  // Read an IGES file from the virtual file system. False on failure (see Error()).
  bool ReadIges(const std::string& path) {
    clear();
    try {
      Handle(TDocStd_Document) doc = leopix_cad_io::newDocument();
      IGESCAFControl_Reader reader;
      reader.SetNameMode(true);
      reader.SetColorMode(true);
      reader.SetLayerMode(false);
      if (reader.ReadFile(path.c_str()) != IFSelect_RetDone) return fail("not a readable IGES file");
      if (!reader.Transfer(doc)) return fail("the IGES file could not be converted");
      collect(doc);
      return true;
    } catch (const Standard_Failure& e) {
      return fail(e.GetMessageString());
    } catch (...) {
      return fail("reading the IGES file failed");
    }
  }

  std::string Error() const { return error_; }
  int Count() const { return (int)parents_.size(); }
  int Parent(int i) const { return ok(i) ? parents_[i] : -1; }
  std::string Name(int i) const { return ok(i) ? names_[i] : std::string(); }
  bool IsLeaf(int i) const { return ok(i) && leaf_[i]; }
  TopoDS_Shape Shape(int i) const { return ok(i) ? shapes_[i] : TopoDS_Shape(); }
  bool HasColor(int i) const { return ok(i) && rgb_[i * 3] >= 0; }
  double Red(int i) const { return ok(i) ? rgb_[i * 3] : -1; }
  double Green(int i) const { return ok(i) ? rgb_[i * 3 + 1] : -1; }
  double Blue(int i) const { return ok(i) ? rgb_[i * 3 + 2] : -1; }

private:
  std::vector<int> parents_;
  std::vector<std::string> names_;
  std::vector<bool> leaf_;
  std::vector<TopoDS_Shape> shapes_;
  std::vector<double> rgb_;
  std::string error_;
  Handle(XCAFDoc_ShapeTool) st_;
  Handle(XCAFDoc_ColorTool) ct_;

  bool ok(int i) const { return i >= 0 && i < (int)parents_.size(); }

  void clear() {
    parents_.clear();
    names_.clear();
    leaf_.clear();
    shapes_.clear();
    rgb_.clear();
    error_.clear();
  }

  bool fail(const char* why) {
    error_ = why ? why : "failed";
    return false;
  }

  bool colorOf(const TDF_Label& label, Quantity_Color& c) const {
    if (label.IsNull()) return false;
    if (ct_->GetColor(label, XCAFDoc_ColorSurf, c)) return true;
    if (ct_->GetColor(label, XCAFDoc_ColorGen, c)) return true;
    TopoDS_Shape s = st_->GetShape(label);
    if (!s.IsNull() && (ct_->GetColor(s, XCAFDoc_ColorSurf, c) || ct_->GetColor(s, XCAFDoc_ColorGen, c))) return true;
    return false;
  }

  int push(int parent, const std::string& name, bool leaf, const TopoDS_Shape& shape, bool hasColor, const Quantity_Color& c) {
    parents_.push_back(parent);
    names_.push_back(name);
    leaf_.push_back(leaf);
    shapes_.push_back(shape);
    if (hasColor) {
      Standard_Real r, g, b;
      c.Values(r, g, b, Quantity_TOC_sRGB);
      rgb_.push_back(r);
      rgb_.push_back(g);
      rgb_.push_back(b);
    } else {
      rgb_.push_back(-1);
      rgb_.push_back(-1);
      rgb_.push_back(-1);
    }
    return (int)parents_.size() - 1;
  }

  void visit(const TDF_Label& label, const TopLoc_Location& loc, int parent, bool inheritedColor, const Quantity_Color& inherited) {
    TDF_Label ref = label;
    TopLoc_Location here = loc;
    if (st_->IsReference(label)) {
      st_->GetReferredShape(label, ref);
      here = loc * st_->GetLocation(label);
    }
    std::string name = leopix_cad_io::labelName(label);
    if (name.empty() || name == "=>" || name.rfind("=>[", 0) == 0) name = leopix_cad_io::labelName(ref);
    Quantity_Color c = inherited;
    bool hasColor = inheritedColor;
    Quantity_Color own;
    if (colorOf(label, own) || colorOf(ref, own)) {
      c = own;
      hasColor = true;
    }
    if (st_->IsAssembly(ref)) {
      const int node = push(parent, name, false, TopoDS_Shape(), hasColor, c);
      TDF_LabelSequence comps;
      st_->GetComponents(ref, comps, false);
      for (Standard_Integer i = 1; i <= comps.Length(); i++) visit(comps.Value(i), here, node, hasColor, c);
      return;
    }
    TopoDS_Shape s = st_->GetShape(ref);
    if (s.IsNull()) return;
    if (!here.IsIdentity()) s = s.Moved(here);
    push(parent, name, true, s, hasColor, c);
  }

  void collect(const Handle(TDocStd_Document)& doc) {
    st_ = XCAFDoc_DocumentTool::ShapeTool(doc->Main());
    ct_ = XCAFDoc_DocumentTool::ColorTool(doc->Main());
    TDF_LabelSequence roots;
    st_->GetFreeShapes(roots);
    Quantity_Color none;
    for (Standard_Integer i = 1; i <= roots.Length(); i++) visit(roots.Value(i), TopLoc_Location(), -1, false, none);
  }
};

class LeopixCadWriter {
public:
  LeopixCadWriter() {
    doc_ = leopix_cad_io::newDocument();
    st_ = XCAFDoc_DocumentTool::ShapeTool(doc_->Main());
    ct_ = XCAFDoc_DocumentTool::ColorTool(doc_->Main());
  }

  // An (empty) assembly under `parent` (-1: a root). Returns its node index.
  int AddAssembly(int parent, const std::string& name) {
    TDF_Label l = st_->NewShape();
    setName(l, name);
    return add(parent, l);
  }

  // A part: `shape` in its final place (millimetres), under `parent` (-1: a root). A colour
  // component below 0 means none. Returns its node index.
  int AddPart(int parent, const TopoDS_Shape& shape, const std::string& name, double r, double g, double b) {
    TDF_Label l = st_->AddShape(shape, false);
    setName(l, name);
    if (r >= 0 && g >= 0 && b >= 0) ct_->SetColor(l, Quantity_Color(r, g, b, Quantity_TOC_sRGB), XCAFDoc_ColorGen);
    return add(parent, l);
  }

  bool WriteStep(const std::string& path) {
    try {
      st_->UpdateAssemblies();
      Interface_Static::SetCVal("write.step.unit", "MM");
      STEPCAFControl_Writer writer;
      writer.SetNameMode(true);
      writer.SetColorMode(true);
      if (!writer.Transfer(doc_, STEPControl_AsIs)) return fail("the shapes could not be converted to STEP");
      if (writer.Write(path.c_str()) != IFSelect_RetDone) return fail("the STEP file could not be written");
      return true;
    } catch (const Standard_Failure& e) {
      return fail(e.GetMessageString());
    } catch (...) {
      return fail("writing the STEP file failed");
    }
  }

  // brepMode false: trimmed surfaces (what most apps read); true: B-rep solids (MSBO).
  bool WriteIges(const std::string& path, bool brepMode) {
    try {
      st_->UpdateAssemblies();
      Interface_Static::SetCVal("write.iges.unit", "MM");
      Interface_Static::SetIVal("write.iges.brep.mode", brepMode ? 1 : 0);
      IGESCAFControl_Writer writer;
      writer.SetNameMode(true);
      writer.SetColorMode(true);
      if (!writer.Transfer(doc_)) return fail("the shapes could not be converted to IGES");
      if (!writer.Write(path.c_str())) return fail("the IGES file could not be written");
      return true;
    } catch (const Standard_Failure& e) {
      return fail(e.GetMessageString());
    } catch (...) {
      return fail("writing the IGES file failed");
    }
  }

  std::string Error() const { return error_; }

private:
  Handle(TDocStd_Document) doc_;
  Handle(XCAFDoc_ShapeTool) st_;
  Handle(XCAFDoc_ColorTool) ct_;
  std::vector<TDF_Label> nodes_;
  std::string error_;

  bool fail(const char* why) {
    error_ = why ? why : "failed";
    return false;
  }

  static void setName(const TDF_Label& l, const std::string& name) {
    if (!name.empty()) TDataStd_Name::Set(l, TCollection_ExtendedString(name.c_str(), Standard_True));
  }

  int add(int parent, const TDF_Label& l) {
    if (parent >= 0 && parent < (int)nodes_.size()) st_->AddComponent(nodes_[parent], l, TopLoc_Location());
    nodes_.push_back(l);
    return (int)nodes_.size() - 1;
  }
};
