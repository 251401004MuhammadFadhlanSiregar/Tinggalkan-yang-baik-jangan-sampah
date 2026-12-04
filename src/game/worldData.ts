import type {
  BoxObstacle,
  CircleObstacle,
  DropTargetSpec,
  GeneralBinSpec,
  ReturnItemSpec,
  SpotSpec,
  TidyTaskSpec,
  TrashItemSpec,
  WipeTaskSpec,
} from './types';

export const WORLD_BOUND = 34;

export interface TablePlacement {
  id: string;
  x: number;
  z: number;
  umbrellaColor: number;
}

export interface BenchPlacement {
  id: string;
  x: number;
  z: number;
  rotationY: number;
}

export interface DeskPlacement {
  id: string;
  x: number;
  z: number;
}

export interface TreePlacement {
  id: string;
  x: number;
  z: number;
  scale: number;
  variant: 'pine' | 'round';
}

export interface LampPlacement {
  id: string;
  x: number;
  z: number;
}

// Zone 1: KANTIN (South-West around x: -21..-6, z: 4..18)
export const CANTEEN_TABLES: TablePlacement[] = [
  { id: 'ct1', x: -17, z: 7.5, umbrellaColor: 0xe66a3c },
  { id: 'ct2', x: -11.5, z: 7.5, umbrellaColor: 0x2d8a6e },
  { id: 'ct3', x: -17, z: 13.5, umbrellaColor: 0xd99b26 },
  { id: 'ct4', x: -11.5, z: 13.5, umbrellaColor: 0x3b7fb8 },
  { id: 'ct5', x: -21.5, z: 10.5, umbrellaColor: 0xc95a6b },
];

export const CANTEEN_STALL = {
  x: -14.5,
  z: 19.2,
  width: 11,
  depth: 3.2,
};

// Zone 2: TAMAN / AREA NONGKRONG (North-Central around x: -12..12, z: -22..-6)
export const GARDEN_POND = {
  x: 0,
  z: -15,
  radius: 3.6,
};

export const GARDEN_BENCHES: BenchPlacement[] = [
  { id: 'gb1', x: -7.5, z: -11, rotationY: Math.PI * 0.25 },
  { id: 'gb2', x: 7.5, z: -11, rotationY: -Math.PI * 0.25 },
  { id: 'gb3', x: -7.5, z: -19, rotationY: Math.PI * 0.75 },
  { id: 'gb4', x: 7.5, z: -19, rotationY: -Math.PI * 0.75 },
  { id: 'gb5', x: 0, z: -22.2, rotationY: 0 },
];

// Zone 3: RUANG KELAS (East around x: 10..24, z: 3..17, open front facing West -X)
export const CLASSROOM_BOUNDS = {
  minX: 10.5,
  maxX: 23.5,
  minZ: 3.5,
  maxZ: 16.5,
  floorY: 0.08,
  wallHeight: 4.4,
};

export const CLASSROOM_DESKS: DeskPlacement[] = [
  { id: 'cd1', x: 13.6, z: 6.4 },
  { id: 'cd2', x: 13.6, z: 10.0 },
  { id: 'cd3', x: 13.6, z: 13.6 },
  { id: 'cd4', x: 17.6, z: 6.4 },
  { id: 'cd5', x: 17.6, z: 10.0 },
  { id: 'cd6', x: 17.6, z: 13.6 },
];

export const TEACHER_DESK = {
  x: 20.7,
  z: 10.0,
};

// Central Plaza Landmark (Campus Eco-Clocktower)
export const CENTRAL_MONUMENT = {
  x: 0,
  z: 0,
  radius: 1.9,
};

// ONE single general bin model ("TONG SAMPAH") placed cleanly around each zone
export const GENERAL_BINS: GeneralBinSpec[] = [
  // Kantin
  { id: 'bin_kantin_1', zone: 'kantin', x: -6.8, z: 11.4, rotationY: Math.PI * 0.5 },
  { id: 'bin_kantin_2', zone: 'kantin', x: -19.2, z: 15.8, rotationY: 0 },
  // Taman
  { id: 'bin_taman_1', zone: 'taman', x: 5.2, z: -7.2, rotationY: 0 },
  { id: 'bin_taman_2', zone: 'taman', x: -5.2, z: -7.2, rotationY: 0 },
  // Ruang Kelas
  { id: 'bin_kelas_1', zone: 'kelas', x: 8.4, z: 5.8, rotationY: Math.PI * 0.5 },
  { id: 'bin_kelas_2', zone: 'kelas', x: 8.4, z: 14.4, rotationY: Math.PI * 0.5 },
];

