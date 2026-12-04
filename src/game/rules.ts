import type {
  BoxObstacle,
  ChapterChoiceRecord,
  CharacterId,
  CircleObstacle,
  DropTargetSpec,
  GeneralBinSpec,
  GradeInfo,
  ReflectionAnswers,
  ReturnItemState,
  SpotChecklistRow,
  SpotProgressInfo,
  SpotSpec,
  SurveyAnswer,
  TidyTaskState,
  TrashItemSpec,
  TrashItemState,
  WipeTaskState,
} from './types';

export const MAX_CARRY = 3;
export const INITIAL_RESPONSIBILITY = 30;
export const INITIAL_CLEANLINESS = 30;
export const MISSION_2_DURATION_SEC = 180;
export const PLAYER_RADIUS = 0.48;
export const BIN_INTERACT_RADIUS = 3.2;
export const TRASH_PICKUP_RADIUS = 2.65;
export const TIDY_INTERACT_RADIUS = 2.55;
export const RETURN_INTERACT_RADIUS = 2.65;
export const DROP_TARGET_RADIUS = 3.0;
export const WIPE_HOLD_DURATION_SEC = 1.9;
export const DEFAULT_MUSIC_VOLUME = 0.65;
export const DEFAULT_SFX_VOLUME = 0.8;

// Exact raw action point values displayed to player
export const POINTS_PICKUP = 2;
export const POINTS_THROW_BIN = 5;
export const POINTS_WIPE = 10;
export const POINTS_TIDY = 5;
export const POINTS_RETURN_TRAY = 10;
export const POINTS_RETURN_LOST = 15;
export const POINTS_SPOT_STREAK_BONUS = 10;

// Maximum possible raw action points across all 3 chapters:
// 26 trash * (2+5) + 3 double Ch2 * (2+5) = 203
// 3 wipes * 10 = 30
// 8 tidies * 5 = 40
// 1 tray * 10 + 3 lost items * 15 = 55
// 6 Beres Sekaligus bonuses * 10 = 60
// Total = 388
export const MAX_ACTION_POINTS = 388;

export function clampVolume(value: number, fallback = 0.5): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(0, Math.min(1, value));
}

export function computeEffectiveVolume(volume: number, muted: boolean): number {
  if (muted) return 0;
  return clampVolume(volume, 0);
}

export function volumeToPercent(volume: number): number {
  return Math.round(clampVolume(volume, 0) * 100);
}

export function percentToVolume(percent: number): number {
  return clampVolume(percent / 100, 0);
}

export const REAL_WORLD_CHALLENGE_TEXT =
  'Tantangan Nyata: Setelah memakai meja kantin, bangku taman, atau ruang kelas hari ini, bereskan sampai tuntas — buang sampah, rapikan kursi, balikin nampan, dan cek apakah ada barang tertinggal sebelum pergi.';

export const CHARACTER_STYLES: Record<
  CharacterId,
  { name: string; labelBg: string; labelText: string }
> = {
  raka: { name: 'Raka', labelBg: '#2F5D3A', labelText: '#FFFDF5' },
  raka_inner: { name: 'Raka (batin)', labelBg: '#4A5D4E', labelText: '#FFFDF5' },
  bima: { name: 'Bima', labelBg: '#B4552D', labelText: '#FFFDF5' },
  bu_tini: { name: 'Bu Tini', labelBg: '#8C5327', labelText: '#FFFDF5' },
  nadia: { name: 'Nadia', labelBg: '#2B6270', labelText: '#FFFDF5' },
  pak_darman: { name: 'Pak Darman', labelBg: '#4B5E6B', labelText: '#FFFDF5' },
  oren: { name: 'Oren', labelBg: '#C4681E', labelText: '#FFFDF5' },
  mahasiswa_1: { name: 'Mahasiswa', labelBg: '#5C5B55', labelText: '#FFFDF5' },
  mahasiswa_2: { name: 'Mahasiswi', labelBg: '#6B5A4E', labelText: '#FFFDF5' },
  narator: { name: 'Catatan', labelBg: '#1E2420', labelText: '#F7F3E9' },
};

