import { placeItem } from './editor-model.js';

export const FINISHES = { matte: 'Matte', wood: 'Wood', fabric: 'Fabric', metal: 'Metal' };

// Offsets in metres from the centre that the user picks in the editor.
export const ROOM_SETS = [
  {
    id: 'living-room', label: 'Living room', pieces: [
      { model: 'kenney-loungesofa', x: 0, z: -0.85 },
      { model: 'kenney-tablecoffee', x: 0, z: 0.58 },
      { model: 'kenney-lamproundfloor', x: 1.47, z: -0.83 },
    ],
  },
  {
    id: 'bedroom', label: 'Bedroom', pieces: [
      { model: 'kenney-beddouble', x: 0, z: 0, size: [1.8, 2.05], height: 0.9 },
      { model: 'kenney-cabinetbed', x: -1.18, z: -0.63, size: [0.48, 0.42], height: 0.55 },
      { model: 'kenney-cabinetbed', x: 1.18, z: -0.63, size: [0.48, 0.42], height: 0.55 },
    ],
  },
  {
    id: 'home-office', label: 'Home office', pieces: [
      { model: 'kenney-desk', x: 0, z: -0.61, size: [1.42, 0.72], height: 0.75 },
      { model: 'kenney-chairdesk', x: 0, z: 0.54, size: [0.65, 0.67], height: 1.05 },
      { model: 'kenney-bookcaseopen', x: 1.22, z: -0.61, size: [0.66, 0.35], height: 1.8 },
    ],
  },
  {
    id: 'dining-room', label: 'Dining room', pieces: [
      { model: 'kenney-table', x: 0, z: 0, size: [1.62, 0.89], height: 0.76 },
      { model: 'kenney-chair', x: -0.46, z: 0.85, size: [0.46, 0.53], height: 0.9, rotation: 180 },
      { model: 'kenney-chair', x: 0.46, z: 0.85, size: [0.46, 0.53], height: 0.9, rotation: 180 },
      { model: 'kenney-chair', x: -0.46, z: -0.85, size: [0.46, 0.53], height: 0.9 },
      { model: 'kenney-chair', x: 0.46, z: -0.85, size: [0.46, 0.53], height: 0.9 },
    ],
  },
  {
    id: 'kitchen', label: 'Kitchen', pieces: [
      { model: 'kenney-kitchencabinetdrawer', x: -0.9, z: 0, size: [0.6, 0.62], height: 0.91 },
      { model: 'kenney-kitchensink', x: -0.3, z: 0, size: [0.6, 0.62], height: 0.91 },
      { model: 'kenney-kitchenstoveelectric', x: 0.3, z: 0, size: [0.6, 0.62], height: 0.91 },
      { model: 'kenney-kitchenfridge', x: 0.94, z: 0, size: [0.66, 0.68], height: 1.84 },
    ],
  },
  {
    id: 'bathroom', label: 'Bathroom', pieces: [
      { model: 'kenney-bathtub', x: 0, z: -0.7, size: [1.72, 0.75], height: 0.58 },
      { model: 'kenney-bathroomsink', x: -0.65, z: 0.5, size: [0.62, 0.51], height: 0.88, rotation: 180 },
      { model: 'kenney-toiletsquare', x: 0.57, z: 0.52, size: [0.43, 0.67], height: 0.78, rotation: 180 },
    ],
  },
];

export function roomSetModels(set, catalog) {
  const models = new Map(catalog.map((model) => [model.id, model]));
  return set.pieces.map((piece) => {
    const item = models.get(piece.model);
    return {
      ...piece,
      item: item && piece.size ? { ...item, size: piece.size, height: piece.height } : item,
    };
  });
}

export function roomSetDimensions(pieces) {
  const bounds = pieces.map(({ item, x, z, rotation }) => {
    const [w, d] = Math.abs(rotation % 180) === 90 ? [...item.size].reverse() : item.size;
    return [x - w / 2, z - d / 2, x + w / 2, z + d / 2];
  });
  return [
    Math.max(...bounds.map((b) => b[2])) - Math.min(...bounds.map((b) => b[0])),
    Math.max(...bounds.map((b) => b[3])) - Math.min(...bounds.map((b) => b[1])),
  ];
}

export function placeFurnishing(floor, point, model, finish = '') {
  const [, item] = placeItem(floor, point, 'furniture', model);
  if (Object.hasOwn(FINISHES, finish)) item.material = finish;
  return item;
}

export function placeRoomSet(floor, point, pieces) {
  return pieces.map(({ item: model, x, z, rotation = 0 }) => {
    const item = placeFurnishing(floor, [point[0] + x, point[1] + z], model);
    item.rotation = rotation;
    return item;
  });
}