// 6 Campus Spots (2 per Chapter)
export const CAMPUS_SPOTS: SpotSpec[] = [
  // Bab 1: Kantin
  {
    id: 'spot_k1',
    missionIndex: 0,
    zone: 'kantin',
    name: 'Meja 4',
    x: -11.5,
    z: 7.5,
    radius: 4.9,
  },
  {
    id: 'spot_k2',
    missionIndex: 0,
    zone: 'kantin',
    name: 'Meja Sebelah',
    x: -17.0,
    z: 7.8,
    radius: 4.9,
  },
  // Bab 2: Taman
  {
    id: 'spot_t1',
    missionIndex: 1,
    zone: 'taman',
    name: 'Bangku Barat',
    x: -6.8,
    z: -14.2,
    radius: 6.4,
  },
  {
    id: 'spot_t2',
    missionIndex: 1,
    zone: 'taman',
    name: 'Bangku Timur',
    x: 6.0,
    z: -14.4,
    radius: 6.4,
  },
  // Bab 3: Ruang Kelas
  {
    id: 'spot_c1',
    missionIndex: 2,
    zone: 'kelas',
    name: 'Deret Meja Raka',
    x: 15.5,
    z: 10.0,
    radius: 5.2,
  },
  {
    id: 'spot_c2',
    missionIndex: 2,
    zone: 'kelas',
    name: 'Meja Guru & Papan Tulis',
    x: 21.1,
    z: 10.0,
    radius: 4.3,
  },
];

// Drop-off Targets for KEMBALIKAN actions (Rak Nampan, Pemilik, Kotak Barang Tertinggal)
export const DROP_TARGETS: DropTargetSpec[] = [
  {
    id: 'drop_tray_rack',
    missionIndex: 0,
    zone: 'kantin',
    kind: 'tray_rack',
    name: 'Rak Pengembalian Nampan',
    x: -9.8,
    z: 15.6,
    rotationY: Math.PI,
  },
  {
    id: 'drop_kantin_owner',
    missionIndex: 0,
    zone: 'kantin',
    kind: 'owner_npc',
    name: 'Mahasiswa di Meja Sebelah',
    x: -16.8,
    z: 12.0,
    rotationY: 0,
  },
  {
    id: 'drop_taman_nadia',
    missionIndex: 1,
    zone: 'taman',
    kind: 'owner_npc',
    name: 'Nadia',
    x: -5.6,
    z: -9.8,
    rotationY: 0.7,
  },
  {
    id: 'drop_lost_taman',
    missionIndex: 1,
    zone: 'taman',
    kind: 'lost_found_box',
    name: 'Kotak Barang Tertinggal (Taman)',
    x: -2.6,
    z: -7.2,
    rotationY: 0,
  },
  {
    id: 'drop_lost_kelas',
    missionIndex: 2,
    zone: 'kelas',
    kind: 'lost_found_box',
    name: 'Kotak Barang Tertinggal (Koridor)',
    x: 9.2,
    z: 12.6,
    rotationY: Math.PI * 0.5,
  },
];

// Action 2: LAP / HAPUS tasks (hold E ~2s)
export const INITIAL_WIPE_TASKS: WipeTaskSpec[] = [
  {
    id: 'wipe_k1',
    spotId: 'spot_k1',
    missionIndex: 0,
    zone: 'kantin',
    kind: 'table_stain',
    name: 'Noda Saus & Tumpahan',
    checklistLabel: 'Lap noda meja',
    actionVerb: 'LAP',
    x: -11.15,
    y: 0.85,
    z: 7.22,
    interactX: -11.15,
    interactZ: 7.22,
    interactRadius: 2.65,
  },
  {
    id: 'wipe_t1',
    spotId: 'spot_t1',
    missionIndex: 1,
    zone: 'taman',
    kind: 'bench_dirt',
    name: 'Noda Kotor di Bangku',
    checklistLabel: 'Lap bangku kotor',
    actionVerb: 'LAP',
    x: -7.5,
    y: 0.58,
    z: -11.0,
    interactX: -7.5,
    interactZ: -11.0,
    interactRadius: 2.65,
  },
  {
    id: 'wipe_c2',
    spotId: 'spot_c2',
    missionIndex: 2,
    zone: 'kelas',
    kind: 'whiteboard_chalk',
    name: 'Tulisan Kapur Papan Tulis',
    checklistLabel: 'Hapus papan tulis',
    actionVerb: 'HAPUS',
    x: 23.14,
    y: 2.15,
    z: 10.0,
    interactX: 22.3,
    interactZ: 10.0,
    interactRadius: 2.75,
  },
];

