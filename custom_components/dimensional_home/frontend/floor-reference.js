const MAX_IMAGE_LENGTH = 320_000;
const MAX_FILE_SIZE = 25_000_000;
const JPEG = /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/;
const inRange = (n, min, max) => Number.isFinite(n) && n >= min && n <= max;

export function validateReference(reference) {
  if (reference == null) return;
  if (
    typeof reference.src !== 'string' ||
    reference.src.length > MAX_IMAGE_LENGTH ||
    !JPEG.test(reference.src) ||
    !Array.isArray(reference.origin) ||
    reference.origin.length !== 2 ||
    !reference.origin.every((n) => inRange(n, -500, 500)) ||
    !inRange(reference.width, 0.1, 500) ||
    !inRange(reference.depth, 0.1, 500) ||
    !inRange(reference.rotation, -180, 180) ||
    !inRange(reference.opacity, 0.05, 1) ||
    typeof reference.locked !== 'boolean'
  ) {
    throw Error('Invalid floor plan reference image.');
  }
}

export async function makeReference(file, [x, z, width, depth]) {
  if (file.size > MAX_FILE_SIZE || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type))
    throw Error('Choose a PNG, JPEG or WebP image under 25 MB.');

  const url = URL.createObjectURL(file);
  const image = new Image();
  let src;
  try {
    image.src = url;
    await image.decode();
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) throw Error('Cannot encode the floor plan image in this browser.');
    for (const maxSide of [2048, 1536, 1024, 768, 512, 320]) {
      const reduction = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight));
      canvas.width = Math.max(1, Math.round(image.naturalWidth * reduction));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * reduction));
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      src = canvas.toDataURL('image/jpeg', 0.82);
      if (src.length <= MAX_IMAGE_LENGTH) break;
    }
  } finally {
    URL.revokeObjectURL(url);
  }

  const scale = Math.min(width / image.naturalWidth, depth / image.naturalHeight);
  const imageWidth = image.naturalWidth * scale;
  const imageDepth = image.naturalHeight * scale;
  const reference = {
    src,
    origin: [x + (width - imageWidth) / 2, z + (depth - imageDepth) / 2],
    width: imageWidth,
    depth: imageDepth,
    rotation: 0,
    opacity: 0.55,
    locked: false,
  };
  validateReference(reference);
  return reference;
}

export function calibrateReference(reference, first, second, meters) {
  const current = Math.hypot(second[0] - first[0], second[1] - first[1]);
  if (reference.locked || !inRange(meters, 0.05, 500) || !Number.isFinite(current) || current < 0.01)
    throw Error('Choose two distinct points and enter a distance between 0.05 and 500 m.');
  const ratio = meters / current;
  const calibrated = {
    ...reference,
    origin: reference.origin.map((n, axis) => first[axis] + (n - first[axis]) * ratio),
    width: reference.width * ratio,
    depth: reference.depth * ratio,
  };
  validateReference(calibrated);
  return calibrated;
}

export function referenceCorners({ origin: [x, z], width, depth, rotation }) {
  const angle = (rotation * Math.PI) / 180;
  const sin = Math.sin(angle), cos = Math.cos(angle);
  return [[0, 0], [width, 0], [width, depth], [0, depth]].map(([dx, dz]) => [
    x + dx * cos - dz * sin,
    z + dx * sin + dz * cos,
  ]);
}

export function geometrySnap(point, segments, tolerance, anchor, gridPoint = point) {
  const endpoints = segments.flat();
  const nearest = (candidates, maxDistance) => {
    let result = null;
    for (const candidate of candidates) {
      const gap = Math.hypot(point[0] - candidate[0], point[1] - candidate[1]);
      if (gap < maxDistance) {
        result = candidate;
        maxDistance = gap;
      }
    }
    return result;
  };
  const endpoint = nearest(endpoints, tolerance);
  if (endpoint) return [...endpoint];

  let edge = null;
  let bestGap = tolerance * 0.65;
  for (const [a, b] of segments) {
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const offset = ((point[0] - a[0]) * dx + (point[1] - a[1]) * dz) / (dx * dx + dz * dz);
    if (!(offset > 0 && offset < 1)) continue;
    const projection = [a[0] + offset * dx, a[1] + offset * dz];
    const gap = Math.hypot(point[0] - projection[0], point[1] - projection[1]);
    if (gap < bestGap) {
      edge = { projection, a, b };
      bestGap = gap;
    }
  }
  if (edge) {
    const { projection, a, b } = edge;
    return projection.map((n, axis) =>
      a[1 - axis] === b[1 - axis] && gridPoint[axis] >= Math.min(a[axis], b[axis]) &&
      gridPoint[axis] <= Math.max(a[axis], b[axis]) ? gridPoint[axis] : n,
    );
  }

  let aligned = false;
  const result = point.map((n, axis) => {
    let closest = gridPoint[axis], gap = tolerance * 0.5;
    for (const candidate of anchor ? [anchor, ...endpoints] : endpoints) {
      const distance = Math.abs(candidate[axis] - n);
      if (distance < gap) {
        closest = candidate[axis];
        gap = distance;
        aligned = true;
      }
    }
    return closest;
  });
  return aligned ? result : null;
}
