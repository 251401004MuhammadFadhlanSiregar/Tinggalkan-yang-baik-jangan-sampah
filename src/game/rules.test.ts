import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_ACTION_POINTS,
  POINTS_PICKUP,
  POINTS_RETURN_LOST,
  POINTS_RETURN_TRAY,
  POINTS_SPOT_STREAK_BONUS,
  POINTS_THROW_BIN,
  POINTS_TIDY,
  POINTS_WIPE,
  PLAYER_RADIUS,
  calculateCleanliness,
  calculateGeneralBinPoints,
  calculatePickupPoints,
  calculateResponsibilityScore,
  calculateReturnPoints,
  clampVolume,
  computeEffectiveVolume,
  computeGrade,
  computeSpotProgress,
  findNearestDropTarget,
  findNearestGeneralBin,
  findNearestReturnItem,
  findNearestSpot,
  findNearestTidyTask,
  findNearestTrash,
  findNearestWipeTask,
  formatReflectionReport,
  formatTimer,
  percentToVolume,
  resolvePlayerMovement,
  updateInterruptedSpotsOnAction,
  volumeToPercent,
} from './rules';
import {
  CAMPUS_SPOTS,
  DROP_TARGETS,
  GENERAL_BINS,
  INITIAL_RETURN_ITEMS,
  INITIAL_TIDY_TASKS,
  INITIAL_TRASH_ITEMS,
  INITIAL_WIPE_TASKS,
  TEACHER_DESK,
  WORLD_BOUND,
  buildWorldObstacles,
} from './worldData';
import type {
  ReturnItemState,
  TidyTaskState,
  TrashItemState,
  WipeTaskState,
} from './types';

function makeFreshState(): {
  trash: TrashItemState[];
  wipes: WipeTaskState[];
  tidies: TidyTaskState[];
  returns: ReturnItemState[];
} {
  return {
    trash: INITIAL_TRASH_ITEMS.map((t) => ({ ...t, status: 'world' })),
    wipes: INITIAL_WIPE_TASKS.map((w) => ({ ...w, done: false })),
    tidies: INITIAL_TIDY_TASKS.map((t) => ({ ...t, done: false })),
    returns: INITIAL_RETURN_ITEMS.map((r) => ({ ...r, status: 'world' })),
  };
}

test('rebalanced scoring: best choices + all 6 spots + streak reaches 95-100 Responsibility & 95-100 Cleanliness', () => {
  const { trash, wipes, tidies, returns } = makeFreshState();
  // Sum exact raw points from all 26 trash, 3 wipes, 8 tidies, 4 returns, 6 streak bonuses
  const trashPts = trash.reduce(
    (sum, item) => sum + calculatePickupPoints(item) + calculateGeneralBinPoints([item]),
    0,
  );
  const wipePts = wipes.length * POINTS_WIPE;
  const tidyPts = tidies.length * POINTS_TIDY;
  const returnPts = returns.reduce((sum, r) => sum + calculateReturnPoints(r), 0);
  const streakPts = CAMPUS_SPOTS.length * POINTS_SPOT_STREAK_BONUS;
  const totalRaw = trashPts + wipePts + tidyPts + returnPts + streakPts;

  assert.equal(totalRaw, MAX_ACTION_POINTS);

  // Best choices: Ch1 (+10) + Ch2 (+10) + Ch3 (+10) = +30
  const resp = calculateResponsibilityScore({
    actionPointsEarned: totalRaw,
    choiceScoreDeltaSum: 30,
  });
  const clean = calculateCleanliness({
    disposedTrash: trash.length,
    totalTrash: trash.length,
    completedWipes: wipes.length,
    totalWipes: wipes.length,
    completedTidies: tidies.length,
    totalTidies: tidies.length,
    completedReturns: returns.length,
    totalReturns: returns.length,
    completedSpots: CAMPUS_SPOTS.length,
    totalSpots: CAMPUS_SPOTS.length,
    cleanlinessPenalty: 0,
  });

  assert.ok(resp >= 95 && resp <= 100, `Expected 95-100 Responsibility, got ${resp}`);
  assert.ok(clean >= 95 && clean <= 100, `Expected 95-100 Cleanliness, got ${clean}`);
  assert.equal(computeGrade(resp).grade, 'S');
});