export const CHAPTER_SPAWNS = {
  prologue: { x: 2.2, z: 1.5, yaw: -Math.PI * 0.65 },
  chapter1: { x: -8.2, z: 6.4, yaw: -Math.PI * 0.65 },
  chapter2: { x: 0, z: -6.2, yaw: Math.PI },
  chapter3: { x: 8.6, z: 10.0, yaw: Math.PI * 0.5 },
  epilogue: { x: -5.5, z: 7.0, yaw: Math.PI * 0.25 },
} as const;

export const CHAPTER_ETHICS_NOTES: Record<
  number,
  { title: string; note: string; marginNote: string }
> = {
  0: {
    title: 'Catatan Bab 1 — Meja Kantin No. 4',
    note: 'Membereskan tempat makan bukan cuma soal membuang bungkusnya, tapi memastikan nampan kembali ke rak, tumpahan dilap, kursi rapi, dan barang tertinggal kembali ke pemiliknya. Begitu satu spot tuntas, orang berikutnya bisa langsung duduk dengan nyaman.',
    marginNote: 'meja 4 akhirnya lega...',
  },
  1: {
    title: 'Catatan Bab 2 — Bangku Taman Jam Siang',
    note: 'Merapikan satu bangku taman sampai selesai — buang sampah, lap dudukannya, tegakkan pot, dan jaga buku yang tertinggal — cuma butuh satu menit. Kalau kita tinggalkan tempat seperti kita ingin menemukannya, area diskusi kampus selalu siap dipakai.',
    marginNote: 'cuma butuh 1 menit!',
  },
  2: {
    title: 'Catatan Bab 3 — Ruang Kelas Kosong',
    note: 'Merapikan meja, menghapus papan tulis, dan mengantar charger yang tertinggal ke kotak barang saat ruangan kosong adalah bentuk kepedulian paling jujur. Tidak ada yang melihat selain Oren, tapi kelas sore langsung siap dipakai.',
    marginNote: 'cuma Oren yang lihat.',
  },
};

