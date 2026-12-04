import { MAX_CARRY, formatTimer } from '../game/rules';
import type {
  ChapterId,
  GamePhase,
  HudSnapshot,
  ReturnItemState,
  SpotProgressInfo,
  ToastMessage,
  TrashItemState,
} from '../game/types';
import { GENERAL_BINS, WORLD_BOUND } from '../game/worldData';
import { SpotChecklistNote } from './SpotChecklistNote';

interface HudOverlayProps {
  phase: GamePhase;
  chapterId: ChapterId;
  missionIndex: number;
  responsibilityScore: number;
  cleanlinessScore: number;
  completedSpotsInChapter: number;
  totalSpotsInChapter: number;
  remainingActionsInChapter: number;
  carriedItems: TrashItemState[];
  carriedReturnItem: ReturnItemState | null;
  visibleSpot: SpotProgressInfo | null;
  timerSeconds: number | null;
  hud: HudSnapshot;
  toast: ToastMessage | null;
  scoreFlash: { delta: number; label: string } | null;
  onThrowGeneralBin: () => void;
}

const CHAPTER_SHORT_LABEL: Record<ChapterId, string> = {
  prologue: 'Prolog · Pagi',
  chapter1: 'Bab 1 · Kantin',
  chapter2: 'Bab 2 · Taman',
  chapter3: 'Bab 3 · Ruang Kelas',
  epilogue: 'Epilog · Senja',
};