// Action 3: RAPIKAN tasks (tap E on displaced objects)
export const INITIAL_TIDY_TASKS: TidyTaskSpec[] = [
  // Bab 1: 2 crooked chairs around Meja 4
  {
    id: 'tidy_k1_chair1',
    spotId: 'spot_k1',
    missionIndex: 0,
    zone: 'kantin',
    kind: 'canteen_chair',
    name: 'Kursi Meja 4 (Utara)',
    checklistGroup: 'Rapikan kursi',
    x: -12.35,
    y: 0,
    z: 5.55,
    targetX: -11.5,
    targetY: 0,
    targetZ: 5.95,
    messyRotY: 0.55,
    tidyRotY: 0,
  },
  {
    id: 'tidy_k1_chair2',
    spotId: 'spot_k1',
    missionIndex: 0,
    zone: 'kantin',
    kind: 'canteen_chair',
    name: 'Kursi Meja 4 (Selatan)',
    checklistGroup: 'Rapikan kursi',
    x: -10.65,
    y: 0,
    z: 9.45,
    targetX: -11.5,
    targetY: 0,
    targetZ: 9.05,
    messyRotY: Math.PI - 0.52,
    tidyRotY: Math.PI,
  },
  // Bab 2: 1 tilted flower pot (Spot 1) + 1 shifted garden bench (Spot 2)
  {
    id: 'tidy_t1_pot',
    spotId: 'spot_t1',
    missionIndex: 1,
    zone: 'taman',
    kind: 'flower_pot',
    name: 'Pot Bunga Miring',
    checklistGroup: 'Tegakkan pot bunga',
    x: -9.2,
    y: 0,
    z: -12.3,
    targetX: -9.2,
    targetY: 0,
    targetZ: -12.3,
    messyRotY: 0.35,
    tidyRotY: 0,
    messyTiltZ: 0.68,
  },
  {
    id: 'tidy_t2_bench',
    spotId: 'spot_t2',
    missionIndex: 1,
    zone: 'taman',
    kind: 'garden_bench',
    name: 'Bangku Taman Geser',
    checklistGroup: 'Luruskan bangku geser',
    x: 7.9,
    y: 0,
    z: -10.65,
    targetX: 7.5,
    targetY: 0,
    targetZ: -11.0,
    messyRotY: -Math.PI * 0.25 + 0.42,
    tidyRotY: -Math.PI * 0.25,
    benchId: 'gb2',
  },
  // Bab 3: 3 tilted classroom desks (Spot 1) + markers & eraser on teacher desk (Spot 2)
  {
    id: 'tidy_c1_desk1',
    spotId: 'spot_c1',
    missionIndex: 2,
    zone: 'kelas',
    kind: 'classroom_desk',
    name: 'Meja Miring (Baris Kiri)',
    checklistGroup: 'Luruskan meja',
    x: 13.6,
    y: 0.08,
    z: 6.4,
    targetX: 13.6,
    targetY: 0.08,
    targetZ: 6.4,
    messyRotY: 0.28,
    tidyRotY: 0,
    deskId: 'cd1',
  },
  {
    id: 'tidy_c1_desk2',
    spotId: 'spot_c1',
    missionIndex: 2,
    zone: 'kelas',
    kind: 'classroom_desk',
    name: 'Meja Miring (Baris Tengah)',
    checklistGroup: 'Luruskan meja',
    x: 17.6,
    y: 0.08,
    z: 10.0,
    targetX: 17.6,
    targetY: 0.08,
    targetZ: 10.0,
    messyRotY: -0.3,
    tidyRotY: 0,
    deskId: 'cd5',
  },
  {
    id: 'tidy_c1_desk3',
    spotId: 'spot_c1',
    missionIndex: 2,
    zone: 'kelas',
    kind: 'classroom_desk',
    name: 'Meja Miring (Baris Kanan)',
    checklistGroup: 'Luruskan meja',
    x: 13.6,
    y: 0.08,
    z: 13.6,
    targetX: 13.6,
    targetY: 0.08,
    targetZ: 13.6,
    messyRotY: 0.26,
    tidyRotY: 0,
    deskId: 'cd3',
  },
  {
    id: 'tidy_c2_markers',
    spotId: 'spot_c2',
    missionIndex: 2,
    zone: 'kelas',
    kind: 'teacher_markers',
    name: 'Spidol & Penghapus Berserakan',
    checklistGroup: 'Rapikan spidol & penghapus',
    x: 20.7,
    y: 0.94,
    z: 10.0,
    targetX: 20.7,
    targetY: 0.94,
    targetZ: 10.0,
    messyRotY: 0.45,
    tidyRotY: 0,
  },
];

