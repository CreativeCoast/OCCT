// Created on: 2000-10-05
// Created by: Andrey BETENEV
// Copyright (c) 2000-2014 OPEN CASCADE SAS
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
// Modified 2026-12-26 by Creative Coast Limited for LeoPix: IMPLEMENT_STANDARD_RTTIEXT written out by hand.
// The change comes from opencascade.js 3.1.0 (src/patches/patch_stepcaf_dyntype.py), LGPL-2.1.

#include <Interface_Static.hxx>
#include <Standard_Type.hxx>
#include <STEPCAFControl_ActorWrite.hxx>
#include <STEPCAFControl_Controller.hxx>
#include <XSAlgo.hxx>

#include <mutex>

// OCJS_STEPCAF_RTTI_PATCH_MARKER: explicit RTTI replaces IMPLEMENT_STANDARD_RTTIEXT (see src/patches/patch_stepcaf_dyntype.py)
OCCT_CHECK_BASE_CLASS(STEPCAFControl_Controller, STEPControl_Controller)
namespace
{
const occ::handle<Standard_Type>& steocaf_control_controller_type_descriptor()
{
  static const occ::handle<Standard_Type> THE_TYPE_INSTANCE =
    Standard_Type::Register(typeid(STEPCAFControl_Controller),
                            STEPCAFControl_Controller::get_type_name(),
                            sizeof(STEPCAFControl_Controller),
                            STEPControl_Controller::get_type_descriptor());
  return THE_TYPE_INSTANCE;
}
} // namespace

const occ::handle<Standard_Type>& STEPCAFControl_Controller::get_type_descriptor()
{
  return steocaf_control_controller_type_descriptor();
}

const occ::handle<Standard_Type>& STEPCAFControl_Controller::DynamicType() const
{
  return steocaf_control_controller_type_descriptor();
}

//=================================================================================================

STEPCAFControl_Controller::STEPCAFControl_Controller()
{
  occ::handle<STEPCAFControl_ActorWrite> ActWrite = new STEPCAFControl_ActorWrite;
  myAdaptorWrite                                  = ActWrite;
}

//=================================================================================================

bool STEPCAFControl_Controller::Init()
{
  static std::mutex           aMutex;
  std::lock_guard<std::mutex> aLock(aMutex);
  {
    static bool inic = false;
    if (inic)
    {
      return true;
    }
    inic = true;
  }
  // self-registering
  occ::handle<STEPCAFControl_Controller> STEPCTL = new STEPCAFControl_Controller;
  // do XSAlgo::Init, cause it does not called before.
  XSAlgo::Init();
  // do something to avoid warnings...
  STEPCTL->AutoRecord();

  //-----------------------------------------------------------
  // Few variables for advanced control of translation process
  //-----------------------------------------------------------

  // Indicates whether to write sub-shape names to 'Name' attributes of
  // STEP Representation Items
  Interface_Static::Init("stepcaf", "write.stepcaf.subshapes.name", 'e', "");
  Interface_Static::Init("stepcaf", "write.stepcaf.subshapes.name", '&', "enum 0");
  Interface_Static::Init("stepcaf", "write.stepcaf.subshapes.name", '&', "eval Off"); // 0
  Interface_Static::Init("stepcaf", "write.stepcaf.subshapes.name", '&', "eval On");  // 1
  Interface_Static::SetIVal("write.stepcaf.subshapes.name", 0); // Disabled by default

  // Indicates whether to read sub-shape names from 'Name' attributes of
  // STEP Representation Items
  Interface_Static::Init("stepcaf", "read.stepcaf.subshapes.name", 'e', "");
  Interface_Static::Init("stepcaf", "read.stepcaf.subshapes.name", '&', "enum 0");
  Interface_Static::Init("stepcaf", "read.stepcaf.subshapes.name", '&', "eval Off"); // 0
  Interface_Static::Init("stepcaf", "read.stepcaf.subshapes.name", '&', "eval On");  // 1
  Interface_Static::SetIVal("read.stepcaf.subshapes.name", 0); // Disabled by default

  return true;
}
