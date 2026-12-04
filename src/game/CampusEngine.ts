import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BirdRig,
  ButterflyRig,
  CatRig,
  CharacterRig,
  createBird,
  createButterfly,
  createCanteenStall,
  createCanteenTable,
  createCentralMonument,
  createClassroomBuilding,
  createContactShadowTexture,
  createFlowerCluster,
  createGardenBench,
  createGeneralBin,
  createLampPost,
  createLostFoundBox,
  createOrangeCat,
  createPavingTexture,
  createPond,
  createReturnItemMesh,
  createSignTexture,
  createSkyGradientTexture,
  createStudentCharacter,
  createTidyProp,
  createTrashMesh,
  createTrayRack,
  createTree,
  createWipeVisual,
} from './campusModels';
import {
  CHAPTER_SPAWNS,
  MAX_CARRY,
  PLAYER_RADIUS,
  WIPE_HOLD_DURATION_SEC,
  findNearestDropTarget,
  findNearestGeneralBin,
  findNearestReturnItem,
  findNearestSpot,
  findNearestTidyTask,
  findNearestTrash,
  findNearestWipeTask,
  getZoneLabelAt,
  resolvePlayerMovement,
} from './rules';
import type {
  ActiveHoldProgress,
  BoxObstacle,
  ChapterId,
  CircleObstacle,
  DialogueLine,
  DropTargetSpec,
  GamePhase,
  GeneralBinSpec,
  HudSnapshot,
  InteractVerb,
  MinimapEntity,
  NearbyPrompt,
  PromptActionType,
  ReturnItemSpec,
  ReturnItemState,
  TidyTaskSpec,
  TidyTaskState,
  TimeOfDay,
  TrashItemSpec,
  TrashItemState,
  WipeTaskSpec,
  WipeTaskState,
} from './types';
import {
  CAMPUS_LAMPS,
  CAMPUS_SPOTS,
  CAMPUS_TREES,
  CANTEEN_STALL,
  CANTEEN_TABLES,
  CENTRAL_MONUMENT,
  CLASSROOM_BOUNDS,
  CLASSROOM_DESKS,
  DROP_TARGETS,
  GARDEN_BENCHES,
  GARDEN_POND,
  GENERAL_BINS,
  TEACHER_DESK,
  WORLD_BOUND,
  buildWorldObstacles,
} from './worldData';

interface ParticleSlot {
  active: boolean;
  life: number;
  maxLife: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  scale: number;
  color: THREE.Color;
}

interface FlySlot {
  mesh: THREE.Mesh;
  trashId: string;
  angle: number;
  speed: number;
  radius: number;
  heightOffset: number;
}

interface LeafSlot {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rotSpeed: number;
}

interface ResolvedAction {
  type: PromptActionType;
  id: string;
  targetId?: string;
  x: number;
  y: number;
  z: number;
  label: string;
  sublabel: string;
  keyBadge: string;
  isHold: boolean;
  verb: InteractVerb;
  canInteract: boolean;
  isOthersTrash?: boolean;
  wipeActionVerb?: 'LAP' | 'HAPUS';
}

export interface EngineCallbacks {
  onInteractTrash: (itemId: string) => void;
  onInteractGeneralBin: () => void;
  onCompleteWipe: (taskId: string) => void;
  onInteractTidy: (taskId: string) => void;
  onPickupReturnItem: (itemId: string) => void;
  onDeliverReturnItem: (itemId: string, targetId: string) => void;
  onWipeTickSound?: () => void;
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onTogglePause: () => void;
  onToggleMute: () => void;
}

const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scaleVec = new THREE.Vector3();
const _colorDullGrass = new THREE.Color(0x8a9969);
const _colorNormalGrass = new THREE.Color(0x639954);
const _colorLushGrass = new THREE.Color(0x4b8f48);
const _colorTemp = new THREE.Color();

// Prologue target: Kantin Table 4
const PROLOGUE_GOAL = { x: -11.5, z: 7.5 };

