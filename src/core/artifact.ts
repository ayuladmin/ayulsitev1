/** Dimensions of the installation, in metres. Everything else is derived from these. */
export const ARTIFACT = {
  layers: 84,
  glassBottom: 0.012,
  glassTop: 1.918,
  glassHalfWidth: 0.446, // frosted body of each sheet, between the rods
  edgeHalfWidth: 0.4795, // polished edge, which passes through the rods
  frontZ: 0.2,
  rodX: 0.4575,
  rodZ: 0.172,
  rodTop: 1.954,
  rodRadius: 0.0062,
  finialRadius: 0.0155,
  baseHalfWidth: 0.508,
  baseHeight: 0.04,
  baseHalfDepth: 0.2,
  figureLift: 0.034, // the figure hovers just clear of the base
  /** base underside to finial top */
  height: 0.04 + 1.954 + 0.031,
} as const;

export const CAMERA = { distance: 8.4, eye: 1.27, near: 1, far: 30 } as const;
