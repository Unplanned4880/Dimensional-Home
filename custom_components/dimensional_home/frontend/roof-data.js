export function roofHeight(roof, z) {
  if (roof.type === 'gable')
    return (
      roof.north_height +
      Math.max(0, roof.depth / 2 - Math.abs(z - roof.center[1])) * Math.abs(roof.slope)
    );
  return roof.north_height + z * roof.slope;
}

export function roofPlanes(roof) {
  const z = roof.center[1],
    half = roof.depth / 2,
    start = z - half,
    end = z + half;
  return roof.type === 'gable'
    ? [
        [start, z],
        [z, end],
      ]
    : [[start, end]];
}

// Projects list any number of extensions; a single extension object is also accepted.
export function roofExtensions(roof) {
  return roof.extensions ?? (roof.bathroom_extension ? [roof.bathroom_extension] : []);
}