// Action 4: KEMBALIKAN items (tray + left-behind personal items — NOT trash!)
export const INITIAL_RETURN_ITEMS: ReturnItemSpec[] = [
  {
    id: 'ret_k1_tray',
    spotId: 'spot_k1',
    missionIndex: 0,
    zone: 'kantin',
    kind: 'tray',
    name: 'Nampan Makan Bekas',
    checklistLabel: 'Balikin nampan',
    ownerLabel: 'Rak Pengembalian Nampan',
    isTray: true,
    x: -11.55,
    y: 0.86,
    z: 7.55,
    acceptedTargetIds: ['drop_tray_rack'],
  },
  {
    id: 'ret_k2_tumbler',
    spotId: 'spot_k2',
    missionIndex: 0,
    zone: 'kantin',
    kind: 'tumbler',
    name: 'Tumbler Biru Tertinggal',
    checklistLabel: 'Kembalikan tumbler',
    ownerLabel: 'Mahasiswa di Meja Sebelah',
    x: -17.45,
    y: 0.88,
    z: 7.15,
    acceptedTargetIds: ['drop_kantin_owner'],
  },
  {
    id: 'ret_t1_book',
    spotId: 'spot_t1',
    missionIndex: 1,
    zone: 'taman',
    kind: 'book',
    name: 'Buku Catatan Tertinggal',
    checklistLabel: 'Kembalikan buku',
    ownerLabel: 'Nadia / Kotak Barang Tertinggal',
    x: -7.95,
    y: 0.62,
    z: -11.45,
    acceptedTargetIds: ['drop_taman_nadia', 'drop_lost_taman'],
  },
  {
    id: 'ret_c1_charger',
    spotId: 'spot_c1',
    missionIndex: 2,
    zone: 'kelas',
    kind: 'charger',
    name: 'Charger Laptop Tertinggal',
    checklistLabel: 'Antar charger tertinggal',
    ownerLabel: 'Kotak Barang Tertinggal (Koridor)',
    x: 17.6,
    y: 0.92,
    z: 6.85,
    acceptedTargetIds: ['drop_lost_kelas'],
  },
];

// Decorative Trees (clear of all paths, spawns, and zone interiors)
export const CAMPUS_TREES: TreePlacement[] = [
  { id: 't1', x: -12.5, z: -14.5, scale: 1.15, variant: 'round' },
  { id: 't2', x: 12.5, z: -14.5, scale: 1.1, variant: 'round' },
  { id: 't3', x: -11.5, z: -22.5, scale: 1.25, variant: 'pine' },
  { id: 't4', x: 11.5, z: -22.5, scale: 1.2, variant: 'pine' },
  { id: 't5', x: -4.5, z: -24.5, scale: 1.0, variant: 'round' },
  { id: 't6', x: 4.5, z: -24.5, scale: 1.05, variant: 'round' },
  { id: 't7', x: -24.5, z: 5.5, scale: 1.15, variant: 'round' },
  { id: 't8', x: -24.5, z: 16.5, scale: 1.2, variant: 'pine' },
  { id: 't9', x: -16.5, z: -2.0, scale: 1.0, variant: 'round' },
  { id: 't10', x: 15.5, z: -2.5, scale: 1.05, variant: 'round' },
  { id: 't11', x: 26.8, z: 5.0, scale: 1.2, variant: 'pine' },
  { id: 't12', x: 26.8, z: 15.0, scale: 1.15, variant: 'round' },
  { id: 't13', x: -4.5, z: 21.5, scale: 1.1, variant: 'round' },
  { id: 't14', x: 4.5, z: 21.5, scale: 1.15, variant: 'pine' },
  { id: 't15', x: 14.0, z: 22.0, scale: 1.05, variant: 'round' },
];