export function HudOverlay({
  phase,
  chapterId,
  missionIndex,
  responsibilityScore,
  cleanlinessScore,
  completedSpotsInChapter,
  totalSpotsInChapter,
  remainingActionsInChapter,
  carriedItems,
  carriedReturnItem,
  visibleSpot,
  timerSeconds,
  hud,
  toast,
  scoreFlash,
  onThrowGeneralBin,
}: HudOverlayProps) {
  const isStory = phase === 'story';
  const isPrologue = chapterId === 'prologue';
  const showGeneralBinPrompt =
    phase === 'playing' &&
    !isPrologue &&
    hud.nearGeneralBin &&
    carriedItems.length > 0 &&
    hud.nearbyPrompt?.type === 'bin';

  const mapSize = 112;
  const toMapX = (wx: number) => ((wx + WORLD_BOUND) / (WORLD_BOUND * 2)) * mapSize;
  const toMapY = (wz: number) => ((wz + WORLD_BOUND) / (WORLD_BOUND * 2)) * mapSize;

  const holdPct = hud.holdProgress
    ? Math.round(hud.holdProgress.progress * 100)
    : 0;
  const ringRadius = 26;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - (hud.holdProgress?.progress ?? 0));

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none">
      {/* PROLOGUE IN-WORLD WALK CUE ONLY — NO SCORE HUD YET */}
      {phase === 'playing' && isPrologue && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 px-4 max-w-md w-full flex justify-center">
          <div className="relative bg-[#F7F3E9] border-2 border-[#1E2420] rounded-[4px] px-4 py-2.5 hard-shadow-sm text-center">
            <div
              className="tape-strip absolute -top-2.5 left-1/2 -translate-x-1/2 w-12 h-4 -rotate-1"
              aria-hidden="true"
            />
            <p className="text-xs sm:text-sm font-bold text-[#1E2420]">
              Jalan ke Kantin — Meja 4 untuk menemui Bima
            </p>
            <p className="text-[11px] text-[#525B54] mt-0.5">
              Gerak pakai WASD / Panah (atau Joystick di HP) &middot; Ikuti panah di atas kepala
            </p>
          </div>
        </div>
      )}

      {/* MINIMAL STORY SCORE FLASH (only fades in when score changes during story) */}
      {isStory && scoreFlash && (
        <div className="absolute top-12 left-3 sm:left-5">
          <div className="relative bg-[#F7F3E9] border-2 border-[#1E2420] rounded-[4px] px-3.5 py-2 hard-shadow-sm -rotate-1">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#525B54]">
              {scoreFlash.label}
            </div>
            <div className="flex items-baseline gap-2">
              <span className="font-hand text-3xl font-bold text-[#1E2420] tabular-nums leading-none">
                {responsibilityScore}
              </span>
              <span
                className={`text-xs font-extrabold tabular-nums ${
                  scoreFlash.delta >= 0 ? 'text-[#2F5D3A]' : 'text-[#B4552D]'
                }`}
              >
                {scoreFlash.delta >= 0 ? '+' : ''}
                {scoreFlash.delta}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* CHAPTERS 1-3 ACTIVE GAMEPLAY HUD */}
      {phase === 'playing' && !isPrologue && (
        <div className="absolute top-3 left-3 sm:top-4 sm:left-4 flex flex-col gap-2 max-w-[208px] sm:max-w-[264px]">
          <div className="relative bg-[#F7F3E9] border-2 border-[#1E2420] rounded-[4px] px-2.5 py-2 sm:px-3.5 sm:py-2.5 hard-shadow-sm -rotate-[0.6deg]">
            <div
              className="tape-strip absolute -top-2.5 left-1/2 -translate-x-1/2 w-14 h-4 rotate-1"
              aria-hidden="true"
            />

            <div className="flex items-center justify-between gap-2 border-b border-dashed border-[#C8BC9D] pb-1">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#2F5D3A]">
                {CHAPTER_SHORT_LABEL[chapterId]}
              </span>
              <span
                data-spot-counter="true"
                className="text-[11px] font-bold text-[#1E2420] tabular-nums"
              >
                Spot beres: {completedSpotsInChapter}/{totalSpotsInChapter}
              </span>
            </div>

            <div className="mt-1.5 flex items-baseline justify-between gap-3">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#525B54]">
                  Tanggung Jawab
                </div>
                <div className="font-hand text-3xl font-bold text-[#1E2420] tabular-nums leading-none">
                  {responsibilityScore}
                  <span className="text-base text-[#525B54] font-sans font-semibold">
                    /100
                  </span>
                </div>
              </div>

              <div className="text-right">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#525B54]">
                  Kebersihan
                </div>
                <div className="font-hand text-3xl font-bold text-[#2F5D3A] tabular-nums leading-none">
                  {cleanlinessScore}%
                </div>
              </div>
            </div>

            <div
              className="mt-1.5 h-2.5 w-full bg-[#FFFDF5] border-2 border-[#1E2420] p-[1px]"
              aria-label={`Kebersihan Kampus ${cleanlinessScore} persen`}
            >
              <div
                style={{ width: `${Math.max(4, cleanlinessScore)}%` }}
                className="h-full bg-[#2F5D3A] transition-[width] duration-300"
              />
            </div>

            <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#525B54]">
              <span>Tugas tersisa di bab ini</span>
              <span className="font-bold text-[#1E2420] tabular-nums">
                {remainingActionsInChapter}
              </span>
            </div>

            {missionIndex === 1 && timerSeconds !== null && (
              <div className="mt-1.5 pt-1.5 border-t border-dashed border-[#C8BC9D] flex items-center justify-between text-xs">
                <span className="font-semibold text-[#525B54]">
                  Kelas Bu Ratna
                </span>
                <span
                  className={`font-bold tabular-nums ${
                    timerSeconds <= 30 ? 'text-[#B4552D]' : 'text-[#1E2420]'
                  }`}
                >
                  {timerSeconds > 0 ? formatTimer(timerSeconds) : 'Lewat waktu'}
                </span>
              </div>
            )}
          </div>

          {/* MOBILE CARRIED SUMMARY */}
          <div className="lg:hidden bg-[#FFFDF5] border-2 border-[#1E2420] rounded-[4px] px-2.5 py-2 hard-shadow-sm">
            <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#525B54] mb-1">
              <span>Di Tangan</span>
              <span className="tabular-nums text-[#1E2420]">
                Sampah {carriedItems.length}/{MAX_CARRY}
              </span>
            </div>
            {carriedReturnItem && (
              <div className="mb-1.5 px-2 py-1 bg-[#FAECE5] border border-[#1E2420] text-[11px] font-bold text-[#B4552D] leading-tight">
                Antar: {carriedReturnItem.name}
              </div>
            )}
            {carriedItems.length === 0 ? (
              !carriedReturnItem && (
                <p className="text-[11px] text-[#525B54]">
                  Dekati spot lalu ikuti tombol aksi
                </p>
              )
            ) : (
              <div className="flex flex-col gap-1">
                {carriedItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center gap-1.5 text-[11px] leading-tight font-semibold text-[#1E2420]"
                  >
                    <span
                      className="w-2 h-2 shrink-0 bg-[#2F5D3A] border border-[#1E2420]"
                      aria-hidden="true"
                    />
                    <span className="truncate">{item.name}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* FEEDBACK TOAST */}
      {toast && phase === 'playing' && (
        <div className="absolute top-16 sm:top-5 left-1/2 -translate-x-1/2 px-3 w-full max-w-md flex justify-center z-30">
          <div
            className={`px-4 py-2.5 border-2 border-[#1E2420] rounded-[4px] hard-shadow-sm text-xs sm:text-sm font-semibold leading-snug text-center ${
              toast.tone === 'success'
                ? 'bg-[#EAF3EC] text-[#1E2420]'
                : toast.tone === 'warning'
                  ? 'bg-[#FAECE5] text-[#1E2420]'
                  : 'bg-[#FFFDF5] text-[#1E2420]'
            }`}
          >
            {toast.text}
          </div>
        </div>
      )}

      {/* HAND-DRAWN CIRCULAR HOLD-E PROGRESS RING (for LAP / HAPUS) */}
      {phase === 'playing' && !isPrologue && hud.holdProgress && (
        <div
          data-hold-progress="true"
          style={{
            left: `${Math.min(Math.max(hud.holdProgress.screenX, 90), window.innerWidth - 90)}px`,
            top: `${Math.min(Math.max(hud.holdProgress.screenY - 24, 96), window.innerHeight - 160)}px`,
          }}
          className="absolute -translate-x-1/2 -translate-y-1/2 z-30 pointer-events-none"
        >
          <div className="bg-[#F7F3E9] border-2 border-[#1E2420] rounded-[4px] px-3 py-2 hard-shadow-sm flex flex-col items-center">
            <div className="relative w-16 h-16 flex items-center justify-center">
              <svg viewBox="0 0 64 64" className="w-16 h-16 -rotate-90">
                <circle
                  cx="32"
                  cy="32"
                  r={ringRadius}
                  fill="#FFFDF5"
                  stroke="#D6CEBA"
                  strokeWidth="5"
                />
                <circle
                  cx="32"
                  cy="32"
                  r={ringRadius}
                  fill="none"
                  stroke="#2F5D3A"
                  strokeWidth="5.5"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                />
              </svg>
              <span className="absolute font-hand text-xl font-bold text-[#1E2420] tabular-nums">
                {holdPct}%
              </span>
            </div>
            <span className="mt-1 text-[11px] font-extrabold uppercase tracking-wider text-[#2F5D3A]">
              {hud.holdProgress.actionVerb === 'HAPUS' ? 'Menghapus...' : 'Mengelap...'}
            </span>
          </div>
        </div>
      )}

      {/* PROJECTED NEARBY ACTION PROMPT (hidden while hold ring or general bin prompt is shown) */}
      {phase === 'playing' &&
        !isPrologue &&
        hud.nearbyPrompt &&
        hud.nearbyPrompt.visible &&
        !showGeneralBinPrompt &&
        !hud.holdProgress && (
          <div
            style={{
              left: `${Math.min(Math.max(hud.nearbyPrompt.screenX, 110), window.innerWidth - 110)}px`,
              top: `${Math.min(Math.max(hud.nearbyPrompt.screenY - 56, 78), window.innerHeight - 170)}px`,
            }}
            className="absolute -translate-x-1/2 -translate-y-full pointer-events-none"
          >
            <div className="bg-[#FFFDF5] border-2 border-[#1E2420] rounded-[4px] px-3 py-1.5 hard-shadow-sm whitespace-nowrap">
              <div className="flex items-center gap-2">
                <span
                  className={`px-1.5 py-0.5 text-[#FFFDF5] text-[10px] font-extrabold border border-[#1E2420] ${
                    hud.nearbyPrompt.isHold
                      ? 'bg-[#B4552D]'
                      : hud.nearbyPrompt.type === 'return_drop' ||
                          hud.nearbyPrompt.type === 'return_pickup'
                        ? 'bg-[#8C5327]'
                        : 'bg-[#2F5D3A]'
                  }`}
                >
                  {hud.nearbyPrompt.keyBadge}
                </span>
                <span className="text-xs font-bold text-[#1E2420]">
                  {hud.nearbyPrompt.label}
                </span>
              </div>
              <div className="text-[11px] text-[#525B54] mt-0.5">
                {hud.nearbyPrompt.sublabel}
                {hud.nearbyPrompt.isOthersTrash ? ' · 2x Skor' : ''}
              </div>
            </div>
          </div>
        )}

      {/* SIMPLE SINGLE GENERAL-BIN PAPER PROMPT (NO category picker) */}
      {showGeneralBinPrompt && (
        <div
          className="absolute bottom-36 lg:bottom-20 left-1/2 -translate-x-1/2 px-3 pointer-events-auto"
          data-general-bin-prompt="true"
        >
          <button
            type="button"
            onClick={(e) => {
              (e.currentTarget as HTMLButtonElement).blur();
              onThrowGeneralBin();
            }}
            className="bg-[#F7F3E9] hover:bg-[#EAF3EC] border-2 border-[#1E2420] rounded-[4px] px-4 py-2.5 hard-shadow-sm flex items-center gap-2.5 cursor-pointer active:translate-y-[1px]"
          >
            <span className="px-2 py-0.5 bg-[#2F5D3A] text-[#FFFDF5] text-xs font-extrabold border border-[#1E2420]">
              E
            </span>
            <span className="text-xs sm:text-sm font-bold text-[#1E2420]">
              Buang {carriedItems.length} sampah?
            </span>
          </button>
        </div>
      )}

      {/* SPOT CHECKLIST PAPER NOTE (only appears when near a Spot or briefly on completion) */}
      {phase === 'playing' && !isPrologue && visibleSpot && (
        <SpotChecklistNote spot={visibleSpot} />
      )}

      {/* DESKTOP CARRIED TRAY */}
      {phase === 'playing' && !isPrologue && (
        <div className="hidden lg:flex absolute bottom-4 left-1/2 -translate-x-1/2 items-center gap-3">
          <div className="bg-[#FFFDF5] border-2 border-[#1E2420] rounded-[4px] px-4 py-2 hard-shadow-sm flex items-center gap-3">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B54]">
              Sampah{' '}
              <span className="text-[#1E2420] tabular-nums">
                {carriedItems.length}/{MAX_CARRY}
              </span>
            </div>

            <div className="h-5 w-[1.5px] bg-[#C8BC9D]" />

            {carriedReturnItem && (
              <div className="flex items-center gap-1.5 px-2.5 py-1 bg-[#FAECE5] border border-[#1E2420] text-xs font-bold text-[#B4552D]">
                <span>Antar: {carriedReturnItem.name}</span>
                <span className="text-[#525B54] font-semibold">
                  &rarr; {carriedReturnItem.ownerLabel}
                </span>
              </div>
            )}

            {carriedItems.length === 0 ? (
              !carriedReturnItem && (
                <span className="text-xs text-[#525B54]">
                  Dekati spot lalu tekan <strong className="text-[#1E2420]">E</strong> (tahan E untuk lap/hapus)
                </span>
              )
            ) : (
              <div className="flex items-center gap-2">
                {carriedItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center gap-1.5 px-2 py-1 border border-[#1E2420] bg-[#F7F3E9] text-xs font-semibold text-[#1E2420]"
                  >
                    <span
                      className="w-2.5 h-2.5 bg-[#2F5D3A] border border-[#1E2420] shrink-0"
                      aria-hidden="true"
                    />
                    <span className="max-w-[130px] truncate">{item.name}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* DESKTOP MINIMAP */}
      {phase === 'playing' && !isPrologue && (
        <div className="hidden lg:block absolute bottom-4 left-4 bg-[#F7F3E9] border-2 border-[#1E2420] rounded-[4px] p-2 hard-shadow-sm w-[148px]">
          <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider text-[#525B54] mb-1">
            <span className="shrink-0">Denah</span>
            <span className="text-[#2F5D3A] truncate">{hud.currentZoneLabel}</span>
          </div>
          <svg
            width={mapSize}
            height={mapSize}
            viewBox={`0 0 ${mapSize} ${mapSize}`}
            className="w-full h-auto bg-[#EAE5D6] border border-[#1E2420] block"
            aria-label="Denah lokasi kampus"
          >
            <text x="56" y="20" textAnchor="middle" fontSize="8" fontWeight="700" fill="#525B54">
              TAMAN
            </text>
            <text x="24" y="88" textAnchor="middle" fontSize="8" fontWeight="700" fill="#525B54">
              KANTIN
            </text>
            <text x="86" y="88" textAnchor="middle" fontSize="8" fontWeight="700" fill="#525B54">
              KELAS
            </text>

            {GENERAL_BINS.map((b) => (
              <rect
                key={b.id}
                x={toMapX(b.x) - 2.5}
                y={toMapY(b.z) - 2.5}
                width="5"
                height="5"
                fill="#23472C"
                stroke="#1E2420"
                strokeWidth="0.6"
              />
            ))}

            {hud.activeDots.map((dot) => {
              const cx = toMapX(dot.x);
              const cy = toMapY(dot.z);
              if (dot.kind === 'dropoff') {
                return (
                  <circle
                    key={dot.id}
                    cx={cx}
                    cy={cy}
                    r="4"
                    fill="#D99B26"
                    stroke="#1E2420"
                    strokeWidth="1"
                  />
                );
              }
              if (dot.kind === 'return') {
                return (
                  <circle
                    key={dot.id}
                    cx={cx}
                    cy={cy}
                    r="3.2"
                    fill="#D99B26"
                    stroke="#1E2420"
                    strokeWidth="0.7"
                  />
                );
              }
              if (dot.kind === 'wipe') {
                return (
                  <rect
                    key={dot.id}
                    x={cx - 2.5}
                    y={cy - 2.5}
                    width="5"
                    height="5"
                    fill="#B4552D"
                    transform={`rotate(45 ${cx} ${cy})`}
                  />
                );
              }
              if (dot.kind === 'tidy') {
                return (
                  <rect
                    key={dot.id}
                    x={cx - 2.2}
                    y={cy - 2.2}
                    width="4.4"
                    height="4.4"
                    fill="#8C5327"
                  />
                );
              }
              return (
                <circle
                  key={dot.id}
                  cx={cx}
                  cy={cy}
                  r={dot.isOthersTrash ? 3.2 : 2.4}
                  fill={dot.isOthersTrash ? '#B4552D' : '#1E2420'}
                />
              );
            })}

            <circle
              cx={toMapX(hud.playerX)}
              cy={toMapY(hud.playerZ)}
              r="4"
              fill="#2F5D3A"
              stroke="#FFFDF5"
              strokeWidth="1.5"
            />
          </svg>
        </div>
      )}
    </div>
  );
}