test('rebalanced scoring: throwing all trash ONLY (skipping wipes, tidies, returns) caps Cleanliness <= 70', () => {
  const { trash, wipes, tidies, returns } = makeFreshState();
  const clean = calculateCleanliness({
    disposedTrash: trash.length,
    totalTrash: trash.length,
    completedWipes: 0,
    totalWipes: wipes.length,
    completedTidies: 0,
    totalTidies: tidies.length,
    completedReturns: 0,
    totalReturns: returns.length,
    completedSpots: 0,
    totalSpots: CAMPUS_SPOTS.length,
    cleanlinessPenalty: 0,
  });

  assert.ok(clean <= 70, `Expected trash-only Cleanliness <= 70, got ${clean}`);
  assert.equal(clean, 62);
});

test('rebalanced scoring: worst moral choices keep Responsibility < 50 even when all spots are completed', () => {
  // Worst choices: Ch1 (-12) + Ch2 (-12) + Ch3 (-16) = -40
  const resp = calculateResponsibilityScore({
    actionPointsEarned: MAX_ACTION_POINTS,
    choiceScoreDeltaSum: -40,
  });

  assert.ok(resp < 50, `Expected worst-choices Responsibility < 50, got ${resp}`);
  assert.equal(resp, 30);
});

test('action point helpers: Chapter 2 others trash awards 2x points; tray vs lost item points differ', () => {
  const normalTrash = INITIAL_TRASH_ITEMS.find((t) => t.missionIndex === 0)!;
  const ch2Others = INITIAL_TRASH_ITEMS.find(
    (t) => t.missionIndex === 1 && t.isOthersTrash,
  )!;
  assert.equal(calculatePickupPoints(normalTrash), POINTS_PICKUP);
  assert.equal(calculateGeneralBinPoints([normalTrash]), POINTS_THROW_BIN);
  assert.equal(calculatePickupPoints(ch2Others), POINTS_PICKUP * 2);
  assert.equal(calculateGeneralBinPoints([ch2Others]), POINTS_THROW_BIN * 2);

  assert.equal(calculateReturnPoints({ isTray: true }), POINTS_RETURN_TRAY);
  assert.equal(calculateReturnPoints({ isTray: false }), POINTS_RETURN_LOST);
});

test('Spot checklist & Beres Sekaligus streak bonus vs interruption tracking', () => {
  const { trash, wipes, tidies, returns } = makeFreshState();
  const spotK1 = CAMPUS_SPOTS.find((s) => s.id === 'spot_k1')!;
  const spotK2 = CAMPUS_SPOTS.find((s) => s.id === 'spot_k2')!;

  const p1Initial = computeSpotProgress({
    spot: spotK1,
    trashItems: trash,
    wipeTasks: wipes,
    tidyTasks: tidies,
    returnItems: returns,
    streakBonusSpotIds: new Set(),
  });
  // Meja 4 has 4 trash + 1 wipe + 2 chairs + 1 tray = 8 actions across 4 checklist rows
  assert.equal(p1Initial.rows.length, 4);
  assert.equal(p1Initial.totalActions, 8);
  assert.equal(p1Initial.completed, false);

  // Start working on spot_k1 (dispose 1 item)
  trash.find((t) => t.spotId === 'spot_k1')!.status = 'disposed';
  const p1Mid = computeSpotProgress({
    spot: spotK1,
    trashItems: trash,
    wipeTasks: wipes,
    tidyTasks: tidies,
    returnItems: returns,
    streakBonusSpotIds: new Set(),
  });
  const p2Initial = computeSpotProgress({
    spot: spotK2,
    trashItems: trash,
    wipeTasks: wipes,
    tidyTasks: tidies,
    returnItems: returns,
    streakBonusSpotIds: new Set(),
  });

  // Switching to spot_k2 while spot_k1 is half-done marks spot_k1 interrupted!
  const interrupted = updateInterruptedSpotsOnAction({
    actedSpotId: 'spot_k2',
    chapterSpotsProgress: [p1Mid, p2Initial],
    interruptedSpotIds: new Set(),
  });
  assert.equal(interrupted.has('spot_k1'), true);
  assert.equal(interrupted.has('spot_k2'), false);

  // Complete everything in spot_k1
  trash.forEach((t) => {
    if (t.spotId === 'spot_k1') t.status = 'disposed';
  });
  wipes.forEach((w) => {
    if (w.spotId === 'spot_k1') w.done = true;
  });
  tidies.forEach((t) => {
    if (t.spotId === 'spot_k1') t.done = true;
  });
  returns.forEach((r) => {
    if (r.spotId === 'spot_k1') r.status = 'returned';
  });

  const p1Done = computeSpotProgress({
    spot: spotK1,
    trashItems: trash,
    wipeTasks: wipes,
    tidyTasks: tidies,
    returnItems: returns,
    streakBonusSpotIds: new Set(['spot_k1']),
  });
  assert.equal(p1Done.completed, true);
  assert.equal(p1Done.remainingActions, 0);
  assert.equal(p1Done.earnedStreakBonus, true);
});