export function clampScore(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function isDoublePointTrash(item: TrashItemSpec): boolean {
  return item.missionIndex === 1 && Boolean(item.isOthersTrash);
}

export function calculatePickupPoints(item: TrashItemSpec): number {
  return isDoublePointTrash(item) ? POINTS_PICKUP * 2 : POINTS_PICKUP;
}

export function calculateGeneralBinPoints(items: readonly TrashItemSpec[]): number {
  return items.reduce(
    (sum, item) =>
      sum + (isDoublePointTrash(item) ? POINTS_THROW_BIN * 2 : POINTS_THROW_BIN),
    0,
  );
}

export function calculateReturnPoints(item: { isTray?: boolean }): number {
  return item.isTray ? POINTS_RETURN_TRAY : POINTS_RETURN_LOST;
}

// Rebalanced Responsibility Score (0..100):
// - Base 30
// - Action points scaled to 0..40 (388 raw points = +40)
// - Moral choice deltas summed directly:
//     Best (A+A+A): +10 + 10 + 10 = +30 -> 30 + 40 + 30 = 100
//     Worst (C+C+C): -12 - 12 - 16 = -40 -> 30 + 40 - 40 = 30 (< 50 even with all spots!)
export function calculateResponsibilityScore(params: {
  actionPointsEarned: number;
  choiceScoreDeltaSum: number;
}): number {
  const actionRatio = Math.max(
    0,
    Math.min(1, params.actionPointsEarned / MAX_ACTION_POINTS),
  );
  const scaledActions = actionRatio * 40;
  return clampScore(
    INITIAL_RESPONSIBILITY + scaledActions + params.choiceScoreDeltaSum,
  );
}

// Rebalanced Campus Cleanliness (30..100):
// Weights across all 3 chapters sum to 70:
// - All 26 trash disposed: 32 pts (so trash-only maxes at 30 + 32 = 62% <= 70%)
// - All 3 wipes done: 7 pts
// - All 8 tidies done: 8 pts
// - All 4 returns done: 8 pts
// - All 6 Spots completed: 15 pts (biggest weight per completed Spot!)
export function calculateCleanliness(params: {
  disposedTrash: number;
  totalTrash: number;
  completedWipes: number;
  totalWipes: number;
  completedTidies: number;
  totalTidies: number;
  completedReturns: number;
  totalReturns: number;
  completedSpots: number;
  totalSpots: number;
  cleanlinessPenalty?: number;
}): number {
  const trashGain =
    params.totalTrash > 0
      ? (Math.min(params.disposedTrash, params.totalTrash) / params.totalTrash) * 32
      : 0;
  const wipeGain =
    params.totalWipes > 0
      ? (Math.min(params.completedWipes, params.totalWipes) / params.totalWipes) * 7
      : 0;
  const tidyGain =
    params.totalTidies > 0
      ? (Math.min(params.completedTidies, params.totalTidies) / params.totalTidies) * 8
      : 0;
  const returnGain =
    params.totalReturns > 0
      ? (Math.min(params.completedReturns, params.totalReturns) / params.totalReturns) * 8
      : 0;
  const spotGain =
    params.totalSpots > 0
      ? (Math.min(params.completedSpots, params.totalSpots) / params.totalSpots) * 15
      : 0;

  const raw =
    INITIAL_CLEANLINESS +
    trashGain +
    wipeGain +
    tidyGain +
    returnGain +
    spotGain -
    (params.cleanlinessPenalty ?? 0);

  return clampScore(raw);
}

export function computeSpotProgress(params: {
  spot: SpotSpec;
  trashItems: readonly TrashItemState[];
  wipeTasks: readonly WipeTaskState[];
  tidyTasks: readonly TidyTaskState[];
  returnItems: readonly ReturnItemState[];
  streakBonusSpotIds: ReadonlySet<string>;
}): SpotProgressInfo {
  const { spot } = params;
  const rows: SpotChecklistRow[] = [];
  let doneActions = 0;
  let totalActions = 0;

  // 1. Trash row
  const spotTrash = params.trashItems.filter((t) => t.spotId === spot.id);
  if (spotTrash.length > 0) {
    const disposed = spotTrash.filter((t) => t.status === 'disposed').length;
    rows.push({
      key: `${spot.id}_trash`,
      label: 'Angkat sampah',
      doneCount: disposed,
      totalCount: spotTrash.length,
      completed: disposed === spotTrash.length,
    });
    doneActions += disposed;
    totalActions += spotTrash.length;
  }

  // 2. Wipe rows
  const spotWipes = params.wipeTasks.filter((w) => w.spotId === spot.id);
  for (const w of spotWipes) {
    const done = w.done ? 1 : 0;
    rows.push({
      key: w.id,
      label: w.checklistLabel,
      doneCount: done,
      totalCount: 1,
      completed: w.done,
    });
    doneActions += done;
    totalActions += 1;
  }

  // 3. Tidy rows (grouped by checklistGroup so e.g. 2 chairs -> "Rapikan kursi (0/2)")
  const spotTidies = params.tidyTasks.filter((t) => t.spotId === spot.id);
  const tidyGroups = new Map<string, { done: number; total: number }>();
  for (const t of spotTidies) {
    const cur = tidyGroups.get(t.checklistGroup) ?? { done: 0, total: 0 };
    cur.total += 1;
    if (t.done) cur.done += 1;
    tidyGroups.set(t.checklistGroup, cur);
  }
  tidyGroups.forEach((counts, groupLabel) => {
    rows.push({
      key: `${spot.id}_tidy_${groupLabel}`,
      label: groupLabel,
      doneCount: counts.done,
      totalCount: counts.total,
      completed: counts.done === counts.total,
    });
    doneActions += counts.done;
    totalActions += counts.total;
  });

  // 4. Return rows
  const spotReturns = params.returnItems.filter((r) => r.spotId === spot.id);
  for (const r of spotReturns) {
    const done = r.status === 'returned' ? 1 : 0;
    rows.push({
      key: r.id,
      label: r.checklistLabel,
      doneCount: done,
      totalCount: 1,
      completed: r.status === 'returned',
    });
    doneActions += done;
    totalActions += 1;
  }

  const remainingActions = Math.max(0, totalActions - doneActions);
  const completed = totalActions > 0 && remainingActions === 0;

  return {
    spotId: spot.id,
    spotName: spot.name,
    missionIndex: spot.missionIndex,
    rows,
    doneActions,
    totalActions,
    remainingActions,
    completed,
    earnedStreakBonus: params.streakBonusSpotIds.has(spot.id),
  };
}

// Track "Beres Sekaligus": if another Spot in the same chapter was started (>0 actions, not completed)
// and player works on a different Spot, the abandoned Spot is marked interrupted and loses its streak bonus.
export function updateInterruptedSpotsOnAction(params: {
  actedSpotId: string;
  chapterSpotsProgress: readonly SpotProgressInfo[];
  interruptedSpotIds: ReadonlySet<string>;
}): Set<string> {
  const next = new Set(params.interruptedSpotIds);
  for (const sp of params.chapterSpotsProgress) {
    if (
      sp.spotId !== params.actedSpotId &&
      sp.doneActions > 0 &&
      !sp.completed
    ) {
      next.add(sp.spotId);
    }
  }
  return next;
}

export function findNearestSpot(
  playerX: number,
  playerZ: number,
  spots: readonly SpotSpec[],
  missionIndex: number,
): SpotSpec | null {
  let best: SpotSpec | null = null;
  let bestDistSq = Infinity;
  for (const sp of spots) {
    if (sp.missionIndex !== missionIndex) continue;
    const dx = sp.x - playerX;
    const dz = sp.z - playerZ;
    const distSq = dx * dx + dz * dz;
    if (distSq <= sp.radius * sp.radius && distSq < bestDistSq) {
      bestDistSq = distSq;
      best = sp;
    }
  }
  return best;
}

export function findNearestGeneralBin(
  playerX: number,
  playerZ: number,
  bins: readonly GeneralBinSpec[],
  maxRange = BIN_INTERACT_RADIUS,
): {
  nearestInRange: GeneralBinSpec | null;
  nearestAny: GeneralBinSpec | null;
  distance: number;
} {
  let nearestAny: GeneralBinSpec | null = null;
  let minDistSq = Infinity;

  for (let i = 0; i < bins.length; i++) {
    const bin = bins[i];
    const dx = bin.x - playerX;
    const dz = bin.z - playerZ;
    const distSq = dx * dx + dz * dz;
    if (distSq < minDistSq) {
      minDistSq = distSq;
      nearestAny = bin;
    }
  }

  const distance = Number.isFinite(minDistSq) ? Math.sqrt(minDistSq) : Infinity;
  const nearestInRange =
    nearestAny !== null && distance <= maxRange ? nearestAny : null;

  return { nearestInRange, nearestAny, distance };
}

export function findNearestTrash(
  playerX: number,
  playerZ: number,
  items: Iterable<TrashItemState>,
  missionIndex: number,
  maxRange = TRASH_PICKUP_RADIUS,
): {
  nearestInRange: TrashItemState | null;
  nearestAny: TrashItemState | null;
  distance: number;
} {
  let nearestAny: TrashItemState | null = null;
  let minDistSq = Infinity;

  for (const item of items) {
    if (item.status !== 'world' || item.missionIndex !== missionIndex) {
      continue;
    }
    const dx = item.x - playerX;
    const dz = item.z - playerZ;
    const distSq = dx * dx + dz * dz;
    if (distSq < minDistSq) {
      minDistSq = distSq;
      nearestAny = item;
    }
  }

  const distance = Number.isFinite(minDistSq) ? Math.sqrt(minDistSq) : Infinity;
  const nearestInRange =
    nearestAny !== null && distance <= maxRange ? nearestAny : null;

  return { nearestInRange, nearestAny, distance };
}

export function findNearestWipeTask(
  playerX: number,
  playerZ: number,
  tasks: Iterable<WipeTaskState>,
  missionIndex: number,
): WipeTaskState | null {
  let best: WipeTaskState | null = null;
  let minDistSq = Infinity;
  for (const task of tasks) {
    if (task.done || task.missionIndex !== missionIndex) continue;
    const dx = task.interactX - playerX;
    const dz = task.interactZ - playerZ;
    const distSq = dx * dx + dz * dz;
    if (distSq <= task.interactRadius * task.interactRadius && distSq < minDistSq) {
      minDistSq = distSq;
      best = task;
    }
  }
  return best;
}

export function findNearestTidyTask(
  playerX: number,
  playerZ: number,
  tasks: Iterable<TidyTaskState>,
  missionIndex: number,
  maxRange = TIDY_INTERACT_RADIUS,
): TidyTaskState | null {
  let best: TidyTaskState | null = null;
  let minDistSq = Infinity;
  for (const task of tasks) {
    if (task.done || task.missionIndex !== missionIndex) continue;
    const dx = task.x - playerX;
    const dz = task.z - playerZ;
    const distSq = dx * dx + dz * dz;
    if (distSq <= maxRange * maxRange && distSq < minDistSq) {
      minDistSq = distSq;
      best = task;
    }
  }
  return best;
}

export function findNearestReturnItem(
  playerX: number,
  playerZ: number,
  items: Iterable<ReturnItemState>,
  missionIndex: number,
  maxRange = RETURN_INTERACT_RADIUS,
): ReturnItemState | null {
  let best: ReturnItemState | null = null;
  let minDistSq = Infinity;
  for (const item of items) {
    if (item.status !== 'world' || item.missionIndex !== missionIndex) continue;
    const dx = item.x - playerX;
    const dz = item.z - playerZ;
    const distSq = dx * dx + dz * dz;
    if (distSq <= maxRange * maxRange && distSq < minDistSq) {
      minDistSq = distSq;
      best = item;
    }
  }
  return best;
}

export function findNearestDropTarget(
  playerX: number,
  playerZ: number,
  carriedReturn: ReturnItemState | null,
  targets: readonly DropTargetSpec[],
  maxRange = DROP_TARGET_RADIUS,
): DropTargetSpec | null {
  if (!carriedReturn) return null;
  let best: DropTargetSpec | null = null;
  let minDistSq = Infinity;
  for (const target of targets) {
    if (!carriedReturn.acceptedTargetIds.includes(target.id)) continue;
    const dx = target.x - playerX;
    const dz = target.z - playerZ;
    const distSq = dx * dx + dz * dz;
    if (distSq <= maxRange * maxRange && distSq < minDistSq) {
      minDistSq = distSq;
      best = target;
    }
  }
  return best;
}

export function computeGrade(responsibilityScore: number): GradeInfo {
  const s = clampScore(responsibilityScore);
  if (s >= 90) {
    return {
      grade: 'S',
      title: 'Penjaga Kampus',
      description:
        'Dari Meja 4 sampai ruang kelas sore, kamu konsisten membereskan setiap spot sampai tuntas — bahkan waktu nggak ada yang lihat.',
    };
  }
  if (s >= 80) {
    return {
      grade: 'A',
      title: 'Penjaga Kampus',
      description:
        'Mantap! Kebiasaan kecilmu merapikan meja, mengelap noda, dan menjaga barang tertinggal bikin kampus nyaman buat mahasiswa berikutnya.',
    };
  }
  if (s >= 65) {
    return {
      grade: 'B',
      title: 'Sudah di Jalur yang Benar',
      description:
        'Sudah mulai peka dan peduli pada ruang bersama. Tinggal jaga konsistensi membereskan satu spot sampai selesai meski sedang buru-buru.',
    };
  }
  if (s >= 50) {
    return {
      grade: 'C',
      title: 'Masih Bisa Lebih Peka',
      description:
        'Ada momen kamu peduli, ada juga momen yang terlewat. Padahal satu menit membereskan spot dampaknya terasa seharian.',
    };
  }
  return {
    grade: 'D',
    title: 'Masih Bisa Lebih Peka',
    description:
      'Hari Senin ini jadi pengingat kecil: perubahan di kampus selalu mulai dari bagaimana kita meninggalkan tempat yang baru kita pakai.',
  };
}

export function formatTimer(seconds: number): string {
  const safe = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function resolvePlayerMovement(
  x: number,
  z: number,
  dx: number,
  dz: number,
  radius: number,
  circles: CircleObstacle[],
  boxes: BoxObstacle[],
  worldBound: number,
): { x: number; z: number } {
  let nx = x + dx;
  let nz = z + dz;

  for (let pass = 0; pass < 3; pass++) {
    const limit = worldBound - radius;
    if (nx < -limit) nx = -limit;
    if (nx > limit) nx = limit;
    if (nz < -limit) nz = -limit;
    if (nz > limit) nz = limit;

    for (let i = 0; i < circles.length; i++) {
      const c = circles[i];
      const ox = nx - c.x;
      const oz = nz - c.z;
      const minDist = radius + c.r;
      const distSq = ox * ox + oz * oz;
      if (distSq < minDist * minDist) {
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const push = minDist - dist;
          nx += (ox / dist) * push;
          nz += (oz / dist) * push;
        } else {
          nx += minDist;
        }
      }
    }

    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i];
      const closestX = Math.max(b.minX, Math.min(nx, b.maxX));
      const closestZ = Math.max(b.minZ, Math.min(nz, b.maxZ));
      const ox = nx - closestX;
      const oz = nz - closestZ;
      const distSq = ox * ox + oz * oz;
      if (distSq < radius * radius) {
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const push = radius - dist;
          nx += (ox / dist) * push;
          nz += (oz / dist) * push;
        } else {
          const dLeft = Math.abs(nx - b.minX);
          const dRight = Math.abs(b.maxX - nx);
          const dTop = Math.abs(nz - b.minZ);
          const dBottom = Math.abs(b.maxZ - nz);
          const minEdge = Math.min(dLeft, dRight, dTop, dBottom);
          if (minEdge === dLeft) nx = b.minX - radius;
          else if (minEdge === dRight) nx = b.maxX + radius;
          else if (minEdge === dTop) nz = b.minZ - radius;
          else nz = b.maxZ + radius;
        }
      }
    }
  }

  return { x: nx, z: nz };
}

