// Created by: Peter KURNEV
// Copyright (c) 2014 OPEN CASCADE SAS
//
// This file is part of Open CASCADE Technology software library.
//
// This library is free software; you can redistribute it and/or modify it under
// the terms of the GNU Lesser General Public License version 2.1 as published
// by the Free Software Foundation, with special exception defined in the file
// OCCT_LGPL_EXCEPTION.txt. Consult the file LICENSE_LGPL_21.txt included in OCCT
// distribution for complete text of the license and disclaimer of any warranty.
//
// Alternatively, this file may be used under the terms of Open CASCADE
// commercial license or contractual agreement.
//
// Modified 2026-12-26 by Creative Coast Limited for LeoPix: using declarations replaced with forwarding methods Embind can bind.
// The change comes from opencascade.js 3.1.0 (src/patches/patch_using_statements.py), LGPL-2.1.

#ifndef _BRepAlgoAPI_Algo_HeaderFile
#define _BRepAlgoAPI_Algo_HeaderFile

#include <Standard.hxx>
#include <Standard_DefineAlloc.hxx>
#include <Standard_Handle.hxx>

#include <Standard_Integer.hxx>
#include <BRepBuilderAPI_MakeShape.hxx>
#include <BOPAlgo_Options.hxx>

class TopoDS_Shape;

//! Provides the root interface for the API algorithms

class BRepAlgoAPI_Algo : public BRepBuilderAPI_MakeShape, protected BOPAlgo_Options
{
public:
  DEFINE_STANDARD_ALLOC

  //! Returns a shape built by the shape construction algorithm.
  //! Does not check if the shape is built.
  Standard_EXPORT const TopoDS_Shape& Shape() override;

  // Provide access to methods of protected base class BOPAlgo_Options
  // (inherited as protected to avoid problems with SWIG wrapper)
  // using BOPAlgo_Options -- replaced with explicit forwarding for Embind
  void Clear() override { BOPAlgo_Options::Clear(); }
  void ClearWarnings() { BOPAlgo_Options::ClearWarnings(); }
  void DumpErrors(Standard_OStream& theOS) const { BOPAlgo_Options::DumpErrors(theOS); }
  void DumpWarnings(Standard_OStream& theOS) const { BOPAlgo_Options::DumpWarnings(theOS); }
  double FuzzyValue() const { return BOPAlgo_Options::FuzzyValue(); }
  const occ::handle<Message_Report>& GetReport () const { return BOPAlgo_Options::GetReport(); }
  bool HasError (const occ::handle<Standard_Type>& theType) const { return BOPAlgo_Options::HasError(theType); }
  bool HasErrors() const { return BOPAlgo_Options::HasErrors(); }
  bool HasWarning (const occ::handle<Standard_Type>& theType) const { return BOPAlgo_Options::HasWarning(theType); }
  bool HasWarnings() const { return BOPAlgo_Options::HasWarnings(); }
  bool RunParallel() const { return BOPAlgo_Options::RunParallel(); }
  void SetFuzzyValue(const double theFuzz) { BOPAlgo_Options::SetFuzzyValue(theFuzz); }
  void SetRunParallel(const bool theFlag) { BOPAlgo_Options::SetRunParallel(theFlag); }
  void SetUseOBB(const bool theUseOBB) { BOPAlgo_Options::SetUseOBB(theUseOBB); }

protected:
  //! Empty constructor
  Standard_EXPORT BRepAlgoAPI_Algo();

  //! Destructor
  Standard_EXPORT ~BRepAlgoAPI_Algo() override;

  //! Empty constructor
  Standard_EXPORT BRepAlgoAPI_Algo(const occ::handle<NCollection_BaseAllocator>& theAllocator);
};

#endif // _BRepAlgoAPI_Algo_HeaderFile