test('proximity finders detect nearest Spot, GeneralBin, Trash, Wipe, Tidy, ReturnItem, and DropTarget', () => {
  const { trash, wipes, tidies, returns } = makeFreshState();

  const nearSpot = findNearestSpot(-11.5, 7.5, CAMPUS_SPOTS, 0);
  assert.equal(nearSpot?.id, 'spot_k1');

  const { nearestInRange: nearBin } = findNearestGeneralBin(-6.8, 10.5, GENERAL_BINS);
  assert.equal(nearBin?.id, 'bin_kantin_1');

  const nearWipe = findNearestWipeTask(-11.1, 7.2, wipes, 0);
  assert.equal(nearWipe?.id, 'wipe_k1');

  const nearTidy = findNearestTidyTask(-12.3, 5.6, tidies, 0);
  assert.equal(nearTidy?.id, 'tidy_k1_chair1');

  const nearRet = findNearestReturnItem(-11.55, 7.55, returns, 0);
  assert.equal(nearRet?.id, 'ret_k1_tray');

  const carriedTray: ReturnItemState = { ...returns[0], status: 'carried' };
  const nearDrop = findNearestDropTarget(-9.8, 15.2, carriedTray, DROP_TARGETS);
  assert.equal(nearDrop?.id, 'drop_tray_rack');

  // Verify every Chapter 3 trash item is pickable
  const ch3Items = trash.filter((t) => t.missionIndex === 2);
  assert.equal(ch3Items.length, 8);
  for (const item of ch3Items) {
    const { nearestInRange } = findNearestTrash(item.x - 1.0, item.z, trash, 2);
    assert.ok(nearestInRange !== null, `Ch3 item ${item.id} must be pickable`);
  }
});

test('Chapter 3 teacher desk aisle allows clean walking behind teacher desk to wipe whiteboard', () => {
  const { circles, boxes } = buildWorldObstacles();
  let px = TEACHER_DESK.x + 1.3;
  let pz = TEACHER_DESK.z - 2.0;

  for (let step = 0; step < 24; step++) {
    const res = resolvePlayerMovement(
      px,
      pz,
      0,
      0.2,
      PLAYER_RADIUS,
      circles,
      boxes,
      WORLD_BOUND,
    );
    px = res.x;
    pz = res.z;
  }
  assert.ok(pz > TEACHER_DESK.z + 1.5, `Player must pass behind teacher desk cleanly (pz=${pz})`);
});

test('reflection report & timer formatting contain zero sorting/category wording', () => {
  assert.equal(formatTimer(125), '02:05');
  const report = formatReflectionReport({
    responsibilityScore: 98,
    cleanlinessScore: 100,
    grade: computeGrade(98),
    completedSpots: 6,
    totalSpots: 6,
    streakBonuses: 6,
    choices: [],
    preSurvey: 'kadang',
    postSurvey: 'ya_selalu',
    reflections: {
      feelingOthersTrash: 'Lega saat tempatnya rapi',
      habitToChange: 'Selalu balikin nampan dan lap meja',
      whyUserResponsibility: 'Karena kampus ruang bersama',
    },
  });
  assert.match(report, /Spot Beres Tuntas\s*:\s*6\/6/);
  assert.doesNotMatch(report, /pilah|organik|anorganik|residu|kategori/i);
});

test('audio volume helpers clamp and mute accurately', () => {
  assert.equal(clampVolume(-0.4), 0);
  assert.equal(clampVolume(1.5), 1);
  assert.equal(computeEffectiveVolume(0.75, false), 0.75);
  assert.equal(computeEffectiveVolume(0.75, true), 0);
  assert.equal(volumeToPercent(0.65), 65);
  assert.equal(percentToVolume(80), 0.8);
});