export function getZoneLabelAt(x: number, z: number): string {
  if (z < -4.5) return 'Taman Kampus';
  if (x < -4.5 && z >= 2) return 'Kantin Kampus';
  if (x > 8.5 && z >= 2) return 'Ruang Kelas';
  return 'Plaza Kampus';
}

export function formatSurveyLabel(answer: SurveyAnswer): string {
  if (answer === 'ya_selalu') return 'Ya, selalu merapikan sebelum pergi';
  if (answer === 'kadang') return 'Kadang-kadang / akan berusaha lebih rutin';
  if (answer === 'belum') return 'Belum terbiasa';
  return 'Tidak diisi';
}

export function formatReflectionReport(params: {
  responsibilityScore: number;
  cleanlinessScore: number;
  grade: GradeInfo;
  completedSpots: number;
  totalSpots: number;
  streakBonuses: number;
  choices: ChapterChoiceRecord[];
  preSurvey: SurveyAnswer;
  postSurvey: SurveyAnswer;
  reflections: ReflectionAnswers;
}): string {
  const {
    responsibilityScore,
    cleanlinessScore,
    grade,
    completedSpots,
    totalSpots,
    streakBonuses,
    choices,
    preSurvey,
    postSurvey,
    reflections,
  } = params;

  const choiceLines = choices.map(
    (c, idx) =>
      `  ${idx + 1}. ${c.chapterTitle} (${c.zoneLabel}): Pilihan ${c.choiceId} (${
        c.scoreDelta >= 0 ? '+' : ''
      }${c.scoreDelta} poin) — ${c.reflectionNote}`,
  );

  return [
    '=== LEMBAR HASIL: TINGGALKAN YANG BAIK (Satu Hari di Kampus Raka) ===',
    'Tagline: "Tinggalkan yang Baik, Bukan Sampah."',
    '',
    `Peringkat Akhir     : Grade ${grade.grade} — ${grade.title}`,
    `Skor Tanggung Jawab : ${responsibilityScore}/100`,
    `Kebersihan Kampus   : ${cleanlinessScore}/100`,
    `Spot Beres Tuntas   : ${completedSpots}/${totalSpots} (${streakBonuses}x Beres Sekaligus)`,
    '',
    '--- Ringkasan Cerita & Pilihan Per Bab ---',
    ...(choiceLines.length > 0 ? choiceLines : ['  Belum ada pilihan tercatat.']),
    '',
    '--- Survei Kesadaran (Sebelum & Sesudah) ---',
    `Sebelum bermain : ${formatSurveyLabel(preSurvey)}`,
    `Setelah bermain : ${formatSurveyLabel(postSurvey)}`,
    '',
    '--- Lembar Refleksi Personal ---',
    '1. Apa yang kamu rasakan saat membereskan tempat yang ditinggalkan orang lain?',
    `   Jawaban: ${reflections.feelingOthersTrash.trim() || '(belum diisi)'}`,
    '2. Apa satu kebiasaan merapikan tempat yang akan kamu ubah?',
    `   Jawaban: ${reflections.habitToChange.trim() || '(belum diisi)'}`,
    '3. Kenapa kebersihan dan kerapian fasilitas bersama adalah tanggung jawab pengguna?',
    `   Jawaban: ${reflections.whyUserResponsibility.trim() || '(belum diisi)'}`,
    '',
    REAL_WORLD_CHALLENGE_TEXT,
  ].join('\n');
}