export const CAMPUS_LAMPS: LampPlacement[] = [
  { id: 'l1', x: -4.5, z: 4.5 },
  { id: 'l2', x: 4.5, z: 4.5 },
  { id: 'l3', x: -4.5, z: -5.5 },
  { id: 'l4', x: 4.5, z: -5.5 },
  { id: 'l5', x: -9.0, z: 16.8 },
  { id: 'l6', x: 8.8, z: 15.6 },
];

// All 26 Mission Trash Items across the 3 zones (NO category labels — names only)
export const INITIAL_TRASH_ITEMS: TrashItemSpec[] = [
  // === BAB 1: KANTIN (8 items: 4 on Meja 4 + 4 on Meja Sebelah) ===
  {
    id: 'm1_1',
    spotId: 'spot_k1',
    missionIndex: 0,
    zone: 'kantin',
    kind: 'plastic_cup',
    name: 'Gelas Plastik Es Teh',
    x: -12.05,
    y: 0.88,
    z: 7.25,
  },
  {
    id: 'm1_2',
    spotId: 'spot_k1',
    missionIndex: 0,
    zone: 'kantin',
    kind: 'food_box',
    name: 'Sisa Nasi & Sayur',
    x: -10.95,
    y: 0.88,
    z: 7.75,
  },
  {
    id: 'm1_5',
    spotId: 'spot_k1',
    missionIndex: 0,
    zone: 'kantin',
    kind: 'plastic_bottle',
    name: 'Botol Air Mineral',
    x: -12.0,
    y: 0.88,
    z: 7.85,
  },
  {
    id: 'm1_8',
    spotId: 'spot_k1',
    missionIndex: 0,
    zone: 'kantin',
    kind: 'mixed_trash',
    name: 'Bungkus Saus & Sedotan',
    x: -11.3,
    y: 0.88,
    z: 7.9,
  },
  {
    id: 'm1_3',
    spotId: 'spot_k2',
    missionIndex: 0,
    zone: 'kantin',
    kind: 'dirty_tissue',
    name: 'Tisu Kotor Berminyak',
    x: -16.5,
    y: 0.88,
    z: 7.3,
  },
  {
    id: 'm1_4',
    spotId: 'spot_k2',
    missionIndex: 0,
    zone: 'kantin',
    kind: 'plastic_wrapper',
    name: 'Bungkus Makanan Plastik',
    x: -17.45,
    y: 0.88,
    z: 7.85,
  },
  {
    id: 'm1_6',
    spotId: 'spot_k2',
    missionIndex: 0,
    zone: 'kantin',
    kind: 'food_tissue',
    name: 'Sisa Buah & Kulit Pisang',
    x: -16.95,
    y: 0.88,
    z: 7.1,
  },
  {
    id: 'm1_7',
    spotId: 'spot_k2',
    missionIndex: 0,
    zone: 'kantin',
    kind: 'soda_can',
    name: 'Kaleng Minuman',
    x: -16.55,
    y: 0.88,
    z: 7.9,
  },

  // === BAB 2: TAMAN (10 items: 5 Bangku Barat + 5 Bangku Timur; 3 isOthersTrash) ===
  {
    id: 'm2_1',
    spotId: 'spot_t1',
    missionIndex: 1,
    zone: 'taman',
    kind: 'plastic_cup',
    name: 'Gelas Kopi Plastik',
    x: -6.9,
    y: 0.56,
    z: -10.5,
  },
  {
    id: 'm2_2',
    spotId: 'spot_t1',
    missionIndex: 1,
    zone: 'taman',
    kind: 'plastic_wrapper',
    name: 'Bungkus Snack',
    x: -5.4,
    y: 0.14,
    z: -12.4,
  },
  {
    id: 'm2_3',
    spotId: 'spot_t1',
    missionIndex: 1,
    zone: 'taman',
    kind: 'leaf_pile',
    name: 'Tumpukan Daun & Sisa Roti',
    x: -4.8,
    y: 0.14,
    z: -15.8,
  },
  {
    id: 'm2_6',
    spotId: 'spot_t1',
    missionIndex: 1,
    zone: 'taman',
    kind: 'cigarette_butt',
    name: 'Puntung & Abu',
    x: -6.8,
    y: 0.56,
    z: -18.5,
    isOthersTrash: true,
  },
  {
    id: 'm2_9',
    spotId: 'spot_t1',
    missionIndex: 1,
    zone: 'taman',
    kind: 'food_tissue',
    name: 'Kulit Jeruk & Tisu Makan',
    x: -4.2,
    y: 0.14,
    z: -18.0,
  },
  {
    id: 'm2_4',
    spotId: 'spot_t2',
    missionIndex: 1,
    zone: 'taman',
    kind: 'used_mask',
    name: 'Masker Bekas Pakai',
    x: 6.9,
    y: 0.56,
    z: -10.5,
    isOthersTrash: true,
  },
  {
    id: 'm2_5',
    spotId: 'spot_t2',
    missionIndex: 1,
    zone: 'taman',
    kind: 'plastic_bottle',
    name: 'Botol Minuman Ringan',
    x: 5.5,
    y: 0.14,
    z: -13.6,
  },
  {
    id: 'm2_7',
    spotId: 'spot_t2',
    missionIndex: 1,
    zone: 'taman',
    kind: 'soda_can',
    name: 'Kaleng Soda Kosong',
    x: 6.8,
    y: 0.56,
    z: -18.5,
  },
  {
    id: 'm2_8',
    spotId: 'spot_t2',
    missionIndex: 1,
    zone: 'taman',
    kind: 'food_box',
    name: 'Sisa Gorengan di Kertas',
    x: 3.6,
    y: 0.14,
    z: -17.4,
    isOthersTrash: true,
  },
  {
    id: 'm2_10',
    spotId: 'spot_t2',
    missionIndex: 1,
    zone: 'taman',
    kind: 'dirty_tissue',
    name: 'Tisu Kotor di Rumput',
    x: 4.5,
    y: 0.14,
    z: -16.0,
  },

  // === BAB 3: RUANG KELAS (8 items: 6 Deret Meja Raka + 2 Meja Guru) ===
  {
    id: 'm3_1',
    spotId: 'spot_c1',
    missionIndex: 2,
    zone: 'kelas',
    kind: 'plastic_bottle',
    name: 'Botol Minum Tertinggal',
    x: 13.6,
    y: 0.92,
    z: 6.4,
    isOthersTrash: true,
  },
  {
    id: 'm3_2',
    spotId: 'spot_c1',
    missionIndex: 2,
    zone: 'kelas',
    kind: 'dirty_tissue',
    name: 'Tisu Bekas di Meja',
    x: 13.6,
    y: 0.92,
    z: 10.0,
    isOthersTrash: true,
  },
  {
    id: 'm3_3',
    spotId: 'spot_c1',
    missionIndex: 2,
    zone: 'kelas',
    kind: 'plastic_wrapper',
    name: 'Bungkus Permen & Jajanan',
    x: 13.6,
    y: 0.92,
    z: 13.6,
    isOthersTrash: true,
  },
  {
    id: 'm3_4',
    spotId: 'spot_c1',
    missionIndex: 2,
    zone: 'kelas',
    kind: 'plastic_cup',
    name: 'Gelas Es Kopi Kelas Lalu',
    x: 17.6,
    y: 0.92,
    z: 6.4,
    isOthersTrash: true,
  },
  {
    id: 'm3_5',
    spotId: 'spot_c1',
    missionIndex: 2,
    zone: 'kelas',
    kind: 'food_tissue',
    name: 'Sisa Roti di Bawah Meja',
    x: 17.6,
    y: 0.92,
    z: 10.0,
    isOthersTrash: true,
  },
  {
    id: 'm3_8',
    spotId: 'spot_c1',
    missionIndex: 2,
    zone: 'kelas',
    kind: 'used_mask',
    name: 'Masker Bekas di Mejamu',
    x: 13.85,
    y: 0.92,
    z: 10.35,
    isOthersTrash: true,
  },
  {
    id: 'm3_6',
    spotId: 'spot_c2',
    missionIndex: 2,
    zone: 'kelas',
    kind: 'mixed_trash',
    name: 'Kertas Bekas & Selotip',
    x: 20.6,
    y: 0.96,
    z: 10.65,
    isOthersTrash: true,
  },
  {
    id: 'm3_7',
    spotId: 'spot_c2',
    missionIndex: 2,
    zone: 'kelas',
    kind: 'soda_can',
    name: 'Kaleng Minuman di Meja Guru',
    x: 20.7,
    y: 0.96,
    z: 9.35,
    isOthersTrash: true,
  },
];