export class CampusEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private isMobile: boolean;
  private castShadow: boolean;

  private rafId = 0;
  private disposed = false;
  private lastTime = 0;
  private elapsed = 0;
  private hudThrottleAcc = 0;

  // Dynamic lighting per chapter (morning -> noon -> afternoon -> golden hour)
  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private skyMat!: THREE.MeshBasicMaterial;
  private skyTextures: Record<TimeOfDay, THREE.CanvasTexture>;
  private currentTimeOfDay: TimeOfDay = 'morning';

  // State mirror from React
  private phase: GamePhase = 'title';
  private chapterId: ChapterId = 'prologue';
  private activeMissionIndex = 0;
  private cleanliness = 30;
  private carriedItems: TrashItemState[] = [];
  private carriedReturnItem: ReturnItemState | null = null;
  private trashStates: Map<string, TrashItemState> = new Map();
  private wipeStates: Map<string, WipeTaskState> = new Map();
  private tidyStates: Map<string, TidyTaskState> = new Map();
  private returnStates: Map<string, ReturnItemState> = new Map();
  private storyCameraPreset: DialogueLine['cameraPreset'] = undefined;

  // Obstacles
  private circles: CircleObstacle[];
  private boxes: BoxObstacle[];

  // Player (Raka)
  private playerRig: CharacterRig;
  private playerX: number = CHAPTER_SPAWNS.prologue.x;
  private playerZ: number = CHAPTER_SPAWNS.prologue.z;
  private playerYaw: number = CHAPTER_SPAWNS.prologue.yaw;
  private walkDistance = 0;
  private guideArrow: THREE.Group;

  // Named Story Characters
  private bimaRig!: CharacterRig;
  private buTiniRig!: CharacterRig;
  private nadiaRig!: CharacterRig;
  private pakDarmanRig!: CharacterRig;
  private kantinOwnerRig!: CharacterRig;
  private orenRig!: CatRig;
  private orenMode: 'table4' | 'bench' | 'door' | 'follow' | 'hidden' = 'table4';
  private kantinStudents: CharacterRig[] = [];
  private tamanStudents: CharacterRig[] = [];
  private kelasStudents: CharacterRig[] = [];
  private bimaEpilogueAnim = 0;

  // Camera
  private camYaw: number = CHAPTER_SPAWNS.prologue.yaw;
  private camPitch = 0.42;
  private camCurrentPos = new THREE.Vector3(-4, 14, 22);
  private camLookTarget = new THREE.Vector3(0, 1.5, 0);
  private cameraSnapNext = false;
  private isPointerDragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  // Inputs & hold-to-wipe state
  private keys = new Set<string>();
  private joystickX = 0;
  private joystickY = 0;
  private mobileActionHeld = false;
  private activeWipeTaskId: string | null = null;
  private wipeProgress = 0;
  private wipeSoundAcc = 0;

  // World visual elements
  private grassMat!: THREE.MeshStandardMaterial;
  private gardenBenchGroups = new Map<string, THREE.Group>();
  private classroomDeskGroups = new Map<string, THREE.Group>();
  private trashMeshes = new Map<
    string,
    { group: THREE.Group; visualGroup: THREE.Group; ring: THREE.Mesh; spec: TrashItemSpec }
  >();
  private wipeMeshes = new Map<
    string,
    { group: THREE.Group; fadeMaterial: THREE.MeshBasicMaterial; ring: THREE.Mesh; spec: WipeTaskSpec }
  >();
  private tidyVisuals = new Map<
    string,
    {
      group: THREE.Group;
      ring: THREE.Mesh;
      spec: TidyTaskSpec;
      animT: number;
      isWorldFurniture: boolean;
    }
  >();
  private returnMeshes = new Map<
    string,
    { group: THREE.Group; visualGroup: THREE.Group; ring: THREE.Mesh; spec: ReturnItemSpec }
  >();
  private binRings = new Map<string, THREE.Mesh>();
  private dropTargetRings = new Map<string, THREE.Mesh>();
  private flies: FlySlot[] = [];
  private leaves: LeafSlot[] = [];
  private flowers: THREE.Group[] = [];
  private butterflies: ButterflyRig[] = [];
  private birds: BirdRig[] = [];
  private extraDirtyProps: THREE.Group[] = [];

  // Pooled particle InstancedMesh
  private readonly MAX_PARTICLES = 96;
  private particleMesh: THREE.InstancedMesh;
  private particles: ParticleSlot[] = [];
  private particleCursor = 0;

  // Proximity cache
  private activeAction: ResolvedAction | null = null;
  private nearestBin: GeneralBinSpec | null = null;
  private nearestDropTarget: DropTargetSpec | null = null;
  private nearestSpotId: string | null = null;
  private lastEmittedActionKey = '';
  private lastEmittedSpotId: string | null = null;
  private lastEmittedHoldActive = false;

  constructor(
    container: HTMLElement,
    initialData: {
      trashItems: TrashItemState[];
      wipeTasks: WipeTaskState[];
      tidyTasks: TidyTaskState[];
      returnItems: ReturnItemState[];
    },
    callbacks: EngineCallbacks,
  ) {
    this.container = container;
    this.callbacks = callbacks;

    this.isSoftwareGl = (() => {
      const probeCanvas = document.createElement('canvas');
      const gl = probeCanvas.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.isMobile =
      typeof window !== 'undefined' &&
      (window.innerWidth < 900 || 'ontouchstart' in window);

    const castShadow = !this.isSoftwareGl && !this.isMobile;
    this.castShadow = castShadow;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.98;
    const maxDpr = this.isSoftwareGl ? 1 : this.isMobile ? 1.5 : 2;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    this.renderer.shadowMap.enabled = castShadow;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 240);
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xdbece8);
    this.scene.fog = new THREE.Fog(0xe4efe9, 42, 108);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(50, width / height, 0.2, 180);

    this.hemiLight = new THREE.HemisphereLight(0xc2e2f2, 0x5c7349, 0.72);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff2d2, 1.32);
    this.sunLight.position.set(22, 30, 18);
    this.sunLight.castShadow = castShadow;
    if (castShadow) {
      this.sunLight.shadow.mapSize.set(1024, 1024);
      const d = 32;
      this.sunLight.shadow.camera.left = -d;
      this.sunLight.shadow.camera.right = d;
      this.sunLight.shadow.camera.top = d;
      this.sunLight.shadow.camera.bottom = -d;
      this.sunLight.shadow.camera.near = 4;
      this.sunLight.shadow.camera.far = 90;
      this.sunLight.shadow.bias = -0.0005;
      this.sunLight.shadow.normalBias = 0.02;
    }
    this.scene.add(this.sunLight);

    this.skyTextures = {
      morning: createSkyGradientTexture('morning'),
      noon: createSkyGradientTexture('noon'),
      afternoon: createSkyGradientTexture('afternoon'),
      golden: createSkyGradientTexture('golden'),
    };
    this.skyMat = new THREE.MeshBasicMaterial({
      map: this.skyTextures.morning,
      side: THREE.BackSide,
      fog: false,
    });
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(115, 20, 12), this.skyMat);
    this.scene.add(skyDome);

    const obstacles = buildWorldObstacles();
    this.circles = obstacles.circles;
    this.boxes = obstacles.boxes;

    const contactShadowTex = createContactShadowTexture();
    this.buildCampusWorld(contactShadowTex, castShadow);

    this.playerRig = createStudentCharacter({
      shirtHex: 0x3b7a4f,
      pantsHex: 0x2a3b4c,
      hairHex: 0x261d17,
      backpackHex: 0xd99b26,
      contactShadowTex,
      castShadow,
    });
    this.playerRig.group.position.set(this.playerX, 0, this.playerZ);
    this.playerRig.group.rotation.y = this.playerYaw;
    this.scene.add(this.playerRig.group);

    this.guideArrow = this.createGuideArrow();
    this.scene.add(this.guideArrow);

    this.buildStoryCast(contactShadowTex, castShadow);
    this.buildDropTargetRingsForNpcs();
    this.syncWorldTasks(
      initialData.trashItems,
      initialData.wipeTasks,
      initialData.tidyTasks,
      initialData.returnItems,
    );

    const pGeo = new THREE.OctahedronGeometry(0.11, 0);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, this.MAX_PARTICLES);
    this.particleMesh.frustumCulled = false;
    for (let i = 0; i < this.MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        life: 0,
        maxLife: 1,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        scale: 0,
        color: new THREE.Color(0xffffff),
      });
      _mat4.makeTranslation(0, -50, 0);
      this.particleMesh.setMatrixAt(i, _mat4);
      this.particleMesh.setColorAt(i, new THREE.Color(0xffffff));
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.particleMesh);

    this.buildBirds();
    this.buildButterflies();
    this.buildFallingLeaves();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleWindowBlur);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);

    this.lastTime = performance.now();
    this.scheduleNextFrame();
  }

  private createGuideArrow(): THREE.Group {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({
      color: 0xb4552d,
      emissive: 0x8f3d1c,
      emissiveIntensity: 0.35,
      roughness: 0.35,
    });
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 0.44), mat);
    shaft.position.z = -0.1;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.38, 4), mat);
    tip.rotation.x = Math.PI / 2;
    tip.position.z = 0.26;
    g.add(shaft, tip);
    g.position.set(0, 2.35, 0);
    return g;
  }

  private buildCampusWorld(
    contactShadowTex: THREE.CanvasTexture,
    castShadow: boolean,
  ): void {
    this.grassMat = new THREE.MeshStandardMaterial({
      color: _colorDullGrass.clone(),
      roughness: 0.92,
    });
    const ground = new THREE.Mesh(new THREE.CircleGeometry(105, 40), this.grassMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);

    const hillMat = new THREE.MeshStandardMaterial({ color: 0x5c8b55, roughness: 0.92 });
    const hillGeo = new THREE.ConeGeometry(16, 8, 7);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const dist = 56 + (i % 3) * 11;
      const hill = new THREE.Mesh(hillGeo, hillMat);
      hill.position.set(Math.cos(a) * dist, 3.2, Math.sin(a) * dist);
      hill.scale.set(1.4 + (i % 2) * 0.5, 0.7 + (i % 3) * 0.35, 1.3);
      this.scene.add(hill);
    }

    const hedgeMat = new THREE.MeshStandardMaterial({ color: 0x2f5d3a, roughness: 0.88 });
    const postMat = new THREE.MeshStandardMaterial({ color: 0xd6cfc0, roughness: 0.8 });
    const hedgeDist = WORLD_BOUND + 2.2;
    const span = hedgeDist * 2;
    const hedgeLong = new THREE.BoxGeometry(span, 1.25, 1.2);
    const hedgeSide = new THREE.BoxGeometry(1.2, 1.25, span - 1.2);
    const northH = new THREE.Mesh(hedgeLong, hedgeMat);
    northH.position.set(0, 0.62, -hedgeDist);
    const southH = new THREE.Mesh(hedgeLong, hedgeMat);
    southH.position.set(0, 0.62, hedgeDist);
    const westH = new THREE.Mesh(hedgeSide, hedgeMat);
    westH.position.set(-hedgeDist, 0.62, 0);
    const eastH = new THREE.Mesh(hedgeSide, hedgeMat);
    eastH.position.set(hedgeDist, 0.62, 0);
    this.scene.add(northH, southH, westH, eastH);

    const cornerGeo = new THREE.BoxGeometry(1.6, 1.65, 1.6);
    [
      [-hedgeDist, -hedgeDist],
      [hedgeDist, -hedgeDist],
      [-hedgeDist, hedgeDist],
      [hedgeDist, hedgeDist],
    ].forEach(([cx, cz]) => {
      const p = new THREE.Mesh(cornerGeo, postMat);
      p.position.set(cx, 0.82, cz);
      this.scene.add(p);
    });

    const pavingTex = createPavingTexture();
    pavingTex.repeat.set(10, 10);
    const pathMat = new THREE.MeshStandardMaterial({
      map: pavingTex,
      color: 0xffffff,
      roughness: 0.88,
    });

    const plaza = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 7.0, 0.05, 24), pathMat);
    plaza.position.set(0, 0.025, 0);
    plaza.receiveShadow = true;
    this.scene.add(plaza);

    const kantinFloor = new THREE.Mesh(new THREE.BoxGeometry(18.5, 0.05, 14.5), pathMat);
    kantinFloor.position.set(-14.5, 0.025, 11.2);
    kantinFloor.receiveShadow = true;
    this.scene.add(kantinFloor);

    const pathKantin = new THREE.Mesh(new THREE.BoxGeometry(10, 0.05, 4.2), pathMat);
    pathKantin.position.set(-5.2, 0.025, 5.2);
    pathKantin.rotation.y = -0.35;
    pathKantin.receiveShadow = true;
    this.scene.add(pathKantin);

    const pathTaman = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.05, 11), pathMat);
    pathTaman.position.set(0, 0.025, -8.5);
    pathTaman.receiveShadow = true;
    this.scene.add(pathTaman);

    const pathKelas = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.05, 4.4), pathMat);
    pathKelas.position.set(6.5, 0.025, 8.6);
    pathKelas.rotation.y = -0.25;
    pathKelas.receiveShadow = true;
    this.scene.add(pathKelas);

    const monument = createCentralMonument(castShadow);
    monument.position.set(CENTRAL_MONUMENT.x, 0, CENTRAL_MONUMENT.z);
    this.scene.add(monument);

    for (const t of CANTEEN_TABLES) {
      const table = createCanteenTable(
        t.umbrellaColor,
        castShadow,
        t.id === 'ct2' ? 'MEJA 4' : undefined,
      );
      table.position.set(t.x, 0, t.z);
      this.scene.add(table);
    }
    const stall = createCanteenStall(castShadow);
    stall.position.set(CANTEEN_STALL.x, 0, CANTEEN_STALL.z);
    this.scene.add(stall);

    const pond = createPond(GARDEN_POND.radius);
    pond.position.set(GARDEN_POND.x, 0, GARDEN_POND.z);
    this.scene.add(pond);

    for (const b of GARDEN_BENCHES) {
      const bench = createGardenBench(castShadow);
      bench.position.set(b.x, 0, b.z);
      bench.rotation.y = b.rotationY;
      this.scene.add(bench);
      this.gardenBenchGroups.set(b.id, bench);
    }

    const tamanSignPost = new THREE.Group();
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 2.2, 6),
      new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.85 }),
    );
    post.position.y = 1.1;
    const boardTex = createSignTexture('TAMAN KAMPUS', 'Area Diskusi & Teduh', '#2F5D3A');
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(2.3, 0.9, 0.12),
      new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.45 }),
    );
    board.position.y = 2.3;
    tamanSignPost.add(post, board);
    tamanSignPost.position.set(-4.2, 0, -7.2);
    this.scene.add(tamanSignPost);

    const classroomBuilt = createClassroomBuilding(
      CLASSROOM_BOUNDS,
      CLASSROOM_DESKS,
      TEACHER_DESK,
      castShadow,
    );
    this.scene.add(classroomBuilt.group);
    this.classroomDeskGroups = classroomBuilt.deskGroups;

    // General Dark-Green Bins (NO color-coded sorting categories)
    for (const binSpec of GENERAL_BINS) {
      const { group, highlightRing } = createGeneralBin(castShadow);
      group.position.set(binSpec.x, 0, binSpec.z);
      group.rotation.y = binSpec.rotationY;
      this.scene.add(group);
      this.binRings.set(binSpec.id, highlightRing);
    }

    // Drop Targets (Tray Rack & Lost-Found Boxes)
    for (const target of DROP_TARGETS) {
      if (target.kind === 'tray_rack') {
        const { group, highlightRing } = createTrayRack(castShadow);
        group.position.set(target.x, 0, target.z);
        group.rotation.y = target.rotationY;
        this.scene.add(group);
        this.dropTargetRings.set(target.id, highlightRing);
      } else if (target.kind === 'lost_found_box') {
        const { group, highlightRing } = createLostFoundBox(castShadow);
        group.position.set(target.x, 0, target.z);
        group.rotation.y = target.rotationY;
        this.scene.add(group);
        this.dropTargetRings.set(target.id, highlightRing);
      }
    }

    for (const treeSpec of CAMPUS_TREES) {
      const tree = createTree(
        treeSpec.variant,
        treeSpec.scale,
        contactShadowTex,
        castShadow,
      );
      tree.position.set(treeSpec.x, 0, treeSpec.z);
      this.scene.add(tree);
    }
    for (const lampSpec of CAMPUS_LAMPS) {
      const lamp = createLampPost(castShadow);
      lamp.position.set(lampSpec.x, 0, lampSpec.z);
      this.scene.add(lamp);
    }

    const flowerPositions: Array<[number, number, number]> = [
      [-4.8, -10.2, 0xd46a52],
      [4.8, -10.2, 0xe0a42c],
      [-5.6, -16.2, 0xca6c86],
      [5.6, -16.2, 0xe58d58],
      [-2.5, -21.2, 0xe8c44a],
      [2.5, -21.2, 0x62a8bd],
      [-9.5, -14.8, 0xd46a52],
      [9.5, -14.8, 0xe0a42c],
      [-7.8, 4.2, 0xe0a42c],
      [-14.5, 3.6, 0xca6c86],
      [-21.0, 5.2, 0xe58d58],
      [5.5, 3.2, 0xe8c44a],
    ];
    for (const [fx, fz, hex] of flowerPositions) {
      const cluster = createFlowerCluster(hex);
      cluster.position.set(fx, 0, fz);
      cluster.scale.setScalar(0.35);
      this.scene.add(cluster);
      this.flowers.push(cluster);
    }
  }

  private buildStoryCast(
    contactShadowTex: THREE.CanvasTexture,
    castShadow: boolean,
  ): void {
    this.bimaRig = createStudentCharacter({
      shirtHex: 0xb4552d,
      pantsHex: 0x2c343b,
      hairHex: 0x1e1916,
      backpackHex: 0x3b4e5c,
      contactShadowTex,
      castShadow,
      prop: 'cup',
    });
    this.bimaRig.group.position.set(-11.5, 0, 6.2);
    this.bimaRig.group.rotation.y = 0;
    this.scene.add(this.bimaRig.group);

    this.buTiniRig = createStudentCharacter({
      shirtHex: 0x8c5327,
      pantsHex: 0x3b2f28,
      hairHex: 0x261d17,
      contactShadowTex,
      castShadow,
      prop: 'apron',
    });
    this.buTiniRig.group.position.set(-14.5, 0, 17.5);
    this.buTiniRig.group.rotation.y = Math.PI;
    this.scene.add(this.buTiniRig.group);

    this.nadiaRig = createStudentCharacter({
      shirtHex: 0x2b6270,
      pantsHex: 0x2d3740,
      hairHex: 0x231a15,
      backpackHex: 0xc2935c,
      contactShadowTex,
      castShadow,
      prop: 'tumbler',
    });
    this.nadiaRig.group.position.set(-5.6, 0, -9.8);
    this.nadiaRig.group.rotation.y = 0.7;
    this.scene.add(this.nadiaRig.group);

    this.pakDarmanRig = createStudentCharacter({
      shirtHex: 0x4b5e6b,
      pantsHex: 0x2c3338,
      hairHex: 0x474542,
      contactShadowTex,
      castShadow,
      prop: 'broom',
      hasCap: true,
    });
    this.pakDarmanRig.group.position.set(4.5, 0, -13.5);
    this.pakDarmanRig.group.rotation.y = -0.9;
    this.scene.add(this.pakDarmanRig.group);

    // Owner NPC in Kantin (waiting near Meja Sebelah for left-behind blue tumbler)
    this.kantinOwnerRig = createStudentCharacter({
      shirtHex: 0x2b6270,
      pantsHex: 0x2c343b,
      hairHex: 0x261d17,
      backpackHex: 0xd99b26,
      contactShadowTex,
      castShadow,
    });
    this.kantinOwnerRig.group.position.set(-16.8, 0, 12.0);
    this.kantinOwnerRig.group.rotation.y = Math.PI;
    this.scene.add(this.kantinOwnerRig.group);

    this.orenRig = createOrangeCat(contactShadowTex);
    this.orenRig.group.position.set(-10.9, 0.84, 7.6);
    this.orenRig.group.rotation.y = -0.5;
    this.scene.add(this.orenRig.group);

    const k1 = createStudentCharacter({
      shirtHex: 0x5c7c8a,
      pantsHex: 0x2f3740,
      hairHex: 0x1e1916,
      backpackHex: 0x9c6644,
      contactShadowTex,
      castShadow,
    });
    k1.group.position.set(-11.8, -0.18, 6.65);
    k1.leftLeg.rotation.x = -Math.PI * 0.45;
    k1.rightLeg.rotation.x = -Math.PI * 0.45;
    k1.group.visible = false;

    const k2 = createStudentCharacter({
      shirtHex: 0x8f5b6b,
      pantsHex: 0x2a333b,
      hairHex: 0x2c2018,
      backpackHex: 0xd99b26,
      contactShadowTex,
      castShadow,
    });
    k2.group.position.set(-11.2, -0.18, 8.35);
    k2.group.rotation.y = Math.PI;
    k2.leftLeg.rotation.x = -Math.PI * 0.45;
    k2.rightLeg.rotation.x = -Math.PI * 0.45;
    k2.group.visible = false;
    this.kantinStudents = [k1, k2];
    this.scene.add(k1.group, k2.group);

    const t1 = createStudentCharacter({
      shirtHex: 0x567d5b,
      pantsHex: 0x2c343b,
      hairHex: 0x221a15,
      backpackHex: 0xb4552d,
      contactShadowTex,
      castShadow,
    });
    t1.group.position.set(-7.5, -0.18, -11.0);
    t1.group.rotation.y = Math.PI * 0.25;
    t1.leftLeg.rotation.x = -Math.PI * 0.45;
    t1.rightLeg.rotation.x = -Math.PI * 0.45;
    t1.group.visible = false;

    const t2 = createStudentCharacter({
      shirtHex: 0xc28a3e,
      pantsHex: 0x2f3740,
      hairHex: 0x1e1916,
      backpackHex: 0x2b6270,
      contactShadowTex,
      castShadow,
    });
    t2.group.position.set(7.5, -0.18, -11.0);
    t2.group.rotation.y = -Math.PI * 0.25;
    t2.leftLeg.rotation.x = -Math.PI * 0.45;
    t2.rightLeg.rotation.x = -Math.PI * 0.45;
    t2.group.visible = false;
    this.tamanStudents = [t1, t2];
    this.scene.add(t1.group, t2.group);

    const c1 = createStudentCharacter({
      shirtHex: 0x4b6e82,
      pantsHex: 0x2a333b,
      hairHex: 0x1e1916,
      backpackHex: 0x2f5d3a,
      contactShadowTex,
      castShadow,
    });
    c1.group.position.set(12.2, 0.12, 8.2);
    c1.group.rotation.y = Math.PI * 0.45;
    c1.group.visible = false;

    const c2 = createStudentCharacter({
      shirtHex: 0x9c6b4e,
      pantsHex: 0x2c343b,
      hairHex: 0x2b1e16,
      backpackHex: 0xd99b26,
      contactShadowTex,
      castShadow,
    });
    c2.group.position.set(12.4, 0.12, 11.4);
    c2.group.rotation.y = Math.PI * 0.52;
    c2.group.visible = false;
    this.kelasStudents = [c1, c2];
    this.scene.add(c1.group, c2.group);
  }

  private buildDropTargetRingsForNpcs(): void {
    for (const target of DROP_TARGETS) {
      if (target.kind !== 'owner_npc') continue;
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.65, 0.86, 24),
        new THREE.MeshBasicMaterial({
          color: 0xd99b26,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.0,
        }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(target.x, 0.04, target.z);
      this.scene.add(ring);
      this.dropTargetRings.set(target.id, ring);
    }
  }

  private buildBirds(): void {
    const configs = [
      { orbitRadius: 14, orbitSpeed: 0.3, baseHeight: 12, phase: 0, centerX: -2, centerZ: -6 },
      { orbitRadius: 17, orbitSpeed: 0.25, baseHeight: 13.5, phase: 2.2, centerX: 4, centerZ: 2 },
    ];
    for (const cfg of configs) {
      const bird = createBird(cfg);
      this.scene.add(bird.group);
      this.birds.push(bird);
    }
  }

  private buildButterflies(): void {
    const colors = [0xe6a817, 0xd46a52, 0xfffdf5, 0x62a8bd, 0xe8c44a];
    for (let i = 0; i < 5; i++) {
      const bf = createButterfly({
        centerX: -4 + i * 2.1,
        centerZ: -12 - (i % 3) * 3.5,
        radius: 1.4 + (i % 2) * 0.8,
        phase: i * 1.3,
        speed: 1.1 + (i % 3) * 0.25,
        colorHex: colors[i],
      });
      bf.group.visible = false;
      this.scene.add(bf.group);
      this.butterflies.push(bf);
    }
  }

  private buildFallingLeaves(): void {
    const leafGeo = new THREE.PlaneGeometry(0.18, 0.12);
    const colors = [0x4c8552, 0x7ea862, 0xd99b26, 0xb4552d];
    for (let i = 0; i < 14; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: colors[i % colors.length],
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(leafGeo, mat);
      const x = -11 + Math.random() * 22;
      const y = 2 + Math.random() * 6;
      const z = -23 + Math.random() * 14;
      mesh.position.set(x, y, z);
      this.scene.add(mesh);
      this.leaves.push({
        mesh,
        x,
        y,
        z,
        vx: (Math.random() - 0.5) * 0.55,
        vy: -0.5 - Math.random() * 0.4,
        vz: (Math.random() - 0.5) * 0.55,
        rotSpeed: 1.2 + Math.random() * 1.6,
      });
    }
  }

  public setTimeOfDay(mood: TimeOfDay): void {
    if (this.currentTimeOfDay === mood) return;
    this.currentTimeOfDay = mood;
    this.skyMat.map = this.skyTextures[mood];
    this.skyMat.needsUpdate = true;

    if (mood === 'morning') {
      this.scene.background = new THREE.Color(0xdbece8);
      this.scene.fog = new THREE.Fog(0xe4efe9, 42, 108);
      this.sunLight.color.setHex(0xfff2d2);
      this.sunLight.intensity = 1.32;
      this.sunLight.position.set(22, 28, 18);
      this.hemiLight.color.setHex(0xc2e2f2);
      this.hemiLight.groundColor.setHex(0x5c7349);
      this.hemiLight.intensity = 0.72;
    } else if (mood === 'noon') {
      this.scene.background = new THREE.Color(0xd2ebf5);
      this.scene.fog = new THREE.Fog(0xdff0f4, 46, 114);
      this.sunLight.color.setHex(0xfff9ea);
      this.sunLight.intensity = 1.45;
      this.sunLight.position.set(8, 38, 10);
      this.hemiLight.color.setHex(0xbbe4f7);
      this.hemiLight.groundColor.setHex(0x637d4f);
      this.hemiLight.intensity = 0.78;
    } else if (mood === 'afternoon') {
      this.scene.background = new THREE.Color(0xf0d6b2);
      this.scene.fog = new THREE.Fog(0xf0d8b6, 40, 104);
      this.sunLight.color.setHex(0xffd79e);
      this.sunLight.intensity = 1.28;
      this.sunLight.position.set(-24, 19, 14);
      this.hemiLight.color.setHex(0xd8d5e0);
      this.hemiLight.groundColor.setHex(0x6b6048);
      this.hemiLight.intensity = 0.68;
    } else {
      this.scene.background = new THREE.Color(0xe9b07d);
      this.scene.fog = new THREE.Fog(0xebb585, 36, 98);
      this.sunLight.color.setHex(0xffb56b);
      this.sunLight.intensity = 1.38;
      this.sunLight.position.set(-30, 11, 16);
      this.hemiLight.color.setHex(0xe8b594);
      this.hemiLight.groundColor.setHex(0x5a4c3e);
      this.hemiLight.intensity = 0.65;
    }
  }

  public syncWorldTasks(
    trashItems: TrashItemState[],
    wipeTasks: WipeTaskState[],
    tidyTasks: TidyTaskState[],
    returnItems: ReturnItemState[],
  ): void {
    this.trashStates.clear();
    this.wipeStates.clear();
    this.tidyStates.clear();
    this.returnStates.clear();
    this.carriedItems = [];
    this.carriedReturnItem = null;

    const flyGeo = new THREE.SphereGeometry(0.036, 5, 5);
    const flyMat = new THREE.MeshBasicMaterial({ color: 0x1e2420 });

    const showMissionObjects =
      this.chapterId === 'chapter1' ||
      this.chapterId === 'chapter2' ||
      this.chapterId === 'chapter3';

    // 1. Trash items
    for (const item of trashItems) {
      this.trashStates.set(item.id, item);
      if (item.status === 'carried') {
        this.carriedItems.push(item);
      }

      let entry = this.trashMeshes.get(item.id);
      if (!entry) {
        const created = createTrashMesh(item);
        created.group.position.set(item.x, item.y, item.z);
        this.scene.add(created.group);
        entry = { ...created, spec: item };
        this.trashMeshes.set(item.id, entry);

        for (let f = 0; f < 2; f++) {
          const flyMesh = new THREE.Mesh(flyGeo, flyMat);
          this.scene.add(flyMesh);
          this.flies.push({
            mesh: flyMesh,
            trashId: item.id,
            angle: Math.random() * Math.PI * 2,
            speed: 3.0 + Math.random() * 2.0,
            radius: 0.22 + f * 0.14,
            heightOffset: 0.28 + f * 0.14,
          });
        }
      } else {
        entry.group.position.set(item.x, item.y, item.z);
        entry.spec = item;
      }

      entry.group.visible =
        showMissionObjects &&
        item.status === 'world' &&
        item.missionIndex === this.activeMissionIndex;
    }

    // 2. Wipe tasks
    for (const task of wipeTasks) {
      this.wipeStates.set(task.id, task);
      let entry = this.wipeMeshes.get(task.id);
      if (!entry) {
        const created = createWipeVisual(task.kind);
        created.group.position.set(task.x, task.y, task.z);
        this.scene.add(created.group);
        entry = { ...created, spec: task };
        this.wipeMeshes.set(task.id, entry);
      } else {
        entry.spec = task;
      }

      const visible =
        showMissionObjects &&
        !task.done &&
        task.missionIndex === this.activeMissionIndex;
      entry.group.visible = visible;
      if (task.done) {
        entry.fadeMaterial.opacity = 0;
        if (this.activeWipeTaskId === task.id) {
          this.activeWipeTaskId = null;
          this.wipeProgress = 0;
        }
      } else if (this.activeWipeTaskId !== task.id) {
        entry.fadeMaterial.opacity = 1;
      }
    }

    // 3. Tidy tasks
    for (const task of tidyTasks) {
      this.tidyStates.set(task.id, task);
      let entry = this.tidyVisuals.get(task.id);
      if (!entry) {
        if (task.benchId && this.gardenBenchGroups.has(task.benchId)) {
          const benchGroup = this.gardenBenchGroups.get(task.benchId)!;
          const ring = new THREE.Mesh(
            new THREE.RingGeometry(0.95, 1.15, 22),
            new THREE.MeshBasicMaterial({
              color: 0xd99b26,
              side: THREE.DoubleSide,
              transparent: true,
              opacity: 0.72,
            }),
          );
          ring.rotation.x = -Math.PI / 2;
          ring.position.set(task.x, 0.04, task.z);
          this.scene.add(ring);
          entry = {
            group: benchGroup,
            ring,
            spec: task,
            animT: task.done ? 1 : 0,
            isWorldFurniture: true,
          };
        } else if (task.deskId && this.classroomDeskGroups.has(task.deskId)) {
          const deskGroup = this.classroomDeskGroups.get(task.deskId)!;
          const ring = new THREE.Mesh(
            new THREE.RingGeometry(0.85, 1.05, 22),
            new THREE.MeshBasicMaterial({
              color: 0xd99b26,
              side: THREE.DoubleSide,
              transparent: true,
              opacity: 0.72,
            }),
          );
          ring.rotation.x = -Math.PI / 2;
          ring.position.set(task.x, CLASSROOM_BOUNDS.floorY + 0.1, task.z);
          this.scene.add(ring);
          entry = {
            group: deskGroup,
            ring,
            spec: task,
            animT: task.done ? 1 : 0,
            isWorldFurniture: true,
          };
        } else {
          const created = createTidyProp(task.kind, this.castShadow);
          created.group.position.set(task.x, task.y, task.z);
          created.group.rotation.y = task.messyRotY;
          created.group.rotation.z = task.messyTiltZ ?? 0;
          this.scene.add(created.group);
          entry = {
            group: created.group,
            ring: created.ring,
            spec: task,
            animT: task.done ? 1 : 0,
            isWorldFurniture: false,
          };
        }
        this.tidyVisuals.set(task.id, entry);
      } else {
        entry.spec = task;
        if (!task.done) {
          entry.animT = 0;
        }
      }

      const ringActive =
        showMissionObjects &&
        !task.done &&
        task.missionIndex === this.activeMissionIndex;
      entry.ring.visible = ringActive;
      this.applyTidyTransform(entry);
    }

    // 4. Returnable items
    for (const item of returnItems) {
      this.returnStates.set(item.id, item);
      if (item.status === 'carried') {
        this.carriedReturnItem = item;
      }

      let entry = this.returnMeshes.get(item.id);
      if (!entry) {
        const created = createReturnItemMesh(item.kind);
        created.group.position.set(item.x, item.y, item.z);
        this.scene.add(created.group);
        entry = { ...created, spec: item };
        this.returnMeshes.set(item.id, entry);
      } else {
        entry.group.position.set(item.x, item.y, item.z);
        entry.spec = item;
      }

      entry.group.visible =
        showMissionObjects &&
        item.status === 'world' &&
        item.missionIndex === this.activeMissionIndex;
    }

    // 5. Player held indicator
    const mat = this.playerRig.heldIndicator.material as THREE.MeshStandardMaterial;
    if (this.carriedReturnItem) {
      mat.color.setHex(0xd99b26);
      this.playerRig.heldIndicator.visible = true;
    } else if (this.carriedItems.length > 0) {
      mat.color.setHex(0x2f5d3a);
      this.playerRig.heldIndicator.visible = true;
    } else {
      this.playerRig.heldIndicator.visible = false;
    }
  }

  private applyTidyTransform(entry: {
    group: THREE.Group;
    spec: TidyTaskSpec;
    animT: number;
  }): void {
    const t = entry.animT;
    const smooth = t * t * (3 - 2 * t);
    entry.group.position.set(
      THREE.MathUtils.lerp(entry.spec.x, entry.spec.targetX, smooth),
      THREE.MathUtils.lerp(entry.spec.y, entry.spec.targetY, smooth),
      THREE.MathUtils.lerp(entry.spec.z, entry.spec.targetZ, smooth),
    );
    entry.group.rotation.y = THREE.MathUtils.lerp(
      entry.spec.messyRotY,
      entry.spec.tidyRotY,
      smooth,
    );
    entry.group.rotation.z = THREE.MathUtils.lerp(
      entry.spec.messyTiltZ ?? 0,
      0,
      smooth,
    );
  }

  public teleportPlayerTo(x: number, z: number, yaw = 0): void {
    this.playerX = x;
    this.playerZ = z;
    this.playerYaw = yaw;
    this.camYaw = yaw;
    this.playerRig.group.position.set(x, 0, z);
    this.playerRig.group.rotation.y = yaw;
    this.updateProximityAndGuide();
    this.emitHudSnapshot();
  }

  public setGameState(state: {
    phase: GamePhase;
    chapterId: ChapterId;
    missionIndex: number;
    timeOfDay: TimeOfDay;
    cleanliness: number;
    trashItems: TrashItemState[];
    wipeTasks: WipeTaskState[];
    tidyTasks: TidyTaskState[];
    returnItems: ReturnItemState[];
    storyCameraPreset?: DialogueLine['cameraPreset'];
    teleportToChapterSpawn?: boolean;
  }): void {
    const prevPhase = this.phase;
    const prevPreset = this.storyCameraPreset;
    this.phase = state.phase;
    this.chapterId = state.chapterId;
    this.activeMissionIndex = state.missionIndex;
    this.cleanliness = state.cleanliness;
    this.storyCameraPreset = state.storyCameraPreset;

    if (
      state.teleportToChapterSpawn ||
      (state.phase === 'story' && state.storyCameraPreset !== prevPreset)
    ) {
      this.cameraSnapNext = true;
    }

    this.setTimeOfDay(state.timeOfDay);
    this.syncWorldTasks(
      state.trashItems,
      state.wipeTasks,
      state.tidyTasks,
      state.returnItems,
    );

    if (state.teleportToChapterSpawn) {
      const sp = CHAPTER_SPAWNS[state.chapterId];
      this.playerX = sp.x;
      this.playerZ = sp.z;
      this.playerYaw = sp.yaw;
      this.camYaw = sp.yaw;
      this.playerRig.group.position.set(this.playerX, 0, this.playerZ);
      this.playerRig.group.rotation.y = this.playerYaw;
    }

    if (prevPhase !== 'playing' && state.phase === 'playing') {
      this.keys.clear();
      this.joystickX = 0;
      this.joystickY = 0;
      this.mobileActionHeld = false;
      this.wipeProgress = 0;
      this.activeWipeTaskId = null;
    }

    this.bimaRig.group.visible =
      state.chapterId === 'prologue' ||
      state.chapterId === 'chapter1' ||
      state.chapterId === 'epilogue';
    this.buTiniRig.group.visible = state.chapterId !== 'chapter3';
    this.nadiaRig.group.visible =
      state.chapterId === 'chapter2' || state.chapterId === 'epilogue';
    this.pakDarmanRig.group.visible =
      state.chapterId === 'chapter2' || state.chapterId === 'epilogue';
    this.kantinOwnerRig.group.visible = state.chapterId === 'chapter1';

    if (state.chapterId === 'chapter1' || state.chapterId === 'prologue') {
      this.bimaRig.group.position.set(-11.5, 0, 6.2);
      this.bimaRig.group.rotation.y = 0;
      this.bimaEpilogueAnim = 0;
      if (this.bimaRig.propMesh) this.bimaRig.propMesh.visible = true;
    } else if (state.chapterId === 'epilogue') {
      this.bimaRig.group.position.set(-4.2, 0, 11.4);
      this.bimaRig.group.rotation.y = -Math.PI * 0.5;
    }

    if (state.chapterId === 'chapter1' || state.chapterId === 'prologue') {
      this.setOrenMode('table4');
    } else if (state.chapterId === 'chapter2') {
      this.setOrenMode('bench');
    } else if (state.chapterId === 'chapter3') {
      this.setOrenMode('door');
    } else if (state.chapterId === 'epilogue') {
      this.setOrenMode(this.cleanliness >= 65 ? 'follow' : 'hidden');
    }

    this.updateEnvironmentReactivity();
    if (this.phase === 'playing') {
      this.updateProximityAndGuide();
      this.emitHudSnapshot();
    }
  }

  public setOrenMode(mode: 'table4' | 'bench' | 'door' | 'follow' | 'hidden'): void {
    this.orenMode = mode;
    this.orenRig.group.visible = mode !== 'hidden';
    if (mode === 'table4') {
      this.orenRig.group.position.set(-10.85, 0.84, 7.6);
      this.orenRig.group.rotation.y = -0.6;
    } else if (mode === 'bench') {
      this.orenRig.group.position.set(-6.4, 0, -10.5);
      this.orenRig.group.rotation.y = 0.8;
    } else if (mode === 'door') {
      this.orenRig.group.position.set(10.8, 0.12, 10.0);
      this.orenRig.group.rotation.y = Math.PI * 0.5;
    } else if (mode === 'follow') {
      this.orenRig.group.position.set(this.playerX - 1.4, 0, this.playerZ + 1.1);
      this.orenRig.group.rotation.y = this.playerYaw;
    }
  }

  public triggerWorldCue(cue?: DialogueLine['worldCue']): void {
    if (!cue) return;
    if (cue === 'oren_table4') this.setOrenMode('table4');
    else if (cue === 'oren_bench') this.setOrenMode('bench');
    else if (cue === 'oren_door') this.setOrenMode('door');
    else if (cue === 'oren_follow') this.setOrenMode('follow');
    else if (cue === 'spawn_happy_kantin') {
      this.kantinStudents.forEach((s) => (s.group.visible = true));
      this.spawnBurst(-11.5, 1.3, 7.5, 0x2f7d44, 16);
    } else if (cue === 'spawn_happy_taman') {
      this.tamanStudents.forEach((s) => (s.group.visible = true));
      this.butterflies.forEach((b) => (b.group.visible = true));
      this.spawnBurst(0, 1.2, -11.5, 0xe6a817, 18);
    } else if (cue === 'spawn_next_class') {
      this.kelasStudents.forEach((s) => (s.group.visible = true));
    } else if (cue === 'bima_throw_cup') {
      this.bimaEpilogueAnim = 0.01;
      this.bimaRig.group.visible = true;
      if (this.bimaRig.propMesh) this.bimaRig.propMesh.visible = true;
      this.bimaRig.group.position.set(-4.0, 0, 11.4);
      this.bimaRig.group.rotation.y = -Math.PI * 0.5;
      this.spawnBurst(-6.8, 1.4, 11.4, 0x2f5d3a, 18);
    }
  }

  public applyDecisionWorldEffect(
    effect:
      | 'bima_helps_clean'
      | 'clean_quietly'
      | 'bima_leaves_dirty'
      | 'nadia_waits_happy'
      | 'only_own_trash'
      | 'abandon_taman'
      | 'throw_last_trash'
      | 'leave_last_trash'
      | 'move_trash_other_desk',
  ): void {
    if (effect === 'bima_helps_clean') {
      this.spawnBurst(-11.5, 1.3, 7.5, 0x2f7d44, 18);
    } else if (effect === 'bima_leaves_dirty') {
      const leftover = createTrashMesh({
        id: 'extra_dirty_table4',
        spotId: 'spot_k1',
        missionIndex: 0,
        zone: 'kantin',
        kind: 'mixed_trash',
        name: 'Sampah Tertinggal',
        x: -11.5,
        y: 0.88,
        z: 7.5,
      });
      leftover.group.position.set(-11.5, 0.88, 7.5);
      leftover.ring.visible = false;
      this.scene.add(leftover.group);
      this.extraDirtyProps.push(leftover.group);
    } else if (effect === 'move_trash_other_desk') {
      this.spawnBurst(13.85, 1.2, 13.95, 0xb83a32, 14);
    } else if (effect === 'throw_last_trash' || effect === 'nadia_waits_happy') {
      this.spawnBurst(this.playerX, 1.4, this.playerZ, 0x2f7d44, 20);
    }
  }

  public resetWorldEffects(): void {
    for (const prop of this.extraDirtyProps) {
      this.scene.remove(prop);
    }
    this.extraDirtyProps = [];
    this.kantinStudents.forEach((s) => (s.group.visible = false));
    this.tamanStudents.forEach((s) => (s.group.visible = false));
    this.kelasStudents.forEach((s) => (s.group.visible = false));
    this.butterflies.forEach((b) => (b.group.visible = false));
    this.bimaEpilogueAnim = 0;
    this.wipeProgress = 0;
    this.activeWipeTaskId = null;
    this.mobileActionHeld = false;
  }

  public spawnBurst(
    x: number,
    y: number,
    z: number,
    colorHex: number,
    count = 14,
  ): void {
    for (let i = 0; i < count; i++) {
      const slot = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % this.MAX_PARTICLES;
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.1 + Math.random() * 2.4;
      slot.active = true;
      slot.life = 0;
      slot.maxLife = 0.45 + Math.random() * 0.4;
      slot.x = x;
      slot.y = y;
      slot.z = z;
      slot.vx = Math.cos(angle) * speed;
      slot.vy = 1.5 + Math.random() * 2.2;
      slot.vz = Math.sin(angle) * speed;
      slot.scale = 0.7 + Math.random() * 0.65;
      slot.color.setHex(colorHex);
    }
  }

  public setJoystickInput(x: number, y: number): void {
    this.joystickX = x;
    this.joystickY = y;
  }

  public setActionHeld(held: boolean): void {
    this.mobileActionHeld = held;
    if (held && this.phase === 'playing') {
      this.updateProximityAndGuide();
      if (this.activeAction && !this.activeAction.isHold) {
        this.triggerInteract();
      }
    }
  }

  public rotateCameraBy(deltaX: number, deltaY: number): void {
    this.camYaw -= deltaX * 0.0045;
    this.camPitch = THREE.MathUtils.clamp(
      this.camPitch + deltaY * 0.0032,
      0.18,
      0.92,
    );
  }

  public throwAllToGeneralBin(): void {
    if (this.phase !== 'playing') return;
    this.updateProximityAndGuide();
    if (!this.nearestBin || this.carriedItems.length === 0) return;
    this.spawnBurst(this.nearestBin.x, 1.35, this.nearestBin.z, 0x2f5d3a, 16);
    this.callbacks.onInteractGeneralBin();
  }

  public triggerInteract(): void {
    if (this.phase !== 'playing') return;
    this.updateProximityAndGuide();
    const act = this.activeAction;
    if (!act || !act.canInteract || act.isHold) return;

    if (act.type === 'return_drop' && this.carriedReturnItem && act.targetId) {
      this.spawnBurst(act.x, 1.25, act.z, 0xd99b26, 16);
      this.callbacks.onDeliverReturnItem(this.carriedReturnItem.id, act.targetId);
      return;
    }

    if (act.type === 'bin' && this.carriedItems.length > 0) {
      this.throwAllToGeneralBin();
      return;
    }

    if (act.type === 'return_pickup') {
      this.spawnBurst(act.x, act.y + 0.2, act.z, 0xd99b26, 12);
      this.callbacks.onPickupReturnItem(act.id);
      return;
    }

    if (act.type === 'tidy') {
      this.spawnBurst(act.x, act.y + 0.35, act.z, 0x2f5d3a, 12);
      this.callbacks.onInteractTidy(act.id);
      return;
    }

    if (act.type === 'trash' && this.carriedItems.length < MAX_CARRY) {
      this.spawnBurst(act.x, act.y + 0.2, act.z, 0xd4cfc2, 10);
      this.callbacks.onInteractTrash(act.id);
    }
  }

  private updateEnvironmentReactivity(): void {
    if (this.cleanliness < 40) {
      const t = Math.max(0, this.cleanliness / 40);
      _colorTemp.copy(_colorDullGrass).lerp(_colorNormalGrass, t * 0.45);
    } else if (this.cleanliness < 70) {
      const t = (this.cleanliness - 40) / 30;
      _colorTemp.copy(_colorDullGrass).lerp(_colorNormalGrass, 0.45 + t * 0.55);
    } else {
      const t = Math.min(1, (this.cleanliness - 70) / 30);
      _colorTemp.copy(_colorNormalGrass).lerp(_colorLushGrass, t);
    }
    this.grassMat.color.copy(_colorTemp);

    const flowerScale =
      this.cleanliness >= 65
        ? 1.05 + ((this.cleanliness - 65) / 35) * 0.35
        : this.cleanliness >= 45
          ? 0.55
          : 0.28;
    for (const cluster of this.flowers) {
      cluster.scale.setScalar(flowerScale);
    }

    const showButterflies = this.cleanliness >= 62 || this.chapterId === 'epilogue';
    this.butterflies.forEach((b) => {
      b.group.visible = showButterflies;
    });
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.rafId = requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.rafId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (status === gl.UNSIGNALED) {
        this.rafId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.rafId = window.setTimeout(cb, 80);
      }
    };
    this.rafId = window.setTimeout(poll, 5);
  }

  private tick(): void {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
    this.elapsed += dt;

    if (this.phase === 'title' || this.phase === 'title_reveal') {
      this.updateTitleCamera(dt);
      this.updateAmbientWorld(dt);
    } else if (this.phase === 'story') {
      this.updateStoryCamera(dt);
      this.updateAmbientWorld(dt);
    } else if (this.phase === 'playing') {
      this.updatePlayer(dt);
      this.updateGameplayCamera(dt);
      this.updateAmbientWorld(dt);
      this.updateProximityAndGuide();
      this.updateHoldWipe(Math.min(Math.max(rawDt, 0.001), 1.0));
    } else {
      this.updateAmbientWorld(dt * 0.25);
    }

    this.updateParticles(dt);
    this.renderer.render(this.scene, this.camera);

    this.hudThrottleAcc += dt;
    const actionKey = this.activeAction
      ? `${this.activeAction.type}:${this.activeAction.id}:${this.activeAction.canInteract}`
      : '';
    const holdActive = this.wipeProgress > 0.005;
    const stateChanged =
      actionKey !== this.lastEmittedActionKey ||
      this.nearestSpotId !== this.lastEmittedSpotId ||
      holdActive !== this.lastEmittedHoldActive;

    if (stateChanged || holdActive || this.hudThrottleAcc >= 0.09) {
      this.hudThrottleAcc = 0;
      this.emitHudSnapshot();
    }

    this.scheduleNextFrame();
  }

  private updateHoldWipe(dt: number): void {
    const holdingInput = this.keys.has('KeyE') || this.mobileActionHeld;
    const wipeTarget =
      this.activeAction?.type === 'wipe'
        ? this.wipeStates.get(this.activeAction.id) ?? null
        : holdingInput
          ? findNearestWipeTask(
              this.playerX,
              this.playerZ,
              this.wipeStates.values(),
              this.activeMissionIndex,
            )
          : null;

    if (holdingInput && wipeTarget && !wipeTarget.done) {
      if (this.activeWipeTaskId !== wipeTarget.id) {
        if (this.activeWipeTaskId) {
          const prevMesh = this.wipeMeshes.get(this.activeWipeTaskId);
          if (prevMesh) prevMesh.fadeMaterial.opacity = 1;
        }
        this.activeWipeTaskId = wipeTarget.id;
        this.wipeProgress = 0;
        this.wipeSoundAcc = 0.24;
      }

      this.wipeProgress = Math.min(1, this.wipeProgress + dt / WIPE_HOLD_DURATION_SEC);
      const meshEntry = this.wipeMeshes.get(wipeTarget.id);
      if (meshEntry) {
        meshEntry.fadeMaterial.opacity = Math.max(0.05, 1 - this.wipeProgress * 0.95);
      }

      this.wipeSoundAcc += dt;
      if (this.wipeSoundAcc >= 0.3) {
        this.wipeSoundAcc = 0;
        this.callbacks.onWipeTickSound?.();
        this.spawnBurst(wipeTarget.x, wipeTarget.y + 0.15, wipeTarget.z, 0xf7f3e9, 4);
      }

      if (this.wipeProgress >= 1) {
        const doneId = wipeTarget.id;
        this.spawnBurst(wipeTarget.x, wipeTarget.y + 0.25, wipeTarget.z, 0x2f5d3a, 18);
        this.wipeProgress = 0;
        this.activeWipeTaskId = null;
        this.callbacks.onCompleteWipe(doneId);
      }
      return;
    }

    // Gently decay progress if released early
    if (this.wipeProgress > 0 && this.activeWipeTaskId) {
      this.wipeProgress = Math.max(0, this.wipeProgress - dt * 1.4);
      const meshEntry = this.wipeMeshes.get(this.activeWipeTaskId);
      if (meshEntry) {
        meshEntry.fadeMaterial.opacity = Math.max(0.05, 1 - this.wipeProgress * 0.95);
      }
      if (this.wipeProgress <= 0) {
        this.activeWipeTaskId = null;
      }
    }
  }

  private updateTitleCamera(dt: number): void {
    const orbitAngle = this.elapsed * 0.12 + 0.55;
    const radius = 25;
    _vec3A.set(Math.cos(orbitAngle) * radius, 13.2, Math.sin(orbitAngle) * radius + 2);
    const k = 1 - Math.exp(-2.2 * dt);
    this.camCurrentPos.lerp(_vec3A, k);
    _vec3B.set(-2, 2.2, 2);
    this.camLookTarget.lerp(_vec3B, k);
    this.camera.position.copy(this.camCurrentPos);
    this.camera.lookAt(this.camLookTarget);
    this.guideArrow.visible = false;
  }

  private updateStoryCamera(dt: number): void {
    this.guideArrow.visible = false;
    const preset = this.storyCameraPreset ?? 'player';

    let tx = this.playerX - Math.sin(this.camYaw) * 6.5;
    let ty = 4.6;
    let tz = this.playerZ - Math.cos(this.camYaw) * 6.5;
    let lx = this.playerX;
    let ly = 1.4;
    let lz = this.playerZ;

    if (preset === 'sweep_campus') {
      const a = this.elapsed * 0.16 + 0.9;
      tx = Math.cos(a) * 23;
      ty = 12.2;
      tz = Math.sin(a) * 23;
      lx = -1;
      ly = 2.0;
      lz = 1;
    } else if (preset === 'kantin_table4') {
      tx = -6.8;
      ty = 3.8;
      tz = 3.2;
      lx = -11.5;
      ly = 1.3;
      lz = 7.6;
    } else if (preset === 'kantin_rack') {
      tx = -12.8;
      ty = 3.2;
      tz = 11.4;
      lx = -9.8;
      ly = 1.25;
      lz = 15.6;
    } else if (preset === 'taman_benches') {
      tx = -1.2;
      ty = 4.6;
      tz = -4.2;
      lx = -4.0;
      ly = 1.1;
      lz = -12.5;
    } else if (preset === 'taman_darman') {
      tx = 0.2;
      ty = 3.2;
      tz = -10.5;
      lx = 4.5;
      ly = 1.25;
      lz = -13.5;
    } else if (preset === 'kelas_desk') {
      tx = 9.0;
      ty = 3.6;
      tz = 11.2;
      lx = 16.0;
      ly = 1.2;
      lz = 10.0;
    } else if (preset === 'kelas_door_oren') {
      tx = 14.5;
      ty = 2.1;
      tz = 10.6;
      lx = 10.8;
      ly = 0.55;
      lz = 10.0;
    } else if (preset === 'epilogue_kantin') {
      tx = -5.5;
      ty = 4.4;
      tz = 4.5;
      lx = -13.0;
      ly = 1.4;
      lz = 10.5;
    } else if (preset === 'epilogue_taman') {
      tx = 4.5;
      ty = 4.8;
      tz = -5.0;
      lx = -1.0;
      ly = 1.2;
      lz = -14.5;
    } else if (preset === 'epilogue_kelas') {
      tx = 5.5;
      ty = 4.2;
      tz = 13.5;
      lx = 15.0;
      ly = 1.6;
      lz = 10.0;
    } else if (preset === 'epilogue_gate_bima') {
      tx = -2.2;
      ty = 3.4;
      tz = 7.6;
      lx = -6.2;
      ly = 1.2;
      lz = 11.4;
    }

    _vec3A.set(tx, ty, tz);
    _vec3B.set(lx, ly, lz);
    if (this.cameraSnapNext) {
      this.camCurrentPos.copy(_vec3A);
      this.camLookTarget.copy(_vec3B);
      this.cameraSnapNext = false;
    } else {
      const k = 1 - Math.exp(-5.0 * dt);
      this.camCurrentPos.lerp(_vec3A, k);
      this.camLookTarget.lerp(_vec3B, k);
    }
    this.camera.position.copy(this.camCurrentPos);
    this.camera.lookAt(this.camLookTarget);
  }

  private updatePlayer(dt: number): void {
    let inputX = this.joystickX;
    let inputY = this.joystickY;

    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) inputY -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) inputY += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) inputX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) inputX += 1;

    if (this.keys.has('KeyQ')) this.camYaw += 1.9 * dt;
    if (this.keys.has('KeyR')) this.camYaw -= 1.9 * dt;

    const mag = Math.hypot(inputX, inputY);
    const isRunning =
      this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || mag > 0.85;
    const baseSpeed = isRunning ? 7.6 : 5.4;

    if (mag > 0.06) {
      const nx = inputX / Math.max(1, mag);
      const ny = inputY / Math.max(1, mag);

      const forwardX = Math.sin(this.camYaw);
      const forwardZ = Math.cos(this.camYaw);
      const rightX = -forwardZ;
      const rightZ = forwardX;

      const moveDirX = forwardX * -ny + rightX * nx;
      const moveDirZ = forwardZ * -ny + rightZ * nx;
      const moveLen = Math.hypot(moveDirX, moveDirZ);

      if (moveLen > 0.001) {
        const dx = (moveDirX / moveLen) * baseSpeed * dt;
        const dz = (moveDirZ / moveLen) * baseSpeed * dt;
        const resolved = resolvePlayerMovement(
          this.playerX,
          this.playerZ,
          dx,
          dz,
          PLAYER_RADIUS,
          this.circles,
          this.boxes,
          WORLD_BOUND,
        );
        const stepDist = Math.hypot(
          resolved.x - this.playerX,
          resolved.z - this.playerZ,
        );
        this.playerX = resolved.x;
        this.playerZ = resolved.z;
        this.walkDistance += stepDist;

        const targetYaw = Math.atan2(moveDirX, moveDirZ);
        let diff = targetYaw - this.playerYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.playerYaw += diff * (1 - Math.exp(-12 * dt));

        const swing = Math.sin(this.walkDistance * 2.5) * 0.65;
        this.playerRig.leftLeg.rotation.x = swing;
        this.playerRig.rightLeg.rotation.x = -swing;
        this.playerRig.leftArm.rotation.x = -swing * 0.7;
        this.playerRig.rightArm.rotation.x = swing * 0.7;
        this.playerRig.bodyGroup.position.y = Math.abs(Math.sin(this.walkDistance * 2.5)) * 0.06;
      }
    } else {
      const damp = 1 - Math.exp(-10 * dt);
      this.playerRig.leftLeg.rotation.x *= 1 - damp;
      this.playerRig.rightLeg.rotation.x *= 1 - damp;
      this.playerRig.leftArm.rotation.x *= 1 - damp;
      this.playerRig.rightArm.rotation.x *= 1 - damp;
      this.playerRig.bodyGroup.position.y *= 1 - damp;
    }

    this.playerRig.group.position.set(this.playerX, 0, this.playerZ);
    this.playerRig.group.rotation.y = this.playerYaw;
  }

  private updateGameplayCamera(dt: number): void {
    const dist = this.isMobile ? 9.6 : 8.2;
    const horiz = Math.cos(this.camPitch) * dist;
    const vert = Math.sin(this.camPitch) * dist + 1.8;

    _vec3A.set(
      this.playerX - Math.sin(this.camYaw) * horiz,
      vert,
      this.playerZ - Math.cos(this.camYaw) * horiz,
    );
    _vec3B.set(this.playerX, 1.35, this.playerZ);

    const k = 1 - Math.exp(-8.5 * dt);
    this.camCurrentPos.lerp(_vec3A, k);
    this.camLookTarget.lerp(_vec3B, k);
    this.camera.position.copy(this.camCurrentPos);
    this.camera.lookAt(this.camLookTarget);
  }

  private updateAmbientWorld(dt: number): void {
    // Smooth tidy object animations (chairs, pot, bench, desks, markers)
    this.tidyVisuals.forEach((entry, id) => {
      const state = this.tidyStates.get(id);
      const targetT = state?.done ? 1 : 0;
      if (Math.abs(entry.animT - targetT) > 0.002) {
        entry.animT =
          targetT > entry.animT
            ? Math.min(1, entry.animT + dt * 4.5)
            : Math.max(0, entry.animT - dt * 4.5);
        this.applyTidyTransform(entry);
      }
    });

    // Oren gentle tail sway & breathing
    if (this.orenRig.group.visible) {
      this.orenRig.tail.rotation.z = Math.sin(this.elapsed * 2.3) * 0.25;
      if (this.orenMode === 'door') {
        const dx = this.playerX - this.orenRig.group.position.x;
        const dz = this.playerZ - this.orenRig.group.position.z;
        this.orenRig.group.rotation.y = Math.atan2(dx, dz);
      } else if (this.orenMode === 'follow') {
        const tx = this.playerX - Math.sin(this.playerYaw) * 1.6;
        const tz = this.playerZ - Math.cos(this.playerYaw) * 1.6;
        const dx = tx - this.orenRig.group.position.x;
        const dz = tz - this.orenRig.group.position.z;
        if (Math.hypot(dx, dz) > 0.2) {
          this.orenRig.group.position.x += dx * Math.min(1, dt * 2.5);
          this.orenRig.group.position.z += dz * Math.min(1, dt * 2.5);
          this.orenRig.group.rotation.y = Math.atan2(dx, dz);
        }
      }
    }

    // Bima's Epilogue visual arc payoff: walks to general bin and tosses his coffee cup!
    if (this.bimaEpilogueAnim > 0 && this.bimaEpilogueAnim < 1) {
      this.bimaEpilogueAnim = Math.min(1, this.bimaEpilogueAnim + dt * 0.45);
      const t = this.bimaEpilogueAnim;
      this.bimaRig.group.position.x = THREE.MathUtils.lerp(-4.0, -6.1, Math.min(1, t * 1.4));
      this.bimaRig.group.position.z = 11.4;
      const walkSwing = t < 0.7 ? Math.sin(t * 22) * 0.5 : 0;
      this.bimaRig.leftLeg.rotation.x = walkSwing;
      this.bimaRig.rightLeg.rotation.x = -walkSwing;
      if (t >= 0.72) {
        this.bimaRig.rightArm.rotation.x = -1.1 * Math.sin(((t - 0.72) / 0.28) * Math.PI);
        if (t > 0.85 && this.bimaRig.propMesh && this.bimaRig.propMesh.visible) {
          this.bimaRig.propMesh.visible = false;
          this.spawnBurst(-6.8, 1.35, 11.4, 0x2f5d3a, 20);
        }
      }
    }

    // Trash & returnable item gentle bobbing
    this.trashMeshes.forEach((entry) => {
      if (!entry.group.visible) return;
      entry.visualGroup.rotation.y = this.elapsed * 0.85;
      entry.visualGroup.position.y = Math.sin(this.elapsed * 2.6 + entry.spec.x) * 0.04;
    });
    this.returnMeshes.forEach((entry) => {
      if (!entry.group.visible) return;
      entry.visualGroup.rotation.y = this.elapsed * 0.65;
      entry.visualGroup.position.y = Math.sin(this.elapsed * 2.4 + entry.spec.z) * 0.045;
    });

    // Flies orbiting active world trash
    for (const fly of this.flies) {
      const state = this.trashStates.get(fly.trashId);
      const active =
        Boolean(state) &&
        state!.status === 'world' &&
        state!.missionIndex === this.activeMissionIndex &&
        (this.chapterId === 'chapter1' ||
          this.chapterId === 'chapter2' ||
          this.chapterId === 'chapter3');
      fly.mesh.visible = active;
      if (!active || !state) continue;
      fly.angle += fly.speed * dt;
      fly.mesh.position.set(
        state.x + Math.cos(fly.angle) * fly.radius,
        state.y + fly.heightOffset + Math.sin(fly.angle * 2) * 0.06,
        state.z + Math.sin(fly.angle) * fly.radius,
      );
    }

    // Orbiting birds
    for (const bird of this.birds) {
      const a = this.elapsed * bird.orbitSpeed + bird.phase;
      const nx = bird.centerX + Math.cos(a) * bird.orbitRadius;
      const nz = bird.centerZ + Math.sin(a) * bird.orbitRadius;
      bird.group.position.set(nx, bird.baseHeight + Math.sin(a * 2) * 0.5, nz);
      bird.group.rotation.y = -a;
      const flap = Math.sin(this.elapsed * 7 + bird.phase) * 0.42;
      bird.leftWing.rotation.z = flap;
      bird.rightWing.rotation.z = -flap;
    }

    // Butterflies around Taman flowers
    for (const bf of this.butterflies) {
      if (!bf.group.visible) continue;
      const a = this.elapsed * bf.speed + bf.phase;
      bf.group.position.set(
        bf.centerX + Math.cos(a) * bf.radius,
        1.05 + Math.sin(a * 2.5) * 0.25,
        bf.centerZ + Math.sin(a) * bf.radius,
      );
      bf.group.rotation.y = -a + Math.PI / 2;
      const wingFlap = Math.abs(Math.sin(this.elapsed * 14 + bf.phase)) * 0.9;
      bf.leftWing.rotation.y = wingFlap;
      bf.rightWing.rotation.y = -wingFlap;
    }

    // Gently falling leaves in Taman
    for (const leaf of this.leaves) {
      leaf.x += leaf.vx * dt;
      leaf.y += leaf.vy * dt;
      leaf.z += leaf.vz * dt;
      if (leaf.y < 0.05) {
        leaf.y = 5.5 + Math.random() * 2.5;
        leaf.x = -11 + Math.random() * 22;
        leaf.z = -23 + Math.random() * 14;
      }
      leaf.mesh.position.set(leaf.x, leaf.y, leaf.z);
      leaf.mesh.rotation.x += leaf.rotSpeed * dt;
      leaf.mesh.rotation.z += leaf.rotSpeed * 0.7 * dt;
    }
  }

  private updateProximityAndGuide(): void {
    // 1. Prologue guide points straight to Kantin Table 4
    if (this.chapterId === 'prologue') {
      this.activeAction = null;
      this.nearestBin = null;
      this.nearestDropTarget = null;
      this.nearestSpotId = null;
      this.guideArrow.visible = true;
      this.guideArrow.position.set(
        this.playerX,
        2.35 + Math.sin(this.elapsed * 4.5) * 0.08,
        this.playerZ,
      );
      this.guideArrow.rotation.y = Math.atan2(
        PROLOGUE_GOAL.x - this.playerX,
        PROLOGUE_GOAL.z - this.playerZ,
      );
      return;
    }

    // 2. Active Spot detection (for SpotChecklistNote visibility)
    const spot = findNearestSpot(
      this.playerX,
      this.playerZ,
      CAMPUS_SPOTS,
      this.activeMissionIndex,
    );
    this.nearestSpotId = spot?.id ?? null;

    // 3. Find nearby targets
    const { nearestInRange: bestBin, nearestAny: anyBin } = findNearestGeneralBin(
      this.playerX,
      this.playerZ,
      GENERAL_BINS,
    );
    this.nearestBin = bestBin;

    const bestDrop = findNearestDropTarget(
      this.playerX,
      this.playerZ,
      this.carriedReturnItem,
      DROP_TARGETS,
    );
    this.nearestDropTarget = bestDrop;

    const { nearestInRange: bestTrash } = findNearestTrash(
      this.playerX,
      this.playerZ,
      this.trashStates.values(),
      this.activeMissionIndex,
    );
    const bestWipe = findNearestWipeTask(
      this.playerX,
      this.playerZ,
      this.wipeStates.values(),
      this.activeMissionIndex,
    );
    const bestTidy = findNearestTidyTask(
      this.playerX,
      this.playerZ,
      this.tidyStates.values(),
      this.activeMissionIndex,
    );
    const bestReturn = this.carriedReturnItem
      ? null
      : findNearestReturnItem(
          this.playerX,
          this.playerZ,
          this.returnStates.values(),
          this.activeMissionIndex,
        );

    // Highlight ground rings for bins and accepted drop targets
    this.binRings.forEach((ring, id) => {
      const isHighlighted =
        this.carriedItems.length > 0 && bestBin !== null && bestBin.id === id;
      const mat = ring.material as THREE.MeshBasicMaterial;
      mat.opacity = isHighlighted ? 0.95 : 0.28;
      ring.scale.setScalar(isHighlighted ? 1.24 : 1.0);
    });

    this.dropTargetRings.forEach((ring, id) => {
      const accepted = Boolean(
        this.carriedReturnItem?.acceptedTargetIds.includes(id),
      );
      const isNear = bestDrop?.id === id;
      const mat = ring.material as THREE.MeshBasicMaterial;
      mat.opacity = isNear ? 0.95 : accepted ? 0.65 : 0.14;
      ring.scale.setScalar(isNear ? 1.25 : accepted ? 1.12 : 1.0);
    });

    // 4. Resolve single best action prompt cleanly
    let resolved: ResolvedAction | null = null;
    if (bestDrop && this.carriedReturnItem) {
      resolved = {
        type: 'return_drop',
        id: this.carriedReturnItem.id,
        targetId: bestDrop.id,
        x: bestDrop.x,
        y: 1.55,
        z: bestDrop.z,
        label: `Antar ${this.carriedReturnItem.name}`,
        sublabel: `Ke ${bestDrop.name}`,
        keyBadge: 'E',
        isHold: false,
        verb: 'ANTAR',
        canInteract: true,
      };
    } else if (bestBin && this.carriedItems.length > 0) {
      resolved = {
        type: 'bin',
        id: bestBin.id,
        x: bestBin.x,
        y: 1.85,
        z: bestBin.z,
        label: `Buang ${this.carriedItems.length} sampah?`,
        sublabel: 'TONG SAMPAH',
        keyBadge: 'E',
        isHold: false,
        verb: 'BUANG',
        canInteract: true,
      };
    } else {
      // Compare closest actionable task in range
      const candidates: Array<{ distSq: number; action: ResolvedAction }> = [];
      const trashFull = this.carriedItems.length >= MAX_CARRY;

      if (bestReturn) {
        const dx = bestReturn.x - this.playerX;
        const dz = bestReturn.z - this.playerZ;
        candidates.push({
          distSq: dx * dx + dz * dz,
          action: {
            type: 'return_pickup',
            id: bestReturn.id,
            x: bestReturn.x,
            y: bestReturn.y + 0.65,
            z: bestReturn.z,
            label: bestReturn.name,
            sublabel: `Bawa ke ${bestReturn.ownerLabel}`,
            keyBadge: 'E',
            isHold: false,
            verb: 'AMBIL',
            canInteract: true,
          },
        });
      }

      if (bestTidy) {
        const dx = bestTidy.x - this.playerX;
        const dz = bestTidy.z - this.playerZ;
        candidates.push({
          distSq: dx * dx + dz * dz,
          action: {
            type: 'tidy',
            id: bestTidy.id,
            x: bestTidy.x,
            y: bestTidy.y + 0.9,
            z: bestTidy.z,
            label: bestTidy.name,
            sublabel: 'Rapikan ke tempat semula',
            keyBadge: 'E',
            isHold: false,
            verb: 'RAPIKAN',
            canInteract: true,
          },
        });
      }

      if (bestWipe) {
        const dx = bestWipe.interactX - this.playerX;
        const dz = bestWipe.interactZ - this.playerZ;
        candidates.push({
          distSq: dx * dx + dz * dz,
          action: {
            type: 'wipe',
            id: bestWipe.id,
            x: bestWipe.x,
            y: bestWipe.kind === 'whiteboard_chalk' ? 2.35 : bestWipe.y + 0.55,
            z: bestWipe.z,
            label: bestWipe.name,
            sublabel:
              bestWipe.actionVerb === 'HAPUS'
                ? 'Tahan E untuk menghapus papan'
                : 'Tahan E untuk mengelap bersih',
            keyBadge: 'TAHAN E',
            isHold: true,
            verb: bestWipe.actionVerb,
            canInteract: true,
            wipeActionVerb: bestWipe.actionVerb,
          },
        });
      }

      if (bestTrash && !trashFull) {
        const dx = bestTrash.x - this.playerX;
        const dz = bestTrash.z - this.playerZ;
        candidates.push({
          distSq: dx * dx + dz * dz,
          action: {
            type: 'trash',
            id: bestTrash.id,
            x: bestTrash.x,
            y: bestTrash.y + 0.65,
            z: bestTrash.z,
            label: bestTrash.name,
            sublabel:
              bestTrash.isOthersTrash && bestTrash.missionIndex === 1
                ? 'Sampah orang lain (2x poin!)'
                : 'Angkat ke tangan',
            keyBadge: 'E',
            isHold: false,
            verb: 'AMBIL',
            canInteract: true,
            isOthersTrash: bestTrash.isOthersTrash && bestTrash.missionIndex === 1,
          },
        });
      }

      candidates.sort((a, b) => a.distSq - b.distSq);
      if (candidates.length > 0) {
        resolved = candidates[0].action;
      } else if (bestTrash && trashFull) {
        resolved = {
          type: 'trash',
          id: bestTrash.id,
          x: bestTrash.x,
          y: bestTrash.y + 0.65,
          z: bestTrash.z,
          label: bestTrash.name,
          sublabel: 'Tangan penuh (3/3) — buang ke tong dulu',
          keyBadge: 'PENUH',
          isHold: false,
          verb: 'PENUH',
          canInteract: false,
        };
      }
    }

    this.activeAction = resolved;

    // 5. Floating 3D guide arrow
    let guideX: number | null = null;
    let guideZ: number | null = null;
    let arrowGreen = false;

    if (this.carriedReturnItem) {
      let bestDistSq = Infinity;
      for (const dt of DROP_TARGETS) {
        if (!this.carriedReturnItem.acceptedTargetIds.includes(dt.id)) continue;
        const dSq = (dt.x - this.playerX) ** 2 + (dt.z - this.playerZ) ** 2;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          guideX = dt.x;
          guideZ = dt.z;
        }
      }
    } else {
      // Find nearest remaining world task in active mission
      let nearestTaskDistSq = Infinity;
      let nearestTaskX: number | null = null;
      let nearestTaskZ: number | null = null;
      const consider = (tx: number, tz: number) => {
        const dSq = (tx - this.playerX) ** 2 + (tz - this.playerZ) ** 2;
        if (dSq < nearestTaskDistSq) {
          nearestTaskDistSq = dSq;
          nearestTaskX = tx;
          nearestTaskZ = tz;
        }
      };

      if (this.carriedItems.length < MAX_CARRY) {
        this.trashStates.forEach((item) => {
          if (item.status === 'world' && item.missionIndex === this.activeMissionIndex) {
            consider(item.x, item.z);
          }
        });
      }
      this.wipeStates.forEach((w) => {
        if (!w.done && w.missionIndex === this.activeMissionIndex) {
          consider(w.interactX, w.interactZ);
        }
      });
      this.tidyStates.forEach((t) => {
        if (!t.done && t.missionIndex === this.activeMissionIndex) {
          consider(t.x, t.z);
        }
      });
      this.returnStates.forEach((r) => {
        if (r.status === 'world' && r.missionIndex === this.activeMissionIndex) {
          consider(r.x, r.z);
        }
      });

      const shouldPointBin =
        this.carriedItems.length >= MAX_CARRY ||
        (this.carriedItems.length > 0 && nearestTaskX === null);

      if (shouldPointBin && anyBin) {
        guideX = anyBin.x;
        guideZ = anyBin.z;
        arrowGreen = true;
      } else if (nearestTaskX !== null && nearestTaskZ !== null) {
        guideX = nearestTaskX;
        guideZ = nearestTaskZ;
      }
    }

    if (guideX !== null && guideZ !== null) {
      this.guideArrow.visible = true;
      const arrowColor = arrowGreen ? 0x2f5d3a : 0xb4552d;
      const arrowEmissive = arrowGreen ? 0x1d3d25 : 0x7a3418;
      this.guideArrow.children.forEach((child) => {
        const m = (child as THREE.Mesh).material as THREE.MeshStandardMaterial;
        if (m) {
          m.color.setHex(arrowColor);
          m.emissive.setHex(arrowEmissive);
        }
      });
      this.guideArrow.position.set(
        this.playerX,
        2.32 + Math.sin(this.elapsed * 4.5) * 0.08,
        this.playerZ,
      );
      this.guideArrow.rotation.y = Math.atan2(
        guideX - this.playerX,
        guideZ - this.playerZ,
      );
    } else {
      this.guideArrow.visible = false;
    }
  }

  private updateParticles(dt: number): void {
    let anyUpdated = false;
    for (let i = 0; i < this.MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyUpdated = true;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        _mat4.makeTranslation(0, -50, 0);
        this.particleMesh.setMatrixAt(i, _mat4);
        continue;
      }
      p.vy -= 4.8 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const s = p.scale * (1 - p.life / p.maxLife);
      _vec3A.set(p.x, p.y, p.z);
      _scaleVec.set(s, s, s);
      _quat.identity();
      _mat4.compose(_vec3A, _quat, _scaleVec);
      this.particleMesh.setMatrixAt(i, _mat4);
      this.particleMesh.setColorAt(i, p.color);
    }
    if (anyUpdated) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) {
        this.particleMesh.instanceColor.needsUpdate = true;
      }
    }
  }

  private projectToScreen(x: number, y: number, z: number): {
    screenX: number;
    screenY: number;
    visible: boolean;
  } {
    _vec3A.set(x, y, z).project(this.camera);
    const visible = _vec3A.z >= -1 && _vec3A.z <= 1;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    return {
      screenX: (_vec3A.x * 0.5 + 0.5) * width,
      screenY: (-_vec3A.y * 0.5 + 0.5) * height,
      visible,
    };
  }

  private emitHudSnapshot(): void {
    const activeDots: MinimapEntity[] = [];
    this.trashStates.forEach((item) => {
      if (item.status === 'world' && item.missionIndex === this.activeMissionIndex) {
        activeDots.push({
          id: item.id,
          x: item.x,
          z: item.z,
          kind: 'trash',
          isOthersTrash: item.isOthersTrash,
        });
      }
    });
    this.wipeStates.forEach((w) => {
      if (!w.done && w.missionIndex === this.activeMissionIndex) {
        activeDots.push({ id: w.id, x: w.interactX, z: w.interactZ, kind: 'wipe' });
      }
    });
    this.tidyStates.forEach((t) => {
      if (!t.done && t.missionIndex === this.activeMissionIndex) {
        activeDots.push({ id: t.id, x: t.x, z: t.z, kind: 'tidy' });
      }
    });
    this.returnStates.forEach((r) => {
      if (r.status === 'world' && r.missionIndex === this.activeMissionIndex) {
        activeDots.push({ id: r.id, x: r.x, z: r.z, kind: 'return' });
      }
    });
    if (this.carriedReturnItem) {
      for (const dt of DROP_TARGETS) {
        if (this.carriedReturnItem.acceptedTargetIds.includes(dt.id)) {
          activeDots.push({ id: dt.id, x: dt.x, z: dt.z, kind: 'dropoff' });
        }
      }
    }

    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;

    let nearbyPrompt: NearbyPrompt | null = null;
    let canInteract = false;
    let interactVerb: InteractVerb = 'AMBIL';
    let interactIsHold = false;

    if (this.phase === 'playing' && this.chapterId !== 'prologue' && this.activeAction) {
      const act = this.activeAction;
      const proj = this.projectToScreen(act.x, act.y, act.z);
      nearbyPrompt = {
        type: act.type,
        id: act.id,
        label: act.label,
        sublabel: act.sublabel,
        keyBadge: act.keyBadge,
        isHold: act.isHold,
        isOthersTrash: act.isOthersTrash,
        screenX: proj.visible ? proj.screenX : width * 0.5,
        screenY: proj.visible ? proj.screenY : height * 0.65,
        visible: true,
      };
      canInteract = act.canInteract;
      interactVerb = act.verb;
      interactIsHold = act.isHold;
    }

    let holdProgress: ActiveHoldProgress | null = null;
    if (this.activeWipeTaskId && this.wipeProgress > 0.005) {
      const task = this.wipeStates.get(this.activeWipeTaskId);
      if (task) {
        const proj = this.projectToScreen(
          task.x,
          task.kind === 'whiteboard_chalk' ? 2.15 : task.y + 0.55,
          task.z,
        );
        holdProgress = {
          taskId: task.id,
          label: task.name,
          actionVerb: task.actionVerb,
          progress: this.wipeProgress,
          screenX: proj.visible ? proj.screenX : width * 0.5,
          screenY: proj.visible ? proj.screenY : height * 0.5,
        };
      }
    }

    const reachedPrologueGoal =
      this.chapterId === 'prologue' &&
      Math.hypot(this.playerX - PROLOGUE_GOAL.x, this.playerZ - PROLOGUE_GOAL.z) < 4.2;

    this.lastEmittedActionKey = this.activeAction
      ? `${this.activeAction.type}:${this.activeAction.id}:${this.activeAction.canInteract}`
      : '';
    this.lastEmittedSpotId = this.nearestSpotId;
    this.lastEmittedHoldActive = this.wipeProgress > 0.005;

    this.callbacks.onHudUpdate({
      playerX: this.playerX,
      playerZ: this.playerZ,
      playerYaw: this.playerYaw,
      nearbyPrompt,
      nearGeneralBin: this.nearestBin !== null,
      nearestSpotId: this.nearestSpotId,
      holdProgress,
      canInteract,
      interactVerb,
      interactIsHold,
      activeDots,
      currentZoneLabel: getZoneLabelAt(this.playerX, this.playerZ),
      reachedPrologueGoal,
    });
  }

  private handleResize = (): void => {
    if (this.disposed) return;
    const width = Math.max(this.container.clientWidth, 320);
    const height = Math.max(this.container.clientHeight, 240);
    this.isMobile = width < 900 || 'ontouchstart' in window;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (this.phase === 'playing' || this.phase === 'paused') {
        e.preventDefault();
        this.callbacks.onTogglePause();
      }
      return;
    }

    if (e.code === 'KeyM') {
      this.callbacks.onToggleMute();
      return;
    }

    if (this.phase !== 'playing') return;

    if (
      e.code === 'ArrowUp' ||
      e.code === 'ArrowDown' ||
      e.code === 'ArrowLeft' ||
      e.code === 'ArrowRight'
    ) {
      e.preventDefault();
    }

    if (e.code === 'KeyE' && !this.keys.has(e.code)) {
      this.triggerInteract();
    }

    this.keys.add(e.code);
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private handleWindowBlur = (): void => {
    this.keys.clear();
    this.mobileActionHeld = false;
    this.isPointerDragging = false;
  };

  private handleVisibilityChange = (): void => {
    if (document.hidden) {
      this.keys.clear();
      this.mobileActionHeld = false;
      this.isPointerDragging = false;
    }
  };

  private handlePointerDown = (e: PointerEvent): void => {
    if (this.phase !== 'playing') return;
    if (e.pointerType === 'touch' && e.clientX < window.innerWidth * 0.45) {
      return;
    }
    this.isPointerDragging = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (!this.isPointerDragging || this.phase !== 'playing') return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    const mult = e.pointerType === 'touch' ? 0.65 : 1.0;
    this.rotateCameraBy(dx * mult, dy * mult);
  };

  private handlePointerUp = (): void => {
    this.isPointerDragging = false;
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    clearTimeout(this.rafId);

    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleWindowBlur);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);

    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose());
        } else {
          mesh.material?.dispose();
        }
      }
    });
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