// Build collision primitives directly from world placement data
export function buildWorldObstacles(): {
  circles: CircleObstacle[];
  boxes: BoxObstacle[];
} {
  const circles: CircleObstacle[] = [];
  const boxes: BoxObstacle[] = [];

  circles.push({
    id: 'monument',
    x: CENTRAL_MONUMENT.x,
    z: CENTRAL_MONUMENT.z,
    r: CENTRAL_MONUMENT.radius,
  });

  circles.push({
    id: 'pond',
    x: GARDEN_POND.x,
    z: GARDEN_POND.z,
    r: GARDEN_POND.radius + 0.3,
  });

  for (const t of CANTEEN_TABLES) {
    circles.push({ id: t.id, x: t.x, z: t.z, r: 1.25 });
  }

  boxes.push({
    id: 'canteen_stall',
    minX: CANTEEN_STALL.x - CANTEEN_STALL.width / 2,
    maxX: CANTEEN_STALL.x + CANTEEN_STALL.width / 2,
    minZ: CANTEEN_STALL.z - CANTEEN_STALL.depth / 2,
    maxZ: CANTEEN_STALL.z + CANTEEN_STALL.depth / 2,
  });

  for (const b of GARDEN_BENCHES) {
    circles.push({ id: b.id, x: b.x, z: b.z, r: 0.85 });
  }

  // Classroom walls (open on West side minX so player walks right in)
  const wallT = 0.45;
  boxes.push({
    id: 'class_wall_east',
    minX: CLASSROOM_BOUNDS.maxX - wallT,
    maxX: CLASSROOM_BOUNDS.maxX + wallT,
    minZ: CLASSROOM_BOUNDS.minZ - wallT,
    maxZ: CLASSROOM_BOUNDS.maxZ + wallT,
  });
  boxes.push({
    id: 'class_wall_north',
    minX: CLASSROOM_BOUNDS.minX,
    maxX: CLASSROOM_BOUNDS.maxX,
    minZ: CLASSROOM_BOUNDS.minZ - wallT,
    maxZ: CLASSROOM_BOUNDS.minZ + wallT,
  });
  boxes.push({
    id: 'class_wall_south',
    minX: CLASSROOM_BOUNDS.minX,
    maxX: CLASSROOM_BOUNDS.maxX,
    minZ: CLASSROOM_BOUNDS.maxZ - wallT,
    maxZ: CLASSROOM_BOUNDS.maxZ + wallT,
  });

  for (const d of CLASSROOM_DESKS) {
    circles.push({ id: d.id, x: d.x, z: d.z, r: 0.72 });
  }

  boxes.push({
    id: 'teacher_desk',
    minX: TEACHER_DESK.x - 0.55,
    maxX: TEACHER_DESK.x + 0.55,
    minZ: TEACHER_DESK.z - 1.1,
    maxZ: TEACHER_DESK.z + 1.1,
  });

  for (const bin of GENERAL_BINS) {
    circles.push({ id: bin.id, x: bin.x, z: bin.z, r: 0.45 });
  }

  // Tray rack & lost-found boxes (compact circles so never wedged)
  for (const target of DROP_TARGETS) {
    if (target.kind !== 'owner_npc') {
      circles.push({ id: target.id, x: target.x, z: target.z, r: 0.55 });
    }
  }

  for (const tree of CAMPUS_TREES) {
    circles.push({ id: tree.id, x: tree.x, z: tree.z, r: 0.55 * tree.scale });
  }

  for (const lamp of CAMPUS_LAMPS) {
    circles.push({ id: lamp.id, x: lamp.x, z: lamp.z, r: 0.28 });
  }

  return { circles, boxes };
}
