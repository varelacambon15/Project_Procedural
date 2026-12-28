// Proving Grounds / Campo de Pruebas: demo jugable de la Fase 1.
import { enEnlace, enviaCaptura, enviaNota } from "./enlace";
import "./luzmano"; // (lo primero: cambia los materiales de three antes de que se cree ninguno)
import { generaAsalto, SITIOS, type Asalto, type Largo, type PedidoAsalto } from "./autor/asalto";
import { nivelDe } from "../data/niveles";
import { ORDEN_EDIFICIOS, acabaFija, apunta, claveFija, ORDEN_ASALTO, asaltosAbiertos, largoAsalto, edificiosAbiertos, encargos, fija, minutos, quedan, refrescaRetos, sorteaRetos, tiempo, type Encargo, type EstadoRetos, type Fija, type Modo as ModoReto, type Plazo } from "./retos";
import { generaRaid, TIPOS as TIPOS_EDIFICIO, type Hora, type Mision, type Raid as RaidEdificio, type TipoEdificio } from "./autor/edificio";
import type { CampaignLevel } from "./campaign";
import { puntoMirado } from "./apunta";
import { Calma } from "./hudcalma";
import { loadGadgetModel } from "./gadgetmodel";
import { gadgetIcon } from "./gadgetthumb";
import { GroundItem, LOOT_LEVEL, newFall } from "./lootdrop";
import { DeathFx } from "./deathfx";
import { OCIO_IDS } from "./hallocio";
import { conArmero, leeOcio } from "./ocio";
import { FURNITURE, HallProps, type FurnCat, type FurnId, type HallPropId } from "./hallprops";
import { flatIcon } from "./iconstudio";
import { fillAccIcons, setAccIconBase } from "./accicon";
import { FurnMode, storedFurniture } from "./furnmode";
import { bloqueosCon, isFloorFurniture, sanitizePlaced, sitioDeSerie } from "./furnplace";
import { HallBot, type LastRunSummary } from "./hallbot";
import { ASISTENTE, esLote } from "./hallplano";
import { buildHallSummary } from "./hallreact";
import { Post, setGunRim } from "./post";
import { fovAlrededor } from "./visor";
import { SessionRecorder, browserSessionIo, sessionBundle, sessionName, type SessionIO } from "./session";
import { GpuTimer, PerfBench, benchVerdict, textToBase64, type BenchStep } from "./perfstat";
import { LoopGuard } from "./loopguard";
import { muestrarioFx } from "./fxwarm";
import { padStyleOf, padText, setPadStyle } from "./padicons";
import { preparaColoso } from "./coloso";
import { GpuWatch } from "./gpuwatch";
import { countResources } from "./dispose";
import * as THREE from "three";
import "./matrices";
import { pintaHTML } from "./dom";
import { ResolucionAuto, Tope, graficaFloja } from "./ritmo";
import { muestraBloque } from "./bloque";
import { skillIcon } from "./skillicons";
import { SkillFx, skillNum } from "./skillfx";
import { EnergiaFx, ENERGIA, isEnergy } from "./energia";
import { Magneto } from "./magneto";
import { GADGET_KINDS, GADGET_KIND_LIST, GADGET_RARITY, esferaCargada, gadgetSpecForGrenade, INJECT, isRemote, makeGadget, setGadgetUid, type GadgetRarity, type GadgetSpec, SE_DESPLIEGA } from "./gadgets";
import { GadgetFx } from "./gadgetfx";
import { HACHA } from "./hacha";
import { GRENADE_GLYPH } from "./grenadeicons";
import { GRENADE_KIND_LIST, GRENADE_RARITY, GrenadePouch, canCarryGrenade, chargesLeft, isGadgetGrenade, isMetered, REMOTO_MANTENER, makeGrenade, setGrenadeUid, type GrenadeRarity, type GrenadeSpec } from "./grenades";
import { GrenadeFx } from "./grenadefx";
import { AnimeFx, animeFx } from "./animefx";
import { MuerteJefes } from "./jefemuerte";
import { SuperFx } from "./superfx";
import { superIcon } from "./supericons";
import { SUPER_GLYPH, SUPER_IDS, SuperMeter, rollSuperToken, spiritUnlocked, type SpiritProgress, type SuperId } from "./supers";
import { PROGRESS, addXp, killXp, migrateProgress, overPenalty, branchOf, perks as skillPerks, playerHealthMult, pointsFree, rollWeaponLevel, waveXp, xpToNext, MAX_LEVEL, MAX_SUPER_TOKENS } from "./progress";
import { grenadeObject, loadGrenadeModel } from "./grenademodel";
import { applyEvent, claimAll, refreshContracts, type Contract, type ContractState } from "./contracts";
import { focusKey, keepScroll } from "./ui/keepview";
import { forjaHTML, type FiltroForja } from "./ui/forjaui";
import { intendenciaHTML } from "./ui/intendenciaui";
import { CRAFTABLE, FORGE, canPay, craftCost, hackDataGain, levelUp, levelUpCost, reforge, reforgeCost, upgradeCost, upgradeRarity, upgradeTarget, type Cost } from "./forge";
import { GRAPPLE, attachGrapple, canAttach, newGrapple, releaseVelocity, stepGrapple } from "./grapple";
import type { Frame } from "./input";
import { AimGuide, applyAssist } from "./aimassist";
import { SprintFlow, applyFlow } from "./flujo";
import { WEEK_CHAIN, WEEK_PRIZE, chainDone, chainEvent, claimWeek, dailyChallenge, finishDaily, refreshChallenges, pozoDiario, acabaPozo, POZO_DIARIO, type PozoDiario, type ChainKind, type ChallengeState, type Daily } from "./challenges";
import { compilaSegura } from "./compila";
import { Remote, REMOTE } from "./remote";
import { RemoteHud } from "./remotehud";
import { mechFile } from "./mechvoice";
import { ambient, audio, cueOut, cueMat, foeSounds, fxSounds, initSounds, loadSamples, onMusicToggle, out, playSample, playSampleAt, resumeAudio, sample, sampleMemory, soundManifest } from "./audio";
import { materia, resuena } from "./materia";
import { HitFx, relativeBearing } from "./hitfx";
import { IntensityTracker, MusicDirector, type MusicScene } from "./music";
import { ambScene } from "./ambdefs";
import showcaseWeapon from "../data/showcase-weapon.json";
import { PELLETS, RARITIES, WeaponGenerator } from "../weapons/generator";
import { armaDeTipo, deMontada, proveedor } from "./enemyguns";
import { ligeraAsync } from "../weapons/ligera";
import { WeaponAssembler } from "../weapons/assembler";
import { claseDe } from "../weapons/clase";
import { PISTOLAS_INICIALES, Progresion, abreNivel, desbloqueo, migraProgreso, nuevoProgreso, siguienteModo, type TipoArma } from "./progreso";
import { HallBloqueo, NOMBRE as NOMBRE_PUESTO, condicion } from "./hallbloqueo";
import { accName, effectName, rarityName } from "../weapons/labels";
import { displayName, rename } from "../weapons/naming";
import { newAcc, setAccUid, type AccKind } from "../weapons/accbank";
import { MODULES, XP_MODULE } from "../weapons/modules";
import { llevaAcumulador, sumaBaja } from "./armaxp";
import { ACCESSORIES } from "../weapons/accessories";
import { BUILD, BUILDS, BUILD_BETWEEN, BUILD_TIME, EARLY_BONUS, HUNTERS, SPAWN_GAP, START_CREDITS, coreWave, killReward, sellValue, waveReward } from "./defense";
import { StreakTracker } from "./streaks";
import { ImpulseTracker } from "./impulse";
import { WaveObjective } from "./waveobjectives";
import { defensa3d, preparaDefensa3d } from "./defensa3d";
import { DefenseFx, type Pad } from "./defensefx";
import { rng as seedRng, roomEnemies, type RaidMap, type RoomStyle } from "./raidgen";
import { ShaftRun } from "./shaftrun";
import { ShaftEvents, SHAFT_CLEAR, SHAFT_EMPTY, SHAFT_EV, SHAFT_HALF, SHAFT_MIX, type ProxyBuff } from "./shaftevents";
import { shaftDifficulty } from "./shaft";
import { Torre } from "./torre";
import { EVENTO, EVENTOS } from "./torreeventos";
import { ARMA_POZO, cambiaInestable, marcaArma } from "./torrearmas";
import { ESCALERA, esReto, SIMBOLOS, type PremioSala } from "./torresalas";
import { COFRES, TRATOS, type TratoId } from "./torrecosas";
import { TIENDA, type Articulo } from "./torretiendas";
import { modIcon, tiendaIcon, tratoIcon } from "./ui/modicons";
import { MOD, SINERGIAS, modDef, type ModDef } from "./torremods";
import { debilidad } from "./facciones";
import { porEstrato, TORRE, cobroSalida, conNiebla, precioTorre } from "./torreplanta";
import { convertFragments, die as torreMuere, exitRun, transport } from "./shaftpartida";
import { DEATH_LOSS, HACK_BUFFS, HACK_BUFF_VALUE, type HackBuff, type HackNode } from "./hackgen";
import type { Manifest, RarityId, WeaponSpec } from "../weapons/types";
import { getLang, onLang, setLang, t, type Lang } from "../i18n";
import { drawWatch, fixWatchOwned, reloj, setWatch, tickWatch, WATCH, watchDef, type WatchSoft } from "./watch";
import { ponEntorno } from "./luzmano";
import { DEFAULT_BINDS, DEFAULT_PAD, Input, PAD_NAMES } from "./input";
import { buildRange, type Interactable } from "./world";
import { applyEnvIntensity, envIntensityFor, makeEnv } from "./envmap";
import { PIXEL_LEVELS, pixelLevel, setPixelLevel } from "../weapons/textures";
import { colorMode, onColorMode, recolor, tone, watchColorMode } from "./colorblind";
import { DANO_DIF, lookScale, onSettings, replaceSettings, setSetting, settings, sinAjustes, type Settings } from "./settings";
import { tuneMaterials, gfxPlan, pixelRatioFor, shadowFrame } from "./gfx";
import { BOSS_EVERY, PlayerHealth, Waves } from "./waves";
import { Radio } from "./radio";
import { segmentBlocked, blockers, setBlockers } from "./projblock";
import { PUNCH, type BreakHooks, type Breakables } from "./breakables";
import { WaveArena } from "./arena";
import { ARMOR_FX, ARMOR_RARITY, armorTotals, damageTaken, ensureShieldMax, makeArmor, setArmorUid, type ArmorRarity, type ArmorSpec, type DamageElement } from "./armor";
import { ArmorFx, PlayerShield } from "./armorfx";
import { ArmorVis } from "./armorvis";
import { GalleryFx } from "./galleryfx";
import { animateArmorAura, armorAura, armorObject, fillArmorThumbs, loadArmorModels } from "./armormodel";
void loadArmorModels();
import { asomaPartida, partidaHTML, sitioHTML, type FichaPartida, type Sitio } from "./ui/partida";
import { ARENA_THEME_IDS, generateArena, mutateArena, type ArenaThemeId } from "./arenagen";
import { Raid, RAID_ORIGIN } from "./raid";
import { contactShown, pulseFade, RADAR_FLOOR, RADAR_MAX_BLIPS, RADAR_RANGE, radarBlips, wrapPi, type RadarContact } from "./radarblips";
import { objMarkAt } from "./objmark";
import { hubArrival, hubLootSpot, nicheSpot, type HubArrival } from "./hubflow";
import { propGallery } from "./props/mesh";
import { PROP_KINDS } from "./props/catalog";
import { CloneHunt, HUNT_ORIGIN } from "./clonehunt";
import { hubZone } from "./hubatmo";
import { Ascensor } from "./ascensor";
import { arenaPlan, hubPlan, huntPlan, raidPlan, type FloorPlan, planCount, MINI_SCALE, type PlanExitKind, type PlanMarks } from "./floorplan";
import { drawPlan, mapIcon, type MapFoe } from "./mapdraw";
import { TOKEN_LEVELS, ALL_LEVEL_IDS, CHALLENGE_CLOSE_RANGE, CHALLENGE_TYPES, LEVELS_PER_STAGE, STAGE_COUNT, stageComingSoon, STAGES, campaignDone, challengeClears, challengeTypesOf, finishLevel, isUnlocked, levelId, levelKindAt, levelPos, migrateCampaign, newCampaign, planLevel, rollChallenge, stageChallenges, stageDone, totalChallengeTypes, totalChallenges, type CampaignState, type Challenge } from "./campaign";
import { campaignLevel } from "./procnetlevels";
import { CampaignRun } from "./campaignrun";
import { deliverCampaignLoot, stowLoot } from "./campaignloot";
import { creaDummies, DamageNumbers, Dummy, KINDS, kindName } from "./dummies";
import { Player } from "./player";
import { DROP, Gun } from "./gun";
import { VM_FOV } from "./anim";
import { VM_BACK, projectPoint } from "./vmfit";
import { ammoLevel, FlankAlert, HeartbeatSensor, isInfoModule, MARK_HOLD, relAngleDeg, TargetMarker } from "../weapons/infomodules";
import { ModuleHud } from "./ui/modulehud";
import { isReticleColor, isReticleId, reticleShown } from "./reticles";
import { addReticleKill, migrateReticles, opticFamily } from "./reticlecustom";
import { WARN_SFX, type WarnKind } from "./warnsfx";
import { Inventory, makeItem, type Item } from "./inventory";
import { NoRepeat, pitchVar, stepKey, strideLength, surfaceOf } from "./surfaces";
import { pickRemoteShot } from "./sounds";
import { bodyDt, type PhysicsLayer } from "./physworld";
import { Pickups, type Pickup } from "./pickups";
import { LOOT, LootDirector, type LootSource } from "../weapons/loot";
import { TipBook, type TipId } from "./tips";
import { armorCue, lootChime, uiSound, impactHit, headExplode as headExplodeSfx, slashCut as slashCutSfx, goreBlast, timeStopSound, gateSound } from "./audio";
import * as ach from "./achievements";
import { achievementsHTML } from "./ui/achscreen";
import { CQC, type CqcId } from "./cqc";
import { StunOverlay, StunState } from "./stunfx";
import { TENSION_ACTIVA, deathCreditLoss, isTensionMode, showTensionWarning, tensionCredits, tensionLootRarity, tensionLoss, tensionRisk } from "./tension";
import { installPixelFont } from "./pixelfont";
import { categorize, decideDeathKind } from "./dismember";
import { hitClass } from "./deathstyle";
import { CARD, armorCard, gadgetCard, grenadeCard, $, MenuCursor, MenuNav, ModelView, Thumbnails, esc, keyHint, weaponCard, type Dir } from "./ui/common";
import { InventoryScreen } from "./ui/inventory";
import { WorkshopScreen } from "./ui/workshop";
import { ShopScreen, fillNadeThumbs } from "./ui/shop";
import { StartScreen } from "./ui/start";
import { TextDialog } from "./ui/dialog";
import { AUTO, SLOTS, SAVE_VERSION, SaveManager, type CopyId, type Quarantined, type SaveData, type SlotId } from "./save";
import { placeWeapons, savedWeapons, type Loan } from "./saveinv";
import { newRev } from "./savecheck";
import { platformStorage, storeFail, type StoreFail } from "./storage";
import { preloadEnemyModels, preparaDisenos } from "./enemymodels";
import { enemyRelief } from "./enemydetail";
import { LoadingScreen, type Destino, type LoadStep } from "./loading";
import { LaterQueue, shaderKey, type LightLike } from "./boot";
import { SHOP, newShopState, record, type ShopState } from "./shop";
import { addUbglAmmo, ubglOf, ubglState } from "./ubgl";
import { grenadeIcon } from "./grenadeicons";
import { mountHallKit } from "./hallkit";
import { applyPbrSurfaces, estimatePbrVramMb, matsOld } from "./pbrmaterials";
import { gore } from "./gore";
import { keepPrograms, sweepGpu, trackGpu } from "./gpukeep";

const ASSETS = "./weapons/";
setAccIconBase(ASSETS);
/** Con menos créditos que esto al entrar al hall, el asistente comenta que toca practicar en el campo de tiro. */
const LOW_CREDITS_BOT = 50;
void installPixelFont();
setLang(getLang());
/** Pantalla de carga del encargo 78 (se crea sola; no hace falta un contenedor en index.html). */
const loading = new LoadingScreen();

// ---------- Render ----------
trackGpu(); // (antes de subir nada: lo que quede suelto se libera al volver al hall, ver `tidyAfterRun`)
const renderer = new THREE.WebGLRenderer({ antialias: true }); // (sin profundidad logarítmica: caro en Android; las calcomanías usan polygonOffset, ver decal())
renderer.debug.checkShaderErrors = import.meta.env.DEV; // (preguntar por cada sombreador obliga a esperar a la gráfica: en el juego publicado, no)
// Primera vez y gráfica de móvil o integrada (también el juego de Windows emulado en Android): calidad baja y tope de 60
if (sinAjustes && settings.quality === "medium") { try { const gl = renderer.getContext(), x = gl.getExtension("WEBGL_debug_renderer_info"); if (x && graficaFloja(String(gl.getParameter(x.UNMASKED_RENDERER_WEBGL)))) { setSetting("quality", "low"); setSetting("fpsMax", 60); } } catch { /* sin extensión */ } }
renderer.localClippingEnabled = true; // escaneo de los muñecos de la simulación
// (02/12) resolución y sombras según la calidad gráfica (gfx.ts); se reajustan en applyGfx()
let gfx = gfxPlan(settings.quality);
enemyRelief.on = settings.quality !== "low"; // (el relieve de los enemigos es una lectura de textura más por píxel)
renderer.setPixelRatio(pixelRatioFor(settings.quality, devicePixelRatio, settings.renderScale ?? 1, Math.min(innerWidth, innerHeight)));
renderer.shadowMap.enabled = gfx.shadows; renderer.shadowMap.type = gfx.softShadows ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
renderer.info.autoReset = false; // el coste del fotograma se acumula en draw() y lo lee el contador de FPS
$("game").appendChild(renderer.domElement);
const scene = new THREE.Scene();
// Mapa de entorno (PMREM de un interior de estudio; NO es una luz): metal, polímero y suelos devuelven el entorno en
// vez de verse planos. La intensidad se escala con «Calidad gráfica» (ENV_INTENSITY), ver applyLook()
const weaponEnv = makeEnv(renderer);
scene.environment = weaponEnv;
const camera = new THREE.PerspectiveCamera(settings.fov, 1, 0.02, 300);
scene.add(camera);
// Luz de borde ligada a la cámara: perfila el arma en primera persona para que las oscuras no se pierdan en la sala
const rim = new THREE.DirectionalLight(0xbfd8ff, 0.4); rim.position.set(0.8, 0.6, -1.2); camera.add(rim); camera.add(rim.target); rim.target.position.set(0, -0.2, 0.5);
const world = buildRange(scene);
// Kit del hangar (80c): paredes, pilares, vigas, suelo y contenedores de Blender sobre el hall; colisiones al momento
const kit = mountHallKit(scene, world.colliders, "./hall/", settings.quality === "low"); world.delHall(kit.group); // (sin esto seguía encendido en las oleadas y las misiones: 364.000 triángulos detrás de una pared)
// Materiales PBR KTX2 sobre las superficies etiquetadas (world/hallkit): primero el mundo ya montado y, cuando el
// kit GLB termina de cargar, otra pasada (idempotente). Con ?mats=old no se toca nada. Solo capa de render:
// si un KTX2 falla, esa superficie conserva su material anterior.
const pbrReady = (async () => {
  try {
    const first = await applyPbrSurfaces(scene, renderer);
    await kit.ready.catch(() => 0);
    const second = await applyPbrSurfaces(scene, renderer);
    return { first, second, vramMb: estimatePbrVramMb(scene) };
  } catch (e) {
    console.warn("materiales PBR no disponibles, se mantiene el material anterior", e);
    return { first: null, second: null, error: String(e), vramMb: estimatePbrVramMb(scene) };
  }
})();
void pbrReady;
// Asistente del hall: pantalla con cara en la pared derecha del hall (x = 24), mirando hacia dentro; se le puede disparar
let ultimaPartida: LastRunSummary | null = null; // hall-cableado: última partida con Run (la comenta el asistente al entrar)
let modoSnap: { cr0: number; rec0: number; kills: number } | null = null; // modos-resumen: snapshot al empezar supervivencia/defensa/SHAFT/galería
const hallBot = new HallBot({ pos: new THREE.Vector3(ASISTENTE.x, 0, ASISTENTE.z), rotY: ASISTENTE.yaw, /* (holograma junto a la puerta de la sala de mando) */ name: () => settings.playerName ?? "", volume: () => settings.volume, voice: () => settings.botVoice !== false, lastRun: () => ultimaPartida });
scene.add(hallBot.mesh); world.shootables.push(...hallBot.hitMeshes); world.colliders.push(hallBot.collider);
// Postproceso: resplandor (bloom) sobre lo que brilla de verdad (neón, fogonazos); fuerte de noche, suave de día
// Cámara del arma (como en los shooters, «viewmodel FOV»): arma y brazos se dibujan encima con un campo de visión más
// estrecho, retrasada para que el tamaño aparente no cambie; con el campo de visión del mundo (75°) las armas largas se
// deformaban (culata enorme, boca diminuta y el cañón «subiendo» hacia el centro). Mismo eje: al apuntar sigue centrada.
const deathFx = new DeathFx(camera);
const vmCam = new THREE.PerspectiveCamera(VM_FOV, 1, 0.02, 30); vmCam.position.z = VM_BACK; vmCam.layers.set(1); camera.add(vmCam);
// Cadena de postprocesado (post.ts): tono filmic, bloom, viñeta, grano y aberración al recibir daño.
// El nivel de calidad decide qué entra; si falla, se cae sola a Bajo (render directo) sin errores.
const post = new Post(renderer, scene, camera, vmCam, settings.quality); setGunRim(rim);
// Intensidad del mapa de entorno según «Calidad gráfica» y día/noche; se re-aplica cada pocos fotogramas para que
// lo que se añade después (armas, enemigos) herede el mismo ajuste
let envI = envIntensityFor(settings.quality, settings.night);
let lightSync = 0;
function syncLayers() {
  for (const c of camera.children) { if (c === vmCam) continue; c.traverse((o) => { const want = (o as THREE.Light).isLight ? 3 : 2; if (o.layers.mask !== want) o.layers.mask = want; }); }
  if (--lightSync <= 0) {
    lightSync = 45;
    scene.traverse((o) => { if ((o as THREE.Light).isLight) o.layers.enable(1); });
    applyEnvIntensity(scene, envI); tuneMaterials(scene, anisoA, gfx.twoSidedAlpha); // (también lo que se añade después: armas, niveles)
  }
}
// Relleno de la vista en primera persona: de noche el arma y los brazos recogen el rebote del neón (cian arriba, magenta abajo)
const fill = new THREE.DirectionalLight(0xe040a0, 0); fill.position.set(-0.6, -0.8, -0.4); camera.add(fill); camera.add(fill.target); fill.target.position.set(0, 0, -1);
// Contorno extra para armas oscuras: según la luminancia del color principal del acabado (negro → más contorno)
let darkBoost = 0;
const weaponDarkness = (spec: WeaponSpec | null | undefined) => {
  const c = spec?.paint?.color; if (!c) return 0.5;
  const lum = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  return Math.max(0, Math.min(1, (0.35 - lum) / 0.3));
};
const applyLook = () => { world.setNight(settings.night); rim.intensity = (settings.night ? 1.5 : 0.55) + darkBoost * 1.1; rim.color.set(settings.night ? 0xc8b0ff : 0xbfd8ff); fill.intensity = settings.night ? 0.5 : 0; envI = envIntensityFor(settings.quality, settings.night); applyEnvIntensity(scene, envI); post.setQuality(settings.quality); post.bloomLook(settings.bloom, settings.night ? 0.55 : 0.3); renderer.toneMappingExposure = settings.night ? 1.25 : 1.0; document.body.classList.toggle("reduce-flash", !!settings.reduceFlash); };
applyLook(); onSettings(applyLook);
// (en los menús nadie recalcula el campo de visión: así se ve al momento detrás de Ajustes)
{ let last = settings.fov; onSettings((s) => { if (s.fov !== last) { last = s.fov; if (state !== "play") { camera.fov = s.fov; camera.updateProjectionMatrix(); } } }); }
// Resolución del render (ajuste) y contador de FPS
const resAuto = new ResolucionAuto(), tope = new Tope();
const applyScale = () => { if (!settings.autoRes) resAuto.reinicia(); const pr = pixelRatioFor(settings.quality, devicePixelRatio, settings.renderScale ?? 1, Math.min(innerWidth, innerHeight)) * resAuto.escala; if (Math.abs(renderer.getPixelRatio() - pr) > 0.01) { renderer.setPixelRatio(pr); resize(); } };
const fpsEl = (() => { const e = document.createElement("div"); e.id = "fps"; e.style.cssText = "position:fixed;top:6px;right:8px;z-index:50;font:12px monospace;color:#7affc8;background:rgba(0,0,0,0.5);padding:2px 6px;pointer-events:none"; e.hidden = true; document.body.appendChild(e); return e; })();
let fpsN = 0, fpsT = performance.now();
const fpsTick = () => { if (!settings.showFps) { fpsEl.hidden = true; return; } fpsN++; const n = performance.now(); if (n - fpsT >= 500) { fpsEl.hidden = false; fpsEl.textContent = `${Math.round((fpsN * 1000) / (n - fpsT))} FPS · ${renderer.info.render.calls} dc · ${Math.round(renderer.info.render.triangles / 1000)}k tri`; fpsN = 0; fpsT = n; } };
applyScale(); onSettings(applyScale);
// Calidad gráfica (02/12): sombras (encendidas, suaves y tamaño del mapa), MSAA de la cadena y filtrado anisótropo
let anisoA = 1;
const applyGfx = () => {
  const p = gfxPlan(settings.quality), type = p.softShadows ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
  if (renderer.shadowMap.enabled !== p.shadows || renderer.shadowMap.type !== type) {
    renderer.shadowMap.enabled = p.shadows; renderer.shadowMap.type = type;
    scene.traverse((o) => { const m = (o as THREE.Mesh).material; if (m) for (const x of ([] as THREE.Material[]).concat(m)) x.needsUpdate = true; }); // (recompila con o sin sombras)
  }
  scene.traverse((o) => {
    const l = o as THREE.DirectionalLight;
    if (l.isDirectionalLight && l.castShadow && l.shadow.mapSize.x !== p.shadowSize) { l.shadow.mapSize.set(p.shadowSize, p.shadowSize); l.shadow.map?.dispose(); l.shadow.map = null; }
  });
  post.setSamples(p.msaa);
  anisoA = Math.min(p.aniso, renderer.capabilities.getMaxAnisotropy()); gfx = p; tuneMaterials(scene, anisoA, p.twoSidedAlpha);
};
applyGfx(); onSettings(applyGfx);
// Música por sitio, modo e intensidad (music.ts); la radio del hall la sustituye allí
const music = new MusicDirector("./music/"), musicInt = new IntensityTracker(16, 10); // (el combate y la alerta aguantan entre escaramuzas: la música no va y viene)
onMusicToggle((on) => music.setRadio(!on));
/** Aviso de botín por rareza; la legendaria suena además con su momento musical. */
function rarityChime(l: number) { lootChime(l); if (l >= 4) music.sting("legendary"); }
// Pack de sonidos (assets/sonidos): manifest ahora; las muestras de cada arma se cargan al equiparla
/** Lo que no hace falta para ver el menú: se pide después (o al entrar a un nivel). */
const later = new LaterQueue();
void initSounds("./sonidos/").then((m) => { if (m) later.add(() => void loadSamples(["melee_cuchillo_swing", "melee_cuchillo_golpe", "melee_culatazo", "recoger_arma", "explosion", "humo",
  // (tarea 7: impactos por material, pasos por suelo, salto, sprint, puñetazos, patada y rebotes)
  ...(["rifle", "pistol", "shotgun"] as const).flatMap((w) => (m.tipos[w]?.disparo ?? []).slice(0, 3)), // (disparos de los soldados cibernéticos)
  ...Object.keys(m.efectos).filter((k) => /^(bala_|paso_|punos_|rebote_)/.test(k)), "salto", "sprint_equipo", "patada", "rodillazo", "codazo"].flatMap((k) => m.efectos[k] ?? []))); });
// El pack crea el AudioContext al arrancar (antes de cualquier gesto) y el navegador lo deja suspendido: el primer
// gesto del jugador lo reanuda y el listener se retira cuando ya corre (si ese gesto no bastó, sigue hasta el siguiente).
{
  const EVS = ["pointerdown", "keydown", "gamepadconnected"] as const;
  const go = () => { resumeAudio(); if (audio().state === "running") for (const ev of EVS) removeEventListener(ev, go); };
  for (const ev of EVS) addEventListener(ev, go);
}
// ---------- Registro de sesión (modo desarrollador): capturas, notas y registro para revisar después ----------
const grabShot = async (): Promise<string | null> => {
  try {
    const c = renderer.domElement, w = Math.min(960, c.width), h = Math.round(c.height * (w / c.width));
    const o = document.createElement("canvas"); o.width = w; o.height = h; o.getContext("2d")!.drawImage(c, 0, 0, w, h);
    return o.toDataURL("image/jpeg", 0.6).split(",")[1];
  } catch { return null; }
};
let sessionCtx: () => Record<string, unknown> = () => ({}); // (se rellena más abajo, donde existen el modo de juego y el inventario)
// Registro de sesión en el navegador: sin el puente de escritorio (window.ppSession) los archivos se envían al servidor
// de desarrollo (POST /__session/write -> Documentos/ProvingGrounds/sesiones) y además se guardan en memoria: F10 descarga
// un solo paquete .json con todos los archivos y las notas (que también se apuntan en localStorage).
const NOTES_KEY = "pp.session.notes";
const readNotes = (): string[] => {
  try { const v: unknown = JSON.parse(localStorage.getItem(NOTES_KEY) ?? "[]"); return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []; } catch { return []; }
};
const addNote = (text: string) => { const s = text.trim().slice(0, 300); if (!s) return; try { localStorage.setItem(NOTES_KEY, JSON.stringify([...readNotes(), s])); } catch { /* sin almacenamiento */ } };
const sessionFiles = new Map<string, string>();
const sessionIo: SessionIO = browserSessionIo(sessionFiles, async (rel, b64) => {
  if (enEnlace()) { if (/-(nota|marca)\.jpg$/.test(rel)) await enviaCaptura(b64); return; }
  const r = await fetch("/__session/write", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ rel, b64 }) });
  if (!r.ok) throw new Error(`write ${r.status}`);
});
async function downloadSession() {
  if (session.active) await session.flush(true); // (los últimos segundos y el resumen también van en el paquete)
  const notes = readNotes();
  if (!sessionFiles.size && !notes.length) return;
  const blob = new Blob([JSON.stringify(sessionBundle(sessionFiles, notes))], { type: "application/json" });
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob);
  a.download = `sesion_${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.json`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
const session = new SessionRecorder((globalThis as unknown as { ppSession?: SessionIO }).ppSession ?? sessionIo, grabShot,
  () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles }),
  () => sessionCtx());
let gpuWatch: GpuWatch; // (se crea abajo, en el bloque de avisos del registro)
{
  const box = document.createElement("div"); box.id = "sessionnote"; box.hidden = true;
  box.innerHTML = `<input type="text" maxlength="300" autocomplete="off" spellcheck="false">`;
  const input = box.querySelector("input")!; input.placeholder = t("set.sessionNote");
  const dot = document.createElement("div"); dot.id = "sessiondot"; dot.textContent = "● REC"; dot.hidden = true;
  document.body.append(box, dot);
  const manda = (tipo: "nota" | "marca", texto: string) => { if (enEnlace()) void enviaNota(tipo, texto, sessionCtx()).then((ok) => { dot.textContent = ok ? t("set.noteSent") : t("set.noteFail"); setTimeout(() => { dot.textContent = t("set.noteBtn"); }, 2500); }); };
  const abre = () => { if (session.noteOpen) return; session.noteOpen = true; box.hidden = false; input.focus(); };
  if (enEnlace()) { dot.textContent = t("set.noteBtn"); dot.classList.add("boton"); dot.addEventListener("click", () => abre()); }
  const close = (save: boolean) => { if (save && input.value.trim()) { if (session.active) session.note(input.value); addNote(input.value); manda("nota", input.value.trim()); } input.value = ""; box.hidden = true; session.noteOpen = false; input.blur(); };
  for (const type of ["keydown", "keyup", "keypress"] as const) input.addEventListener(type, (e) => { e.stopPropagation(); if (type === "keydown") { if ((e as KeyboardEvent).key === "Enter") close(true); else if ((e as KeyboardEvent).key === "Escape") close(false); } });
  // (28/12, «no me funciona F9»: solo iba con la partida en marcha. En el enlace, F9, la P o el botón abren la nota también en
  //  los menús; en captura, para que ningún menú se quede con la tecla. La P no cuenta si el jugador la ha asignado a otra cosa.)
  const escribiendo = () => /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName ?? "");
  window.addEventListener("keydown", (e) => {
    if (!enEnlace() || session.noteOpen || e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.code === "F9" || (e.code === "KeyP" && !escribiendo() && !Object.values(settings.binds ?? {}).includes("KeyP"))) { e.preventDefault(); e.stopImmediatePropagation(); abre(); }
  }, true);
  window.addEventListener("keydown", (e) => {
    if (!session.active) return;
    if (e.key === "F8") { e.preventDefault(); session.mark(); manda("marca", ""); }
    else if (e.key === "F10") { e.preventDefault(); void downloadSession(); }
    else if (e.key === "F9" && !session.noteOpen) { e.preventDefault(); abre(); }
  });
  // Errores de JavaScript y de carga de recursos (window.onerror equivalente: se usa addEventListener para tener también
  // los recursos que no cargan, con su etiqueta).
  window.addEventListener("error", (ev) => {
    const e = ev as Event;
    if (e instanceof ErrorEvent) { void enviaNota("error", `${e.message} @ ${(e.filename ?? "").split("/").pop()}:${e.lineno}:${e.colno}`, sessionCtx()); session.error(`error: ${e.message} @ ${(e.filename ?? "").split("/").pop()}:${e.lineno}`); }
    else { const el = e.target as HTMLElement | null; session.error(`recurso no cargado: ${el?.tagName ?? "?"} ${(el as HTMLImageElement | HTMLScriptElement | null)?.src ?? ""}`.trim()); }
  });
  window.addEventListener("unhandledrejection", (e) => session.error(`promesa rechazada: ${String(e.reason).slice(0, 160)}`));
  // Pérdida del contexto WebGL (driver reiniciado, GPU sin memoria): al registro, para saber por qué se quedó la
  // pantalla congelada sin error de JavaScript (notas-bugs, punto del cuelgue). Preventdefault deja que se restaure.
  // Si la GPU no lo devuelve en unos segundos, se avisa y se recarga (el progreso se guarda solo): antes el juego se
  // quedaba con la última imagen, sin controles y sin aviso.
  const gpuBox = document.createElement("div");
  gpuBox.id = "gpuwarn"; gpuBox.hidden = true; gpuBox.setAttribute("role", "alert");
  gpuBox.style.cssText = "position:fixed;inset:0;z-index:80;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,0.72);font:14px/1.5 monospace;color:#ffd27a;text-align:center;padding:24px;pointer-events:none";
  document.body.append(gpuBox);
  gpuWatch = new GpuWatch({
    onLost: () => {
      gpuBox.textContent = "GPU: contexto gráfico perdido, recuperando… / Graphics context lost, recovering…";
      gpuBox.hidden = false;
      session.error("WebGL: contexto perdido (posible cuelgue de GPU)");
    },
    onRestored: () => { gpuBox.hidden = true; session.event("webgl-restaurado"); resize(); },
    onStuck: (ms) => {
      gpuBox.textContent = "GPU sin respuesta: recargando… / GPU not responding: reloading…";
      gpuBox.hidden = false;
      session.error(`WebGL: contexto sin recuperar en ${Math.round(ms / 1000)} s; se recarga el juego`);
      setTimeout(() => { try { location.reload(); } catch { /* sin recarga: se queda el aviso */ } }, 1200);
    },
  });
  renderer.domElement.addEventListener("webglcontextlost", (e) => { e.preventDefault(); gpuWatch.lost(); });
  renderer.domElement.addEventListener("webglcontextrestored", () => gpuWatch.restored());
  setInterval(() => { dot.hidden = !session.active && !enEnlace(); }, 500);
}
// (15/12, lote 0) Medida del tiempo de GPU por fotograma con consultas de tiempo: solo con el registro de sesión o la prueba A/B
// (F7) activos; si el navegador no las ofrece, no hace nada. No cambia lo que se dibuja.
const gpuTimer = new GpuTimer(renderer.getContext());
let lastGpuMs: number | null = null, benchOn = false;
const draw = (dt: number) => {
  syncLayers();
  renderer.info.reset(); // (aquí empieza la cuenta de llamadas de dibujo y triángulos del fotograma)
  const timed = session.active || benchOn;
  if (timed) gpuTimer.begin();
  post.render(dt); keepPrograms(renderer);
  if (timed) { gpuTimer.end(); const r = gpuTimer.poll(); if (r.length) lastGpuMs = r.reduce((s, x) => s + x, 0) / r.length; }
  session.afterRender(); // (la captura pendiente del registro de sesión, justo tras dibujar)
};
function resize() { renderer.setSize(innerWidth, innerHeight); post.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); vmCam.aspect = camera.aspect; vmCam.updateProjectionMatrix(); }
addEventListener("resize", () => { resize(); applyScale(); }); resize(); // (en una pantalla densa la escala depende del alto de la ventana)

// ---------- Estado ----------
type State = "title" | "play" | "pause" | "inventory" | "workbench" | "shop" | "contracts" | "achievements" | "raidmenu" | "furniture" | "furnmode" | "forge";
let state: State = "title";
let inGame = false; // hay una partida empezada (nueva o cargada)
const input = new Input(renderer.domElement);
const player = new Player(world.colliders);
const flow = new SprintFlow(), aimGuide = new AimGuide(() => world.colliders);
// (proyectiles: el mismo listado de cajas con el que choca el jugador; la arena y las incursiones lo amplían en caliente)
setBlockers(world.colliders);
const inv = new Inventory();
/** Qué está abierto (mostradores, modos) y qué tipos de arma salen: progreso.ts. */
const progreso: Progresion = new Progresion(() => ({ nivel: inv.progress.level, camp: campRef() }));
/** Persianas y pantallas en reposo de lo que aún no está abierto. */ let hallBloqueo: HallBloqueo | null = null;
let campRef: () => CampaignState = () => ({ levels: {}, records: [] }) as unknown as CampaignState;
/** Los contratos solo piden lo que ya se puede hacer. */ const limites = () => ({ tipos: progreso.disponibles(), oleadas: progreso.abierto("survival") });
let contracts: ContractState = refreshContracts(null, new Date());
let challenges: ChallengeState = refreshChallenges(null, new Date());
/** Asalto y Raid: encargos, partidas del día y de la semana y mejores tiempos. */ let retos: EstadoRetos = refrescaRetos(null, new Date());
  let shopState: ShopState = newShopState();
let playSeconds = 0;
const numbers = new DamageNumbers($("numbers"));
let lastHurtT = -99, lastFightT = -99; // (música: último golpe dado o recibido)
const onDummyDamage = (d: Dummy, amount: number, color: string, crit: boolean, at: THREE.Vector3) => { lastFightT = performance.now() / 1000; if (settings.damageNumbers) numbers.spawn(amount, color, crit, at, d); };
/** Pausa mínima del mundo (hitstop) al matar o al hacer crítico: da peso a los impactos. */
let hitstop = 0;
const dummies: Dummy[] = [];
/** Muñecos del campo de tiro: nacen al montarlo y solo cuentan (y se dibujan) mientras estás en él. */ const rangeDummies: Dummy[] = [];
function ponMunecos(on: boolean) {
  const puestos = rangeDummies.length > 0 && dummies.includes(rangeDummies[0]); if (on === puestos) return;
  if (on) dummies.push(...rangeDummies); else for (const d of rangeDummies) { const i = dummies.indexOf(d); if (i >= 0) dummies.splice(i, 1); d.bar.style.display = "none"; }
}
const cursor = new MenuCursor();
/** Nombre de un botón del mando en uso. */ const padName = (i: number): string | undefined => (PAD_NAMES[i] ? padText(PAD_NAMES[i]) : undefined);
const nav = new MenuNav(cursor); let flickR = 0, padId = "", dragA: { x: number; y: number } | null = null;
// 4d (04/12): confirmación audible al pulsar cualquier botón de los menús (con ratón, teclado o mando); los de cerrar y
// volver suenan hacia abajo. En juego, con el puntero capturado, no suena nada.
document.addEventListener("click", (e) => {
  if (document.pointerLockElement) return;
  const b = (e.target as Element | null)?.closest?.("button,[data-nav]"); if (!b || (b as HTMLButtonElement).disabled) return;
  uiSound(b.matches("[data-close],.back,[data-back]") ? "back" : "ok");
}, true);
const saves = new SaveManager(platformStorage());
onLang(() => new Set([...dummies, ...rangeDummies]).forEach((d) => d.relabel()));
const applySens = () => {
  input.sensitivity = 0.0022 * settings.sensitivity; input.padSensitivity = 3.2 * settings.sensitivity * settings.padSens;
  input.toggles = { sprint: settings.sprintToggle, aim: settings.aimToggle, crouch: settings.crouchToggle }; input.invertY = settings.invertY; input.stickNav = !settings.padCursor; input.deadL = settings.padDeadL; input.deadR = settings.padDeadR;
  input.binds = { ...DEFAULT_BINDS, ...settings.binds }; input.padBinds = { ...DEFAULT_PAD, ...settings.padBinds };
};
applySens(); onSettings(applySens);
watchColorMode();
// Tamaño del texto: las hojas de estilo multiplican cada letra por `--tx` (tools/texto-escala.mjs)
const applyText = () => { const r = document.documentElement; r.style.setProperty("--tx", String(settings.textSize)); r.style.setProperty("--hud", String(settings.hudSize)); r.style.setProperty("--txg", String(1 + (settings.textSize - 1) / 2)); if (settings.textSize > 1) r.dataset.tx = String(Math.round(settings.textSize * 100)); else delete r.dataset.tx; };
applyText(); onSettings(applyText);

let toastTimer = 0;
/** Últimos golpe cuerpo a cuerpo y disparo (ms): la máquina de impacto del hall los distingue. */ let golpeT = -1e9, tiroT = -1e9;
/** Lo que pesa el arma en el culatazo de la máquina de impacto. */ const PESO_CULATAZO: Record<string, number> = { pistol: 40, revolver: 46, smg: 48, rifle: 56, bullpup: 58, shotgun: 66, sniper: 72, lmg: 90 };
/** Aviso breve. Con un menu delante sale pequeno y abajo (CSS) y se retira solo: el temporizador del juego esta parado. */
function toast(msg: string, secs = 2.2) { const el = $("toast"); el.textContent = msg; el.classList.add("show"); toastTimer = secs; if (state !== "play" && state !== "furnmode") setTimeout(() => { if (el.textContent === msg) el.classList.remove("show"); }, secs * 1000); }
/** Pie de ayudas común (↑↓/✚ moverse, Enter/Ⓐ elegir, Esc/Ⓑ volver): el mismo en todas las pantallas. */
const navFoot = () => keyHint("↑↓", "✚", t("ui.navigate")) + keyHint("Enter", "Ⓐ", t("ui.select")) + keyHint("Esc", "Ⓑ", t("ui.back"));

async function boot() {
  const manifest: Manifest = await (await fetch(ASSETS + "manifest.json")).json();
  const gen = new WeaponGenerator(manifest);
  const asm = new WeaponAssembler(gen, ASSETS);
  // 16/12 (PASO 3): los enemigos luchadores empuñan armas del generador del juego (rareza común, sin accesorios:
  // nada de linternas ni focos nuevos). Cada tipo se ensambla una vez y se clona por enemigo; `Dummy.setWeapon`
  // ancla el punto de agarre (`handles.grip`) al hueso de la muñeca derecha. Si el ensamblado falla, el soldado
  // con `gun` conserva la reserva de primitivas y el de `melee` se queda con el puño cerrado del GLB.
  // (24/12: ya vienen cocidas, con ≤4.000 triángulos y una sola llamada: `enemyguns.ts`)
  Dummy.weaponProvider = proveedor("./enemigos/armas/", async (k) => { const q = armaDeTipo(gen, k); if (!q) return null; const w = await asm.assemble(q.spec, { ao: "luego" }); await w.ao; return deMontada(w, await ligeraAsync(w.group), q.type); });
  /** Aviso corto de la máquina de la sala (por tono y duración: alarma, pieza, fallo o cerrojo). */
  const beep = (f: number, len: number) => cueMat(len > 0.2 ? "alarma" : f > 1000 ? "pieza" : f < 300 ? "fallo" : "aviso", 0.3);
  // Objetos del hall (armero, drones, radio, máquina de bebidas, fuente, tablón, saco de boxeo y decoración)
  // (en su propio grupo: en una misión se apaga entero, como el resto del vestíbulo)
  const hallGrupo = new THREE.Group(); hallGrupo.name = "hall_objetos"; scene.add(hallGrupo); world.delHall(hallGrupo, hallBot.mesh);
  const hallProps = new HallProps(hallGrupo, world.colliders, world.shootables, {
    assemble: async (spec) => { const w = await asm.assemble(spec, { ao: "no" }); return { ...w, group: await ligeraAsync(w.group, 9000) }; }, // (vitrina: una malla por arma)
    rackItems: () => inv.storage.slice(0, 6),
    openStorage: () => openScreen("inventory", true),
    toast: (s) => toast(s),
    spend: (n) => {
      if (inv.credits < n) return false; inv.credits -= n;
      // (hallprops.ts solo pasa el importe: máquina de bebidas 15 CR y café 10 CR; si es otro importe no se anota)
      const p = n === 15 ? { tier: "hall:vending", name: t("fs.n.vending") } : n === 10 ? { tier: "hall:coffee", name: t("fs.n.coffee") } : null;
      if (p) { shopState.spent += n; record(shopState, { tier: p.tier, rarity: "comun", name: p.name, price: n, at: Date.now() }); }
      autosave(); // (los únicos llamantes de spend son la máquina de bebidas y el café: el gasto se guarda al pagar)
      return true;
    },
    drink: (sec) => { injectT = sec; injectK = 0.15; injectV = false; applyPerks(); },
    droneShot: () => hallBot.defendDrone(),
    say: (text) => { toast(text); try { const ss = window.speechSynthesis; if (ss && settings.botVoice !== false) { const u = new SpeechSynthesisUtterance(text.includes(": ") ? text.slice(text.indexOf(": ") + 2) : text); u.lang = getLang() === "es" ? "es-ES" : "en-US"; u.pitch = 1.9; u.rate = 1.3; u.volume = settings.volume; ss.speak(u); } } catch { /* sin voz */ } },
    viste: (tiene) => world.visteHall(tiene),
    coffee: () => { if (inv.gadget) gpouch.charges = inv.gadget.charges; },
    beep,
    ocio: {
      ocio: () => inv.ocio, guarda: () => autosave(), toast: (s) => toast(s), gana: (n) => { inv.credits += n; creditsHud(); },
      mira: () => ({ o: camera.getWorldPosition(new THREE.Vector3()), d: camera.getWorldDirection(new THREE.Vector3()) }),
      golpe: () => { const n = performance.now(); return n - golpeT > 900 || n - tiroT < 40 ? null : inv.current ? { dano: PESO_CULATAZO[claseDe(inv.current.spec)] ?? 56, con: displayName(inv.current.spec) } : { dano: 20, con: t("oc.impact.fists") }; },
      arma: (i) => inv.equip[i]?.spec ?? null, monta: async (spec, tris) => ligeraAsync((await asm.assemble(spec, { ao: "no" })).group, tris), nombre: (k) => kindName(k),
      disco: (id) => music.setDisco(id), bpm: () => music.bpm, ambiente: (m) => world.setMood(m, () => music.bpm),
    },
  });
  hallBloqueo = new HallBloqueo(scene, world, progreso);
  const HALL_PROP = new Set<string>(["rack", "radio", "vending", "cooler", "board", "coffee", "arcade", "furniture", ...OCIO_IDS]);
  // Modo de colocación libre del mobiliario (fantasma + rejilla); el inventario guarda las poses en `inv.placed`.
  const furnMode = new FurnMode(scene, camera, {
    placed: () => inv.placed,
    setPlaced: (p) => { inv.placed = p; hallProps.apply(new Set(inv.furniture), inv.placed); },
    owned: () => new Set(inv.furniture),
    ghost: (id) => hallProps.makeGhost(id),
    toast: (s) => toast(s),
    save: () => autosave(),
    beep,
  });
  asm.preloadKit(); asm.asyncAO = true;
  // Galería de tiro (contenido 03/12): ronda de 60 s con blancos abatibles en el campo; récord y premio al batirlo
  let gallery: GalleryFx | null = null;
  const montaGaleria = (raiz: THREE.Object3D) => { gallery = new GalleryFx(raiz as THREE.Scene, world.rangePt, world.shootables, world.colliders, {
    points: () => { /* (el marcador ya enseña los puntos de cada impacto) */ },
    sound: (k) => cueMat(k === "hit" ? "acierto" : k === "armor" ? "chapa" : k === "hostage" ? "fallo" : k === "miss" ? "fallo" : k === "raise" ? "pieza" : k === "start" ? "alarma" : "botin2", k === "raise" ? 0.12 : 0.34),
    finished: (r) => {
      const bonus = r.finalize();
      const rec = inv.records.gallery, prize = r.prize(rec);
      if (r.score > rec) inv.records.gallery = r.score;
      inv.credits += prize;
      finishHallRun(r.score > rec, { mode: "gallery", won: r.score > rec, kills: 0, credits: Math.max(0, inv.credits - (modoSnap?.cr0 ?? inv.credits)), recordBroken: r.score > rec }); // modos-resumen: galería no lleva bajas; won = batió su récord anterior (kills 0 declarado, sin inventar)
      toast(t(prize ? "gl.record" : "gl.end", { p: r.score.toLocaleString(), h: r.hits, b: r.best, c: prize, r: Math.max(rec, r.score).toLocaleString() }));
      if (bonus.length) toast(t("gl.bonus", { p: bonus.reduce((a, b) => a + b.points, 0), n: bonus.map((b) => t(b.key)).join(" · ") }));
      autosave();
    },
  });
  world.interactables.push(gallery.console); };
  // Ascensor entre el hall y el campo de tiro (ascensor.ts): el campo se monta en el primer trayecto, un trozo por fotograma
  const ascensor = new Ascensor(scene, world.colliders, {
    *monta() {
      const c = yield* world.montaCampo(); yield;
      ascensor.montaAbajo(c.raiz); yield;
      rangeDummies.push(...yield* creaDummies(c.raiz as unknown as THREE.Scene, world.lanes, $("bars"), onDummyDamage, world.rangePt)); yield;
      montaGaleria(c.raiz); yield;
      return (async () => { await pbrReady; await applyPbrSurfaces(scene, renderer).catch(() => null); c.raiz.updateMatrixWorld(true); await compilaCampo(c.raiz); })();
    },
    lleva(pos, giro) { player.pos.copy(pos); player.yaw += giro; player.vel.applyAxisAngle(new THREE.Vector3(0, 1, 0), giro); player.applyCamera(camera, 0); },
    sitio(p) { world.ponSitio(p); ponMunecos(p === "campo"); if (p === "hall") gallery?.stop(); },
    tiembla(k) { if (settings.screenShake) shake = Math.min(0.5, shake + k); },
  });
  world.delHall(ascensor.cabinas.hall!.g);

  // Números de daño (tecla N) y nivel de pixelado (tecla P): atajos en la sala; también en Ajustes. Se guardan.
  addEventListener("keydown", (e) => {
    if (state !== "play") return;
    if (e.code === "KeyL") { setSetting("night", !settings.night); toast(t(settings.night ? "ui.night" : "ui.day")); }
    if (e.code === "KeyN") { setSetting("damageNumbers", !settings.damageNumbers); toast(t(settings.damageNumbers ? "ui.dmgOn" : "ui.dmgOff")); }
    if (e.code === "KeyP") { const i = PIXEL_LEVELS.indexOf(pixelLevel()); setPixelLevel(PIXEL_LEVELS[(i + 1) % PIXEL_LEVELS.length]); toast(t("ui.pixelLevel", { n: pixelLevel() })); }
  });
  // Estadísticas de la sala (cuadro de datos de la pared)
  const sim = { shots: 0, hits: 0, log: [] as [number, number][], distance: null as number | null, ttk: null as number | null, firstHit: new WeakMap<Dummy, number>(), lastShot: -100 };
  let shake = 0;
  /** Muerte de los jefes por fases (jefemuerte.ts). */
  const muerteJefes = new MuerteJefes(scene, () => camera.position, (k) => { if (settings.screenShake) shake = Math.min(0.8, shake + k); if (settings.padRumble) input.rumble(Math.min(1, 0.3 + k), Math.min(1, 0.2 + k * 0.7), 90 + k * 260); });
  // 4d (04/12): golpe de cámara al aterrizar (baja y cabecea un poco, en 0,28 s; mayor cuanto más alta la caída) y
  // vibración del mando, que sigue al temblor de pantalla (impactos, explosiones, jefes) y a cada disparo.
  let landK = 0, landA = 0, shakeSeen = 0;
  const landKick = (fall: number) => {
    if (fall < 0.9) return;
    landA = Math.min(0.06, 0.01 + fall * 0.011); landK = 1;
    if (settings.padRumble) input.rumble(Math.min(0.55, fall * 0.11), Math.min(0.35, fall * 0.07), 80 + Math.min(120, fall * 25));
  };
  const SHOT_RUMBLE: Record<string, [number, number, number]> = { pistol: [0.1, 0.25, 55], revolver: [0.3, 0.3, 80], smg: [0.06, 0.2, 45], rifle: [0.14, 0.28, 55], bullpup: [0.14, 0.28, 55], lmg: [0.2, 0.3, 60], shotgun: [0.5, 0.4, 110], sniper: [0.6, 0.35, 130] };
  // Contratos: último impacto de cada enemigo (para saber con qué arma, a qué distancia y dónde murió)
  const lastHit = new WeakMap<object, { head: boolean; dist: number; weapon: string | null }>();
  /** Bajas hechas cuerpo a cuerpo (puños o patada), para el desafío «solo cuerpo a cuerpo». */
  const meleeKilled = new WeakSet<object>();
  /** Variantes de élite de la campaña (enemigos normales reconvertidos por elitevariants.ts). */
  const ELITE_KINDS = new Set(["cyberelite", "cybercaptain", "guardian", "hound", "repairer", "gunroller"]);
  const contractEvent = (e: Parameters<typeof applyEvent>[1]) => {
    if (!progreso.abierto("contracts")) return; // (con el tablero cerrado no corren ni avisan)
    contracts = refreshContracts(contracts, new Date(), limites());
    if (dailyRun.active && e.type === "kill") dailyRun.kills++;
    if (e.type === "kill" && modoSnap && (waves.active || dmode.active || shaft.active)) modoSnap.kills++; // modos-resumen: bajas reales de los modos sin Run
    for (const c of applyEvent(contracts, e)) toast(t("ct.done", { what: contractText(c), c: c.reward }));
  };
  const contractText = (c: Contract) => t(`ct.${c.kind}`, { n: c.goal, w: c.weapon ? t(`type.${c.weapon}`) : t("ct.any"), d: c.dist ?? 0 });
  /** La baja la hace una granada o un súper (no cuenta para el contador del arma). */ let notGun = false;
  const gun = new Gun(camera, scene, asm, world.shootables, {
    // (02/12: Raycaster no hereda la visibilidad del padre; los blancos ocultos quedan fuera también de los impactos)
    dummies: () => dummies.filter((d) => d.group.visible),
    lunge: (dir, dist) => player.lunge(dir, dist),
    // (E18: los casquillos rebotan y suenan en el suelo que pisa el jugador, no siempre a la altura 0)
    floorY: () => player.pos.y,
    shotDmg: () => afx.shotDmg() * (torre.active ? torre.mods.disparo() : 1), inCombat: () => performance.now() / 1000 - lastFightT < 1.5, onReloadStart: (empty) => { if (empty && torre.active) torrePulso(torre.mods.pulso, "electrico", 0x6fd8ff); afx.reload(empty); waveObj.reload(); raid.campaign?.reload(empty); }, // (armadura 22b: conjuntos ligero y mediano; lanzador: regenera fuera de combate)
    onHit(d, zone, point, dmg, element, crit, melee) {
      if (!notGun && !melee) raid.campaign?.hit();
      if (!d.respawn) dmg *= impulse.damageMult * debilidad(d.kind.key ?? "", element, !!d.kind.boss);
      if (torre.active && !d.respawn && !notGun && !melee) { // (módulos del pozo: remate, balas ardiendo, impacto eléctrico y vida por impacto)
        const M = torre.mods, max = d.layers.reduce((a, l) => a + l.max, 0), v = d.layers.reduce((a, l) => a + l.value, 0);
        if (M.impacto()) { d.applyStatus("electrico", dmg); dmg *= 1.4; } if (gun.item && M.arde(gun.magCap - gun.item.ammo)) d.applyStatus("fuego", dmg);
        if (!d.kind.boss && !torre.esPurgador(d) && zone !== "shield" && M.remata((v - dmg) / max)) dmg = v + 1; if (M.chupa) php.value = Math.min(php.max, php.value + M.chupa);
      }
      if (!notGun && !melee) sfx.plus.acierto(dmg); // (Escuadra eco: las copias repiten el acierto)
      lastHit.set(d, { head: zone === "head", dist: point.distanceTo(camera.position), weapon: gun.item ? (gun.spec ? claseDe(gun.spec) : null) : null });
      // Escudo del guardián: casi todo rebota (chispas); sus piernas son su punto débil
      if (zone === "shield") { dmg *= 0.08; crit = false; } else if ((d.kind.shield || d.kind.placa) && zone === "limb") dmg *= 1.5;
      const wasAlive = d.alive, dealt = d.damage(dmg, element, crit, point);
      // Respuesta física al impacto (retroceso por zona, partículas, marca, destello) y pausa mínima al matar o hacer crítico
      d.react(zone, point, point.clone().sub(camera.position).normalize(), dmg, crit, settings.impactFx, hitClass({ weapon: notGun || !gun.spec ? null : claseDe(gun.spec), element, melee }));
      const cat = categorize({ element, melee, dmg, maxHp: d.maxHp });
      // Sonido de impacto por zona en los disparos normales (cabeza seca y aguda, torso sordo). No frena el tiempo.
      if (dealt > 0 && (cat === "bullet" || cat === "heavyBullet")) impactHit(zone === "shield" ? "body" : zone as "head" | "body" | "limb", cat === "heavyBullet");
      // El hit-stop queda reservado al cuerpo a cuerpo: disparos y cuchillo no paran el tiempo.
      if (melee) {
        if (wasAlive && !d.alive) hitstop = Math.max(hitstop, d.kind.boss ? 0.12 : 0.05); else if (crit) hitstop = Math.max(hitstop, 0.025);
      }
      // Parón al recibir (todas las categorías, balas incluidas): el enemigo frena un instante; eso no es hit-stop.
      if (d.alive && dealt > 0) { const k = d.kind.boss ? 0.15 : 1; d.slow((0.12 + (crit ? 0.1 : 0) + (zone === "head" ? 0.08 : 0)) * k, zone === "head" || crit ? 0.15 : 0.45); }
      // Cortes de la muerte (15/12): un disparo muy fuerte a la cabeza la hace ESTALLAR (nunca la corta limpia); los
      // miembros solo se separan con filo o explosión. Los disparos normales no despedazan: el cuerpo cae (ragdoll).
      if (!d.alive && wasAlive && settings.impactFx) {
        const kind = decideDeathKind(cat, zone, dmg, d.maxHp);
        if (kind === "headExplode") { d.deathCut("headExplode", point, dmg >= 240 ? 1.5 : 1.2); punchKill(d, 1, false, false); headExplodeSfx(); }
        else if (kind === "decapitate") { d.deathCut("head", point, 1.15); punchKill(d, 1.1, false, false); slashCutSfx(); }
        else if (kind === "limbSever") { d.dismember("limb", point, 1.2); punchKill(d, 1, false, false); slashCutSfx(); }
        else if (kind === "blowApart") { d.blowApart(point, dmg >= d.maxHp ? 3 : 2, 1.4); punchKill(d, 1.2, false, false); goreBlast(d.mech); }
        // "char" y "stiff" los lanza ya die() al morir; "fall" (disparo normal y cuerpo a cuerpo) no despideza: solo cae.
      } else if (!d.alive && d.ragdolled && element === "cortante" && settings.impactFx) {
        // (cadáver ya en ragdoll: el filo lo desmiembra en su pose física actual)
        if (zone === "head") { d.deathCut("head", point, 1.1); punchKill(d, 1.1, false, false); slashCutSfx(); }
        else { d.dismember("limb", point, 1.2); punchKill(d, 1, false, false); slashCutSfx(); }
      }
      const now = performance.now() / 1000;
      if (melee && dealt > 0) sk.struck();
      if (melee && dealt > 0 && !notGun && gun.dropT <= 0 && !player.sliding && !player.slamming) { if (sk.has("b_arc")) arcos(point.clone(), "b_arc"); if (sk.has("b_quake") && !enArco) { enArco = true; pisotonHabilidad(d.group.position.clone(), skillNum("b_quake", "d") * 0.6, skillNum("b_quake", "r") * 0.8, 0xc9a070); enArco = false; } }
      sim.hits++; sim.log.push([now, dealt]); sim.distance = point.distanceTo(camera.position);
      if (!sim.firstHit.has(d)) sim.firstHit.set(d, now);
      if (element === "fuego" || element === "electrico") d.applyStatus(element, dmg);
      if (!d.respawn) loot.combat(gameTime);
      else practiceEarn(dealt);
      return dealt;
    },
    onKill(d) {
      if (!d.respawn) { streakKill(d); if (!notGun) waveObj.hit(!!lastHit.get(d)?.head); }
      if (torre.active && !d.respawn) {
        const M = torre.mods; torrePrimera(d); torre.baja_enemigo(d, ELITE_KINDS.has(d.kind.key ?? "")); if (M.sangre) php.value = Math.min(php.max, php.value + M.sangre);
        if (!notGun) { if (M.midas && lastHit.get(d)?.head) torre.gana(M.midas); if (M.rellena(performance.now() / 1000) && gun.item) gun.item.ammo = gun.magCap; }
      }
      if (run && raid.active && !d.respawn) { run.kills++; if (lastHit.get(d)?.head) run.heads++; }
      if (raid.campaign && !d.respawn) {
        const h = lastHit.get(d), elite = ELITE_KINDS.has(d.kind.key), melee = meleeKilled.has(d);
        const escortNear = elite && dummies.some((o) => o !== d && o.alive && !ELITE_KINDS.has(o.kind.key) && o.group.position.distanceTo(d.group.position) <= 10);
        raid.campaign.kill({ head: !!h?.head && !melee, dist: h?.dist ?? CHALLENGE_CLOSE_RANGE + 1, melee, elite, escortNear });
      }
      // Contador de bajas del arma (accesorio): solo las bajas hechas con ella, no con granadas ni súperes
      if (dmode.active && !d.respawn) dmode.credits += killReward(d.kind.key ?? "", !!d.kind.boss);
      if (!notGun && gun.item && !d.respawn) { gun.item.spec.kills = (gun.item.spec.kills ?? 0) + 1; gun.refreshCounter(); }
      // Acumulador de experiencia (módulo de la forja): las mismas bajas llenan su barra y suben de nivel el arma
      if (!notGun && gun.item && !d.respawn && llevaAcumulador(gun.item.spec)) { const it = gun.item; if (sumaBaja(it.spec, inv.progress.level, d.kind.boss ? "jefe" : ELITE_KINDS.has(d.kind.key ?? "") ? "elite" : "normal")) { gen.refresh(it.spec); inv.changed(); toast(t("fg.lvlUp", { n: displayName(it.spec), l: it.spec.level })); lootChime(2); gun.subeXp(); } gun.refreshXp(); }
      // (tarea 5: bajas con óptica: desbloquean retículas)
      if (!notGun && gun.item && !d.respawn) for (const id of addReticleKill(inv.reticles, opticFamily(gun.item.spec.optic, gun.sight))) toast(t("rt.unlocked", { n: t(`rt.n.${id}`) }));
      { const h = lastHit.get(d); contractEvent({ type: "kill", weapon: h?.weapon ?? null, head: !!h?.head, dist: h?.dist ?? 0, boss: !!d.kind.boss });
        if (!d.respawn) { ach.addKill(achs, { weapon: h?.weapon ?? null, head: !!h?.head && !meleeKilled.has(d), dist: h?.dist ?? 0, boss: !!d.kind.boss, blast: notGun }); achCheck(); } }
      if (d.kind.boss) toast(t("ui.bossDown"));
      if (d.kind.key === "roller") gun.explode(d.center, 220, "explosive", d); // (el kamikaze revienta sobre los suyos)
      if (!d.respawn && !sfx.casting && !sfx.busy) meter.kill(!!d.kind.boss);
      // (armadura 22b: Vampiro devuelve vida; Sobrecarga neural carga la súper con las bajas por la cabeza)
      if (!d.respawn) { const head = !notGun && !!lastHit.get(d)?.head, k = afx.kill(head); if (afx.crown(head)) avis.decoy(player.pos.clone(), player.yaw, ARMOR_FX.crownDecoy); if (k.heal) php.value = Math.min(php.max, php.value + k.heal); if (k.superGain && !sfx.casting && !sfx.busy) meter.charge = Math.min(1, meter.charge + k.superGain); }
      const t0 = sim.firstHit.get(d); if (t0 != null) { sim.ttk = performance.now() / 1000 - t0; sim.firstHit.delete(d); }
      // Botín y créditos: solo los enemigos de las oleadas (los blancos de práctica reaparecen y no sueltan nada)
      if (!d.respawn) {
        const sc = d.kind.scale ?? 1, src: LootSource = d.kind.boss || sc >= 1.3 || d.kind.key === "large" ? "big" : sc < 0.85 ? "small" : "normal";
        earn(Math.round((d.kind.boss ? SHOP.income.boss : SHOP.income[src as "small" | "normal" | "big"]) * curPerks.fortune));
        gainXp(killXp(d.kind.key, d.kind.level));
        skillKill(d, !notGun && !!lastHit.get(d)?.head, meleeKilled.has(d));
        dropLoot(src, d.group.position);
      }
    },
    onShot(melee, quiet) { raid.lugar?.ruido(melee ? "golpe" : quiet ? "callado" : "tiro", gun.spec ? claseDe(gun.spec) : undefined); if (settings.padRumble) { const r = SHOT_RUMBLE[gun.spec ? claseDe(gun.spec) : ""] ?? SHOT_RUMBLE.rifle; input.rumble(r[0], r[1], r[2]); } if (melee) golpeT = performance.now(); else { tiroT = performance.now(); hallProps.disparo(); } sim.shots++; sim.lastShot = performance.now() / 1000; if (hunt.active) hunt.noteShot(); if (!notGun && !melee) { raid.campaign?.shot(); sfx.plus.disparo(); } },
    onMelee(d) { meleeKilled.add(d); },
    hitDmg: (d) => sk.against({ baja: player.pos.y - d.group.position.y, indefenso: d.indefenso }),
    hurt(dmg) { hurtPlayer(dmg, "melee", undefined, "otro"); }, // (contrapartida de Carga inestable: tuya, nunca del cebo)
    hpFrac: () => php.value / php.max, nadeGain: (k) => pouch.advance(k),
    heal(n) { if (php.value > 0) php.value = Math.min(php.max, php.value + n); },
    shake(n) { if (settings.screenShake) shake = Math.min(0.8, shake + n); },
    superGain(n) { if (!sfx.casting && !sfx.busy) meter.charge = Math.min(1, meter.charge + n); }, // (efecto «Residuo»)
    extraLoot(d) { if (d.respawn) return; const sc = d.kind.scale ?? 1; dropLoot(d.kind.boss || sc >= 1.3 || d.kind.key === "large" ? "big" : sc < 0.85 ? "small" : "normal", d.group.position.clone().add(new THREE.Vector3(0.6, 0, 0.4))); }, // (efecto «Botín extra»)
  }); post.visor = gun.visor;
  /** El golpe en curso es de una granada, un rayo de energía o un explosivo (habilidades). */ let enNade = false;
  gun.env = weaponEnv;
  // Granadas: la equipada se lanza con G / RB / botón táctil; sus cargas se recargan solas
  const pouch = new GrenadePouch(null);
  const nades = new GrenadeFx(scene, {
    dummies: () => dummies,
    onHit(d, point, dmg, element) { const alive = d.alive; notGun = enNade = true; gun.hooks.onHit(d, "body", point, dmg, element, false); if (alive && !d.alive) gun.hooks.onKill?.(d); notGun = enNade = false; },
    // Oyente de los sonidos posicionales de la granada de tiempo: la cámara, con su orientación
    listener: () => ({ pos: camera.getWorldPosition(new THREE.Vector3()), quat: camera.getWorldQuaternion(new THREE.Quaternion()) }),
    // Tinta: reutiliza el resaltado de enemigos de ArmorVis (mismo marcado que la baliza/radar)
    mark: (d, sec) => avis.mark(d, sec),
  });
  // Súper: se carga con bajas (y algo con el tiempo); V / cruceta arriba / ✦ lo invoca con su animación en primera persona
  const meter = new SuperMeter();
  /** Últimos segundos de posición y vida (Rebobinado). */
  const rewindHist: { t: number; p: THREE.Vector3; hp: number }[] = [];
  /** Último movimiento pedido (dirección del Impulso). */ const lastMove = { x: 0, z: 0 };
  const sfx = new SuperFx(scene, {
    dummies: () => dummies,
    onHit(d, point, dmg, element) { const alive = d.alive; notGun = true; gun.hooks.onHit(d, "body", point, dmg, element, false); if (alive && !d.alive) gun.hooks.onKill?.(d); notGun = false; },
    shake: (n) => { if (settings.screenShake) shake = Math.min(0.8, shake + n); },
    aim(max) {
      // Punto del suelo al que se mira: el enemigo en la mira, el muro que corta la vista o el suelo de ese piso
      return puntoMirado(camera.getWorldPosition(new THREE.Vector3()), camera.getWorldDirection(new THREE.Vector3()), max, max > 12 ? dummies : []);
    },
    heal: (n) => { php.value = n == null ? php.max : Math.min(php.max, php.value + n); },
    levitate: (sec, h) => player.levitate(sec, h),
    flash: (strength, color) => superFlash(strength, color ?? 0xffffff),
    sig: (id) => superSig(id),
    // Punto del mundo que se ve donde la mano (las manos van con otra cámara, de distinto campo de visión)
    hand: (at = new THREE.Vector3(0.04, -0.14, -0.55)): THREE.Vector3 => { const k = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / Math.tan(THREE.MathUtils.degToRad(vmCam.fov / 2)); return camera.localToWorld(new THREE.Vector3(at.x * k, at.y * k, at.z)); },
    teleport(p) { player.pos.copy(p); player.vel.set(0, 0, 0); player.floatT = 0; },
    refund(n, nada) { meter.charge = Math.min(1, meter.charge + n); if (nada) toast(t("sp.noTarget")); },
    arma: () => Dummy.weaponProvider?.("cyberrifle", "eco") ?? Promise.resolve(null),
    slice: (d, at, normal, push) => { sliceKill(d, at, normal, push); },
    rompe: (at, r) => { blastAt(at, r, 1); },
    camara: () => camera, crece: (h) => { player.extra = h; }, pica: (at) => chipAt(at, 3),
    sierra: (at, r) => { raid.breakables?.saw(at, r); arenaBreaks?.saw(at, r); },
    dash(dist) {
      // Dirección: la que se pulsa (o hacia delante si no se pulsa ninguna)
      const mx = lastMove.x, mz = lastMove.z, dir = Math.hypot(mx, mz) > 0.2 ? new THREE.Vector3(mx, 0, -mz).applyAxisAngle(new THREE.Vector3(0, 1, 0), player.yaw).normalize() : new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
      const from = player.pos.clone(); player.lunge(dir, dist, 0.16); return { from, to: from.clone().addScaledVector(dir, dist) };
    },
    view: () => ({ o: camera.getWorldPosition(new THREE.Vector3()), dir: camera.getWorldDirection(new THREE.Vector3()) }),
    sound(kind) {
      const e = soundManifest?.efectos; if (!e) return;
      if (kind === "boom") { const l = e.explosion_grave; if (l?.length) playSample(sample(l[0]), 0.42); const x = e.explosion; if (x?.length) playSample(sample(x[Math.floor(Math.random() * x.length)]), 0.32, 0.8); } // (la grabación pone la textura; la pegada, fxsound.ts)
      else { const l = e.flash_aturdidora; if (l?.length) playSample(sample(l[Math.floor(Math.random() * l.length)]), kind === "zap" ? 0.12 : kind === "shot" ? 0.08 : 0.5, kind === "zap" ? 1.5 : kind === "shot" ? 2.6 : 1); }
    },
  });
  /**
   * Firma sonora de cada súper (sintetizada): tono base, forma de onda, barrido de frecuencia, ruido y duración.
   * Suena al desatarse. Va a un 45 %: es el timbre que distingue a cada una; la pegada la pone fxsound.ts.
   */
  const SIG: Record<SuperId, { f0: number; f1: number; wave: OscillatorType; len: number; noise: number; lp: number; vol: number; chord?: number[] }> = {
    overload: { f0: 120, f1: 520, wave: "sawtooth", len: 0.7, noise: 0.1, lp: 2400, vol: 0.12, chord: [1.5] },
    shockwave: { f0: 90, f1: 35, wave: "sine", len: 0.8, noise: 0.5, lp: 900, vol: 0.3 },
    storm: { f0: 900, f1: 200, wave: "square", len: 0.5, noise: 0.4, lp: 4000, vol: 0.07 },
    inferno: { f0: 180, f1: 70, wave: "sawtooth", len: 0.9, noise: 0.7, lp: 1600, vol: 0.12 },
    stasis: { f0: 1400, f1: 2600, wave: "sine", len: 1.1, noise: 0.15, lp: 6000, vol: 0.08, chord: [1.26, 1.5] },
    orbital: { f0: 2200, f1: 600, wave: "triangle", len: 0.6, noise: 0.05, lp: 5000, vol: 0.09, chord: [0.5] },
    seekers: { f0: 600, f1: 1400, wave: "square", len: 0.35, noise: 0.2, lp: 3000, vol: 0.06 },
    aegis: { f0: 330, f1: 440, wave: "triangle", len: 1.0, noise: 0, lp: 3000, vol: 0.12, chord: [1.25, 1.5] },
    deadeye: { f0: 1800, f1: 1600, wave: "sine", len: 0.5, noise: 0, lp: 6000, vol: 0.08, chord: [2] },
    vortex: { f0: 300, f1: 60, wave: "sawtooth", len: 1.2, noise: 0.3, lp: 1200, vol: 0.12, chord: [0.75] },
    sentry: { f0: 500, f1: 900, wave: "square", len: 0.3, noise: 0.1, lp: 2500, vol: 0.06, chord: [1.5] },
    zerog: { f0: 200, f1: 800, wave: "sine", len: 1.4, noise: 0.1, lp: 3000, vol: 0.14, chord: [1.5, 2] },
    // (E09: ya no hay barrido ascendente: un golpecito grave que se hunde; el reloj que se para lo pone `timeSnd`)
    timestop: { f0: 70, f1: 28, wave: "sine", len: 0.6, noise: 0.05, lp: 700, vol: 0.18 },
    leech: { f0: 140, f1: 90, wave: "sawtooth", len: 0.9, noise: 0.2, lp: 900, vol: 0.12, chord: [1.06] },
    decoy: { f0: 700, f1: 1100, wave: "triangle", len: 0.6, noise: 0.05, lp: 4000, vol: 0.08, chord: [1.33] },
    spirit: { f0: 70, f1: 30, wave: "sawtooth", len: 2.2, noise: 0.6, lp: 1400, vol: 0.32, chord: [1.5, 2] },
    railgun: { f0: 2400, f1: 180, wave: "sawtooth", len: 0.7, noise: 0.25, lp: 7000, vol: 0.12, chord: [1.01] },
    dash: { f0: 300, f1: 1400, wave: "sawtooth", len: 0.35, noise: 0.5, lp: 5000, vol: 0.12 },
    dome: { f0: 220, f1: 330, wave: "triangle", len: 1.2, noise: 0.05, lp: 2500, vol: 0.14, chord: [1.5, 2] },
    core: { f0: 70, f1: 30, wave: "sawtooth", len: 1.1, noise: 0.6, lp: 1200, vol: 0.34 },
    torrent: { f0: 1800, f1: 2400, wave: "triangle", len: 0.6, noise: 0.3, lp: 7000, vol: 0.1 },
    shards: { f0: 2600, f1: 3600, wave: "triangle", len: 0.45, noise: 0.15, lp: 8000, vol: 0.08, chord: [1.26, 1.5] },
    mech: { f0: 55, f1: 110, wave: "sawtooth", len: 1.2, noise: 0.35, lp: 1100, vol: 0.3, chord: [1.5, 2.01] },
    disc: { f0: 260, f1: 62, wave: "sawtooth", len: 1.0, noise: 0.5, lp: 4200, vol: 0.24, chord: [1.5, 2.02] },
    swap: { f0: 160, f1: 1900, wave: "sine", len: 0.35, noise: 0.35, lp: 6000, vol: 0.2, chord: [0.5] },
    mutiny: { f0: 420, f1: 180, wave: "square", len: 0.8, noise: 0.15, lp: 1900, vol: 0.1, chord: [1.06, 1.41] },
    echoes: { f0: 520, f1: 780, wave: "triangle", len: 0.7, noise: 0.05, lp: 4200, vol: 0.12, chord: [1.25, 1.5] },
    titan: { f0: 95, f1: 30, wave: "sawtooth", len: 1.3, noise: 0.7, lp: 1000, vol: 0.36, chord: [1.5] },
    leviathan: { f0: 130, f1: 48, wave: "sawtooth", len: 1.8, noise: 0.45, lp: 1500, vol: 0.32, chord: [1.03, 1.52] },
    rift: { f0: 3200, f1: 90, wave: "sine", len: 1.0, noise: 0.2, lp: 9000, vol: 0.2, chord: [1.5] },
    ascend: { f0: 110, f1: 440, wave: "sawtooth", len: 1.6, noise: 0.35, lp: 2600, vol: 0.28, chord: [1.5, 2] },
  };
  let wasInZone = false;
  let wasInHall = false; // (para avisar al asistente al entrar al hall con pocos créditos)
  let wasStopped = false, tsInvT = 0, tsTick = 0, tsRes = -1;
  /** Parada del tiempo (E09): reloj que se frena y se para, tictac mientras dura y reanudación con estruendo (`audio.ts`). */
  function timeSnd(k: "stop" | "tick" | "resume") { if (k === "tick" || !fxSounds()?.suena(k === "stop" ? "tiempoPara" : "tiempoSigue", player.pos)) timeStopSound(k); }
  function superSig(id: SuperId) {
    try {
      const a = audio(), t0 = a.currentTime, s = SIG[id], g = a.createGain(), f = a.createBiquadFilter();
      f.type = "lowpass"; f.frequency.value = s.lp; f.connect(g); g.connect(out());
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(s.vol * 0.45, t0 + 0.03); g.gain.exponentialRampToValueAtTime(0.0008, t0 + s.len);
      if (id === "timestop") { const o = a.createOscillator(); o.type = s.wave; o.frequency.setValueAtTime(s.f0, t0); o.frequency.exponentialRampToValueAtTime(s.f1, t0 + s.len); o.connect(f); o.start(t0); o.stop(t0 + s.len + 0.05); }
      else { for (const k of [1, ...(s.chord ?? [])]) resuena(a, f, s.f0 * k * 0.6, s.f1 * k * 0.6, t0, s.len, 0.55, 6); if (Math.min(s.f0, s.f1) < 200) materia(a, f, "nucleo", 0.5, 1.1); } // (energía que resuena, no una nota de sintetizador)
      if (s.noise) { const b = a.createBuffer(1, Math.ceil(a.sampleRate * s.len), a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2) * s.noise; const n = a.createBufferSource(); n.buffer = b; n.connect(f); n.start(t0); }
    } catch { /* sin audio */ }
  }
  /* Nodos del HUD de súper: el marcado es estático (index.html) y aquí solo se pisan los valores,
     así el anillo puede animarse suave en vez de reconstruir el innerHTML cada cuadro. */
  const SP_RING_C = 2 * Math.PI * 31; // circunferencia del anillo (r=31 en el SVG de 68 px)
  let spCache: { fills: SVGCircleElement[]; bars: HTMLElement[]; glyphs: HTMLElement[]; nums: HTMLElement[] } | null = null;
  const spNodes = () => (spCache ??= {
    fills: [...document.querySelectorAll<SVGCircleElement>("#superhud .sp-fill")],
    bars: [...document.querySelectorAll<HTMLElement>("#superhud .sp-bar i")],
    glyphs: [...document.querySelectorAll<HTMLElement>("#superhud .sp-glyph")],
    nums: [...document.querySelectorAll<HTMLElement>("#superhud .sp-num")],
  });
  const superHud = () => {
    const el = $("superhud"); el.hidden = state !== "play" || !inv.hasSuper(inv.superId);
    const stopped = state === "play" && sfx.activeId === "timestop";
    if (stopped && !wasStopped) { tsInvT = 0.45; timeSnd("stop"); tsTick = Math.ceil(sfx.activeLeft); }
    if (!stopped && wasStopped && state === "play") { timeSnd("resume"); tsRes = 0; }
    document.body.classList.toggle("tsfx", post.timeStop(stopped ? sfx.activeTotal - sfx.activeLeft : -1, stopped ? -1 : tsRes));
    if (stopped && sfx.activeLeft < tsTick - 1 && tsTick > 1) { tsTick--; timeSnd("tick"); }
    wasStopped = stopped; document.body.classList.toggle("timestop", stopped); document.body.classList.toggle("tsinv", stopped && tsInvT > 0 && !settings.reduceFlash);
    document.body.classList.toggle("chrono", state === "play" && chronoT > 0);
    /* Relleno = carga real del SuperMeter; durante el efecto, lo que queda de efecto (mismo trazo). */
    const left = sfx.activeLeft, frac = Math.max(0, Math.min(1, left > 0 ? left / (sfx.activeTotal || 1) : meter.charge));
    const pct = Math.round(frac * 100);
    el.classList.toggle("on", left > 0); el.classList.toggle("ready", left <= 0 && meter.ready);
    if (!el.classList.contains("sp-v2")) el.classList.add("sp-v1"); // dos variantes por clase; la del HTML (v1) es la de serie
    const n = spNodes(), glyph = SUPER_GLYPH[inv.superId] ?? "◆";
    const num = left > 0 ? Math.ceil(left) + " s" : meter.ready ? `<kbd>${input.device === "pad" ? padText("LB+RB") : input.binds.super.replace(/^Key/, "")}</kbd>` : pct + " %";
    const off = (SP_RING_C * (1 - frac)).toFixed(2);
    for (const g of n.glyphs) if (g.dataset.g !== glyph) { g.dataset.g = glyph; g.innerHTML = superIcon(inv.superId); }
    for (const e of n.nums) if (e.innerHTML !== num) e.innerHTML = num;
    for (const c of n.fills) if (c.style.strokeDashoffset !== off) c.style.strokeDashoffset = off;
    for (const b of n.bars) if (b.style.width !== pct + "%") b.style.width = pct + "%";
    document.body.classList.toggle("deadeye", state === "play" && sfx.activeId === "deadeye"); document.body.classList.toggle("aegis", state === "play" && sfx.activeId === "aegis");
  };
  // ---------- Equipamiento (LB / X): cargas como las granadas y efecto en gadgetfx ----------
  const gpouch = new GrenadePouch(); // (mismo contador de cargas: solo usa charges y recharge)
  pouch.onUse = gpouch.onUse = () => gun.gearUsed();
  const syncGadget = () => {
    if (gpouch.g !== (inv.gadget as unknown)) {
      gpouch.equip(inv.gadget as never);
      // Espejo de syncNade: el equipo recuerda sus cargas en `loaded`; sin `loaded` (partida vieja, equipo nuevo o
      // número dañado) entra lleno, como siempre entró un equipo nuevo en el pouch.
      if (inv.gadget) gpouch.charges = chargesLeft(inv.gadget);
    }
    if (inv.gadget) inv.gadget.loaded = gpouch.charges; // (espejo en vivo: el contador del pouch vive en la spec que se guarda)
  };
  const eqKey = (action: "grenade" | "gadget"): string => input.device === "pad" ? (padName(input.padBinds[action]) ?? (action === "grenade" ? "RB" : "LB")) : String(input.binds[action] ?? "").replace(/^Key|^Digit/, "");
  const EQ_GLYPH: Record<string, string> = {
    frag: '<path d="M9 2h6v2h-2v2l2 2H9l2-2V4H9z"/><circle cx="12" cy="14.5" r="7"/>',
    bolt: '<path d="M13 1 4 13h6l-2 10 9-12h-6z"/>',
    flame: '<path d="M12 1c3 4 6 7 6 12a6 6 0 0 1-12 0c0-3 2-5 3-7 1 2 2 3 3 3 0-3-1-5 0-8z"/>',
    orb: '<circle cx="12" cy="12" r="6"/><path d="M12 2a10 10 0 0 0 0 20v-3a7 7 0 0 1 0-14z"/>',
    smoke: '<circle cx="9" cy="10" r="4"/><circle cx="15" cy="9" r="4.5"/><circle cx="12" cy="14" r="4"/><rect x="4" y="14" width="16" height="4" rx="2"/>',
    diamond: '<path d="M12 2l9 10-9 10L3 12z"/>',
    knife: '<path d="M4 20l5-5 10-12 2 2-12 10-5 5z"/>',
    axe: GRENADE_GLYPH.axe,
    mine: '<circle cx="12" cy="14" r="6.5"/><path d="M12 2v4M5 5l3 3M19 5l-3 3"/>',
    turret: '<path d="M4 9h11v3h6v3h-6v2H9v-2H4z"/><path d="M7 18h10v4h-3v-2H10v2H7z"/>',
    shield: '<path d="M12 2l8 3v6c0 5-3 8-8 11-5-3-8-6-8-11V5z"/>',
    hook: '<path d="M12 1l9 9h-5v8a4 4 0 0 1-8 0v-8H3z"/>',
    ammo: '<path d="M5 8h3v2h8V8h3v13h-3v-9H8v9H5z"/>',
    iman: '<path d="M5 3h5v3H5zM14 3h5v3h-5zM5 7h5v6a2 2 0 0 0 4 0V7h5v6a7 7 0 0 1-14 0z"/><path d="M2 21.500h20" stroke="currentColor" stroke-width="1.600" stroke-dasharray="3 2"/>',
    cross: '<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>',
    ring: '<circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="3"/>',
    car: '<path d="M4 9h9l2-3h2v3l4 3v4h-2.2a2.8 2.8 0 0 0-5.6 0H9.8a2.8 2.8 0 0 0-5.6 0H3v-5z"/><circle cx="7" cy="17" r="2"/><circle cx="16" cy="17" r="2"/>',
    drone: '<path d="M9 10h6v4H9zM10.5 15h3v2.5h-3z"/><path d="M9.5 10.5L6 7M14.5 10.5L18 7M9.5 13.5L6 17M14.5 13.5L18 17" stroke="currentColor" stroke-width="1.6"/><g fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="5" cy="6" r="3"/><circle cx="19" cy="6" r="3"/><circle cx="5" cy="18" r="3"/><circle cx="19" cy="18" r="3"/></g>',
    arrow: '<path d="M12 2l8 10h-5v10H9V12H4z"/>',
  };
  const grenadeGlyph = (k: string): string => k === "incendiary" ? "flame" : k === "shock" || k === "shockchain" || k === "siren" || k === "chain" ? "bolt" : k === "singularity" || k === "time" || k === "cryo" || k === "orb" ? "orb" : k === "smoke" || k === "ink" ? "smoke" : k === "knife" ? "knife" : k === "axe" ? "axe" : k === "mine" ? "mine" : "frag";
  const gadgetGlyph = (k: string): string => k === "magshield" ? "iman" : k === "rccar" ? "car" : k === "recon" ? "drone" : k === "turret" || k === "rturret" || k === "drone" ? "turret" : k === "shield" || k === "dome" || k === "barrier" ? "shield" : k === "hook" || k === "hook2" || k === "harpoon" || k === "chain" ? "hook" : k === "ammo" ? "ammo" : k === "inject" || k === "healgen" ? "cross" : k === "jump" || k === "thrust" || k === "teleport" ? "arrow" : k === "gravity" || k === "slowfield" || k === "chrono" || k === "dampener" || k === "suppress" ? "ring" : k === "knife" ? "knife" : k === "mine" || k === "orb" ? grenadeGlyph(k) : "diamond";
  const eqIcon = (g: string): string => `<span class="eqicon"><svg viewBox="0 0 24 24" aria-hidden="true"><g fill="currentColor">${EQ_GLYPH[g] ?? EQ_GLYPH.diamond}</g></svg></span>`;
  let grapple = newGrapple(); // (máquina de estados del gancho, en grapple.ts; tests en tests/grapple.test.ts)
  /** Cuenta de una ranura: cargas, o el tanto por ciento si va con medidor. */
  const cuenta = (p: GrenadePouch, g: { kind: string; charges: number }) => isMetered(g.kind) ? `<span class="eqcount">${Math.round(p.charges * 100)}<small>%</small></span>` : `<span class="eqcount">${p.charges}<small>/${g.charges}</small></span>`;
  const gadgetHud = () => {
    const el = $("gadgethud"), g = inv.gadget; el.hidden = !g; if (!g) return;
    el.style.color = GADGET_RARITY[g.rarity].color; el.className = `r-${g.rarity}`;
    el.title = t(`gd.${g.kind}`);
    // Torreta remota puesta: lo que le queda y, si mantienes el botón, cuánto falta para romperla
    if (g.kind === "rturret" && remote.idle) { const k = remote.breaking; el.innerHTML = `${eqIcon("turret")}<span class="eqcount">${Math.ceil(remote.left)}<small> s</small></span><kbd class="eqkey">${eqKey("gadget")}</kbd><span class="eqrc${k ? " rompe" : ""}"><i style="width:${Math.round((k || remote.left / g.duration) * 100)}%"></i></span>`; return; }
    el.innerHTML = g.kind === "hook" ? `${eqIcon("hook")}<kbd class="eqkey">${eqKey("gadget")}</kbd>${grapple.cooldown > 0 ? `<span class="eqrc"><i style="width:${Math.round((1 - grapple.cooldown / GRAPPLE.cooldown) * 100)}%"></i></span>` : ""}` : `${eqIcon(gadgetGlyph(g.kind))}${cuenta(gpouch, g)}<kbd class="eqkey">${eqKey("gadget")}</kbd>${gpouch.charges < g.charges ? `<span class="eqrc"><i style="width:${Math.round(gpouch.progress * 100)}%"></i></span>` : ""}`;
  };
  const syncNade = () => {
    if (pouch.g !== inv.grenade) {
      pouch.equip(inv.grenade);
      // Cada granada recuerda las suyas (`loaded`, escritas abajo y en collect): el contador no viaja de un tipo a otro
      // y la partida restaurada no regala las llenas. Sin `loaded` — partida vieja, granada recién creada o número
      // dañado — entra llena, como siempre entró una granada nueva en el pouch.
      if (inv.grenade) pouch.charges = chargesLeft(inv.grenade);
    }
    if (inv.grenade) inv.grenade.loaded = pouch.charges; // (espejo en vivo: el contador del pouch vive en la spec que se guarda)
  };
  const nadeHud = () => {
    const el = $("nadehud"), g = inv.grenade; el.hidden = !g; if (!g) return;
    el.style.color = GRENADE_RARITY[g.rarity].color; el.className = `r-${g.rarity}`;
    el.title = t(`gr.${g.kind}`);
    el.innerHTML = `${grenadeIcon(g.kind)}${cuenta(pouch, g)}${g.kind === "remote" && nades.remotas ? `<span class="eqpuestas">${nades.remotas}</span>` : ""}<kbd class="eqkey">${eqKey("grenade")}</kbd>${pouch.charges < g.charges ? `<span class="eqrc"><i style="width:${Math.round(pouch.progress * 100)}%"></i></span>` : ""}`;
  };
  // Daltonismo: al cambiar de modo se repinta lo que ya estaba dibujado con los colores de antes
  onColorMode(() => { recolor(scene); renderSlots(); gadgetHud(); nadeHud(); $("wicon").dataset.t = ""; thumbs.forgetFlats(); });
  gun.actionOf = (sp) => gen.byId.get(sp.parts[0].from)?.action;
  // Gancho estilo Just Cause (03/12): arrastre hasta el punto, colgarse en paredes y techo y la cuerda visible (sin luces).
  // La máquina de estados (grapple.ts: enganchar, colgado, soltar, cancelar) decide; aquí solo se aplica al jugador.
  const ropeLine = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 1, 6, 1, true).translate(0, 0.5, 0).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x9fe8ff }));
  ropeLine.frustumCulled = false; ropeLine.visible = false; ropeLine.userData.noHook = true; scene.add(ropeLine);
  function grappleUpdate(dt: number, f: Frame) {
    const hand = player.pos.clone().setY(player.pos.y + GRAPPLE.hand);
    const st = stepGrapple(grapple, dt, {
      held: !!f.gadgetHeld, jump: !!f.jump, crouch: !!f.crouch, sprint: !!f.sprint,
      dead: deathFx.active, onGround: player.onGround, hand,
    });
    grapple = st.state; player.rope = grapple.rope;
    if (st.drop) gadgets.releaseHook();
    if (st.drop === "jump" && !player.onGround) { releaseVelocity(player.vel, true, camera.getWorldDirection(new THREE.Vector3())); player.onGround = false; }
    if (st.hung) player.vel.multiplyScalar(0.15);
    else if (st.settle) {
      player.vel.multiplyScalar(0.3);
      if (st.hop) { player.vel.y = Math.max(player.vel.y, GRAPPLE.arriveHop); player.onGround = false; }
    }
    gun.hangSpread = player.hanging ? GRAPPLE.spread : 1;
    ropeLine.visible = !!player.rope;
    if (player.rope) {
      const from = camera.localToWorld(new THREE.Vector3(-0.24, -0.22, -0.5)); // (sale de la muñeca izquierda, abajo, como en Just Cause)
      ropeLine.position.copy(from); ropeLine.lookAt(player.rope.anchor); ropeLine.scale.set(1, 1, from.distanceTo(player.rope.anchor)); // (cable de 1 m estirado a lo largo de su +Z)
    }
  }
  // ---------- Rayos de energía y escudo magnético (28/12) ----------
  /** Punto del mundo que se ve en la palma de la mano que lanza (las manos se dibujan con otra cámara, de distinto campo de visión). */
  const palma = () => { const k = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / Math.tan(THREE.MathUtils.degToRad(vmCam.fov / 2)), a = gun.palmAt; return camera.localToWorld(new THREE.Vector3(a.x * k, a.y * k, a.z)); };
  const manoEnergia = { mano: palma, tiembla: (k: number) => { if (settings.screenShake) shake = Math.min(0.7, Math.max(shake, k)); }, enemies: () => [...mobs.list, ...waves.list, ...dummies].filter((d, i, l) => d.alive && l.indexOf(d) === i) };
  const golpeEnergia = (d: Dummy, at: THREE.Vector3, dmg: number, el: "electrico" | "explosive" | "cortante" | null) => { const vivo = d.alive, era = notGun; notGun = true; enNade = !enArco; gun.hooks.onHit(d, "body", at, dmg, el, false); if (vivo && !d.alive) gun.hooks.onKill?.(d); notGun = era; enNade = false; };
  const energia = new EnergiaFx(scene, {
    ...manoEnergia, onHit: golpeEnergia, view: () => ({ eye: camera.getWorldPosition(new THREE.Vector3()), dir: camera.getWorldDirection(new THREE.Vector3()) }), pies: () => player.pos.clone(),
    tiron: (fov) => sfx.tiron(fov), destello: (k, c) => superFlash(k, c), rompe: (at, r) => { raid.breakables?.saw(at, r); arenaBreaks?.saw(at, r); }, esfera: (g, k) => gadgets.use(esferaCargada(gadgetSpecForGrenade(g), k)), lente: (p) => post.onda(p), suena: (_, p) => { fxSounds()?.suena("onda", p, 1.1, 0.9); fxSounds()?.suena("pulso", p, 1.4, 0.7); },
    filo: () => { const k = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / Math.tan(THREE.MathUtils.degToRad(vmCam.fov / 2)), [a, b] = gun.filoAt.map((v) => new THREE.Vector3(v.x * k, v.y * k, v.z)); camera.updateMatrixWorld(); return { a, b, cam: camera.matrixWorld }; },
  });
  const magneto = new Magneto(scene, {
    ...manoEnergia, onHit: golpeEnergia, view: () => ({ eye: camera.getWorldPosition(new THREE.Vector3()), dir: camera.getWorldDirection(new THREE.Vector3()), quat: camera.getWorldQuaternion(new THREE.Quaternion()) }), redadas: () => [mobs, waves, ...raid.coreFights].map((w) => w.redada.bind(w)),
    suena: (q, n) => { const s = fxSounds(), p = camera.getWorldPosition(new THREE.Vector3()); if (q === "abre") s?.suena("pulso", p, 1.6, 0.8); else if (q === "para") s?.suena("chispa", p, 0.8, Math.max(0.25, 0.7 - n * 0.02)); else s?.suena("plasma", p, 1, Math.min(1, 0.5 + n * 0.04)); },
  });
  /** Botón de granada mantenido con explosivos puestos: segundos; −1 = ya atendido. */ let nadeT = -1;
  /** Lanza la granada equipada (`g`), según de qué clase sea. */
  function lanzaGranada(g: GrenadeSpec) {
    if (pouch.ready) sk.thrown();
    if (isEnergy(g.kind)) {
      if (!pouch.ready || energia.ocupada || magneto.activo) return;
      if (energia.carga(g, () => { if (inv.grenade !== g || !pouch.use()) return false; raid.campaign?.useGrenade(); return true; })) gun.gadgetGesture(g.kind === "eblade" ? "slash" : "palm", () => energia.suelta(), ENERGIA[g.kind].ritmo, g.kind);
    } else if (isGadgetGrenade(g.kind)) {
      // Reclasificadas desde equipamiento: mismo efecto, pero con las cargas y recarga de la granada (pouch).
      if (pouch.charges > 0) gun.gadgetGesture("nade", () => { if (gadgets.use(gadgetSpecForGrenade(g)) && inv.grenade === g) { pouch.use(); raid.campaign?.useGrenade(); } }, g.kind === "axe" ? HACHA.mano : 1);
    } else if (pouch.use()) {
      raid.campaign?.useGrenade();
      // (sale de la mano cuando el brazo llega delante, un poco a su lado, hacia donde se mira en ese momento)
      gun.gadgetGesture("nade", () => { const dir = camera.getWorldDirection(new THREE.Vector3()), lado = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion).multiplyScalar(gun.gestureSide * 0.09); nades.throw(g, camera.getWorldPosition(new THREE.Vector3()).addScaledVector(dir, 0.5).add(lado).add(new THREE.Vector3(0, -0.04, 0)), dir); });
    }
  }
  /** Detonador del explosivo remoto: la mano lo sube y todos los puestos estallan al apretar la palanca. */
  function detona() { if (!nades.remotas) return; if (gun.gesture.kind === "detonate") return; gun.gadgetGesture("detonate", () => { fxSounds()?.suena("chispa", player.pos, 0.6, 0.7); nades.detonaRemotas(); }); }
  /** Con remotos puestos y cargas, el botón espera a saber si es un toque (otro más) o se mantiene (estallan); sin cargas estallan al pulsar. */
  function botonRemoto(dt: number, pulsa: boolean, sigue: boolean, g: GrenadeSpec) {
    if (pulsa) { if (!nades.remotas) { nadeT = -1; lanzaGranada(g); } else if (pouch.charges <= 0) { nadeT = -1; detona(); } else nadeT = 0; return; }
    if (nadeT < 0) return; nadeT += dt; if (sigue && nadeT >= REMOTO_MANTENER) { nadeT = -1; detona(); } else if (!sigue) { nadeT = -1; lanzaGranada(g); }
  }
  const pickups = new Pickups(scene, asm, world.colliders);
  /** Equipamiento que se maneja a distancia: torreta, dron y coche (remote.ts). */
  const remote = new Remote(scene, {
    enemies: () => [...mobs.list, ...waves.list, ...dummies].filter((d, i, l) => d.alive && l.indexOf(d) === i), colliders: world.colliders, shootables: world.shootables,
    hit(d, point, dmg, element) { const alive = d.alive; notGun = true; gun.hooks.onHit(d, "body", point, dmg, element, false); if (alive && !d.alive) gun.hooks.onKill?.(d); notGun = false; },
    explode: (at, dmg, r) => { gun.explode(at, dmg, "explosive", undefined, 0xff8420, false, r); if (settings.screenShake) shake = Math.min(0.8, shake + 0.4); },
    chip: (at) => chipAt(at, PUNCH.smg), tracer: (a, b) => gun.beamFx(a, b, 0xffd9a0, 0.05), mark: (d, sec) => gadgets.mark(d, sec), name: (d) => d.kind.key,
    sound: (k, at) => {
      const M = soundManifest, C = camera.getWorldPosition(new THREE.Vector3()), Q = camera.getWorldQuaternion(new THREE.Quaternion()), any = (l?: string[]) => (l?.length ? sample(l[Math.floor(Math.random() * l.length)]) : null);
      if (k === "shot") playSampleAt(any(M?.tipos.smg.disparo), 0.34, at, C, Q, { rate: 0.86 + Math.random() * 0.06 });
      else if (k === "vent") fxSounds()?.suena("hielo", at, 0.8, 0.5); else if (k === "pulse") fxSounds()?.suena("pulso", at, 2, 0.9); else if (k === "mark") uiSound("ok"); else if (k === "bump") playKey("rebote_duro", 0.3, 1.2); else fxSounds()?.suena("chispa", player.pos, k === "lost" ? 1.6 : 0.6, k === "lost" ? 1 : 0.6);
    },
    loop: (k, at, vol, tone) => fxSounds()?.sigue(k === "rotor" ? "rotores" : k === "motor" ? "motorcito" : "servo", at, vol, tone),
    shake: (k) => { if (settings.screenShake) shake = Math.min(0.6, shake + k); }, low: () => settings.reduceFlash,
  });
  RemoteHud.key = (a) => input.touch.active ? ({ fire: "●", jump: "⤒", crouch: "⤓", gadget: "⬡" } as Record<string, string>)[a] ?? a : input.device === "pad" ? padName(input.padBinds[a]) ?? a : a === "fire" ? "🖱" : a === "jump" ? t("rem.space") : String(input.binds[a] ?? "").replace(/^Key|^Digit/, "");
  const gadgets = new GadgetFx(scene, {
    rompe: (at, r) => blastAt(at, r, 0.8),
    enemies: () => [...mobs.list, ...waves.list, ...dummies.filter((d) => d.alive || d.ragdolled)],
    onHit(d, point, dmg, element) { const alive = d.alive; notGun = true; gun.hooks.onHit(d, "body", point, dmg, element, false); if (alive && !d.alive) gun.hooks.onKill?.(d); notGun = false; },
    colliders: world.colliders, shootables: world.shootables,
    view: () => ({ eye: camera.getWorldPosition(new THREE.Vector3()), dir: camera.getWorldDirection(new THREE.Vector3()) }),
    feet: () => player.pos.clone(),
    lunge: (dir, dist, time) => player.lunge(dir, dist, time),
    launch: (vy) => { player.vel.y = vy; player.onGround = false; },
    anchor: (p, d, floor, range) => { grapple = attachGrapple(grapple, p, d, floor, range); player.rope = grapple.rope; },
    hookables: () => [scene],
    beam: (from, to, color) => gun.beamFx(from, to, color),
    refill: () => { const it = gun.item; if (it) { it.ammo = it.spec.stats.cargador; addUbglAmmo(it.spec); inv.changed(); } const l = soundManifest?.efectos.recoger_municion; if (l?.length) playSample(sample(l[Math.floor(Math.random() * l.length)]), 0.5); },
    boost: (sec, k) => { injectT = sec; injectK = k; injectV = true; applyPerks(); php.value = Math.min(php.max, php.value + php.max * INJECT.heal); if (!php.noRegen) php.regenNow(); },
    palm: () => palma(),
    slowTime: (sec, k) => { chronoT = sec; chronoK = k; },
    moveDir: () => { const v = player.vel.clone().setY(0); return v.length() > 0.5 ? v.normalize() : null; },
    teleport: (p) => { player.pos.set(p.x, 0, p.z); player.vel.set(0, 0, 0); },
    heal: (n) => { if (n > 0) php.value = Math.min(php.max, php.value + n); },
    sound: (k) => {
      // Sonidos propios del equipamiento con las muestras del pack (antes no hacía nada)
      const e = soundManifest?.efectos; if (!e) return;
      if (k === "boom") { const x = e.explosion; if (x?.length) playSample(sample(x[Math.floor(Math.random() * x.length)]), 0.3, 1.1); const g = e.explosion_grave; if (g?.length) playSample(sample(g[0]), 0.34); }
      else if (k === "zap") { const l = e.flash_aturdidora; if (l?.length) playSample(sample(l[Math.floor(Math.random() * l.length)]), 0.13, 1.6); }
      else if (k === "swing") { const l = e.melee_cuchillo_swing; if (l?.length) playSample(sample(l[Math.floor(Math.random() * l.length)]), 0.5, 1.05 + Math.random() * 0.1); }
      else if (k === "axeThrow") { const l = e.espada_swing ?? e.melee_cuchillo_swing; if (l?.length) playSample(sample(l[Math.floor(Math.random() * l.length)]), 0.55, 0.72 + Math.random() * 0.06); }
      else if (k === "axeHit") { const l = e.melee_hacha_golpe; if (l?.length) playSample(sample(l[Math.floor(Math.random() * l.length)]), 0.85, 0.84 + Math.random() * 0.06); if (settings.screenShake) shake = Math.min(0.5, shake + 0.12); }
      else if (k === "axeWall") { const l = e.melee_hacha_golpe; if (l?.length) playSample(sample(l[Math.floor(Math.random() * l.length)]), 0.4, 1.25 + Math.random() * 0.1); }
      else if (k === "knifeHit") { const l = e.melee_cuchillo_golpe; if (l?.length) playSample(sample(l[Math.floor(Math.random() * l.length)]), 0.6, 0.97 + Math.random() * 0.06); }
      else if (k === "shot") { // bala de la mini torreta: disparo lejano de pistola, agudo y bajo; si no, chasquido agudo
        const l = soundManifest?.tipos.pistol.lejano; const f = l?.length ? l[Math.floor(Math.random() * l.length)] : null;
        if (f && playSample(sample(f), 0.1, 2.1)) return;
        const l2 = e.flash_aturdidora; if (l2?.length) playSample(sample(l2[0]), 0.08, 2.6);
      }
    },
  });
  // Compilación de shaders en segundo plano (KHR_parallel_shader_compile): armas nuevas sin congelar el juego
  // (4d, 04/12: con la cámara del arma y contra el destino real del dibujo; antes se compilaba como si fuera directo a
  //  pantalla y, con la cadena activa, el vidrio de las ópticas se recompilaba de golpe al sacar el arma: tirones de ~1 s)
  const prewarm = (o: THREE.Object3D) => {
    o.updateMatrixWorld(true); tuneMaterials(o, anisoA, gfx.twoSidedAlpha); // (antes de compilar: si no, el ajuste periódico cambiaba la variante después)
    const prev = renderer.getRenderTarget(); renderer.setRenderTarget(post.warmTarget());
    try { return Promise.all([compilaSegura(renderer, o, camera, scene), compilaSegura(renderer, o, vmCam, scene)]); } finally { renderer.setRenderTarget(prev); }
  };
  gun.prewarm = prewarm; pickups.prewarm = prewarm; gun.spare = () => inv.equip.find((x) => x && x !== inv.current) ?? null;
  gun.primaryHand = () => inv.active === 0 && !!inv.equip[1]; // (efecto «Mano derecha»: hueco principal con otra arma equipada)
  inv.devUnlock = settings.dev; onSettings(() => (inv.devUnlock = settings.dev));
  onSettings(() => gun.refreshFxQuality());
  inv.onChange(() => { if (gun.item !== inv.current) void gun.equip(inv.current); else gun.warmSpare(); darkBoost = weaponDarkness(inv.current?.spec); applyLook(); renderSlots(); });

  // Arma de muestra para la pantalla de título (antes de empezar): una legendaria girando sobre la rejilla
  // LINCE-7 en tierra oscura (elegida el 25/12): ficha congelada, no depende de cambios del generador
  const showcase = structuredClone(showcaseWeapon) as unknown as WeaponSpec;

  // ---------- Menús ----------
  const thumbs = new Thumbnails(asm);
  const view = new ModelView(asm);
  const dialog = new TextDialog();
  const onWeaponChanged = (it: Item | null) => { if (it) { gun.forget(it.uid); thumbs.forget(it.uid); $("wicon").dataset.t = ""; if (it === gun.item) void gun.equip(it, true); } renderSlots(); };
  async function renameItem(it: Item) {
    const v = await dialog.ask(t("dlg.renameTitle"), displayName(it.spec), it.spec.name);
    if (v === null) return;
    rename(it.spec, v);
    toast(it.spec.customName ? t("ui.renamed", { n: it.spec.customName }) : t("ui.nameRestored", { n: it.spec.name }));
    renderSlots(); if (invScreen.isOpen) invScreen.render(); if (bench.isOpen) bench.render();
  }
  let lastWornHead = inv.worn.head;
  const invScreen = new InventoryScreen(inv, thumbs, { close: () => { resume(); autosave(); }, drop: (it) => dropItem(it), dropNade: (g) => dropNade(g, player.pos.clone().add(new THREE.Vector3(-Math.sin(player.yaw) * 1.5, 0, -Math.cos(player.yaw) * 1.5)), true), rename: (it) => void renameItem(it), toast, changed: onWeaponChanged, perks: () => { applyPerks(); autosave(); }, armorChanged: () => { const h = inv.worn.head; if (h != null && h !== lastWornHead) gun.helmetEquip(); lastWornHead = h; applyPerks(); autosave(); }, dropArmor: (a) => dropArmor(a, player.pos.clone().add(new THREE.Vector3(-Math.sin(player.yaw) * 1.5, 0, -Math.cos(player.yaw) * 1.5)), true), dropGadget: (g) => dropGadget(g, player.pos.clone().add(new THREE.Vector3(-Math.sin(player.yaw) * 1.5, 0, -Math.cos(player.yaw) * 1.5))), useSuperToken: () => useSuperToken(), spiritState: () => spiritProgressNow() });
  const bench = new WorkshopScreen(inv, gen, view, thumbs, { close: () => { resume(); autosave(); }, changed: onWeaponChanged, rename: (it) => void renameItem(it), toast, askName: (title, value, hint) => dialog.ask(title, value, value, hint) });
  const shop = new ShopScreen(inv, () => shopState, {
    close: () => { resume(); autosave(); }, toast, chime: (l) => lootChime(l), sold: (it) => { gun.forget(it.uid); onWeaponChanged(null); },
    deliver: (rarity) => deliverPurchase(rarity),
    deliverSpec: (spec) => deliverSpec(spec),
    armorChanged: () => applyPerks(),
    gameTime: () => playSeconds,
    weaponLevel: (seed) => rollWeaponLevel(inv.progress.level, ((seed * 2654435761) >>> 0) / 2 ** 32), playerLevel: () => inv.progress.level, tipoArma: (r, sin) => progreso.sortea(r, { sin }),
    equipNow: (spec) => { const it = inv.all.find((x) => x.spec === spec); const w = it && inv.find(it.uid); if (it && w) { if (w.area === "pack") inv.move(w, { area: "equip", index: inv.active }); else inv.active = w.index; inv.changed(); } },
  }, gen, thumbs);
  const start = new StartScreen(view, {
    mode: () => (inGame ? "pause" : "title"),
    play: () => resume(), achievements: () => openAchievements("pause"), resetTips: () => { tips.reset(); toast(t("set.tipsReset")); }, newGame: () => { newGame(); resume(); },
    hasSaves: () => latestSave !== null, continueLatest: () => void (latestSave && loadSlot(latestSave)),
    listSlots: () => saves.list(), listCopies: () => saves.copies(),
    warn: () => saveWarnInfo(), warnAct: (a) => void saveWarnAct(a), unsaved: () => saveFailing(),
    save: (slot) => saveSlot(slot), load: (slot) => loadSlot(slot), remove: async (slot) => { await saves.remove(slot); toast(t("save.deleted")); await refreshLatest(); },
    exportSlot: (slot) => exportSlot(slot), importSlot: (slot) => importSlot(slot),
    toHub: () => toHub(), canHub: () => raid.active || waves.active,
    quit: () => quit(), canQuit: () => inGame || !!(window as unknown as { ppApp?: unknown }).ppApp,
    current: () => inv.current?.spec ?? showcase,
    bindPad: (action, done) => input.capturePad((btn) => { if (btn >= 0) setSetting("padBinds", { ...settings.padBinds, [action]: btn }); done(); }),
    bindKey: (action, done) => input.captureKey((code) => { if (code) setSetting("binds", { ...settings.binds, [action]: code }); done(); }),
    dev(a) {
      if (!inGame) { toast(t("set.dev.needGame")); return; }
      if (a === "lvl1" || a === "lvl10") { const p = inv.progress, n = a === "lvl1" ? 1 : 10; let need = 0; for (let l = p.level; l < Math.min(MAX_LEVEL, p.level + n); l++) need += xpToNext(l); gainXp(Math.max(0, need - p.xp)); toast(t("pg.levelUp", { l: inv.progress.level, p: n })); }
      else if (a === "cr") earn(10000);
      else if (a === "open") { progreso.todo = !progreso.todo; toast(t(progreso.todo ? "set.dev.openOn" : "set.dev.openOff")); return; }
      else if (a === "modules") { inv.supersOwned = [...SUPER_IDS]; toast(t("set.dev.modulesDone")); }
      else if (a === "acc") {
        // Para probar: una pieza de cada accesorio que el generador puede ofrecer (ópticas, bocas, bajo el cañón y módulos)
        const found = new Map<string, AccKind>();
        for (const type of gen.types) for (let sd = 1; sd <= 30; sd++) {
          try { const w = gen.generate(sd * 17 + 3, type); for (const id of gen.opticOptions(w)) found.set(id, "optic"); for (const id of gen.muzzleOptions(w)) found.set(id, "muzzle"); } catch { /* arma sin opciones */ }
        }
        const lights = new Set(gen.lightPool().map((x) => x.id));
        for (const id of lights) found.set(id, "light");
        for (const m of MODULES) found.set(m.id, "light"); found.set(XP_MODULE, "light");
        for (const d of gen.kit.options("Device", "any")) if (!lights.has(d.id)) found.set(d.id, "device");
        // Piezas propias bajo el cañón (bípode 77b) y lanzadores bajo el cañón (93, módulos legendarios)
        for (const a of ACCESSORIES) if (a.kind === "device") found.set(a.id, "device"); else if (a.ubgl) found.set(a.id, "light");
        let n = 0;
        for (const [id, kind] of found) { if (id.startsWith("iron:")) continue; if (!inv.bank.some((b) => b.id === id)) { inv.bank.push(newAcc(kind, id)); n++; } }
        toast(t("set.dev.accDone", { n }));
      }
      else if (a === "gear") {
        // Para probar: una granada y un equipamiento legendarios de cada tipo que aún no se tenga (sin el tope de 8 del botín)
        let g = 0, e = 0;
        for (const k of GRENADE_KIND_LIST) if (!inv.grenades.some((x) => x.kind === k)) { inv.grenades.push(makeGrenade(Math.floor(Math.random() * 1e9), k, "legendaria")); g++; }
        for (const k of GADGET_KIND_LIST) if (!inv.gadgets.some((x) => x.kind === k)) { inv.gadgets.push(makeGadget(Math.floor(Math.random() * 1e9), k, "legendaria")); e++; }
        if (inv.grenadeActive < 0 && inv.grenades.length) inv.grenadeActive = 0;
        if (inv.gadgetActive < 0 && inv.gadgets.length) inv.gadgetActive = 0;
        toast(t("set.dev.gearDone", { g, e }));
      }
      else if (a === "armor") { for (const sl of ["head", "torso", "legs"] as const) for (const v of ["light", "heavy"] as const) if (inv.armors.length < 12) inv.armors.push(makeArmor(Math.floor(Math.random() * 1e9), sl, "epica", v)); toast(t("set.dev.armorDone")); }
      autosave();
    },
  });
  onLang(() => { raid.signs?.repaint(); renderSlots(); if (invScreen.isOpen) invScreen.render(); if (bench.isOpen) bench.render(); if (shop.isOpen) shop.render(); if (start.isOpen) start.render(); if (state === "forge") openForge(); });

  function openScreen(s: "inventory" | "workbench" | "shop", storage = false) {
    state = s; input.unlock(); $("toast").classList.remove("show"); // (el consejo del hall no se queda encima del menú)
    if (s !== "shop") tips.learn(s === "inventory" ? "inventory" : "workshop");
    if (s === "inventory") invScreen.open(storage); else if (s === "workbench") bench.open(); else shop.open();
    nav.setRoot($(s === "workbench" ? "workbench" : s)); setTimeout(() => nav.first(), 0);
  }
  /** Tablero de contratos: lista, progreso y cobro de los completados. */
  /** Reto diario y cadena semanal (03/12), encima de los contratos. */
  // ---------- Registro de logros (achievements.ts): medallas permanentes, desde la pausa y el tablero de contratos ----------
  let achs = ach.newAch(), achFrom: "pause" | "contracts" = "pause";
  const achSnap = (): ach.Snapshot => ({ level: inv.progress.level, survival: inv.records.survival, defense: inv.records.defense, shaft: inv.records.shaft, raids: inv.raidsDone,
    campaign: Object.values(camp.levels).filter((l) => l.done).length, legends: inv.all.filter((it) => it.spec.rarity.id === "legendaria").length, supers: inv.supersOwned.length, furniture: inv.furniture.length });
  /** Mira si se ha alcanzado algún grado y lo anuncia (varios a la vez, en un solo aviso). */
  function achCheck(quiet = false) {
    const l = ach.check(achs, achSnap()); if (!l.length || quiet) return l.length;
    const x = l[0]; toast(t(l.length > 1 ? "ach.gotMore" : "ach.got", { a: t(`ach.${x.ach.id}`), g: t(`ach.g.${ach.GRADES[x.grade - 1]}`), n: l.length - 1 })); lootChime(2); return l.length;
  }
  function openAchievements(from: typeof achFrom) {
    achFrom = from; achCheck(true); state = "achievements"; input.unlock(); start.close(); $("contracts").hidden = true;
    const el = $("achievements"); el.hidden = false; el.innerHTML = achievementsHTML(achs, achSnap(), inv.credits);
    nav.setRoot(el); setTimeout(() => nav.first(), 0);
  }
  function closeAchievements() { $("achievements").hidden = true; if (achFrom === "contracts") openContracts(); else openStart(); }
  $("achievements").addEventListener("click", (e) => {
    const tg = e.target as HTMLElement; if (tg.closest("[data-close]")) return closeAchievements();
    if (tg.closest("[data-achclaim]")) { const c = ach.claim(achs); if (c) { inv.credits += c; creditsHud(); toast(t("ach.paid", { c })); lootChime(3); autosave(); } openAchievements(achFrom); }
  });
  function challengePanel() {
    challenges = refreshChallenges(challenges, new Date());
    const d = dailyChallenge(challenges.day), st = challenges.stage;
    const steps = WEEK_CHAIN.map((c, i) => `<span class="ct-row${i < st ? " done" : ""}"><span class="ct-what">${i + 1}. ${t(`ch.step.${c.kind}`, { n: c.goal })}</span><span class="ct-cr">${i < st ? "✔" : i === st ? "▶" : ""}</span></span>`).join("");
    const weekBtn = chainDone(challenges) ? `<button type="button" class="btn sm" data-chweek="1" ${challenges.weekPaid ? "disabled" : ""}>${challenges.weekPaid ? t("ct.claimed") : t("ch.weekClaim", { c: WEEK_PRIZE.credits })}</button>` : "";
    return `<section class="panel ct-list"><h2>${t("ch.dailyTitle")}</h2>
      <p class="note">${t("ch.dailyDesc", { w: t(`type.${d.weapon}`), m: t(`wm.${d.mod}`) })}</p>
      <p class="note">${challenges.paid ? t("ch.triesDone", { b: challenges.best.toLocaleString(), n: challenges.tries }) : t("ch.firstPrize")}</p>
      <div class="actions"><button type="button" class="btn" data-chdaily="1" ${progreso.abierto("survival") ? "" : "disabled"}>${t("ch.play")}</button>${progreso.abierto("survival") ? "" : `<span class="note">${(() => { const c = condicion(progreso, "survival"); return t("pr.verModo", { p: t(NOMBRE_PUESTO.survival), c: c.titulo, h: c.hay, m: c.meta }); })()}</span>`}</div>
      <h2>${t("ch.weekTitle")}</h2>${steps}<p class="note">${t("ch.weekPrize", { c: WEEK_PRIZE.credits })}</p><div class="actions">${weekBtn}</div></section>`;
  }
  function openContracts() {
    contracts = refreshContracts(contracts, new Date(), limites());
    state = "contracts"; input.unlock();
    const el = $("contracts"); el.hidden = false;
    const row = (c: Contract) => `<div class="ct-row${c.done ? " done" : ""}${c.claimed ? " claimed" : ""}"><span class="ct-what">${contractText(c)}</span>
      <span class="ct-bar"><i style="width:${Math.round((c.progress / c.goal) * 100)}%"></i></span><span class="ct-n">${c.progress}/${c.goal}</span><span class="ct-cr">${c.claimed ? t("ct.claimed") : `${c.reward} CR`}</span></div>`;
    const ready = contracts.list.filter((c) => c.done && !c.claimed).length;
    el.innerHTML = `<div class="term"><header class="termbar"><span class="sim">SIM//</span><h1>${t("ct.title")}</h1><button type="button" class="btn ghost sm" data-ach="1">${t("ach.title")}</button><span class="credits">${inv.credits} CR</span><button type="button" class="btn ghost sm" data-close="1">${t("ui.back")}</button></header>
      <div class="ct-scroll">${challengePanel()}
      <section class="panel ct-list"><h2>${t("ct.daily")}</h2>${contracts.list.filter((c) => c.period === "day").map(row).join("")}
      <h2>${t("ct.weekly")}</h2>${contracts.list.filter((c) => c.period === "week").map(row).join("")}
      <div class="actions"><button type="button" class="btn" data-claim="1" ${ready ? "" : "disabled"}>${t("ct.claim", { n: ready })}</button></div></section></div><footer class="foot">${navFoot()}</footer></div>`;
    nav.setRoot(el); setTimeout(() => nav.first(), 0);
  }
  // ---------- Reloj: lo que miden sus programas ----------
  let relojLuz = 0; const relojGolpe = { x: 0, z: 0, t: -1e9 };
  function datosReloj(dt: number) {
    void dt; const x = player.pos.x, z = player.pos.z, a = (q: { x: number; z: number } | null | undefined) => (q ? { ang: relativeBearing(x, z, player.yaw, q.x, q.z), dist: Math.hypot(q.x - x, q.z - z) } : null);
    reloj.vida = php.value; reloj.vidaMax = php.max; reloj.escudo = pshield.value; reloj.rumbo = -player.yaw; reloj.tiempo = run ? (performance.now() - run.t0) / 1000 : 0; reloj.bajas = run?.kills ?? 0;
    if (inv.watch === "brujula") reloj.meta = raid.active ? a(raid.guideTarget()?.pos) : null;
    if (inv.watch === "botin") { let m: { x: number; z: number } | null = null, d = 40; if (raid.active) for (const c of raid.cofresCerrados()) { const q = Math.hypot(c.x - x, c.z - z); if (q < d && Math.abs(c.y - player.pos.y) < 2.5) { d = q; m = c; } } reloj.botin = a(m); }
    if (inv.watch === "amenaza") { const h = gameTime - relojGolpe.t; reloj.golpe = h < 6 ? { ang: a(relojGolpe)!.ang, hace: h } : null; }
  }
  // ---------- Intendencia: la tienda del hall (terminal de la pared derecha): pestañas Comprar / Almacén y colocación libre ----------
  let furnCat: FurnCat | "all" = "all";
  let furnTab: "buy" | "store" | "watch" = "buy";
  const otraFurn = (d: number): typeof furnTab => { const l = ["buy", "watch", "store"] as const; return l[(l.indexOf(furnTab) + d + 3) % 3]; };
  /** Siluetas de los muebles de la tienda (mismo sistema que armas y equipo): del modelo 3D real del mueble,
   *  en el verde del terminal. Se dibujan una vez por mueble y se guardan. */
  const furnIcons = new Map<string, string>(); let ocioListo = false;
  function fillFurnIcons(root: HTMLElement) {
    // Los ya dibujados, al momento; los demás, uno por fotograma: dibujarlos todos de golpe congelaba la tienda al abrirla
    const faltan: HTMLImageElement[] = [], pinta = (img: HTMLImageElement) => {
      const id = img.dataset.furnicon as FurnId; if (!id) return;
      let url = furnIcons.get(id);
      if (!url) { if (!ocioListo && (OCIO_IDS as readonly string[]).includes(id)) return; const g = hallProps.iconGroup(id); if (!g) return; url = flatIcon(g, "#7aff9a", { yaw: -0.6, pitch: 0.18, tight: true }); furnIcons.set(id, url); }
      img.src = url; img.classList.add("ready");
    };
    root.querySelectorAll<HTMLImageElement>("img[data-furnicon]").forEach((img) => { if (furnIcons.has(img.dataset.furnicon!)) pinta(img); else faltan.push(img); });
    const sigue = () => { const img = faltan.shift(); if (!img || !img.isConnected || state !== "furniture") return; pinta(img); if (faltan.length) requestAnimationFrame(sigue); };
    if (faltan.length) requestAnimationFrame(sigue);
  }
  /** Rehace una pantalla sin perder el foco ni la posición de sus listas; si el control enfocado ya no está, va a `alterna`. */
  function repinta(el: HTMLElement, html: string, listas: string, alterna: string) {
    const f = document.activeElement as HTMLElement | null, key = f && el.contains(f) ? focusKey(f) : null;
    keepScroll(() => el.querySelectorAll<HTMLElement>(listas), () => { el.innerHTML = html; });
    nav.setRoot(el); setTimeout(() => { const to = [key, key?.includes("furn=") ? ".fs-cartas button" : null, alterna].map((q) => (q ? el.querySelector<HTMLElement>(`${q}:not(:disabled)`) : null)).find(Boolean); if (to) to.focus({ preventScroll: !!key }); else nav.first(); }, 0);
  }
  function openFurniture() {
    state = "furniture"; input.unlock();
    const el = $("furniture"); el.hidden = false; const own = new Set(inv.furniture), store = storedFurniture(own, inv.placed);
    const tab = (id: "buy" | "store" | "watch", txt: string, n: string) => `<button type="button" class="sh-tab${furnTab === id ? " on" : ""}" data-ftab="${id}" data-nav aria-pressed="${furnTab === id}">${txt} <small>${n}</small></button>`;
    repinta(el, `<div class="term wide"><header class="termbar"><span class="sim">SIM//</span><h1>${t("fs.title")}</h1><span class="credits">${inv.credits} CR</span><button type="button" class="btn ghost sm" data-close>${t("ui.back")}</button></header>
      <div class="sc-head">${tab("buy", t("fs.tab.buy"), `${own.size}/${FURNITURE.length}`)}${tab("watch", t("fs.tab.watch"), `${inv.watchOwned.length}/${WATCH.length}`)}${tab("store", t("fs.tab.store"), `${store.length}`)}</div>
      <div class="fs-cuerpo">${intendenciaHTML({ tab: furnTab, reloj: inv.watchOwned, cat: furnCat, mios: own, almacen: store, cr: inv.credits, nivel: inv.progress.level })}</div><footer class="foot">${navFoot()}</footer></div>`, ".fs-cartas, .fs-hoja > section", `[data-ftab="${furnTab}"]`);
    fillFurnIcons(el); if (furnTab === "watch") { let k = -1; const anima = (ms: number) => { const L = state === "furniture" ? el.querySelectorAll<HTMLCanvasElement>("canvas[data-watch]") : null; if (!L?.length) return; const q = Math.floor(ms / 90); if (q !== k) { k = q; L.forEach((c) => { const g = c.getContext("2d"); if (g) drawWatch(g, c.dataset.watch as WatchSoft, ms / 1000, getLang()); }); } requestAnimationFrame(anima); }; requestAnimationFrame(anima); }
    if (!ocioListo) void hallProps.cargaOcio().then(() => { ocioListo = true; if (state === "furniture") fillFurnIcons(el); }); // (los modelos de ocio se piden al abrir la tienda)
  }
  function closeFurniture() { $("furniture").hidden = true; resume(); }
  function startPlacing(id: string) {
    $("furniture").hidden = true; resume(); state = "furnmode"; furnMode.start(id);
  }
  function stopPlacing() {
    if (!furnMode.active) return;
    // (mismo orden que resume(): flush antes de volver a jugar; si no, el Esc que salió de la
    //  colocación sigue en `pressed` y el siguiente fotograma abre la pausa encima)
    furnMode.stop(); state = "play"; input.flush(); input.lock();
  }
  $("furniture").addEventListener("click", (e) => {
    const tg = e.target as HTMLElement;
    if (tg.closest("[data-close]")) return closeFurniture();
    const tab = tg.closest<HTMLElement>("[data-ftab]"); if (tab) { furnTab = tab.dataset.ftab as typeof furnTab; return openFurniture(); }
    const c = tg.closest<HTMLElement>("[data-fcat]"); if (c) { furnCat = c.dataset.fcat as FurnCat | "all"; return openFurniture(); }
    const p = tg.closest<HTMLElement>("[data-placefurn]"); if (p) return startPlacing(p.dataset.placefurn!);
    const bw = tg.closest<HTMLElement>("[data-buywatch]");
    if (bw) { const w = watchDef(bw.dataset.buywatch); if (!w || inv.watchOwned.includes(w.id) || inv.credits < w.precio || inv.progress.level < w.nivel) return;
      inv.credits -= w.precio; inv.watchOwned = [...inv.watchOwned, w.id]; inv.watch = w.id; shopState.spent += w.precio; record(shopState, { tier: `watch:${w.id}`, rarity: "comun", name: t(`wt.${w.id}`), price: w.precio, at: Date.now() }); creditsHud(); autosave(); toast(t("wt.bought", { n: t(`wt.${w.id}`) })); return openFurniture(); }
    const b = tg.closest<HTMLElement>("[data-buyfurn]");
    if (b) {
      const f = FURNITURE.find((x) => x.id === b.dataset.buyfurn); if (!f || inv.furniture.includes(f.id) || inv.credits < f.price || inv.progress.level < f.level) return;
      inv.credits -= f.price; inv.furniture.push(f.id); shopState.spent += f.price; record(shopState, { tier: `furniture:${f.id}`, rarity: "comun", name: t(`fs.n.${f.id}`), price: f.price, at: Date.now() }); const sitio = sitioDeSerie(f.id, inv.placed); if (sitio) inv.placed = [...inv.placed, { id: f.id, ...sitio }];
      const lote = esLote(f.id), antes = inv.placed.length; if (lote) inv.placed = sanitizePlaced(inv.placed, undefined, bloqueosCon(new Set(inv.furniture))); // (lo que ocupaba el sitio del conjunto vuelve al almacén) // (de serie, a la zona de estar; luego se mueve a gusto)
      hallProps.apply(new Set(inv.furniture), inv.placed); creditsHud(); autosave();
      toast(t(lote ? (inv.placed.length < antes ? "fs.zoneMoved" : "fs.zoneBought") : sitio ? "shop.boughtPlaced" : isFloorFurniture(f.id) ? "fs.boughtStore" : "fs.bought", { n: t(`fs.n.${f.id}`) }));
      if (inv.furniture.length >= FURNITURE.length) hallBot.event("furnitureFull"); // (mobiliario completo)
      else hallBot.say(t("bot.furn", { n: t(`fs.n.${f.id}`) }), "excited", true, `bot.furn.${f.id}`); openFurniture();
    }
  });
  // ---------- Forja digital (contenido 03/12, punto 5): reforjar un efecto, subir de rareza y fabricar accesorios ----------
  // Paga con créditos y datos (DT) de la ProcNet; la lógica está en forge.ts. Arma elegida por uid (todas: encima y almacén).
  let forgeObj: THREE.Object3D | null = null;
  let forgeSel: number | null = null, forgeTab: "weapon" | "craft" = "weapon";
  let forgeCls: FiltroForja = "all";
  function openForge() {
    state = "forge"; input.unlock();
    const el = $("forge"); el.hidden = false;
    const all = inv.all; if (forgeSel == null || !all.some((x) => x.uid === forgeSel)) forgeSel = all[0]?.uid ?? null;
    const tab = (id: "weapon" | "craft", txt: string) => `<button type="button" class="sh-tab${forgeTab === id ? " on" : ""}" data-fgtab="${id}" data-nav aria-pressed="${forgeTab === id}">${txt}</button>`;
    repinta(el, `<div class="term wide"><header class="termbar"><span class="sim">FORGE//</span><h1>${t("fg.title")}</h1><span class="credits">${inv.credits} CR</span><span class="credits dt">${inv.data} DT</span><button type="button" class="btn ghost sm" data-close="1">${t("ui.back")}</button></header>
      <div class="sc-head">${tab("weapon", t("fg.tabWeapon"))}${tab("craft", t("fg.tabCraft"))}<span class="timer">${t("fg.dataNote")}</span></div>
      <div class="fg-cuerpo">${forjaHTML({ tab: forgeTab, filtro: forgeCls, armas: all, sel: forgeSel, cr: inv.credits, dt: inv.data, nivel: inv.progress.level, tengo: (id) => inv.bank.filter((b) => b.id === id).length })}</div><footer class="foot">${navFoot()}</footer></div>`, ".fg-lista, .fg-ops, .fg-cartas", forgeTab === "weapon" ? ".fg-pieza.sel" : '[data-fgtab="craft"]');
    fillAccIcons(el);
    if (forgeTab !== "weapon") return;
    const w = all.find((x) => x.uid === forgeSel), foto = el.querySelector<HTMLImageElement>("img[data-fgfoto]");
    if (w && foto) void thumbs.photo(w).then((url) => { foto.src = url; }).catch(() => undefined); // (la grande primero: es la que se mira)
    thumbs.fill(el.querySelector<HTMLElement>(".fg-lista")!, all);
  }
  function closeForge() { $("forge").hidden = true; resume(); }
  function forgePay(c: Cost) { if (!canPay({ credits: inv.credits, data: inv.data }, c)) return false; inv.credits -= c.cr; inv.data -= c.dt; creditsHud(); return true; }
  $("forge").addEventListener("click", (e) => {
    const tg = e.target as HTMLElement;
    if (tg.closest("[data-close]")) { closeForge(); return; }
    const tab = tg.closest<HTMLElement>("[data-fgtab]"); if (tab) { forgeTab = tab.dataset.fgtab as "weapon" | "craft"; openForge(); return; }
    const cls = tg.closest<HTMLElement>("[data-fgcls]"); if (cls) { forgeCls = cls.dataset.fgcls as FiltroForja; openForge(); return; }
    const sel = tg.closest<HTMLElement>("[data-fgsel]"); if (sel) { forgeSel = Number(sel.dataset.fgsel); openForge(); return; }
    const it = inv.all.find((x) => x.uid === forgeSel);
    const fx = tg.closest<HTMLElement>("[data-fgfx]");
    if (fx && it) {
      const i = Number(fx.dataset.fgfx), old = it.spec.effects[i], c = reforgeCost(it.spec);
      if (old && forgePay(c)) { const n = reforge(it.spec, i); thumbs.forget(it.uid); gen.refresh(it.spec); inv.changed(); shopState.spent += c.cr; record(shopState, { tier: "forge:reforge", rarity: it.spec.rarity.id, name: displayName(it.spec), price: c.cr, at: Date.now() }); if (n) toast(t("fg.reforged", { a: effectName(old), b: effectName(n) })); autosave(); }
      openForge(); return;
    }
    if (tg.closest("[data-fgup]") && it) {
      const c = upgradeCost(it.spec);
      if (c && forgePay(c) && upgradeRarity(it.spec)) { thumbs.forget(it.uid); gen.refresh(it.spec); inv.changed(); shopState.spent += c.cr; record(shopState, { tier: "forge:upgrade", rarity: it.spec.rarity.id, name: displayName(it.spec), price: c.cr, at: Date.now() }); toast(t("fg.upgraded", { n: displayName(it.spec), r: rarityName(it.spec) })); autosave(); }
      openForge(); return;
    }
    if (tg.closest("[data-fglvl]") && it) {
      const c = levelUpCost(it.spec);
      if (c && forgePay(c) && levelUp(it.spec, inv.progress.level)) { thumbs.forget(it.uid); gen.refresh(it.spec); inv.changed(); shopState.spent += c.cr; record(shopState, { tier: "forge:level", rarity: it.spec.rarity.id, name: displayName(it.spec), price: c.cr, at: Date.now() }); toast(t("fg.lvlUp", { n: displayName(it.spec), l: it.spec.level })); autosave(); }
      openForge(); return;
    }
    const cr = tg.closest<HTMLElement>("[data-fgcraft]");
    if (cr) { const craft = CRAFTABLE[Number(cr.dataset.fgcraft)], c = craft && craftCost(craft); if (craft && c && forgePay(c)) { inv.bank.push(newAcc(craft.kind, craft.id)); inv.changed(); shopState.spent += c.cr; record(shopState, { tier: "forge:craft", rarity: "comun", name: accName(craft.id), price: c.cr, at: Date.now() }); toast(t("fg.crafted", { n: accName(craft.id) })); autosave(); } openForge(); }
  });
  function closeContracts() { $("contracts").hidden = true; resume(); }
  $("contracts").addEventListener("click", (e) => {
    const tg = e.target as HTMLElement;
    if (tg.closest("[data-close]")) return closeContracts();
    if (tg.closest("[data-ach]")) return openAchievements("contracts");
    if (tg.closest("[data-chdaily]")) { closeContracts(); startSurvival(dailyChallenge(refreshChallenges(challenges, new Date()).day)); return; }
    if (tg.closest("[data-chweek]")) { if (chainDone(challenges) && !challenges.weekPaid && inv.full) { toast(t("ui.packFull")); openContracts(); return; } if (claimWeek(challenges)) { earn(WEEK_PRIZE.credits); const r = deliverPurchase(WEEK_PRIZE.rarity); toast(t("ch.weekPaid", { c: WEEK_PRIZE.credits, n: displayName(r.spec) })); autosave(); } openContracts(); return; }
    if (tg.closest("[data-claim]")) { const n = claimAll(contracts); if (n) { earn(n); gainXp(n * PROGRESS.contractXpPerCredit); toast(t("ct.paid", { c: n })); autosave(); } openContracts(); }
  });

  function openStart(panel?: "saves") {
    state = inGame ? "pause" : "title"; input.unlock(); if (inGame) autosave(); // guardar al pausar
    $("toast").classList.remove("show"); // (encargo interfaz: los avisos transitorios no deben quedar sobre el menú)
    start.open(panel); nav.setRoot($("start")); setTimeout(() => (panel ? undefined : $("start").querySelector<HTMLElement>(".mainmenu button")?.focus()), 0);
  }
  function resume() {
    if (!inGame) { newGame(); }
    if (invScreen.isOpen) { invScreen.isOpen = false; $("inventory").hidden = true; gun.helmetRelease(); }
    if (bench.isOpen) { bench.isOpen = false; $("workbench").hidden = true; }
    if (shop.isOpen) { shop.isOpen = false; $("shop").hidden = true; }
    start.close(); state = "play"; nav.setRoot(null); document.body.classList.remove("nav-keys");
    input.flush();
    input.lock();
  }
  document.addEventListener("pointerlockchange", () => { if (!input.locked && state === "play") openStart(); });

  // ---------- Partida: nueva, guardar, cargar ----------
  function newGame() { withLoading([t("load.dest.hall"), "hall"], newGameNow); }
  function newGameNow() {
    loanCancel();
    if (raid.active) raid.end();
    gameId = newRev(); quarantine = []; void saves.begin(null).catch(saveFailed); // (el autoguardado de la partida anterior se archiva antes de pisarlo)
    inv.clear(); pickups.list.slice().forEach((p) => pickups.remove(p)); waves.stop(); arena.dropEvent();
    // (una partida nueva heredaba la campaña, los contratos y los retos de la que estuviera cargada)
    camp = newCampaign(); contracts = refreshContracts(null, new Date()); challenges = refreshChallenges(null, new Date()); retos = refrescaRetos(null, new Date()); progreso.p = nuevoProgreso(); hallBloqueo?.sincroniza();
    // Se empieza con una pistola (cada partida la suya) y los puños; el resto de armas, y los mostradores, llegan jugando.
    inv.gadgets = []; inv.gadgetActive = -1; hallProps.apply(new Set(inv.furniture), inv.placed); // (03/12: se empieza sin nada, tampoco equipamiento)
    inv.credits = SHOP.newGameCredits; practice.acc = 0; practice.window = []; shopState = newShopState(); playSeconds = 0; inGame = true; achs = ach.newAch();
    { const q = PISTOLAS_INICIALES[Math.floor(Math.random() * PISTOLAS_INICIALES.length)], spec = gen.generate(q.seed, "pistol", q.rarity); spec.level = 1; gen.refresh(spec); inv.add(makeItem(spec)); inv.active = 0; }
    applyPerks(); inv.changed(); php.reset();
    // El aviso de prácticas no debe quedar flotando sobre el inicio/pausa: espera a estar en juego.
    let tipTries = 0;
    const tip = () => { if ((start.isOpen || state !== "play") && tipTries++ < 20) { setTimeout(tip, 800); return; } toast(t("ui.practiceTip")); };
    setTimeout(tip, 350);
  }
  // Ruleta de armas (supervivencia, opcional): cada 30 s las armas equipadas se cambian por otras al azar; al salir vuelven las tuyas.
  const survOpt = { roulette: false, theme: "ruin" as ArenaThemeId };
  /** Ambientación elegida para Defensa del núcleo (misma lista de tres que Supervivencia). */
  const defOpt = { theme: "hangar" as ArenaThemeId };
  const roulette = { active: false, t: 0, saved: [null, null] as (Item | null)[], savedActive: 0, uids: new Set<number>() };
  const ROULETTE_EVERY = 30, ROULETTE_FIRST = 5; // (la primera ruleta llega a los 5 s; las siguientes, cada 30)
  const ROULETTE_RARITY: [RarityId, number][] = [["comun", 30], ["poco", 30], ["rara", 22], ["epica", 14], ["legendaria", 4]];
  /** Partida en curso (distingue su autoguardado del de otra) y lo que no se entendió al cargarla (se sigue guardando). */
  let gameId = newRev(), quarantine: Quarantined[] = [];
  /** Modos con armas prestadas (ruleta, reto diario): se guardan las de verdad, no las prestadas. */
  const loan = (): Loan | null => roulette.active ? { equip: roulette.saved, active: roulette.savedActive, uids: roulette.uids }
    : dailyRun.active ? { equip: dailyRun.saved, active: dailyRun.savedActive, uids: new Set([dailyRun.uid]) } : null;
  function collect(name = ""): SaveData {
    if (inv.grenade && pouch.g === inv.grenade) inv.grenade.loaded = pouch.charges; // (el contador vivo viaja en la spec, que el save serializa entera; sin sincro aún — partida recién cargada — se conserva el guardado)
    if (inv.gadget && gpouch.g === (inv.gadget as unknown)) inv.gadget.loaded = gpouch.charges; // (mismo espejo para el equipo: sin sincro aún se conserva el guardado)
    const { weapons, active } = torreInv ? savedWeapons({ equip: torreInv.equip, pack: torreInv.pack, storage: inv.storage, active: torreInv.active } as unknown as typeof inv, null) : savedWeapons(inv, loan()); // (en el Descenso se guardan tus armas, no las del pozo)
    return { version: SAVE_VERSION, savedAt: "", name, playSeconds: Math.round(playSeconds), credits: inv.credits, data: inv.data, weapons, active, game: gameId, ...(quarantine.length ? { quarantine } : {}), bank: inv.bank, loadouts: inv.loadouts, shop: shopState, progreso: progreso.p,
      watchOwned: inv.watchOwned, settings: { ...settings }, lang: getLang(), pixelLevel: pixelLevel(), contracts, challenges, retos, achievements: achs, grenades: inv.grenades, grenadeActive: inv.grenadeActive, gadgets: inv.gadgets, gadgetActive: inv.gadgetActive, furniture: inv.furniture, placed: inv.placed, superId: inv.superId, progress: inv.progress, supersOwned: inv.supersOwned, raidsDone: inv.raidsDone, reticles: inv.reticles, armors: inv.armors, worn: inv.worn, watch: inv.watch, misc: inv.misc, miscOwned: inv.miscOwned, campaign: camp, records: inv.records, ocio: inv.ocio };
  }
  /** Pone en juego una partida ya validada. Devuelve cuántas armas no se han podido montar (quedan apartadas, no se borran). */
  function apply(d: SaveData): number {
    loanCancel(); torreInv = null; torre.para(); torre.run = null; // (las armas de la partida anterior no vuelven a la nueva)
    if (raid.active) returnHub(false);
    inv.clear(); pickups.list.slice().forEach((p) => pickups.remove(p)); waves.stop(); arena.dropEvent(); nades.clear(); energia.clear(); magneto.clear(); // (la partida cargada empieza sin granadas de la anterior)
    // Rareza con los datos actuales y estadísticas recalculadas desde las piezas (no se guardan mallas). Lo que no cabe en
    // su sitio va al primer hueco, y sin hueco al final del almacén (82b: la legendaria de jefe tampoco se pierde).
    const bad = placeWeapons(inv, d.weapons, (spec) => { spec.rarity = RARITIES.find((r) => r.id === spec.rarity.id) ?? spec.rarity; gen.refresh(spec); }) as (SaveData["weapons"][number] & { seen?: boolean })[];
    gameId = d.game ?? newRev(); quarantine = [...(d.quarantine ?? []), ...bad.map((w) => ({ kind: "weapon" as const, raw: { ...w, seen: true } }))];
    inv.bank = d.bank; setAccUid(Math.max(0, ...d.bank.map((a) => a.uid)) + 1);
    inv.loadouts = d.loadouts ?? [];
    inv.credits = d.credits; inv.data = d.data ?? 0; inv.active = inv.equip[d.active] ? d.active : Math.max(0, inv.equip.findIndex(Boolean));
    shopState = d.shop; playSeconds = d.playSeconds; contracts = refreshContracts(d.contracts, new Date()); challenges = refreshChallenges(d.challenges, new Date()); retos = refrescaRetos(d.retos, new Date());
    inv.watch = d.watch ?? null; inv.watchOwned = fixWatchOwned(d.watchOwned, inv.watch); inv.miscOwned = d.miscOwned ?? []; inv.misc = d.misc ?? [null, null, null]; inv.armors = (d.armors ?? []).map(ensureShieldMax); inv.worn = { head: null, torso: null, legs: null, ...(d.worn ?? {}) }; setArmorUid(Math.max(0, ...inv.armors.map((a) => a.uid)) + 1); // 16-12: guardados viejos sin shieldMax se recalculan al cargar (worn van por uid)
    inv.grenades = d.grenades ?? []; inv.grenadeActive = inv.grenades[d.grenadeActive ?? -1] ? d.grenadeActive! : -1; setGrenadeUid(Math.max(0, ...inv.grenades.map((g) => g.uid)) + 1); pouch.equip(null);
    inv.ocio = leeOcio(d.ocio); inv.furniture = conArmero((d.furniture ?? []).map((x) => (x === "pet" ? "roomba" : x)), d.ocio); inv.placed = d.placed ?? []; hallProps.apply(new Set(inv.furniture), inv.placed);
    inv.gadgets = d.gadgets ?? []; inv.gadgetActive = inv.gadgets[d.gadgetActive ?? -1] ? d.gadgetActive! : inv.gadgets.length ? 0 : -1; setGadgetUid(Math.max(0, ...inv.gadgets.map((g) => g.uid)) + 1); gpouch.equip(null); // (03/12: sin regalo; se empieza sin equipamiento; el pouch se re-sincroniza con `loaded` como la granada)
    if (d.superId === "chrono") d.superId = "timestop";
    inv.superId = (SUPER_IDS as string[]).includes(d.superId ?? "") ? (d.superId as SuperId) : "shockwave"; meter.charge = 0;
    // Súperes: las partidas de antes de los módulos conservan el que tenían elegido; las fichas retroactivas no quitan nada
    inv.supersOwned = (d.supersOwned ?? (d.superId ? [d.superId] : [])).map((x) => (x === "chrono" ? "timestop" : x)).filter((x): x is SuperId => (SUPER_IDS as string[]).includes(x)); inv.raidsDone = d.raidsDone ?? 0; inv.reticles = migrateReticles(d.reticles); camp = migrateCampaign(d.campaign);
    inv.records = { survival: d.records?.survival ?? 0, defense: d.records?.defense ?? 0, shaft: d.records?.shaft ?? 0, gallery: d.records?.gallery ?? 0, ...(d.records?.torre ? { torre: d.records.torre } : {}) };
    pushHallSummary(); // hall que reacciona: panel con jefes y récords recién cargados
    inv.progress = migrateProgress(d.progress, inv.all.map((it) => it.spec.level), new Set(inv.supersOwned.filter((x) => x !== "spirit")).size); checkSpiritUnlock(false); applyPerks();
    progreso.p = migraProgreso(d.progreso, d, { nivel: inv.progress.level, camp }); hallBloqueo?.sincroniza(); contracts = refreshContracts(d.contracts, new Date(), limites());
    replaceSettings(d.settings as Partial<Settings>); if (d.lang === "es" || d.lang === "en") setLang(d.lang as Lang); setPixelLevel(d.pixelLevel);
    inGame = true; php.reset(); inv.changed();
    achs = ach.parseAch(d.achievements); if (!d.achievements) ach.seedFromWeapons(achs, inv.all.map((it) => it.spec));
    if (achCheck(true)) setTimeout(() => { const p = ach.pending(achs); if (p.n) toast(t("ach.waiting", { n: p.n })); }, 1500);
    return bad.filter((w) => !w.seen).length; // (solo las nuevas: el aviso no se repite en cada carga)
  }
  let latestSave: SlotId | null = null;
  async function refreshLatest() {
    const list = await saves.list();
    const ok = list.filter((x) => !x.empty && !x.error).sort((a, b) => (b.savedAt ?? "").localeCompare(a.savedAt ?? ""));
    latestSave = (ok[0]?.slot as SlotId | undefined) ?? null;
    // El autoguardado ilegible o de otra versión se dice: si no, «Continuar» abriría una ranura más vieja sin explicación
    const auto = list.find((x) => x.slot === AUTO)?.error;
    if (!inGame && !saveWarn && (auto === "corrupt" || auto === "invalid" || auto === "newer")) saveWarn = auto === "newer" ? "newer" : "lost";
    if (start.isOpen) start.render();
  }
  async function saveSlot(slot: SlotId) {
    if (!inGame) return;
    const prev = await saves.load(slot);
    let name = prev.ok ? prev.data.name : "";
    if (!prev.ok && slot !== AUTO) {
      const v = await dialog.ask(t("dlg.saveTitle"), t("save.defaultName", { n: SLOTS.indexOf(slot as never) + 1 }), t("save.defaultName", { n: SLOTS.indexOf(slot as never) + 1 }), t("dlg.saveHint"));
      if (v === null) return; name = v.trim() || t("save.defaultName", { n: SLOTS.indexOf(slot as never) + 1 });
    }
    try { await saves.save(slot, collect(name)); toast(t("save.saved")); } catch (e) { saveFailed(e, false); toast(t(`save.warn.${storeFail(e).kind}`), 5); }
    await refreshLatest();
  }
  let applying = false;
  async function loadSlot(slot: SlotId | CopyId) {
    const r = await saves.load(slot);
    if (!r.ok) {
      toast(t(`save.err.${r.error}`), 5);
      // Si falla, se ofrece el autoguardado (sin tocar las demás ranuras)
      if (slot !== AUTO && (await saves.load(AUTO)).ok) openStart("saves");
      return;
    }
    // Si algo revienta a mitad de carga se vuelve a la partida que había: media partida nunca llega al autoguardado
    const back = inGame ? structuredClone(collect()) : null; let bad = 0; applying = true;
    try { bad = apply(r.data); void saves.begin(slot, r).catch(saveFailed); } catch (e) {
      console.error(e); if (back) apply(back); else { inGame = false; inv.clear(); inv.changed(); }
      toast(t("save.err.invalid"), 5); return;
    } finally { applying = false; }
    const lost = r.dropped + bad;
    saveWarn = r.recovered === "backup" ? "recovered" : r.recovered === "partial" ? "partial" : null; showSaveAlert();
    if (!saveWarn) toast(lost ? t("save.dropped", { n: lost }) : t("save.loaded"), lost ? 6 : 2.2);
    resume(); if (slot !== AUTO) autosave(); // (una copia recién cargada pasa ya al autoguardado: no depende de que la copia siga ahí)
  }
  let autosaveT = 0, saveDotT = 0;
  // Autoguardado también al salir de la pestaña o cerrar la ventana (sin perder lo último)
  addEventListener("visibilitychange", () => { if (document.hidden) autosave(); });
  addEventListener("pagehide", () => autosave());
  // Otra pestaña acaba de guardar en el autoguardado: se avisa al momento y lo de esta se deja aparte (sin pisarla)
  addEventListener("storage", (e) => { if (inGame && saveWarn !== "conflict" && e.key?.endsWith(`.${AUTO}`) && saves.foreign(e.newValue)) autosave(); });
  // Sin poder guardar, cerrar la pestaña pide confirmación (en escritorio no: Electron se quedaría sin cerrar y sin preguntar)
  addEventListener("beforeunload", (e) => { if (inGame && saveFailing() && !(window as unknown as { ppApp?: unknown }).ppApp) e.preventDefault(); });
  function autosave() {
    if (!inGame || applying) return;
    autosaveT = 0;
    saves.save(AUTO, collect(t("save.auto"))).then(() => { saveDotT = 1.4; latestSave = AUTO; if (saveFailing()) { saveWarn = null; showSaveAlert(); toast(t("save.back"), 4); if (start.isOpen) start.render(); } }, saveFailed);
  }

  // ---------- Avisos del guardado: fallo al escribir, otra pestaña, partida recuperada ----------
  type SaveWarn = StoreFail | "recovered" | "partial" | "newer" | "lost";
  let saveWarn: SaveWarn | null = saves.usable() ? null : "blocked", alertT = 0;
  const FAILS: (SaveWarn | null)[] = ["full", "blocked", "conflict", "error"];
  const saveFailing = () => FAILS.includes(saveWarn);
  function saveFailed(e: unknown, menu = true) {
    const k = storeFail(e).kind; if (k === "error") console.warn("guardado", e);
    saveDotT = 0; // (que no diga «Guardando» a la vez)
    if (saveWarn === k) { if (menu && start.isOpen) toast(t(`save.warn.${k}`), 3); return; }
    saveWarn = k; showSaveAlert(); if (menu && start.isOpen) start.render();
  }
  /** Rótulo en juego: entero unos segundos; si el guardado sigue fallando, se queda en una línea hasta que se arregle. */
  function showSaveAlert() { const el = $("savealert"); alertT = saveWarn ? 9 : 0; el.hidden = !saveWarn; el.classList.remove("small"); if (saveWarn) el.innerHTML = `<b>${t(`save.warn.${saveWarn}`)}</b><span>${t(`save.warn.${saveWarn}.d`)}</span>`; }
  function saveAlertTick(dt: number) { if (alertT <= 0 || (alertT -= dt) > 0) return; const el = $("savealert"); if (saveFailing()) el.classList.add("small"); else el.hidden = true; }
  onLang(() => { if (saveWarn && !$("savealert").hidden) showSaveAlert(); });
  function saveWarnInfo() {
    if (!saveWarn) return null;
    const acts = saveWarn === "conflict" ? ["take", "other"] : saveWarn === "newer" || saveWarn === "lost" ? ["ok"] : saveFailing() ? [...(inGame || inv.all.length ? ["export"] : []), ...(inGame ? ["retry"] : [])] : ["ok"];
    return { bad: saveWarn !== "recovered", title: t(`save.warn.${saveWarn}`), text: t(`save.warn.${saveWarn}.d`), actions: acts.map((id): [string, string] => [id, t(`save.act.${id}`)]) };
  }
  async function saveWarnAct(a: string) {
    if (a === "export") { download(JSON.stringify(collect(t("save.auto")), null, 1), "actual"); return; }
    if (a === "retry") { autosave(); return; } // (si sale bien, el propio guardado quita el aviso)
    if (a === "other") { await loadSlot(AUTO); return; }
    if (a === "take") { try { await saves.takeOver(collect(t("save.auto"))); saveWarn = null; showSaveAlert(); latestSave = AUTO; toast(t("save.taken"), 4); } catch (e) { saveFailed(e); } }
    if (a === "ok") { saveWarn = null; showSaveAlert(); }
    start.render(); if (start.isOpen) void start.refreshSlots();
  }
  function download(txt: string, tag: string) {
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([txt], { type: "application/json" }));
    a.download = `proving-grounds-${tag}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast(t("save.exported"));
  }
  async function exportSlot(slot: SlotId | CopyId) { const txt = await saves.exportSlot(slot); if (txt) download(txt, slot); }
  function importSlot(slot: SlotId) {
    return new Promise<void>((done) => {
      const f = document.createElement("input"); f.type = "file"; f.accept = ".json,application/json";
      f.onchange = async () => {
        const file = f.files?.[0]; if (!file) return done();
        try { const r = await saves.importSlot(slot, await file.text()); toast(r.ok ? t("save.imported") : t(`save.err.${r.error}`), r.ok ? 2.2 : 5); }
        catch (e) { saveFailed(e, false); toast(t(`save.warn.${storeFail(e).kind}`), 5); }
        await refreshLatest(); done();
      };
      f.click();
    });
  }
  function quit() {
    const app = (window as unknown as { ppApp?: { quit(): void } }).ppApp;
    if (inGame) { autosave(); inGame = false; waves.stop(); arena.dropEvent(); openStart(); return; }
    app?.quit();
  }

  // ---------- Créditos y máquina expendedora ----------
  // Muñecos de práctica: créditos por daño, con tope por minuto de juego (ventana deslizante)
  const practice = { acc: 0, window: [] as [number, number][] };
  function practiceEarn(dealt: number) {
    const P = SHOP.practice; practice.acc += dealt * P.perDamage;
    const whole = Math.floor(practice.acc); if (whole < 1) return;
    practice.acc -= whole;
    practice.window = practice.window.filter(([t]) => playSeconds - t < 60);
    const room = P.capPerMinute - practice.window.reduce((a, [, n]) => a + n, 0);
    const n = Math.min(whole, Math.max(0, room)); if (!n) return;
    practice.window.push([playSeconds, n]); earn(n);
  }
  /** Modo de tensión activo. La campaña también usa `raid`, pero NO es zona de tensión (encargo 82). */
  function tensionModeNow(): string { return TENSION_ACTIVA && raid.active && (!raid.campaign || !!edif || !!asal) && !hack.active && !dmode.active && !torre.active ? "raid" : ""; }
  // +50 % de créditos al ganarlos dentro de una zona de tensión (bajas, oleadas y botín de incursión).
  // `mode` fija la zona a mano: el pago del hack y de Defensa NUNCA lleva bonificación, ni aunque sus flags ya se
  // hayan apagado al cobrar (encargo 82b).
  function earn(n: number, mode?: string) { if (!n) return; const c = tensionCredits(n, mode ?? tensionModeNow()); inv.credits += c; ach.add(achs, "credits", c); creditsHud(); }
  // La cifra del HUD es inv.credits exacto (sin formatear ni aproximar). El aviso de ganancia es un
  // refuerzo CSS de un ciclo; se re-dispara como mucho una vez por segundo, como el destello de vida.
  let crHud = -1, crGainT = 0;
  function creditsHud() {
    const box = $("crhud"), num = $("crnum");
    if (inv.credits !== crHud) {
      if (crHud >= 0 && inv.credits > crHud && performance.now() - crGainT > 900) {
        crGainT = performance.now(); box.classList.remove("gain"); void box.offsetWidth; box.classList.add("gain");
      }
      crHud = inv.credits; num.textContent = String(crHud);
    }
    const risk = $("tensionrisk"), n = tensionRisk(inv);
    risk.hidden = !isTensionMode(tensionModeNow()) || n <= 0;
    risk.textContent = risk.hidden ? "" : t("tension.hudRisk", { n });
  }
  // ---------- Nivel y habilidades ----------
  const sk = new SkillFx();
  let curPerks = skillPerks(inv.progress), windUsed = false, xpShown = "", xpShowT = 0, armorT = armorTotals([]), speedBase = 1, shaftBuff: ProxyBuff | null = null;
  /** Efectos de armadura en juego (22b): temporizadores y decisiones en armorfx.ts. */
  const afx = new ArmorFx(), avis = new ArmorVis(scene); const ramCd = new WeakMap<Dummy, number>();
  const pshield = new PlayerShield(); // escudo unificado de las piezas puestas (espec 16-12)
  /** Efectos ya vistos en esta partida: su nombre sale en un aviso solo la primera vez (22b). */
  const afxSeen = new Set<string>();
  afx.onFire = (id) => { armorCue(id); if (afxSeen.has(id)) return; afxSeen.add(id); toast(`◆ ${t(`ar.fx.${id}`)}`); };
  /** Aplica el árbol y el nivel: arma, vida, regeneración, súper, granadas y velocidad. */
  /** Partida del modo Hack en curso. */
  const hack = { active: false, seed: 0, depth: 0, data: 0, node: null as HackNode | null, extractable: false, path: [] as HackNode["kind"][], buffs: { damage: 0, rate: 0, health: 0, speed: 0, crit: 0 } as Record<HackBuff, number> };
  /** Defensa del núcleo en curso. */
  const dmode = { active: false, wave: 0, credits: 0, phase: "build" as "build" | "wave", t: 0, queue: [] as string[], spawnT: 0, rnd: Math.random };
  let injectT = 0, injectK = 0, injectV = false, chronoT = 0, chronoK = 1;
  function applyPerks() {
    const p = curPerks = skillPerks(inv.progress); CARD.playerLevel = inv.progress.level;
    gun.perks.rate = p.rate; gun.perks.critMult = p.critMult; gun.perks.ammoSave = p.ammoSave; gun.perks.dmg = p.dmg;
    php.setMax(PlayerHealth.BASE * playerHealthMult(inv.progress.level) * p.health); php.regenMult = p.regen; php.delayMult = p.regenDelay;
    meter.gain = p.superGain; sfx.power = p.superPower; sfx.span = p.superSpan; player.speedMult = p.speed;
    // Armadura puesta: reducción de daño (en hurtPlayer) y sus ventajas sobre lo anterior
    const A = armorT = armorTotals(inv.wornList), q = A.perk;
    php.setMax(php.max * (1 + q.health)); php.regenMult *= 1 + q.regen; php.delayMult *= Math.max(0.3, 1 - q.regenDelay);
    player.speedMult *= Math.max(0.7, 1 + q.speed - A.slow); meter.gain *= 1 + q.superGain; gun.perks.critMult *= 1 + q.critDmg; gun.perks.reload = q.reload;
    gun.perks.reload += p.reload; gun.perks.melee = p.melee; gun.perks.meleePush = p.meleePush; gun.perks.meleeCd = p.meleeCd; sk.set(p.fx);
    Object.assign(player.skill, { sprint: p.sprint, slide: p.slide, jump: p.jump, air: p.air, hover: sk.has("r_hover") ? 1 - skillNum("r_hover", "g") / 100 : 1, double: sk.has("r_double"), wall: sk.has("r_wall"), slam: sk.has("r_slam") });
    armorNade = 1 + q.nadeRecharge;
    afx.set(A); player.airJumpsMax = (afx.canAirJump ? 1 : 0) + (sk.has("r_double") ? 1 : 0);
    pshield.configure(A.shieldCap, A.shieldDelay, A.shieldRate); // escudo 16-12: tope y regen según piezas puestas
    // Modo Hack: mejoras temporales de la partida
    if (injectT > 0) { gun.perks.rate *= 1 + injectK; player.speedMult *= 1 + injectK * 0.6; if (injectV) { php.regenMult *= INJECT.regen; php.delayMult *= 0.3; } } // (inyector: además cura, INJECT)
    if (hack.active) { const b = hack.buffs; gun.perks.dmg *= 1 + b.damage; gun.perks.rate *= 1 + b.rate; gun.perks.critMult *= 1 + b.crit; php.setMax(php.max * (1 + b.health)); player.speedMult *= 1 + b.speed; }
    // SHAFT//: ventaja comprada al proxy (el daño se aplica cada fotograma, junto a overPenalty)
    if (shaftBuff === "regen") php.regenMult *= SHAFT_EV.proxyRegen; else if (shaftBuff === "speed") player.speedMult *= 1 + SHAFT_EV.proxySpeed;
    gun.perks.mag = 1; gun.perks.pierce = 0;
    if (torre.active) { const M = torre.mods; gun.perks.rate *= M.cadencia; gun.perks.mag = M.cargador; gun.perks.pierce = M.perfora; player.speedMult *= M.velocidad; php.setMax(php.max * M.vidaMax * torre.vidaTrato); }
    speedBase = player.speedMult; xpShown = "";
  }
  /** Progreso de las tres condiciones secretas de Spirit Nova (campaña Hack completa y récords de oleada). */
  function spiritProgressNow(): SpiritProgress {
    return { campaign: campaignDone(camp), defense: inv.records.defense, survival: inv.records.survival };
  }
  /** Desbloquea Spirit Nova sola al cumplir las tres condiciones (si ya estaba, no hace nada). */
  function checkSpiritUnlock(announce = true): boolean {
    if (inv.supersOwned.includes("spirit") || !spiritUnlocked(spiritProgressNow())) return false;
    const had = inv.supersOwned.includes(inv.superId);
    inv.supersOwned.push("spirit"); if (!had) inv.superId = "spirit";
    if (announce) { lootChime(4); toast(t("sp.spiritUnlocked")); autosave(); hallBot.event("newSuper"); }
    return true;
  }
  /** Ficha de súper: desbloquea una al azar de las bloqueadas del sorteo (sin repetir; Spirit Nova queda fuera). */
  function useSuperToken() {
    const p = inv.progress;
    if ((p.superTokens ?? 0) <= 0) { toast(t("sp.tokenNone")); return; }
    const id = rollSuperToken(inv.supersOwned, Math.random());
    p.superTokens = Math.max(0, (p.superTokens ?? 0) - 1);
    if (!id) { earn(400); toast(t("sp.tokenDup", { c: 400 })); autosave(); inv.changed(); return; }
    const had = inv.supersOwned.includes(inv.superId);
    inv.supersOwned.push(id); if (!had) inv.superId = id;
    lootChime(4); toast(t("sp.tokenGot", { n: t(`sp.${id}`) })); autosave(); hallBot.event("newSuper"); inv.changed();
  }
  function gainXp(n: number) {
    const tokensBefore = inv.progress.superTokens ?? 0;
    const up = addXp(inv.progress, n * curPerks.fortune); xpShowT = 4; // (la barra se ve unos segundos al ganar experiencia)
    if (up) {
      applyPerks(); php.value = php.max; lootChime(3);
      toast(t("pg.levelUp", { l: inv.progress.level, p: up })); hallBot.event("levelUp"); music.sting("levelUp");
      const newTokens = (inv.progress.superTokens ?? 0) - tokensBefore;
      if (newTokens > 0) setTimeout(() => toast(t("sp.tokenEarned", { n: newTokens })), 900);
      if (invScreen.isOpen) invScreen.render();
    }
  }
  function xpHud(dt = 0) {
    const el = $("xphud"); el.hidden = state !== "play"; if (el.hidden) return;
    xpShowT = Math.max(0, xpShowT - dt); el.classList.toggle("showbar", xpShowT > 0);
    const p = inv.progress, need = xpToNext(p.level), key = `${p.level}:${p.xp}:${p.superTokens ?? 0}:${getLang()}`;
    if (key === xpShown) return; xpShown = key;
    const max = p.level >= MAX_LEVEL, tokens = p.superTokens ?? 0;
    el.innerHTML = `<b>${t("pg.lv")} ${p.level}</b><span class="bar"><i style="width:${max ? 100 : Math.round((p.xp / need) * 100)}%"></i></span><small>${max ? t("pg.max") : `${p.xp} / ${need} XP`}${tokens ? ` · ${t("sp.tokensShort", { n: tokens })}` : ""}</small>`;
  }
  let machineT = -1;
  const recentDrops: WeaponSpec[] = [];
  /** Arma al azar de cualquier fuente: el tipo lo decide la progresión (progreso.ts); `fijo`, un estreno de la campaña. */
  function rollWeapon(rarity: RarityId, fijo?: TipoArma | null) {
    const { type, clase } = progreso.sortea(Math.random, fijo ? { fijo } : {});
    const spec = gen.generateDistinct(Math.floor(Math.random() * 1e9), type as "pistol", recentDrops, rarity, clase);
    spec.level = rollWeaponLevel(inv.progress.level, Math.random()); gen.refresh(spec); // (al nivel del jugador)
    recentDrops.push(spec); if (recentDrops.length > 6) recentDrops.shift();
    return spec;
  }
  /** Compra: el arma va a la mochila; si no cabe, la máquina la compila en su bandeja (efecto de escaneo). */
  function deliverPurchase(rarity: RarityId): { spec: WeaponSpec; where: "pack" | "equip" | "tray" } { return deliverSpec(rollWeapon(rarity)); }
  /** Entrega un arma de la tienda: a la mochila; si no cabe, la máquina la compila en su bandeja. */
  function deliverSpec(spec: WeaponSpec): { spec: WeaponSpec; where: "pack" | "equip" | "tray" } {
    gen.refresh(spec);
    const it = makeItem(spec);
    machineT = 0; world.chestGlow.color.set(spec.rarity.color);
    if (inv.add(it)) return { spec, where: inv.find(it.uid)!.area as "pack" | "equip" };
    const pos = world.interactables.find((i) => i.id === "chest")!.position;
    const toward = player.pos.clone().sub(pos).setY(0).normalize();
    pickups.spawn(it, pos.clone().add(new THREE.Vector3(0, 0.9, 0)).addScaledVector(toward, 0.3), toward.multiplyScalar(2.2).setY(4.2), { compile: true });
    return { spec, where: "tray" };
  }

  /** Suelta un arma delante del jugador (lo del suelo es temporal: no se guarda). */
  function dropItem(it: Item) {
    const fwd = new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
    pickups.spawn(it, player.pos.clone().add(new THREE.Vector3(0, 1.2, 0)).addScaledVector(fwd, 0.6), fwd.multiplyScalar(2.5).setY(1.5));
    toast(t("ui.dropped", { n: displayName(it.spec) }));
  }
  // ---------- Equipar desde el suelo (mantener usar): el objeto vuela a la mano y sustituye al que llevas ----------
  const PICK_HOLD = 0.45;
  let pickT = -1, pickDone = false;
  const flyers: { obj: THREE.Object3D; from: THREE.Vector3; t: number; done: () => void }[] = [];
  function flyToHand(obj: THREE.Object3D, done: () => void) { flyers.push({ obj, from: obj.position.clone(), t: 0, done }); }
  function updateFlyers(dt: number) {
    for (const fl of [...flyers]) {
      fl.t += dt / 0.28; const k = Math.min(1, fl.t), e = k * k * (3 - 2 * k);
      const hand = camera.getWorldPosition(new THREE.Vector3()).add(camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(0.45)).add(new THREE.Vector3(0, -0.25, 0));
      fl.obj.position.lerpVectors(fl.from, hand, e); fl.obj.position.y += Math.sin(k * Math.PI) * 0.35; fl.obj.rotation.y += dt * 14; fl.obj.scale.setScalar(1 - 0.6 * e);
      if (k >= 1) { flyers.splice(flyers.indexOf(fl), 1); scene.remove(fl.obj); fl.done(); }
    }
  }
  function injectSfx() {
    try {
      materia(audio(), cueOut(), "inyecta", 0.6); // (émbolo y siseo corto)
    } catch { /* sin audio: el gesto y el efecto siguen */ }
  }
  let stimFxEl: HTMLElement | null = null;
  function stimFlash(kind = "inject") {
    if (!stimFxEl) { stimFxEl = document.createElement("div"); stimFxEl.id = "stimfx"; document.body.appendChild(stimFxEl); }
    stimFxEl.classList.toggle("crono", kind === "chrono"); if (settings.screenShake) shake = Math.max(shake, 0.12);
    stimFxEl.classList.remove("on"); void stimFxEl.offsetWidth; stimFxEl.classList.add("on");
    setTimeout(() => stimFxEl?.classList.remove("on"), 1200);
  }
  function equipFromGround(ground: Pickup | null, gnade: (typeof nadeDrops)[number] | null, garmor: (typeof armorDrops)[number] | null, ggad: (typeof gadgetDrops)[number] | null) {
    { const l = soundManifest?.efectos.recoger_arma; if (l?.length) playSample(sample(l[0]), 0.55, 1.15); }
    gun.gadgetGesture("soft"); // (la mano libre baja a por la pieza mientras el objeto vuela hacia la mano)
    // El inventario se actualiza al DESPEGAR (el vuelo de 0,28 s es solo visual): así el autosave de la recogida y un
    // pagehide/cierre durante el vuelo ya guardan la pieza, y el callback del flyer solo retira la malla del mundo.
    if (ground) {
      // (fuera de la lista para que no se pueda volver a apuntar; al llegar a la mano se libera como siempre)
      const it = ground.item, root = ground.root; pickups.list.splice(pickups.list.indexOf(ground), 1); ground.mark.group.visible = false; // (la marca no viaja)
      const slot = inv.active, old = inv.equip[slot];
      if (old) { const free = inv.pack.indexOf(null); inv.set({ area: "equip", index: slot }, null); if (free >= 0) inv.set({ area: "pack", index: free }, old); else dropItem(old); }
      inv.set({ area: "equip", index: slot }, it); inv.changed();
      toast(`${displayName(it.spec)} · ${t("ui.equippedTo")}`); autosave();
      flyToHand(root, () => { pickups.list.push(ground); pickups.remove(ground); });
    } else if (gnade) {
      if (!canCarryGrenade(inv.grenades.length)) { toast(t("gr.full")); return; }
      nadeDrops.splice(nadeDrops.indexOf(gnade), 1); gnade.gi.unmark();
      inv.grenades.push(gnade.g); inv.grenadeActive = inv.grenades.length - 1; toast(t("ui.equippedNade", { n: t(`gr.${gnade.g.kind}`) })); autosave();
      flyToHand(gnade.mesh, () => { gnade.gi.release(); });
    } else if (garmor) {
      if (inv.armors.length >= 12) { toast(t("ar.full")); return; }
      armorDrops.splice(armorDrops.indexOf(garmor), 1); garmor.gi.unmark();
      inv.armors.push(garmor.a); inv.worn[garmor.a.slot] = garmor.a.uid; applyPerks(); if (garmor.a.slot === "head") gun.helmetEquip(); toast(t("ui.equippedNade", { n: t(`ar.name.${garmor.a.slot}.${garmor.a.variant}`) })); autosave();
      flyToHand(garmor.mesh, () => { garmor.gi.release(); });
    } else if (ggad) {
      if (inv.gadgets.length >= 8) { toast(t("gd.full")); return; }
      gadgetDrops.splice(gadgetDrops.indexOf(ggad), 1); ggad.gi.unmark();
      inv.gadgets.push(ggad.g); inv.gadgetActive = inv.gadgets.length - 1; toast(t("ui.equippedNade", { n: t(`gd.${ggad.g.kind}`) })); autosave();
      flyToHand(ggad.mesh, () => { ggad.gi.release(); });
    }
  }
  /** Recoge el arma del suelo a la que apunta el jugador. */
  function pickUp(p: Pickup) {
    if (!inv.add(p.item)) { toast(t("ui.packFull")); return; }
    gun.gadgetGesture("soft");
    { const l = soundManifest?.efectos.recoger_arma; if (l?.length) playSample(sample(l[0]), 0.5); }
    pickups.remove(p);
    const where = inv.find(p.item.uid);
    toast(`${displayName(p.item.spec)} · ${where?.area === "equip" ? t("ui.equippedTo") : t("ui.storedIn")}`);
    autosave(); // (también bandeja del cofre y pozo: el arma ya está en el inventario y el suelo no se guarda)
  }

  // ---------- HUD ----------
  function renderSlots() {
    $("slots").innerHTML = inv.equip.map((it, i) => `<span class="${i === inv.active ? "on" : ""}${it ? ` r-${it.spec.rarity.id}` : ""}" style="--c:${it?.spec.rarity.color ?? "#555"}"><kbd>${i + 1}</kbd>${it ? esc(displayName(it.spec)) : t("ui.empty")}</span>`).join("");
    creditsHud();
  }
  const ch = $("crosshair"), hm = $("hitmark");
  // Icono esquemático del arma (silueta blanca de 96×32) para el HUD de munición
  const WEAPON_ICONS: Record<string, string> = {
    rifle: '<path d="M2 12h18l2-3h28v3h38v4h-24v-2h-6l-2 10h-6l2-10h-10l-3 6h-6l2-6h-13l-8 6h-8z"/>',
    bullpup: '<path d="M2 11h28l3-2h30v3h33v4h-30v-2h-8l-2 10h-6l2-10h-12l-3 7h-7l2-7h-10l-8 5h-12z"/>',
    smg: '<path d="M4 12h22l2-2h26v3h22v4h-18v-2h-10v9h-8v-9h-18l-8 7h-8z"/>',
    shotgun: '<path d="M2 12h20l2-2h22v2h50v3h-44v2h-8l-4 5h-6l2-5h-12l-8 4h-10z"/><path d="M38 18h18v4h-18z"/>',
    sniper: '<path d="M2 14h18l4-3h16v2h10v-2h22v4h22v3h-32v-2h-8l-4 4-6 6h-6l2-8h-10l-8 2h-20z"/><path d="M40 9h30v4h-30z"/>',
    pistol: '<path d="M10 9h76v6h-38l-4 13h-18l5-11h-21z"/>',
    revolver: '<path d="M12 10h58v3h12v3h-12v2h-4l-6 10h-12l-6-2 4-8h-34z"/><circle cx="52" cy="18" r="5"/>',
    lmg: '<path d="M2 12h16l2-3h30v3h40v4h-22v-2h-8l2 11h-12l2-11h-8l-3 6h-6l2-6h-12l-8 5h-10z"/><path d="M34 17h14v10h-14z"/>',
    launcher: '<path d="M2 9h64v2h28v7h-28v2h-64z"/><path d="M26 20h8v8h-8z"/>',
    flamethrower: '<path d="M4 12h16v-4h12v4h14v6h-10l-8 4h-8l4-6h-6v6h-14z"/><path d="M46 12h34v3h10v3h-10v2h-34z"/>',
  };
  function weaponIconSvg(type: string | undefined): string {
    const d = type ? WEAPON_ICONS[type] : "";
    return d ? `<svg viewBox="0 0 96 32" aria-hidden="true"><g fill="currentColor">${d}</g></svg>` : "";
  }
  function hud() {
    const it = gun.item, s = it?.spec;
    $("wname").textContent = s ? displayName(s) : t("ui.fists"); $("wname").style.color = s?.rarity.color ?? ""; $("wname").className = s ? `r-${s.rarity.id}` : "";
    const iconEl = $("wicon"), iconKey = it ? "u" + it.uid : "fists";
    if (iconEl.dataset.t !== iconKey) {
      iconEl.dataset.t = iconKey;
      if (it) {
        // Silueta del tipo mientras carga; luego la misma miniatura que usa el inventario (Thumbnails.get)
        iconEl.innerHTML = weaponIconSvg(s?.type);
        thumbs.get(it).then((url) => { if (iconEl.dataset.t === iconKey) iconEl.innerHTML = `<img class="wthumb" src="${url}" alt="">`; }).catch(() => undefined);
      } else iconEl.innerHTML = "";
    }
    // Nivel del arma: dato real del ítem equipado (WeaponSpec.level, lo tira rollWeaponLevel al generar); sin arma, vacío
    $("wlvl").textContent = s?.level ? `${t("pg.lv")} ${s.level}` : "";
    const ammo = $("ammo");
    // Calor (armas que se sobrecalientan): barra bajo la munición; el Núcleo de Plasma no gasta balas (muestra el calor en %)
    const hg = gun.heatGauge, heatEl = $("heat");
    heatEl.hidden = !hg;
    if (hg) { heatEl.classList.toggle("over", hg.over); heatEl.style.setProperty("--h", (hg.over ? 1 : hg.heat).toFixed(3)); heatEl.dataset.label = t(hg.over ? "ui.overheat" : "ui.heat"); }
    const cur = it ? Math.max(0, Math.round(it.ammo)) : 0, cap = s ? Math.round(gun.magCap) : 0;
    const lowAmmo = !!it && !!s && !hg?.orbs && it.ammo <= Math.ceil(gun.magCap * 0.25);
    // El cargador se pinta como texto continuo: todos sus dígitos comparten color (el aviso por posición del último dígito se quitó).
    pintaHTML(ammo, it && s ? (hg?.orbs ? `${Math.round((hg.over ? 1 : hg.heat) * 100)}<small> %</small>` : gun.reloading ? `<small>${t("ui.reloading")}</small>` : `${cur}<small> / ${cap}</small>`) : "");
    ammo.classList.toggle("low", lowAmmo);
    // 93: munición del lanzador bajo el cañón, en gris pequeño cuando no está activo
    const ubgl = s ? ubglOf(s) : null, ust = ubgl && s ? ubglState(s) : null, uel = $("ubglammo");
    if (ubgl && ust) {
      uel.hidden = false;
      uel.textContent = gun.ubglReloading ? `${t("ui.ubglShort")} ${t("ui.reloading")}` : `${t("ui.ubglShort")} ${ust.loaded} / ${ust.reserve}`;
      uel.classList.toggle("on", gun.ubglOn);
      uel.classList.toggle("reloading", gun.ubglReloading);
    } else { uel.hidden = true; uel.classList.remove("on", "reloading"); }
    // Marca de alza sencilla al apuntar con el lanzador activo
    const mark = $("ubglmark");
    mark.hidden = !(gun.ubglOn && gun.aimT > 0.6 && state === "play");
    pintaHTML($("hint"), t(input.device === "pad" ? "hint.pad" : "hint.kbm"));
    document.body.classList.toggle("pad", input.device === "pad");
    const moving = Math.min(1, Math.hypot(player.vel.x, player.vel.z) / 5);
    const spread = gun.spread(moving);
    const radius = 6 + Math.tan(THREE.MathUtils.degToRad(spread)) / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * innerHeight / 2;
    // Escopeta: círculo algo más pequeño (su dispersión es muy grande y el aro llenaba la pantalla)
    ch.style.setProperty("--r", `${((Math.max(10, radius) + gun.crossKick * 9) * (s && claseDe(s) === "shotgun" ? 0.65 : 1)).toFixed(1)}px`);
    { const k = s?.type ?? "fists"; if (ch.dataset.type !== k) ch.dataset.type = k; }
    // Francotirador: sin punto de mira salvo al apuntar (con su mira o con el zoom del arma)
    const sniperHidden = !!s && claseDe(s) === "sniper" && (gun.aimT < 0.4 || (gun.sight === "scope" && gun.aimT > 0.9)); // (con visor a pantalla completa, el visor ya trae su retícula)
    ch.style.opacity = state !== "play" || sniperHidden ? "0" : player.sprinting ? "0.9" : String(1 - gun.aimT * (gun.sight === "iron" ? 0.35 : 1));
    ch.classList.toggle("sprint", state === "play" && player.sprinting);
    ch.classList.toggle("hit", gun.hitmarker > 0); ch.classList.toggle("crit", gun.critmarker > 0); ch.classList.toggle("kill", gun.killmarker > 0);
    { const k = state !== "play" ? "" : gun.killmarker > 0 ? "kill" : gun.critmarker > 0 ? "crit" : gun.hitmarker > 0 ? "hit" : ""; if (hm.className !== k) hm.className = k; } // (4d: X de impacto, también apuntando)
    document.body.classList.toggle("in-menu", state !== "play");
  }

  // ---------- Módulos de información (83d-B) ----------
  // Lógica en src/weapons/infomodules.ts (pura) y dibujo en ui/modulehud.ts; aquí solo el enganche.
  const modHud = new ModuleHud(); document.body.appendChild(modHud.el);
  const heart = new HeartbeatSensor(), tmark = new TargetMarker(), flank = new FlankAlert();
  // Lo que ve el arma y pasa al mapa: ecos del sensor de latidos (sitio congelado en el último pulso) y el marcado por el marcador
  const heartEcho = new Map<string, { x: number; y: number; z: number }>(); let heartSeen: unknown = null, heartFade = 1, tmarkId: string | null = null;
  const _modV = new THREE.Vector3(), _modV2 = new THREE.Vector3(), _modF = new THREE.Vector3();
  const aimRay = new THREE.Raycaster();
  let lastInfoMod: string | null = null;
  /** Módulo de información montado en el arma (o null). */
  const infoModId = (): string | null => { const id = gun.item?.spec.tweaks?.light?.id; return isInfoModule(id) ? id : null; };
  /** Enemigo bajo la retícula al apuntar: el más centrado en pantalla con línea de visión directa (id o null). */
  let aimSenseT = 0, aimSenseId: string | null = null;
  function aimedEnemy(): string | null {
    if (!gun.item || gun.aimT < 0.35) return null;
    const eye = camera.getWorldPosition(_modV);
    camera.getWorldDirection(_modF);
    aimRay.set(eye, _modF); aimRay.far = 150;
    // (por proyección y no por rayo exacto: el balanceo al apuntar no debe cambiarle de objetivo cada frame)
    const wall = aimRay.intersectObjects(world.shootables, true)[0];
    const wallDist = wall ? wall.distance : 150; // (lo que queda detrás de una pared no se marca)
    let best: Dummy | null = null, bestScore = 1e9;
    const lim = Math.min(innerWidth, innerHeight) * 0.14;
    for (const d of dummies) {
      if (!d.alive) continue;
      const c = d.center, dist = c.distanceTo(eye);
      if (dist > wallDist + 0.5) continue;
      _modV2.copy(c).project(camera);
      if (_modV2.z >= 1) continue;
      const off = Math.hypot((_modV2.x * 0.5 + 0.5) * innerWidth - innerWidth / 2, (-_modV2.y * 0.5 + 0.5) * innerHeight - innerHeight / 2);
      if (off > lim) continue;
      const score = off + dist * 1.2; // (primero el centrado; a igual centrado, el cercano tapa al de detrás)
      if (score < bestScore) { bestScore = score; best = d; }
    }
    return best ? best.id : null;
  }
  /** Posición de mundo proyectada a píxeles de pantalla (null si queda detrás de la cámara). */
  function toScreen(p: THREE.Vector3, cam: THREE.Camera): { x: number; y: number } | null {
    _modV.copy(p).project(cam);
    return _modV.z < 1 ? { x: (_modV.x * 0.5 + 0.5) * innerWidth, y: (-_modV.y * 0.5 + 0.5) * innerHeight } : null;
  }
  function moduleHudTick(dt: number) {
    const mod = infoModId();
    if (mod !== lastInfoMod) { modHud.setModule(mod); heartEcho.clear(); heartSeen = null; tmarkId = null; heart.reset(); tmark.reset(); flank.reset(); lastInfoMod = mod; }
    if (state !== "play" || !mod) { modHud.setVisible(false); return; }
    modHud.setVisible(true);
    const now = performance.now() / 1000;
    if (mod === "mod-heartbeat") {
      camera.getWorldDirection(_modF);
      const targets = dummies.map((d) => ({ id: d.id, x: d.group.position.x, z: d.group.position.z, alive: d.alive }));
      const blips = heart.update(now, dt, player.pos.x, player.pos.z, _modF.x, _modF.z, targets), ph = heart.phase(now);
      if (blips !== heartSeen) { heartSeen = blips; heartEcho.clear(); for (const b of blips) { const d = dummies.find((x) => x.id === b.id); if (d) heartEcho.set(b.id, { x: d.group.position.x, y: d.group.position.y - d.flyY, z: d.group.position.z }); } }
      heartFade = pulseFade(ph);
      gun.drawInfoHeart(blips, ph); // (solo en la pantallita lateral del arma: sin icono duplicado en el HUD de la izquierda)
    } else if (mod === "mod-targetmark") {
      const aimed = aimedEnemy();
      const st = tmark.update(dt, aimed); tmarkId = st.locked ? st.id : null;
      const watched = st.locked ? st.id : aimed; // (el corchete sigue al marcado, o al que se está adquiriendo)
      const d = watched ? dummies.find((x) => x.id === watched && x.alive) : undefined;
      modHud.drawMark(d ? toScreen(d.center, camera) : null, { progress: st.progress, locked: st.locked, k: st.left / MARK_HOLD });
      gun.drawInfoMark(st.progress, st.locked); // (el LED del chip del arma)
    } else if (mod === "mod-ammogauge") {
      const it = gun.item!;
      const anchor = gun.hudAnchor;
      let pos: { x: number; y: number } | null = null;
      if (anchor) {
        vmCam.updateWorldMatrix(true, false);
        const l = vmCam.worldToLocal(_modV.copy(anchor));
        const uv = projectPoint([l.x, l.y, l.z], VM_FOV, camera.aspect);
        pos = uv ? { x: uv[0] * innerWidth, y: uv[1] * innerHeight } : null;
      }
      const mag = gun.magCap;
      const level = ammoLevel(it.ammo, mag);
      modHud.drawAmmo(pos, it.ammo, mag, level);
      gun.drawInfoAmmo(it.ammo, mag, level); // (la pantalla proyectada del arma)
    } else if (mod === "mod-flankalert") {
      modHud.drawFlank(flank.update(dt));
    }
  }
  /** El daño desde fuera del frente ±70° (alerta de flanco) dispara pitido y flecha. */
  function flankCheck(from: THREE.Vector3) {
    camera.getWorldDirection(_modF);
    if (flank.notify(relAngleDeg(player.pos.x, player.pos.z, _modF.x, _modF.z, from.x, from.z))) cueMat("aviso", 0.4);
  }

  // ---------- Pantalla de carga (encargo 78) ----------
  /** Fases que se hacen con la pantalla visible: modelos del destino, shaders de la escena ya montada y un dibujo
   *  fuera de pantalla para subir buffers/texturas sin presentar el mundo todavía. */
  /** Combinaciones de luces y calidad para las que los enemigos ya están compilados. */
  const warmed = new Set<string>();
  /** Compila la escena montada para el destino en el que se dibuja (cadena de efectos o lienzo). */
  const compileScene = () => { const prev = renderer.getRenderTarget(); renderer.setRenderTarget(post.warmTarget()); try { return compilaSegura(renderer, scene, camera); } finally { renderer.setRenderTarget(prev); } };
  const compilaCampo = (o: THREE.Object3D) => { const prev = renderer.getRenderTarget(); renderer.setRenderTarget(post.warmTarget()); try { return renderer.compileAsync(o, camera, scene).catch(() => null); } finally { renderer.setRenderTarget(prev); } };
  function loadingPhases(): LoadStep[] {
    return [
      { label: t("load.phase.assets"), run: async () => {
        try { await preloadEnemyModels(); await preparaDisenos(); } catch { /* si un GLB falla, queda el modelo procedural */ }
      } },
      { label: t("load.phase.shaders"), run: async () => {
        world.duerme(raid.active); // (antes de compilar: sin el vestíbulo hay diez luces menos por píxel)
        // (02/12) un enemigo de cada tipo fuera de la vista: sus materiales (piezas fundidas, visor, robots, plano de
        //  recorte) quedan compilados y el primero que aparezca en combate no da tirón. Una vez por juego de luces.
        const lights: LightLike[] = []; scene.traverseVisible((o) => { if ((o as THREE.Light).isLight) lights.push(o as unknown as LightLike); });
        const key = shaderKey(lights, { fog: scene.fog ? (scene.fog as { isFogExp2?: boolean }).isFogExp2 ? "exp2" : "lineal" : "", target: !!post.warmTarget(), quality: settings.quality, shadows: renderer.shadowMap.enabled });
        const warmFoes = new THREE.Group(), foes: Dummy[] = []; warmFoes.position.set(0, -80, 0);
        if (!warmed.has(key)) {
          warmed.add(key); scene.add(warmFoes); const nobar = document.createElement("div");
          for (const k of Object.keys(KINDS)) { try { const d = new Dummy(KINDS[k], `warm-${k}`, new THREE.Vector3(), nobar, () => {}); foes.push(d); warmFoes.add(d.group); } catch { /* */ } }
        }
        // (tarea 31) Contra el destino en el que de verdad se dibuja: antes se compilaba cada material dos veces, una para
        //  el lienzo y otra para un destino aparte, y solo se usaba una de las dos.
        animeFx(scene).prepara(); await Promise.race([preparaColoso(), new Promise((r) => setTimeout(r, 4000))]); const muestras = muestrarioFx(); muestras.add(muestraBloque(true), muestraBloque(false)); muestras.position.set(0, -80, 0); scene.add(muestras);
        try { await compileScene(); } catch { /* sin compilación en paralelo: se compila al dibujar */ }
        keepPrograms(renderer); scene.remove(warmFoes, muestras); for (const d of foes) { d.bar.remove(); d.dispose(); } // (los sombreadores se quedan; los enemigos de muestra, no)
        try {
          // Un fotograma real diminuto: sube geometría y texturas a la GPU. No se ve: la pantalla de carga tapa el lienzo.
          const prev = renderer.getRenderTarget(), chain = !!post.warmTarget(), rt = chain ? new THREE.WebGLRenderTarget(64, 64, { depthBuffer: true }) : null;
          const wg = gore.warmGroup(); if (wg) scene.add(wg); // (05/12: variantes de corte de los enemigos)
          const vp = renderer.getViewport(new THREE.Vector4());
          renderer.setRenderTarget(rt); if (!rt) renderer.setViewport(0, 0, 64, 64);
          try { renderer.render(scene, camera); keepPrograms(renderer); } finally { wg?.removeFromParent(); renderer.setViewport(vp); renderer.setRenderTarget(prev); rt?.dispose(); }
        } catch { /* sin target fuera de pantalla: el juego sigue funcionando */ }
      } },
    ];
  }
  let loadFailed = false;
  /** Muestra la carga, monta el destino de forma síncrona (la API pública sigue siendo inmediata) y termina las fases.
   *  `after` (opcional) corre cuando la pantalla ya se ha cerrado: para cosas que deben verse con el mundo destapado. */
  function withLoading<T>(destination: Destino, work: () => T, after?: () => void): T {
    loading.start(destination); later.flush(); animeFx(scene).reset(); // (los efectos de la zona anterior no viajan)
    let out: T;
    try { out = work(); }
    catch (e) { void loadFailure(e); return undefined as T; }
    void loading.complete(loadingPhases()).then((ok) => { if (!ok) void loadFailure(); else after?.(); });
    return out;
  }
  /** Si algo falla: el error se lee en la pantalla, se limpia el modo a medias y se vuelve al hall (nunca negro). */
  async function loadFailure(e?: unknown) {
    if (loadFailed) return;
    loadFailed = true;
    if (e !== undefined) loading.fail(e);
    if (e !== undefined) await new Promise((r) => setTimeout(r, 1700));
    loading.close();
    try { muerteJefes.reset(); waves.stop(); arena.dropEvent(); if (torreInv) torreDevuelve(); torre.para(); torre.run = null; applyPerks(); if (raid.active) raid.end(); sfx.reset(); nades.clear(); energia.clear(); magneto.clear(); php.reset(); toHall(); state = "play"; input.unlock(); } catch { /* lo que se pudo limpiar, limpio */ }
    loadFailed = false;
  }

  // ---------- Oleadas de prueba y vida del jugador ----------
  const php = new PlayerHealth();
  const hitfx = new HitFx(); // (daño recibido 15/12: cuñas, viñeta y empujón; capa #hitfx aparte de la barra)
  php.onShieldReset = () => pshield.refill(); // 16-12: vida nueva, escudo lleno hasta su tope
  /** Rachas de bajas (punto 36): las cuentan todas las armas al morir un enemigo. */
  const streak = new StreakTracker();
  const impulse = new ImpulseTracker();
  /** Objetivo secundario de la oleada en curso (solo Supervivencia). */
  const waveObj = new WaveObjective();
  /** Baja para la racha: paga los umbrales y avisa. Se llama desde el onKill común (armas, granadas y súperes). */
  function streakKill(d: Dummy) {
    if (d.respawn || dailyRun.active) return;
    const mode = dmode.active ? "defense" : raid.active ? "raid" : "survival";
    const tier = streak.kill(gameTime, mode); impulse.kill(gameTime);
    if (!tier) return;
    earn(tier.credits);
    toast(t("streak.reached", { n: tier.n, c: tier.credits }));
  }
  /** Prepara el objetivo de la oleada que empieza (Supervivencia). */
  function waveObjStart(wave: number) {
    waveObj.begin(wave, gameTime);
    if (!waveObj.active) return;
    const o = waveObj.kind === "head" ? t("wo.head", { n: waveObj.def?.target ?? 3 })
      : waveObj.kind === "quick" ? t("wo.quick", { t: waveObj.def?.time ?? 70 })
      : t(`wo.${waveObj.kind}`);
    toast(t("wo.start", { n: wave, o }));
  }
  /** Cierra el objetivo de oleada y paga si se cumplió. */
  function waveObjEnd() {
    if (!waveObj.active) return;
    const c = waveObj.finish(gameTime);
    if (c > 0) { earn(c); toast(t("wo.done", { c })); }
    else toast(t("wo.fail"));
    waveObj.begin(0, gameTime); // (sin objetivo hasta la siguiente oleada)
  }
  /** Velo rojo del daño: como mucho uno cada 150 ms (si no, parpadea con cada golpe). */
  let lastDmgFlash = -1e9;
  function dmgFlash() {
    const now = performance.now();
    if (now - lastDmgFlash < 150) return;
    lastDmgFlash = now;
    const el = $("dmgflash"); el.classList.remove("on"); void el.offsetWidth; el.classList.add("on");
  }
  /** Disparo de un soldado cibernético (E06): muestra del arma, atenuada por la distancia y más baja que la del jugador. */
  /** Aviso sonoro de un ataque que se prepara (warnsfx.ts), en el sitio del que ataca. */
  const enemyWarn = (kind: WarnKind, at: THREE.Vector3, dur: number, heavy: boolean) => { if (state === "play") foeSounds()?.warn(kind, at, dur, heavy, WARN_SFX.gain[kind]); };
  function enemyShot(weapon: "rifle" | "pistol" | "shotgun", at: THREE.Vector3) {
    const l = soundManifest?.tipos[weapon]?.disparo; if (!l?.length) return;
    const fs = foeSounds(); if (fs) { fs.shot(sample(l[Math.floor(Math.random() * l.length)]), 0.4, at); return; } // (entra en el tope de voces de los enemigos)
    playSampleAt(sample(l[Math.floor(Math.random() * l.length)]), 0.4, at, camera.getWorldPosition(new THREE.Vector3()), camera.getWorldQuaternion(new THREE.Quaternion()), { rate: 0.95 + Math.random() * 0.1 });
  }
  /** Soldados cuerpo a cuerpo: silbido del arma, golpe, empujón y descarga de la porra. */
  const stun = new StunState(), stunFx = new StunOverlay();
  function cqcFx(id: CqcId, que: "aire" | "toca", d: Dummy, aTi: boolean) {
    const P = CQC[id], at = d.center, l = soundManifest?.efectos[`melee_${que === "aire" ? P.swing : P.hit}`]; if (l?.length) foeSounds()?.shot(sample(l[Math.floor(Math.random() * l.length)]), que === "aire" ? 0.5 : 0.75, at);
    if (que !== "toca" || !aTi || deathFx.active) return;
    const dir = player.pos.clone().sub(d.group.position).setY(0); if (P.push && dir.lengthSq() > 1e-4) player.lunge(dir, P.push * 0.16, 0.16);
    if (settings.screenShake) shake = Math.min(0.7, shake + (P.push ? 0.22 : 0));
    if (P.stun && stun.hit(P.stun)) { const p = player.pos.clone().setY(player.pos.y + 1.1).addScaledVector(dir.normalize(), -0.5); animeFx(scene).descarga(p, P.color, 0.7, 6); }
  }
  /** Destello de pantalla de los súperes (intensidad 0..1 y color); con «Reducir destellos» la CSS lo va suave. */
  function superFlash(strength: number, color: number) {
    const el = $("superflash"), c = new THREE.Color(color);
    el.style.setProperty("--sf-op", String(Math.max(0, Math.min(1, strength))));
    el.style.setProperty("--sf-c", `${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)}`);
    el.classList.remove("on"); void el.offsetWidth; el.classList.add("on");
  }
  let waveHurt = false;
  later.add(() => void preloadEnemyModels()); // (sabueso, reparador y centinela: GLB de assets/enemigos; se espera en la carga)
  const waves = new Waves(scene, dummies, $("bars"), () => player.pos, onDummyDamage, {
    onWaveStart: (i, mod) => { if (i + 1 > inv.records.survival) { inv.records.survival = i + 1; checkSpiritUnlock(); } chain("wave", i + 1); // récord al empezar cada oleada: también si sales al título sin leaveSurvival (encargo 82b)
      php.noRegen = mod === "noregen"; if (mod) toast(t("wm.start", { m: t(`wm.${mod}`), d: t(`wm.d.${mod}`) })); if (!dailyRun.active) waveObjStart(i + 1); }, // (reto diario sin cambios: decision del usuario pendiente)
    onWaveEnd: (i, last, reward) => {
      waveObjEnd();
      contractEvent({ type: "wave", reached: i + 1, clean: !waveHurt }); if (!waveHurt) ach.add(achs, "cleanWaves"); waveHurt = false; toast(t("ui.waveDone", { n: i + 1 })); earn(Math.round(SHOP.income.waveEnd * reward * curPerks.fortune)); gainXp(waveXp(i + 1, inv.progress.level) * reward); windUsed = false; hooksWaveEnd(i, last);
      if ((i + 1) % BOSS_EVERY === 0 && arena.layout) { arena.set(mutateArena(arena.layout, arena.bounds), true, player.pos); toast(t("ui.arenaShift")); }
      else if ((i + 1) % 3 === 0 && arena.layout) {
        // Supervivencia: el escenario cambia (derrumbe, niebla o línea de metro) además de mover coberturas.
        arena.set(mutateArena(arena.layout, arena.bounds), true, player.pos);
        const ev = arena.layout.event; if (ev) toast(t(`sv.event.${ev.kind}`));
      } },
    onAllDone: () => { toast(t("ui.wavesDone")); autosave(); },
    onEnemyShot: enemyShot, onWarn: enemyWarn, onCqc: cqcFx, onFoeShot: (d) => foeSounds()?.fire(d), onSelfDestruct: (d) => selfDestruct(d), onWallHit: (at) => { chipAt(at, PUNCH.foe); }, rompible: (at): boolean => !!(raid.breakables?.cerca(at) || arenaBreaks?.cerca(at)), onMazazo: (at, r, k) => { blastAt(at, r, k); if (settings.screenShake) shake = Math.min(0.6, shake + 0.2 / (1 + at.distanceTo(camera.position) * 0.15)); }, onBlast: (at) => { gun.explode(at, 0, "explosive", undefined, 0xff7a3a, true); if (settings.screenShake) shake = Math.min(0.6, shake + 0.12); },
    onPlayerHit: (dmg, kind, from, element) => {
      waveHurt = true; waveObj.damage();
      if (settings.screenShake) shake = Math.min(0.5, shake + 0.18);
      hurtPlayer(dmg, kind, from, undefined, element);
      dmgFlash();
    },
  });
  waves.playerLevel = () => inv.progress.level;
  /** Kamikaze que llega al jugador: explota (también daña a los suyos) y desaparece sin dar recompensa. */
  /** Golpe que desmiembra o corta: parón, sacudida y crujido grave (metal y escombros en los robots). */
  function punchKill(d: Dummy, k = 1, freeze = true, useSample = true) {
    if (freeze) hitstop = Math.max(hitstop, 0.11 + 0.05 * k); if (settings.screenShake) shake = Math.min(0.9, shake + 0.22 * k);
    if (!useSample) return; // (el llamador pone ya su sonido procedural: no doblar)
    const g = soundManifest?.efectos.explosion_grave; if (g?.length) playSample(sample(g[0]), 0.35 * k, d.mech ? 1.9 : 1.6);
    const l = d.mech ? soundManifest?.efectos.escombros : soundManifest?.efectos.bala_carne; if (l?.length) playSample(sample(l[Math.floor(Math.random() * l.length)]), 0.5 * k, 0.8);
  }
  /** Corte por un plano (armas de filo, discos, láser…): mata y parte en dos. Devuelve si cortó. */
  function sliceKill(d: Dummy, origin: THREE.Vector3, normal: THREE.Vector3, push: THREE.Vector3) {
    if (!settings.impactFx) return false;
    const ok = d.slice(origin, normal, push); if (ok) punchKill(d, 1.3); return ok;
  }
  function selfDestruct(d: Dummy) { const at = d.center; d.damage(1e9, null, false, at); gun.explode(at, 140, "explosive", d); if (settings.screenShake) shake = Math.min(0.8, shake + 0.35); }
  /** Daño al jugador: Égida y resistencia del árbol; Segundo aliento salva una vez por oleada.
   *  `from` = origen del daño (módulo de alerta de flanco, 83d-B): si llega de fuera del frente ±70°, avisa. */
  /** Golpe de armadura sobre un enemigo (cuenta como del jugador, sin arma: bajas y botín como las demás). */
  function armorHit(d: Dummy, dmg: number) { const alive = d.alive; notGun = true; gun.hooks.onHit(d, "body", d.center, dmg, null, false); if (alive && !d.alive) gun.hooks.onKill?.(d); notGun = false; }
  /** Espejo Negro: la bala vuelve al enemigo más cercano a su origen. */
  function armorReflect(from: THREE.Vector3, dmg: number) {
    let best: Dummy | null = null, bd = 3;
    for (const d of dummies) { if (!d.alive || !d.group.visible) continue; const k = d.center.distanceTo(from); if (k < bd) { bd = k; best = d; } }
    if (best) armorHit(best, dmg);
  }
  /** Efectos de armadura de cada fotograma (22b): velocidad, cadencia, retroceso, recarga, Corazón de Reactor y embestida. */
  function armorFrame(dt: number) {
    afx.tick(dt); avis.update(dt); pshield.tick(dt);
    Dummy.spotDelay = afx.spotDelay(player.crouchK > 0.5 && !player.sliding); Dummy.showAllBars = afx.shaftEye;
    avis.weakSpots(dummies, camera.position, afx.shaftEye && state === "play", gameTime);
    if (afx.hawkeye(gun.aimT > 0.6, dt)) { // (Ojo de halcón: marca a los que tienes delante)
      const f = camera.getWorldDirection(new THREE.Vector3());
      for (const d of dummies) { if (!d.alive || !d.group.visible) continue; const to = d.center.sub(camera.position); if (to.length() < 60 && f.angleTo(to) < 0.35) avis.mark(d, ARMOR_FX.hawkeyeMark); }
    }
    if (afx.ping(dt)) { // (Radar pasivo: pulso que revela a los cercanos, también tras las paredes)
      avis.pulse(player.pos, ARMOR_FX.pingRange);
      for (const d of dummies) if (d.alive && d.group.visible && d.center.distanceTo(player.pos) < ARMOR_FX.pingRange) avis.mark(d, 2.5);
    }
    stun.tick(dt); stunFx.update(dt, stun.k, settings.reduceFlash);
    sk.tick(dt, { hp: php.value / php.max, mag: gun.item && gun.magCap ? gun.item.ammo / gun.magCap : 1, sliding: player.sliding, sprinting: player.sprinting, crouched: player.crouchK > 0.5, grounded: player.onGround }); skillFrame(dt);
    player.speedMult = speedBase * afx.speedMult() * stun.speed * sk.speed;
    gun.perks.armorRate = afx.rateMult() * sk.rate; gun.perks.armorRecoil = afx.recoilMult(gun.aimT > 0.6) * curPerks.recoil * sk.recoil * (sk.rate > 1 ? 0.75 : 1); gun.perks.melee = curPerks.melee * sk.melee; gun.perks.reloadSpeed = impulse.reloadSpeed / afx.reloadMult(player.sprinting) * (torre.active && player.sliding && torre.mods.has("desliz") ? MOD.desliz : 1);
    if (afx.superFull(meter.charge >= 1)) {
      const at = player.pos.clone().setY(player.pos.y + 1);
      gun.explode(at, 0, "electrico", undefined, 0xff8a3a, true, ARMOR_FX.reactorRadius);
      for (const d of dummies) if (d.alive && d.group.visible && d.center.distanceTo(at) < ARMOR_FX.reactorRadius) d.slow(ARMOR_FX.reactorStun, 0.05);
    }
    if (afx.ram && player.sprinting) {
      const now = gameTime;
      for (const d of dummies) {
        if (!d.alive || !d.group.visible || (ramCd.get(d) ?? -9) > now) continue;
        const c = d.center; if (Math.hypot(c.x - player.pos.x, c.z - player.pos.z) > 1.3 || Math.abs(c.y - player.pos.y - 1) > 1.4) continue;
        ramCd.set(d, now + 1); d.slow(0.8, 0.2); armorHit(d, ARMOR_FX.titanRamDamage); afx.onFire?.("titanPistons");
        if (settings.screenShake) shake = Math.min(0.5, shake + 0.15);
      }
    }
  }
  player.onSlide = () => { afx.slide(); barridos.clear(); if (sk.has("r_slidereload") && gun.item && gun.item.ammo < gun.magCap) { gun.item.ammo = Math.min(gun.magCap, gun.item.ammo + Math.ceil(gun.magCap * skillNum("r_slidereload", "f") / 100)); fxSounds()?.suena("chispa", player.pos, 0.5, 0.35); } };
  // ---------- Habilidades con efecto (skillfx.ts) ----------
  /** Enemigos ya barridos en este deslizamiento. */ const barridos = new Set<Dummy>(), pateados = new Set<Dummy>(); let enArco = false, enfundado = 0, enfundada: Item | null = null, pateo = false;
  const frente = () => new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
  const cerca = (p: THREE.Vector3, r: number) => manoEnergia.enemies().filter((d) => d.group.visible && d.center.distanceTo(p) < r && !segmentBlocked(p, d.center));
  const golpeCuerpo = (d: Dummy, dmg: number, push: number, dir: THREE.Vector3) => { const vivo = d.alive; d.push(dir, push); gun.hooks.onHit(d, "body", d.center, dmg, null, false, true); if (vivo && !d.alive) { d.push(dir, push); gun.hooks.onMelee?.(d); gun.hooks.onKill?.(d); } };
  /** Rayos que saltan de `at` a los más cercanos (no encadenan más). */
  function arcos(at: THREE.Vector3, id: "b_arc" | "t_arc") { if (enArco) return; enArco = true; for (const d of cerca(at, skillNum(id, "r")).sort((a, b) => a.center.distanceTo(at) - b.center.distanceTo(at)).slice(0, skillNum(id, "n"))) { animeFx(scene).rayo(at, d.center, 0x6fc8ff, { ancho: 0.06, vida: 0.22, ramas: 3 }); golpeEnergia(d, d.center, skillNum(id, "d"), "electrico"); d.slow(0.5, 0.4); } enArco = false; }
  /** Onda en el suelo a los pies: daña, empuja y se ve. */
  function pisotonHabilidad(at: THREE.Vector3, dmg: number, r: number, color: number) { animeFx(scene).onda(at.clone(), color, r, "polvo"); for (const d of cerca(at.clone().setY(at.y + 0.9), r)) { const v = d.center.sub(at).setY(0).normalize(); golpeCuerpo(d, dmg, 6, v); d.slow(0.9, 0.3); } raid.breakables?.saw(at, r * 0.5); arenaBreaks?.saw(at, r * 0.5); if (settings.screenShake) shake = Math.min(0.7, shake + 0.35); }
  /** Lo que devuelve una baja. */
  function skillKill(d: Dummy, head: boolean, melee: boolean) {
    const k = sk.kill({ head, melee, nade: enNade, gun: !notGun && !melee }); if (k.heal && php.value > 0) php.value = Math.min(php.max, php.value + php.max * k.heal); if (k.regen && !php.noRegen) php.regenNow();
    if (k.superGain && !sfx.casting && !sfx.busy) meter.charge = Math.min(1, meter.charge + k.superGain); if (k.nade) { if (pouch.metered) pouch.charges = Math.min(1, pouch.charges + k.nade); else pouch.advance(k.nade); }
    if (k.refill && gun.item) gun.item.ammo = Math.max(gun.item.ammo, gun.magCap); if (k.arcs) arcos(d.center, "t_arc");
  }
  gun.hooks.onSwing = () => { // (Embestida: con un enemigo delante y a tiro de zancada, el golpe te lleva hasta él)
    if (!sk.has("b_lunge")) return; const eye = player.pos.clone().setY(player.pos.y + 1.4), f = frente();
    const o = cerca(eye, skillNum("b_lunge", "m") + 1).map((d) => ({ d, v: d.center.sub(eye).setY(0) })).filter((x) => x.v.length() > 2 && x.v.clone().normalize().dot(f) > 0.9).sort((a, b) => a.v.length() - b.v.length())[0]; if (o) player.lunge(o.v, Math.min(skillNum("b_lunge", "m"), o.v.length() - 1.5), 0.13);
  };
  player.onAirJump = (wall) => { const p = player.pos.clone(); animeFx(scene).anillo(p, 0x8fd8ff, wall ? 1 : 1.4, 0.32); for (let i = 0; i < 5; i++) animeFx(scene).humo(p.clone().add(new THREE.Vector3(Math.cos(i * 1.26) * 0.35, 0, Math.sin(i * 1.26) * 0.35)), 0.3, 0.45, 0x9fb4c0, 0.5, -0.3); fxSounds()?.suena("pulso", p, 1.7, 0.4); sfx.tiron(2); };
  player.onDive = () => { fxSounds()?.suena("onda", player.pos, 1.5, 0.4); sfx.tiron(-6); };
  player.onSlam = (fall) => pisotonHabilidad(player.pos.clone(), skillNum("r_slam", "d") * (1 + Math.min(1, Math.max(0, fall - 1.5) / 5)), skillNum("r_slam", "r"), 0xc9a070);
  /** Patada voladora: corriendo, en pleno salto, con el botón de cuerpo a cuerpo. Devuelve si ha salido. */
  function patadaVoladora(): boolean { if (!sk.has("b_dropkick") || !player.runJump || player.onGround || player.slamming || player.rope || !gun.dropkick()) return false; pateados.clear(); pateo = false; player.lunge(frente(), DROP.salto, 0.42); player.vel.y = Math.max(player.vel.y, 2.4); sfx.tiron(6); return true; }
  /** Efectos activos junto a la vida: icono, lo que queda y cuántas veces se ha acumulado. */
  const skillHud = document.createElement("div"); skillHud.id = "skillhud"; document.body.appendChild(skillHud); let skillKey = "";
  function pintaSkills() {
    const L = state === "play" ? sk.buffs() : [], key = L.map((b) => `${b.id}${b.n ?? ""}`).join(); if (key !== skillKey) { skillKey = key; skillHud.innerHTML = L.map((b) => `<span class="b-${branchOf(b.id)}">${skillIcon(b.id)}${b.n && b.n > 1 ? `<b>${b.n}</b>` : ""}<i></i></span>`).join(""); }
    L.forEach((b, i) => { const e = skillHud.children[i]?.lastElementChild as HTMLElement | null; if (e) e.style.transform = `scaleX(${b.k.toFixed(2)})`; });
  }
  function skillFrame(dt: number) {
    pintaSkills();
    // Autocarga: el arma guardada se rellena sola a los pocos segundos
    if (sk.has("g_holster")) { const otra = inv.equip.find((x) => x && x !== inv.current) ?? null; if (otra !== enfundada) { enfundada = otra; enfundado = 0; } enfundado += dt; if (otra && enfundado >= skillNum("g_holster", "s") && otra.ammo < otra.spec.stats.cargador) otra.ammo = otra.spec.stats.cargador; }
    if (sk.has("b_sweep") && player.sliding) for (const d of cerca(player.pos.clone().setY(player.pos.y + 0.9), 1.5)) if (!barridos.has(d)) { barridos.add(d); const v = d.center.sub(player.pos).setY(0).normalize(); if (v.dot(frente()) < 0) continue; d.derriba(v, 1.2); golpeCuerpo(d, skillNum("b_sweep", "d") * curPerks.melee * sk.melee, 3, v); if (settings.screenShake) shake = Math.min(0.5, shake + 0.2); }
    const t = gun.dropT; if (t <= 0 || t < DROP.hit * 0.8 || t > DROP.hasta) return;
    const at = player.pos.clone().setY(player.pos.y + 1.05), f = frente(), dmg = skillNum("b_dropkick", "d") * curPerks.melee * sk.melee;
    for (const d of cerca(at, DROP.reach + 0.6)) { const v = d.center.sub(at), l = Math.hypot(v.x, v.z); if (pateados.has(d) || l - 0.4 * (d.kind.scale ?? 1) > DROP.reach || (l > 0.7 && (v.x * f.x + v.z * f.z) / l < 0.6)) continue; pateados.add(d); d.derriba(f, 3.6 * curPerks.meleePush); golpeCuerpo(d, dmg, 2.2, f); d.slow(1.2, 0.2); animeFx(scene).impacto(d.center.addScaledVector(f, -0.35), 0xffe2b0, 0.7, 0.12); }
    if (pateados.size && !pateo) { pateo = true; player.lunge(f.clone().negate(), 0.7, 0.16); player.vel.set(-f.x * 1.2, 2.6, -f.z * 1.2); player.launchT = 0.4; if (settings.screenShake) shake = Math.min(0.8, shake + 0.5); sfx.tiron(-7); sfx.golpeSeco(); if (settings.padRumble) input.rumble(0.9, 1, 220); if (sk.has("b_quake")) pisotonHabilidad(at.clone().setY(player.groundAt(at.x, at.z, at.y)).addScaledVector(f, 1.4), skillNum("b_quake", "d"), skillNum("b_quake", "r"), 0xc9a070); }
  }
  player.onLand = (fall) => { landKick(fall); if (torre.active && fall > MOD.caida.altura && torre.mods.has("caida")) torrePulso(MOD.caida, "explosive", 0xc9a070); if (afx.land(fall)) { gun.explode(player.pos.clone().setY(player.pos.y + 0.3), 45, "explosive", undefined, 0xc9a070, false, 3); if (settings.screenShake) shake = Math.min(0.6, shake + 0.25); } };
  function hurtPlayer(dmg: number, kind: "melee" | "orb" | "explosive" = "melee", from?: THREE.Vector3, origen: "enemigo" | "otro" = "enemigo", element?: DamageElement) {
    // (mientras está el señuelo los enemigos le atacan a él: sus golpes no te llegan; dentro de la cúpula, tampoco los de fuera)
    if (deathFx.active) return;
    if (sfx.decoyPos && origen === "enemigo") { sfx.cobraCebo(dmg); return; } // (el cebo come solo daño enemigo: tu Carga inestable y los peligros del entorno te llegan a ti, como sin cebo)
    if (sfx.shieldsPlayer(player.pos) && !(from && sfx.shieldsPlayer(from))) return; // (la cúpula para lo que viene de fuera; de quien ya entró dentro sí duele)
    if (origen === "enemigo" && kind === "orb" && magneto.para(from)) return; // (escudo magnético: los disparos sin proyectil propio también se paran, si vienen de frente)
    if (from && dmg > 0 && infoModId() === "mod-flankalert") flankCheck(from);
    if (origen === "enemigo") dmg *= DANO_DIF[settings.dificultad];
    dmg = pshield.hurt(dmg); // (16-12: el escudo absorbe el daño bruto antes de la reducción; el resto pasa a vida)
    { const h = sk.hurt(kind === "orb", (m) => (php.value - dmg * m) / php.max); dmg *= h.mult * (element ? curPerks.element : 1); if (h.burst) { const p = player.pos.clone(); gun.explode(p.clone().setY(p.y + 1), 0, "electrico", undefined, 0x7fd8ff, true, skillNum("s_burst", "r")); for (const d of cerca(p.setY(p.y + 1), skillNum("s_burst", "r"))) { d.push(d.center.sub(p).setY(0).normalize(), 7); d.slow(2, 0.1); } } }
    dmg *= sfx.guard * curPerks.guard * damageTaken(armorT, kind, false, element) * gadgets.guardAt(player.pos) * (remote.active ? REMOTE.guard : 1); // (la cúpula del equipamiento protege dentro) // (armadura: reducción y resistencias de categoría y elemento)
    { // Armadura 22b: Espejo Negro, Placa reactiva, Disipador, Escudo de emergencia y conjunto pesado
      const ar = afx.hurt(dmg, kind, php.value / php.max, php.max, Math.random(), element); dmg = ar.dmg;
      if (ar.tempShield) pshield.lastStand(ar.tempShield, ARMOR_FX.lastStandTime); // 16-12: los 40 se suman al escudo
      if (ar.reflect && from) armorReflect(from, ar.reflect);
      if (ar.push) gun.explode(player.pos.clone().setY(player.pos.y + 1), 15, "explosive", undefined, 0x9fd8ff, false, ar.push);
      if (ar.nadeCharge && pouch.g && pouch.charges < pouch.g.charges) pouch.charges++;
    }
    if (dmg > 0) { lastFightT = performance.now() / 1000; if (kind !== "melee" || origen === "otro" || element) lastHurtT = lastFightT; impulse.hit(); gun.playerHurt(); } // (efecto «Reflejos»; fuego/láser/gas del ascensor y descargas también cuentan)
    if (torre.active) { // (módulos del pozo: placa, onda al encajar un golpe fuerte y las dos formas de no caer)
      if (gameTime < torreSalvo) return; // (recién salvado: un respiro, o la bala siguiente te mataría igual)
      const M = torre.mods; dmg *= M.aguante; const o = M.golpe(dmg / php.max); if (o) torrePulso(o, "explosive", 0x9fd8ff);
      if (php.value - dmg <= 0) { const k = M.salva(torre.run!.floor); if (k) { php.value = Math.max(1, php.max * k); torreSalvo = gameTime + 1.3; toast(t(k < 0.1 ? "to.aliento" : "to.otravida")); return; } }
    }
    if (remote.active) remote.bodyHurt(dmg / php.max); // (maneja un aparato: si le dan de verdad, vuelve al cuerpo)
    raid.campaign?.hurt(dmg); // (campaña: daño recibido para la estrella «sin daño»)
    gun.gesture.hurt(dmg); // (el daño recibido nunca cancela el gesto de manos en curso: regla del encargo 34)
    if (curPerks.secondWind && !windUsed && php.value - dmg <= 0) { windUsed = true; php.value = php.max * 0.4; toast(t("pg.secondWind")); return; }
    if (dmg > 0 && from) Object.assign(relojGolpe, { x: from.x, z: from.z, t: gameTime });
    if (dmg > 0) hitfx.hurt(dmg, php.max, from ? relativeBearing(player.pos.x, player.pos.z, player.yaw, from.x, from.z) : null); // (arco dirección + golpe + empujón)
    if (dmg > 0) post.hit(dmg); // (la aberración cromática solo al recibir daño)
    if (php.hit(dmg)) {
      energia.clear(); magneto.clear(); raid.campaign?.diedNow();
      hitfx.clear(); // (la muerte ya tiene su propio duelo: nada de viñetas dobles)
      windUsed = false; streak.reset(); impulse.reset();
      waves.playerDown(); mobs.playerDown(); // (aviso «kill» por radio, 02/12)
      // Regla general (decisión del usuario, 29/11): morir cuesta créditos en TODOS los modos, ProcNet incluido
      // (allí se suma a la pérdida de datos sin cobrar de DEATH_LOSS, que es botín de la partida, no saldo).
      const lostCr = deathCreditLoss(inv.credits);
      if (lostCr > 0) { inv.credits = Math.max(0, inv.credits - lostCr); creditsHud(); }
      // En zona de tensión se pierde además lo no equipado de la mochila (nunca ranuras, almacén ni legendaria de jefe).
      const zoneLoss = isTensionMode(tensionModeNow()) ? tensionLoss(inv) : null;
      if (zoneLoss) for (const s of zoneLoss.lost) inv.set({ area: "pack", index: s.index }, null);
      deathLoss = { credits: lostCr, items: zoneLoss ? zoneLoss.lost.map((s) => displayName(s.item.spec)) : [] };
      // Animación de muerte (la mano se desintegra) y, al acabar, lo que toque según dónde estés
      const lateral = from ? from.clone().sub(player.pos).normalize().dot(new THREE.Vector3(Math.cos(player.yaw), 0, -Math.sin(player.yaw))) : 0;
      session.event("muerte", { modo: sessionCtx().modo }); music.sting("defeat"); deathFx.start(() => { rematPending = true;
        if (shaft.active) { const best = shaft.s?.best ?? 0, d = shaft.die(); toast(t("sh.died", { n: best, c: d?.lostCredits ?? 0 })); shaftEnd(null, best); return; }
        if (torre.active) { torreFin("lost"); return; }
        if (hunt.active) { huntEnd("lost"); return; }
        if (raid.active && edif) { edificioFin(); return; }
        if (raid.active && asal) { asaltoFin(); return; }
        if (raid.active && raid.campaign) { campaignEnd(); return; }
        if (raid.active && hack.active) { hackEnd(false); return; }
        if (raid.active && dmode.active) { defenseEnd(); if (deathLoss?.credits) toast(t("tension.deathNotice", { c: deathLoss.credits })); return; }
        if (raid.active) { toast(t("rd.lost")); returnHub(false); return; }
        if (waves.active) { const daily = dailyRun.active; leaveSurvival(); if (deathLoss?.credits && !daily) toast(t("tension.deathNotice", { c: deathLoss.credits })); return; } // (en el reto manda su resultado)
        waves.stop(); php.reset(); toast(deathLoss?.credits ? t("tension.deathNotice", { c: deathLoss.credits }) : t("ui.simReset"));
      }, Math.abs(lateral) < 0.35 ? 0 : Math.sign(lateral));
    }
  }
  // ---------- Incursiones (ordenador de la sala B) ----------
  const mobs = new Waves(scene, dummies, $("bars"), () => player.pos, onDummyDamage, {
    onWaveEnd() {}, onAllDone() {}, onEnemyShot: enemyShot, onWarn: enemyWarn, onCqc: cqcFx, onFoeShot: (d) => foeSounds()?.fire(d), onSelfDestruct: (d) => selfDestruct(d), onWallHit: (at) => { chipAt(at, PUNCH.foe); }, rompible: (at): boolean => !!(raid.breakables?.cerca(at) || arenaBreaks?.cerca(at)), onMazazo: (at, r, k) => { blastAt(at, r, k); if (settings.screenShake) shake = Math.min(0.6, shake + 0.2 / (1 + at.distanceTo(camera.position) * 0.15)); }, onBlast: (at) => { gun.explode(at, 0, "explosive", undefined, 0xff7a3a, true); if (settings.screenShake) shake = Math.min(0.6, shake + 0.12); },
    onPlayerHit: (dmg, kind, _from, element) => { if (settings.screenShake) shake = Math.min(0.5, shake + 0.18); hurtPlayer(dmg * (torre.active ? torre.danoEnemigo : 1), kind, undefined, "enemigo", element); dmgFlash(); },
  });  waves.dianas = mobs.dianas = world.shootables; mobs.techo = (p: THREE.Vector3) => raid.techo(p); waves.threats = mobs.threats = () => nades.threats(); // (los enemigos se apartan de tus granadas)

  mobs.playerLevel = () => inv.progress.level;
  // Radio de la escuadra (02/12): una para todo el juego; voces en assets/sonidos/voces (si faltan, queda muda)
  const radio = new Radio(); void radio.load(); radio.player = (buf, gain, pos) => { const fs = foeSounds(); return fs ? fs.say(buf, gain, pos) : false; };
  const radioEar = () => ({ pos: camera.getWorldPosition(new THREE.Vector3()), quat: camera.getWorldQuaternion(new THREE.Quaternion()) });
  for (const w of [waves, mobs]) { w.radio = radio; w.listener = radioEar; }
  const deployedTurrets = () => [...gadgets.turretTargets, ...remote.turretTargets, ...sfx.turretTargets];
  waves.turrets = mobs.turrets = deployedTurrets;
  waves.decoy = () => sfx.decoyPos ?? gadgets.decoyPos ?? avis.decoyPos; mobs.decoy = () => sfx.decoyPos ?? gadgets.decoyPos ?? avis.decoyPos ?? (dmode.active ? defense.decoyPos : null);
  /** Raid en marcha: el edificio, su dificultad y lo que paga. */
  let edif: { r: RaidEdificio; dif: 0 | 1 | 2; fijo: Fija | null } | null = null; const edOpt: { tipo: TipoEdificio | "" } = { tipo: "" };
  /** Asalto en marcha y lo que se ha pedido en su menú. */
  let asal: { r: Asalto; dif: 0 | 1 | 2; fijo: Fija | null } | null = null; const asOpt: { sitio: keyof typeof SITIOS | "" } = { sitio: "" };
  let raidOpt = { rooms: 6, get difficulty() { return settings.dificultad; } }, raidReturnT = -1;
  /** Campaña Hack (tarea 3): niveles completados, desafíos superados y mejores tiempos (se guarda con la partida). */
  let camp: CampaignState = newCampaign(); campRef = () => camp;
  /** Texto de un desafío con su umbral (los textos viven en i18n: es/en). */
  const challengeText = (c: Challenge) => t(c.type === "chest" && (edif || asal) ? "rt.caja" : `cp.ch.${c.type}`, { n: c.goal });
  /** Última arma equipada en una partida de campaña (para detectar cambios de arma). */
  let campWeaponUid: number | null = null;
  /** Vida del jugador en el fotograma anterior (para detectar cualquier curación real). */
  let campHp = 0;
  const RAID_DIFF = [{ rarity: "rara", cr: 1, xp: 0.3 }, { rarity: "epica", cr: 1.6, xp: 0.45 }, { rarity: "legendaria", cr: 2.4, xp: 0.6 }] as const;
  /** Exposición de antes del apagón (null: hay luz). */ let litExposure: number | null = null;
  /** Cobertura que se rompe: polvo, cascotes, ruido y un temblor si pilla cerca. */
  const breakFx: NonNullable<BreakHooks["onBreak"]> = (at, n, kind, box) => {
    gun.clearMarks(box); const F = animeFx(scene), end = n >= 5, size = Math.max(box.max.x - box.min.x, box.max.z - box.min.z), dust = kind === "crate" ? 0x8a8880 : 0xb4aea4, near = Math.max(0, 1 - player.pos.distanceTo(at) / 18);
    F.escombro(at, end ? 2.2 : 0.9, end ? 14 : 4, 0);
    if (end) { const h = Math.min(3, box.max.y - box.min.y); for (let i = 0; i < 5; i++) F.humo(new THREE.Vector3(at.x + (Math.random() - 0.5) * size, 0.25 + (i / 5) * h, at.z + (Math.random() - 0.5) * size), 0.9 + size * 0.22, 1, dust, 1.7, 0.4); F.onda(new THREE.Vector3(at.x, 0.05, at.z), dust, 1.2 + size * 0.6, "polvo"); if (settings.screenShake) shake = Math.min(0.6, shake + 0.28 * near); }
    else F.humo(at, 0.4, 2, dust, 0.8, 0.4);
    const l = (soundManifest?.efectos.escombros ?? []).filter((f) => f.includes("_rock_")); if (l.length) playSampleAt(sample(l[Math.floor(Math.random() * l.length)]), end ? 0.95 : 0.45, at, camera.getWorldPosition(new THREE.Vector3()), camera.getWorldQuaternion(new THREE.Quaternion()), { rate: (end ? 0.8 : 1.15) + Math.random() * 0.12 });
    if (end) fxSounds()?.suena("onda", at, 1, 0.5);
  };
  /** Mueble, cristal o tabique que salta en un nivel: polvo del color de lo que es y su ruido, más grave cuanto más grande. */
  const rotoFx = (at: THREE.Vector3, clase: "madera" | "metal" | "cristal" | "muro", box: THREE.Box3) => {
    gun.clearMarks(box); const F = animeFx(scene), tam = Math.max(box.max.x - box.min.x, box.max.z - box.min.z), cam = camera.getWorldPosition(new THREE.Vector3()), giro = camera.getWorldQuaternion(new THREE.Quaternion()), near = Math.max(0, 1 - player.pos.distanceTo(at) / 16);
    if (clase === "muro") { for (let i = 0; i < 6; i++) F.humo(new THREE.Vector3(at.x + (Math.random() - 0.5) * tam, box.min.y + 0.3 + (i / 6) * 2, at.z + (Math.random() - 0.5) * tam), 1.1, 1, 0xb4aea4, 1.8, 0.4); if (settings.screenShake) shake = Math.min(0.6, shake + 0.3 * near); }
    else if (clase !== "cristal") F.humo(at, 0.35 + tam * 0.16, 2, clase === "madera" ? 0x8a7a64 : 0x7c8084, 0.8, 0.35);
    const toca = (k: string, v: number, rate: number, filtro = "") => { const l = (soundManifest?.efectos[k] ?? []).filter((f) => f.includes(filtro)); if (l.length) playSampleAt(sample(l[Math.floor(Math.random() * l.length)]), v, at, cam, giro, { rate: rate + Math.random() * 0.1 }); };
    if (clase === "cristal") { toca("bala_cristal", 1, 0.72); setTimeout(() => toca("bala_cristal", 0.6, 1.15), 70); } else if (clase === "muro") toca("escombros", 1, 0.75, "_rock_"); else { toca(clase === "madera" ? "bala_madera" : "bala_metal", 0.9, 0.62); toca("escombros", 0.35, 1.2, "_rock_"); }
  };
  /** Golpe o explosión en el escenario rompible: el de la incursión y el de la Arena de oleadas. */
  let arenaBreaks: Breakables | null = null;
  const chipAt = (at: THREE.Vector3, k: number) => { if (!raid.breakables?.hitAt(at, k)) arenaBreaks?.hitAt(at, k); };
  const blastAt = (at: THREE.Vector3, r: number, k: number) => { raid.breakables?.blast(at, r, k); arenaBreaks?.blast(at, r, k); };
  /** Gravedad baja de campaña (evento `lowgrav`): guarda su temporizador para poder cancelarlo al salir del nivel. */
  let lowGravT: ReturnType<typeof setTimeout> | null = null;
  /** Gravedad normal (1) y sin baja de campaña pendiente: así no queda puesta en el hall ni puede disparar en el Descenso. */
  function restoreGravity() { if (lowGravT !== null) { clearTimeout(lowGravT); lowGravT = null; } player.gravityMult = 1; }
  const raid = new Raid(scene, {
    mobs, colliders: world.colliders, shootables: world.shootables, toast,
    low: () => settings.quality === "low",
    // Materiales nuevos de la incursión: pasada PBR (KTX2) sobre los etiquetados; idempotente y con caché.
    applyPbr: () => { void applyPbrSurfaces(scene, renderer).catch((e) => console.warn("materiales PBR (incursión):", e)); },
    announce: (k, p) => { if (shaft.active && k.startsWith("rd.goal.") && shaftEv.ev && SHAFT_EMPTY.includes(shaftEv.ev.id)) return; toast(t(k, p)); }, // (SHAFT//: las salas sin combate no se «sellan»)
    onBossPhase: () => { if (settings.screenShake) shake = Math.min(0.8, shake + 0.6); lootChime(2); },
    onClear: (n, of) => raid.campaign || shaft.active || torre.active ? undefined : hack.active ? hackRoom() : toast(t("rd.cleared", { n, of: of - 1 })),
    onObjective: () => { lootChime(2); if (settings.screenShake) shake = Math.min(0.4, shake + 0.12); },
    onBreak: breakFx, onRoto: rotoFx, onBidon: (at) => { gun.explode(at, 90 + 22 * inv.progress.level, "explosive", undefined, 0xff8420, false, 3); const d = player.pos.distanceTo(at); if (d < 3.4) hurtPlayer(Math.round(38 * (1 - d / 4.4)), "orb"); if (settings.screenShake) shake = Math.min(0.8, shake + 0.35 * Math.max(0, 1 - d / 14)); },

    onFail: () => { if (raid.campaign) { toast(t("cp.objectiveFailed")); campaignEnd(); } },
    onLevelEvent: (kind) => {
      if (kind === "lowgrav") {
        player.gravityMult = 0.35; if (lowGravT !== null) clearTimeout(lowGravT); lowGravT = setTimeout(() => { lowGravT = null; player.gravityMult = 1; }, 18000);
        toast(t("cp.ev.lowgravOn"));
      }
    },
    onTask: (ev, at) => {
      if (ev === "step") uiSound("ok"); else if (ev === "done") lootChime(2); else gateSound(ev === "alarm" ? "unlock" : "slam", at.distanceTo(player.pos));
      if (ev === "burst" && settings.screenShake) shake = Math.min(0.9, shake + 0.7 * Math.max(0.2, 1 - at.distanceTo(player.pos) / 30));
    },
    // Eventos de sala (roomevent.ts): sonido con la distancia y la luz del apagón (sobre la exposición que tenga el tema)
    onEvent: (ev, at) => { if (ev === "step") uiSound("ok"); else gateSound(ev === "land" ? "slam" : "unlock", at.distanceTo(player.pos)); if (ev === "land" && settings.screenShake) shake = Math.min(0.4, shake + 0.25); },
    onDark: (k) => { if (k > 0) { litExposure ??= renderer.toneMappingExposure; renderer.toneMappingExposure = litExposure * (1 - 0.6 * k); } else if (litExposure !== null) { renderer.toneMappingExposure = litExposure; litExposure = null; } },
    onDare: (at) => dropLoot("big", at, true),
    lugares: true, onHeal: (n) => { const cabe = php.value < php.max - 0.5; php.value = Math.min(php.max, php.value + n); return cabe; }, onCold: (si) => { php.noRegen = si; }, onLift: (v, dt) => { player.vel.y += (v - player.vel.y) * Math.min(1, dt * 4) + 16 * player.gravityMult * dt; player.onGround = false; }, onTurn: (y, k) => { player.yaw += Math.atan2(Math.sin(y - player.yaw), Math.cos(y - player.yaw)) * k; },
    launch: (vy, vx, vz) => { player.vel.set(vx, vy, vz); player.onGround = false; player.launchT = 1; },
    lowSky: () => settings.quality === "low",
    onLook: (theme) => {
      const dim = !!theme && !!({ datacore: 1, foundry: 1, reactor: 1, nexus: 1, citadel: 1 } as Record<string, number>)[theme];
      if (!dim) { applyLook(); return; }
      // Menos exposición y bastante menos resplandor en las etapas que el usuario vio quemadas en blanco.
      renderer.toneMappingExposure = (settings.night ? 1.25 : 1.0) * 0.82;
      post.bloomLook(settings.bloom, (settings.night ? 0.55 : 0.3) * 0.35);
    },
    onChest: (at, rarity, loot) => {
      if (torre.active && torrePremio(at)) return;
      if (torre.active) { const n = torre.cofre(); dropLoot("big", at.clone(), true); { const l = soundManifest?.efectos.recoger_arma; if (l?.length) playSample(sample(l[0]), 0.55, 0.9); } toast(t("to.cofre", { n })); return; }
      for (let i = 0; i < 2; i++) dropLoot("big", at.clone().add(new THREE.Vector3((i - 0.5) * 0.8, 0, 0)), true, rarity);
      // Rebanada 4: las piezas escritas del cofre (userData.loot, hoy el cofre de la sala secreta) se conceden ADEMÁS del botín normal.
      if (Array.isArray(loot)) for (const p of loot) { try {
        if (p.kind === "creditos") { const n = p.amount ?? 0; if (n > 0) earn(n); } // (sin amount no se inventa cantidad: 0 y nada)
        else if (p.kind === "arma") { if (p.rarity) soltarArma(p.rarity, at.clone(), Math.random() * Math.PI * 2); } // (sin rareza propia se omite: no se suelta arma inventada)
        else if (p.kind === "modulo") darModulo(p.rarity ?? rarity);
        // kinds sin camino: se transportan pero no se concede; requiere decisión de economía.
        // municion: el recargar del puesto ignora amount; botiquin: sin pickup de suelo en raid (solo cura completa del puesto).
        // registro: el id es derivable (level.record de la etapa, via raid.campaign.level), pero no hay camino de presentacion: collectRecord no tiene llamadas en src, raid no tiene pickup/aviso de registro (el coleccionable de incursion es onCollect/hallcollect, otro sistema) ni clave de texto; concederlo en silencio sin aviso queda para decision con su presentacion.
      } catch { /* una pieza que falle no corta al resto ni al botín normal */ } }
      { const l = soundManifest?.efectos.recoger_arma; if (l?.length) playSample(sample(l[0]), 0.55, 0.9); }
      toast(t("rd.chest"));
    },
    onWin: () => {
      if (edif) { edificioWin(); return; }
      if (asal) { asaltoWin(); return; }
      if (raid.campaign) { campaignWin(); return; }
      if (hack.active) { hackSectorDone(); return; }
      if (torre.active) { torreJefe(); return; }
      const D = RAID_DIFF[raidOpt.difficulty], k = raidOpt.rooms / 6;
      const rarity = (D.rarity === "legendaria" && Math.random() < 0.5 ? "epica" : D.rarity) as RarityId;
      if (rarity === "legendaria") session.event("botin-legendario"); const it = makeItem(rollWeapon(rarity));
      stow(it);
      const cr = Math.round((120 + 12 * inv.progress.level) * D.cr * k * curPerks.fortune); earn(cr);
      gainXp(xpToNext(inv.progress.level) * D.xp * k);
      music.sting("victory"); toast(t("rd.won", { n: it.spec.name, c: cr })); chain("raid", 1); if (run) { run.loot = it.spec.name; run.lootColor = it.spec.rarity.color; run.result = "won"; }
      inv.raidsDone++;
      raidReturnT = 6;
    },
  });
  /** Vuelve al vestíbulo (sala B, junto al ordenador) al ganar o morir. Al ganar, el botín del suelo viene contigo. */
  // ---------- Resumen al acabar una incursión o un hack ----------
  type Run = { mode: "edificio" | "raid" | "hack" | "campaign" | "hunt" | "shaft"; planta?: number; frag?: number; level?: string; challenge?: string; t0: number; kills: number; heads: number; cr0: number; lv0: number; xp0?: number; uids0?: Set<number>; loot?: string; lootColor?: string; result?: "won" | "lost" | "extracted" | "left"; /** Líneas propias del modo (desafíos, récord, encargos). */ filas?: { k: string; txt: string }[]; /** Repetir desde el resumen: la misma si has perdido, otra al azar si has ganado. */ otra?: (gana: boolean) => void; fijo?: boolean; rooms?: number; fights?: number };
  let run: Run | null = null;
  /** Pérdidas de la última muerte (las muestra el resumen de incursión/campaña; consume en `showRunSummary`). */
  let deathLoss: { credits: number; items: string[] } | null = null;
  /** Tras morir: en cuanto se vuelve a jugar (sin menús delante), el brazo se materializa. */
  let rematPending = false, rematWait = 0;
  /** El resumen de incursión está a punto de mostrarse: la carga al hall se encadena desde su botón «Aceptar». */
  let summaryPending = false;
  /** Parar la animación del resumen y quitar sus atajos (al cerrarlo). */
  let sumCleanup: (() => void) | null = null, sumOtra: (() => void) | null = null;
  const beginRun = (mode: Run["mode"]) => { run = { mode, t0: playSeconds, kills: 0, heads: 0, cr0: inv.credits, lv0: inv.progress.level, xp0: inv.progress.xp, uids0: new Set(inv.all.map((x) => x.uid)) }; deathLoss = null; };
  /** «Etapa · Nivel n» a partir del id de un nivel de campaña (para el resumen). */
  const cpLevelLabel = (id: string) => { const at = levelPos(id); return at ? `${t(`cp.st.e${at.e}`)} · ${t("cp.lvN", { n: at.n })}` : id; };
  function showRunSummary() {
    summaryPending = false; sumCleanup?.(); sumCleanup = null;
    const r = run, loss = deathLoss; run = null; deathLoss = null; if (!r) return;
    const res = r.result ?? "lost", secs = Math.max(0, Math.round(playSeconds - r.t0));
    const color = res === "won" || res === "extracted" ? "#7affc8" : res === "left" ? "#e8a040" : "#ff5a5a";
    state = "raidmenu"; input.unlock(); const el = $("raidmenu"); el.hidden = false;
    $("toast").classList.remove("show"); // (el aviso de la partida no debe tapar el resumen)
    // Recuento animado: filas que entran una a una con la cifra subiendo; el tiempo en mm:ss.
    const fmt = (n: number, kind?: string) => kind === "time" ? `${Math.floor(n / 60)}:${String(Math.round(n) % 60).padStart(2, "0")}` : kind === "plus" ? `+${Math.round(n)}` : String(Math.round(n));
    const credits = Math.max(0, inv.credits - r.cr0);
    const lv = inv.progress.level, capped = lv >= MAX_LEVEL, need = Math.max(1, xpToNext(Math.min(lv, MAX_LEVEL - 1)));
    const pct = capped ? 100 : Math.max(0, Math.min(100, (inv.progress.xp / need) * 100));
    const fromPct = lv > r.lv0 ? 0 : capped ? 100 : Math.max(0, Math.min(100, ((r.xp0 ?? 0) / need) * 100));
    // Botín: piezas que no estaban en el inventario al empezar la partida (se revelan una a una).
    const drops = res === "won" || res === "extracted"
      ? inv.all.filter((x) => !r.uids0?.has(x.uid)).map((x) => ({ name: displayName(x.spec), color: x.spec.rarity.color, id: x.spec.rarity.id }))
      : [];
    if (!drops.length && r.loot && (res === "won" || res === "extracted")) drops.push({ name: r.loot, color: r.lootColor ?? "#e8e8e8", id: "rara" });
    const rows: { k: string; num?: number; kind?: string; txt?: string }[] = [];
    if (r.mode === "edificio") rows.push({ k: t("ed.sum"), txt: r.level ?? "" }); if (r.mode === "campaign") { rows.push({ k: t("cp.sum.level"), txt: cpLevelLabel(r.level ?? "") }); if (r.challenge) rows.push({ k: t("cp.sum.challenge"), txt: r.challenge }); }
    else if (r.mode === "raid" && r.level) rows.push({ k: t("rt.sitio"), txt: r.level }); else if (r.mode === "raid") rows.push({ k: t("sum.rooms"), txt: `${r.rooms ?? 0} / ${r.fights || "—"}` });
    else if (r.mode === "shaft") rows.push({ k: t("to.sum.planta"), txt: String(r.planta ?? 1) }, { k: t("to.sum.frag"), num: r.frag ?? 0 });
    else if (r.mode === "hack") rows.push({ k: t("sum.depth"), txt: String(hack.depth) });
    rows.push({ k: t("sum.time"), num: secs, kind: "time" }, { k: t("sum.kills"), num: r.kills }, { k: t("sum.heads"), num: r.heads }, { k: t("sum.credits"), num: credits, kind: "plus" });
    if (r.filas) rows.push(...r.filas);
    if (loss?.credits) rows.push({ k: t("tension.lostCredits"), txt: `−${loss.credits} ${t("unit.cr")}` });
    if (loss?.items.length) rows.push({ k: t("tension.lostItems"), txt: loss.items.join(", ") });
    if (lv > r.lv0) rows.push({ k: t("sum.level"), txt: `${r.lv0} → ${lv}` });
    const rowHtml = (x: typeof rows[number]) => `<div class="sumrow sumin"${x.num != null ? ` data-to="${x.num}" data-kind="${x.kind ?? "plain"}"` : ""}><span>${x.k}</span><b>${x.num != null ? fmt(0, x.kind) : x.txt ?? ""}</b></div>`;
    const dropHtml = drops.map((d, i) => `<div class="sumloot-item" data-drop="${i}" data-rarity="${RARITIES.findIndex((q) => q.id === d.id)}" style="--c:${d.color}"><span class="sumloot-icon">◆</span><span class="sumloot-name r-${d.id}">${d.name}</span></div>`).join("");
    const lootBlock = drops.length ? `<h2 class="sumloot-title sumin">${t("sum.loot")}</h2><div class="sumloot">${dropHtml}</div>` : "";
    const xpBlock = `<div class="sumxp sumin"><div class="sumxp-top"><span>${t("sum.level")} ${lv}${lv > r.lv0 ? ` <em>+${lv - r.lv0}</em>` : ""}</span><span>${capped ? "MAX" : `${inv.progress.xp} / ${need}`}</span></div><div class="sumxp-bar"><i data-xp style="width:${fromPct}%"></i></div></div>`;
    const ganada = res === "won" || res === "extracted"; sumOtra = r.otra && !(ganada && r.fijo) ? () => r.otra!(ganada) : null; // (una partida diaria o semanal ganada no se repite)
    el.innerHTML = `<div class="term sumterm" data-res="${res}"><header class="termbar"><span class="sim">${r.mode === "raid" ? t("rd.term") : r.mode === "edificio" ? t("ed.term") : r.mode === "hunt" ? "CITY//" : r.mode === "shaft" ? "SHAFT//" : "PROCNET//"}</span><h1 style="color:${color}">${t(`sum.${res}`)}</h1><span class="note sumskip">${t("sum.skip")}</span></header>
      <section class="panel ct-list summary"><div class="sumrows">${rows.map(rowHtml).join("")}</div>${lootBlock}${xpBlock}
      <div class="actions"><button type="button" class="btn" data-sumok="1" data-nav>${t("sum.ok")}</button>${sumOtra ? `<button type="button" class="btn ghost" data-sumotra="1" data-nav>${t(ganada ? "sum.otra" : "sum.repite")}</button>` : ""}</div></section></div>`;
    nav.setRoot(el); setTimeout(() => el.querySelector<HTMLElement>("[data-sumok]")?.focus(), 0);
    // Animación (sin destellos): filas, botín y barra de experiencia, con sonidos suaves.
    const rowsEls = [...el.querySelectorAll<HTMLElement>(".sumrow")];
    const cnts = [...el.querySelectorAll<HTMLElement>(".sumrow[data-to]")];
    const lootEls = [...el.querySelectorAll<HTMLElement>(".sumloot-title, .sumloot-item")];
    const xpEl = el.querySelector<HTMLElement>(".sumxp"), xpBar = el.querySelector<HTMLElement>("[data-xp]");
    const rowStep = 120, lootStep = 320, lootStart = rowsEls.length * rowStep + 150, xpStart = lootStart + lootEls.length * lootStep + 150;
    let raf = 0, finished = false;
    const ease = (p: number) => 1 - Math.pow(1 - p, 3);
    const finish = () => {
      if (finished) return; finished = true; if (raf) cancelAnimationFrame(raf); raf = 0;
      rowsEls.forEach((x) => x.classList.add("in"));
      cnts.forEach((x) => { const b = x.querySelector("b"); if (b) b.textContent = fmt(Number(x.dataset.to || 0), x.dataset.kind); });
      lootEls.forEach((x) => x.classList.add("in"));
      if (xpEl) xpEl.classList.add("in");
      if (xpBar) xpBar.style.width = `${pct}%`;
    };
    const start = performance.now();
    const tick = (now: number) => {
      const tt = now - start;
      rowsEls.forEach((x, i) => { if (tt >= i * rowStep) x.classList.add("in"); });
      cnts.forEach((x, i) => { const b = x.querySelector("b"); if (b) b.textContent = fmt(Number(x.dataset.to || 0) * ease(Math.min(1, Math.max(0, (tt - i * rowStep) / 650))), x.dataset.kind); });
      lootEls.forEach((x, i) => {
        if (tt >= lootStart + i * lootStep && !x.classList.contains("in")) {
          x.classList.add("in"); const rar = Math.max(0, Math.min(4, Number(x.dataset.rarity ?? 0)));
          lootChime(rar);
        }
      });
      if (xpEl && tt >= xpStart) { xpEl.classList.add("in"); if (xpBar) xpBar.style.width = `${fromPct + (pct - fromPct) * ease(Math.min(1, (tt - xpStart) / 1000))}%`; }
      if (tt < xpStart + 1050) raf = requestAnimationFrame(tick); else { finish(); uiSound("ok"); }
    };
    raf = requestAnimationFrame(tick);
    // «Saltable con una tecla»: Espacio/Enter salta la animación; después, Enter/Space continúa.
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "Space" && e.code !== "Enter" && e.code !== "Escape") return;
      e.preventDefault(); e.stopPropagation();
      if (!finished) finish();
      else if (e.code === "Enter" || e.code === "Space") (el.querySelector<HTMLElement>("[data-sumotra]:focus") ?? el.querySelector<HTMLElement>("[data-sumok]"))?.click();
    };
    addEventListener("keydown", onKey, true);
    sumCleanup = () => { removeEventListener("keydown", onKey, true); if (raf) cancelAnimationFrame(raf); raf = 0; finished = true; };
  }
  // Al morir (o ganar) se ve primero el resumen; desde su botón se encadena la carga hacia el hall.
  $("raidmenu").addEventListener("click", (e) => { if ((e.target as HTMLElement).closest("[data-sumotra]")) { const go = sumOtra; sumOtra = null; closeRaidMenu(); go?.(); } else if ((e.target as HTMLElement).closest("[data-sumok]")) { sumCleanup?.(); sumCleanup = null; $("raidmenu").hidden = true; withLoading([t("load.dest.hall"), "hall"], () => { resume(); toHall(hubBack); }); } });
  /** A qué parte del hall vuelve la partida que acaba de cerrarse (hubflow.ts): la campaña de ProcNet, al vestíbulo. */
  let hubBack: HubArrival = "modes";
  /** Hall que reacciona (hall-cableado): vuelca jefes/récords/última partida al panel del hall. */
  function pushHallSummary() { hallProps.setHallSummary(buildHallSummary(STAGES.filter((_, i) => stageDone(camp, i + 1)).map((s) => s.id), inv.records, ultimaPartida)); }
  /** Al acabar una partida con Run: captura su resumen para el asistente y el panel; sin Run, el evento genérico. */
  function finishHallRun(won: boolean, res?: LastRunSummary) {
    if (res) { ultimaPartida = res; modoSnap = null; pushHallSummary(); return; }
    if (!run) { hallBot.event(won ? "raidWon" : "raidLost"); return; } ultimaPartida = { mode: run.mode, won, kills: run.kills, credits: Math.max(0, inv.credits - run.cr0), recordBroken: false }; pushHallSummary(); }
  function returnHub(won: boolean) {
    restoreGravity(); // (si el evento de gravedad baja seguía en marcha, al hall se vuelve con la gravedad normal y su temporizador ya no puede pisar al Descenso)
    setTimeout(() => achCheck(), 2600); // (récords, incursiones y niveles recién guardados; tras el aviso del final de partida)
    session.event("fin-incursion", { ganada: won });
    const loot = won ? pickups.list.filter((p) => raid.contains(p.root.position)) : [];
    const summary = !!run && !dmode.active; if (run && !run.result) run.result = won ? "won" : "lost"; if (run) { run.rooms = raid.cleared; run.fights = raid.fights; }
    hubBack = hubArrival(run?.mode); const puesto = run?.mode === "edificio" ? "edificio" : "raid";
    raid.end(); edif = null; asal = null; raidReturnT = -1; sfx.reset(); nades.clear(); energia.clear(); magneto.clear(); finishHallRun(won); creditsHud(); // (las granadas y su estasis no acaban en el hall)
    const at = nicheSpot(hubBack, world.interactables.find((i) => i.id === puesto)!.position);
    player.pos.set(at.x, 0, at.z); player.vel.set(0, 0, 0); player.yaw = at.yaw; player.pitch = 0;
    loot.forEach((p, i) => { const s = hubLootSpot(at, i); p.root.position.set(s.x, s.y, s.z); p.fall = newFall(new THREE.Vector3()); });
    php.reset(); autosave();
    if (summary) { summaryPending = true; setTimeout(showRunSummary, 400); }
    tidyAfterRun();
  }
  /** Al acabar una partida: fuera los modelos y las fotos de armas que ya no son del jugador, y lo que quede subido a la gráfica sin usarse. */
  function tidyAfterRun() {
    const mine = new Set(inv.all.map((it) => it.uid)); for (const it of roulette.saved) if (it) mine.add(it.uid);
    if (gun.item) mine.add(gun.item.uid);
    for (const uid of [...gun["cache"].keys()]) if (!mine.has(uid)) gun.forget(uid);
    thumbs.keepOnly(mine);
    gun["unstable"].clear(); // (enemigos marcados que ya no existen: si no, se quedan enteros en memoria)
    sweepGpu(scene);
  }
  /** Al hall: junto al ordenador de modos (sin tocar la incursión), o a la parte donde acaba de volver la partida. */
  function toHall(kind: HubArrival = "modes") {
    const at = nicheSpot(kind, world.interactables.find((i) => i.id === "raid")!.position);
    player.pos.set(at.x, 0, at.z); player.vel.set(0, 0, 0); player.yaw = at.yaw; player.pitch = 0; animeFx(scene).reset();
  }
  // ---------- Supervivencia: oleadas sin fin en la arena cerrada (se entra desde el ordenador de modos) ----------
  function rouletteRarity(): RarityId { let r = Math.random() * 100; for (const [id, w] of ROULETTE_RARITY) { if ((r -= w) < 0) return id; } return "comun"; }
  function rouletteStash(it: Item) { const free = inv.pack.indexOf(null); if (free >= 0) inv.set({ area: "pack", index: free }, it); else dropItem(it); }
  function rouletteRoll() {
    const names: string[] = [];
    for (let i = 0; i < inv.equip.length; i++) {
      const old = inv.equip[i]; if (old && !roulette.uids.has(old.uid)) rouletteStash(old); // botín recogido durante la ruleta: a la mochila
      const it = makeItem(rollWeapon(rouletteRarity())); roulette.uids.add(it.uid); inv.set({ area: "equip", index: i }, it); names.push(displayName(it.spec));
    }
    inv.changed(); toast(t("sv.rouletteNew", { names: names.join(" · ") }));
  }
  function rouletteStart() {
    roulette.saved = [inv.equip[0], inv.equip[1]]; roulette.savedActive = inv.active; roulette.uids.clear(); roulette.active = true; roulette.t = ROULETTE_EVERY - ROULETTE_FIRST;
    // Se empieza con las manos vacías (puños): las armas llegan con la ruleta, la primera a los 5 s.
    for (let i = 0; i < inv.equip.length; i++) inv.set({ area: "equip", index: i }, null);
    inv.active = 0; inv.changed();
  }
  function rouletteEnd() {
    if (!roulette.active) return; roulette.active = false;
    for (let i = 0; i < inv.pack.length; i++) { const it = inv.pack[i]; if (it && roulette.uids.has(it.uid)) inv.set({ area: "pack", index: i }, null); }
    const kept: Item[] = [];
    for (let i = 0; i < inv.equip.length; i++) { const it = inv.equip[i]; if (it && !roulette.uids.has(it.uid)) kept.push(it); inv.set({ area: "equip", index: i }, roulette.saved[i]); }
    for (const it of kept) rouletteStash(it);
    inv.active = inv.equip[roulette.savedActive] ? roulette.savedActive : Math.max(0, inv.equip.findIndex(Boolean));
    roulette.uids.clear(); inv.changed(); toast(t("sv.rouletteEnd"));
  }
  /** Al cargar otra partida las armas prestadas ya no existen: se descarta sin devolver nada. */
  function rouletteCancel() { roulette.active = false; roulette.uids.clear(); }
  /** Lo mismo con cualquier préstamo: al acabar el modo no pueden «volver» las armas de la partida anterior a la nueva. */
  function loanCancel() { rouletteCancel(); if (dailyRun.active) { dailyRun.active = false; waves.forceMod = null; } }
  // ---------- Reto diario (contenido 03/12): Supervivencia con arena, arma prestada y modificador del día ----------
  const dailyRun = { active: false, kills: 0, saved: [null, null] as (Item | null)[], savedActive: 0, uid: -1 };
  function dailyLoanStart(d: Daily) {
    dailyRun.saved = [inv.equip[0], inv.equip[1]]; dailyRun.savedActive = inv.active;
    const spec = gen.generate(d.weaponSeed, d.weapon, "rara"); spec.level = inv.progress.level; gen.refresh(spec);
    const it = makeItem(spec); dailyRun.uid = it.uid;
    inv.set({ area: "equip", index: 0 }, it); inv.set({ area: "equip", index: 1 }, null); inv.active = 0; inv.changed();
  }
  function dailyLoanEnd() {
    for (let i = 0; i < inv.pack.length; i++) if (inv.pack[i]?.uid === dailyRun.uid) inv.set({ area: "pack", index: i }, null);
    const kept: Item[] = [];
    for (let i = 0; i < inv.equip.length; i++) { const it = inv.equip[i]; if (it && it.uid !== dailyRun.uid) kept.push(it); inv.set({ area: "equip", index: i }, dailyRun.saved[i]); }
    for (const it of kept) rouletteStash(it); // (lo recogido durante el reto, a la mochila)
    inv.active = inv.equip[dailyRun.savedActive] ? dailyRun.savedActive : Math.max(0, inv.equip.findIndex(Boolean)); inv.changed();
  }
  /** Cadena semanal: avanza la etapa si toca y avisa. */
  function chain(kind: ChainKind, v: number) {
    challenges = refreshChallenges(challenges, new Date());
    if (!chainEvent(challenges, kind, v)) return;
    toast(t(chainDone(challenges) ? "ch.weekDone" : "ch.stageDone", { n: challenges.stage, of: WEEK_CHAIN.length })); autosave();
  }
  function startSurvival(daily?: Daily) {
    withLoading([t("load.dest.survival"), `arena-${survOpt.theme}`, t(`ar.${survOpt.theme}`)], () => {
      session.event("inicio", { modo: "supervivencia" });
      if (raid.active) return;
      const at = world.survivalAt; sfx.reset();
      player.pos.copy(at.pos); player.vel.set(0, 0, 0); player.yaw = at.yaw; player.pitch = 0;
      // La arena se monta ahora, con la pantalla visible, en vez de aparecer en el primer fotograma jugable.
      if (daily) { dailyRun.active = true; dailyRun.kills = 0; waves.forceMod = daily.mod; dailyLoanStart(daily); }
      php.reset(); arena.set(generateArena(daily ? daily.arena : (Math.random() * 2 ** 31) | 0, arena.bounds, 22, survOpt.theme), true, player.pos); waves.start();
      modoSnap = { cr0: inv.credits, rec0: inv.records.survival, kills: 0 }; // modos-resumen
      streak.reset(); impulse.reset(); waveObj.begin(0, gameTime);
      toast(daily ? t("ch.go", { m: t(`wm.${daily.mod}`), w: t(`type.${daily.weapon}`) }) : t("ui.wavesGo"));
      if (survOpt.roulette && !daily) rouletteStart();
    });
  }
  function leaveSurvival() {
    const n = waves.index + 1; if (n > inv.records.survival) { inv.records.survival = n; checkSpiritUnlock(); } // récord: mejor oleada alcanzada
    finishHallRun(php.value > 0, { mode: "survival", won: php.value > 0, kills: modoSnap?.kills ?? 0, credits: Math.max(0, inv.credits - (modoSnap?.cr0 ?? inv.credits)), recordBroken: inv.records.survival > (modoSnap?.rec0 ?? Infinity) }); // modos-resumen: vivo al salir = ganada; el pago del reto diario va después y no cuenta
    waves.stop(); sfx.reset(); nades.clear(); energia.clear(); magneto.clear(); gadgets.clear(); remote.clear(); php.reset(); streak.reset(); impulse.reset(); waveObj.begin(0, gameTime); arena.dropEvent(); toHall(); tidyAfterRun(); // (ni las granadas ni lo desplegado viajan al hall; sale sin pantalla de carga, por muerte y por toHub)
    toast(t("sv.end", { n }));
    setTimeout(() => achCheck(), 2600);
    if (dailyRun.active) {
      dailyRun.active = false; waves.forceMod = null; dailyLoanEnd();
      challenges = refreshChallenges(challenges, new Date());
      const r = finishDaily(challenges, n, dailyRun.kills); earn(r.credits);
      toast(t(r.credits ? "ch.paid" : r.record ? "ch.record" : "ch.done", { s: r.score.toLocaleString(), c: r.credits, b: challenges.best.toLocaleString() }));
    }
    autosave();
  }
  /** Botón de pausa «Volver al hall»: sale del modo en curso (como rendirse; en el hack, si se puede, extrae). */
  function toHub() {
    if (shaft.active) { const best = shaft.s?.best ?? 0; shaft.die(); shaftEnd(null, best); }
    else if (torre.active) torreFin("left");
    else if (hunt.active) huntEnd("left");
    else if (hack.active) hackEnd(hack.extractable);
    else if (dmode.active) defenseEnd();
    else if (raid.active) { toast(t("rd.left2")); if (run) run.result = "left"; returnHub(false); }
    else if (waves.active) leaveSurvival();
    // Si hay resumen pendiente, su botón «Aceptar» es el que encadena la carga (muerte → resumen → hall).
    if (summaryPending || state === "raidmenu") return;
    withLoading([t("load.dest.hall"), "hall"], () => resume());
  }
  // ---------- Campaña «Into the ProcNet» (encargo 74): 8 etapas × 10 niveles, desafíos y jefe por etapa ----------
  /** Empieza un nivel de la campaña (si está desbloqueado). Devuelve si ha empezado. La semilla es nueva en cada intento. */
  function startCampaign(id: string, seed = (Math.random() * 2 ** 31) | 0) {
    const at = levelPos(id);
    return withLoading([at ? t(`cp.st.e${at.e}`) : "", at?.e === 1 ? `nivel-${at.n}` : `etapa-${STAGES[(at?.e ?? 1) - 1].theme}`, t("load.dest.campaign", { e: at?.e ?? 0, n: at?.n ?? 0 })], () => {
      if (!at || !isUnlocked(camp, id)) return false;
      const L = campaignLevel(at.e, at.n, seed); /* (etapas 1-3: niveles a mano, procnetlevels.ts) */ // (los objetivos, las salas y el modificador se sortean en cada intento)
      session.event("inicio", { modo: "campana", nivel: id });
      beginRun("campaign"); if (run) run.level = id;
      const cr = new CampaignRun(L, planLevel(L, seed));
      const ch = rollChallenge(L, (Math.random() * 2 ** 31) | 0); cr.setChallenge(ch);
      mobs.mod = L.mod; php.noRegen = L.mod === "noregen";
      const spawn = raid.startCampaign(cr, seed);
      mobs.index = L.difficulty * 5 + (at.e - 1) * 2 + (at.n - 1); // (nivel de los enemigos: sube con cada etapa y cada nivel)
      player.pos.copy(spawn.pos); player.vel.set(0, 0, 0); player.yaw = spawn.yaw; player.pitch = 0; player.gravityMult = 1;
      php.reset(); waves.stop(); toast(t("cp.start", { e: at.e, n: at.n, name: t(`cp.st.e${at.e}`) }));
      campWeaponUid = inv.current?.uid ?? null; campHp = php.value;
      if (ch) setTimeout(() => { if (raid.campaign === cr) toast(t("cp.chStart", { c: challengeText(ch), r: ch.reward })); }, 900);
      if (L.kind && L.kind !== "normal" && !nivelDe(id)) /* (en los hechos a mano el tipo es solo del reparto) */ setTimeout(() => { if (raid.campaign) toast(t("cp.kindStart", { k: t(`cp.kind.${L.kind}`), w: t(`cp.kindw.${L.kind}`) })); }, 1600);
      if (L.mod) setTimeout(() => { if (raid.campaign && mobs.mod) toast(t("wm.start", { m: t(`wm.${mobs.mod}`), d: t(`wm.d.${mobs.mod}`) })); }, 2600);
      return true;
    });
  }
  /** Coloca un arma ganada (ver `stowLoot`): ranuras y mochila primero, luego el almacén, sin perderla si todo está lleno. */
  function stow(it: Item) {
    if (torreInv) { if (!inv.add(it)) pickups.spawn(it, player.pos.clone().setY(player.pos.y + 1), new THREE.Vector3(-Math.sin(player.yaw) * 1.6, 1.4, -Math.cos(player.yaw) * 1.6), { expires: LOOT.expireSeconds }); return; } // (en el Descenso, nada llega al almacén sin pagar el envío)
    stowLoot(inv, it);
  }
  /** Nivel superado: recompensas (créditos, arma de la rareza del nivel; épica garantizada del jefe de cada etapa y legendaria la primera vez del jefe final), desafíos y desbloqueo. */
  /** Raid: un edificio en mitad de un patio, con un encargo (autor/edificio.ts). Misma semilla, mismo sitio. */
  function startEdificio(seed = (Math.random() * 2 ** 31) | 0, o: { dificultad?: 0 | 1 | 2; mision?: Mision; tipo?: TipoEdificio; hora?: Hora } = { dificultad: settings.dificultad, tipo: edOpt.tipo || undefined }, fijo: Fija | null = null) {
    return withLoading([t("load.dest.edificio"), `raid-${o.tipo ?? "torre"}`, o.tipo ? t(`ed.t.${o.tipo}`) : ""], () => {
      const dif = o.dificultad ?? 1, r = generaRaid(seed, { ...o, dificultad: dif }), tipo = ({ limpiar: "clear", datos: "hack", bomba: "sabotage", rehen: "rescue", mando: "eliminate" } as const)[r.mision];
      session.event("inicio", { modo: "raid", semilla: seed, edificio: r.tipo, mision: r.mision, dificultad: dif }); beginRun("edificio"); if (run) { run.level = t(`ed.t.${r.tipo}`); run.fijo = !!fijo; run.otra = (gana) => { if (gana) startEdificio(undefined, { ...o, mision: undefined }); else startEdificio(seed, o, fijo); }; } edif = { r, dif, fijo };
      const L: CampaignLevel = { id: r.nivel.id, theme: r.hora === "alba" ? "archive" : "citadel", rooms: 1, difficulty: dif, mod: null, objectives: [{ type: tipo }, { type: "extract" }], reward: { credits: 0, rarity: "rara", firstBonus: 0 } } as unknown as CampaignLevel;
      const cr = new CampaignRun(L, { level: L, seed, rooms: [], chestRoom: 0, exit: null }); cr.retos = sorteaRetos(seed, dif, r.enemigos, 240 + r.plantas * 75); const at = raid.startNivel(cr, seed, r.nivel); mobs.index = dif * 5; pon(fijo, cr);
      player.pos.copy(at.pos); player.vel.set(0, 0, 0); player.yaw = at.yaw; player.pitch = 0; restoreGravity(); php.reset(); waves.stop(); campWeaponUid = inv.current?.uid ?? null; campHp = php.value;
      toast(`${r.nivel.nombre![getLang() as "es" | "en"]} · ${t(`ed.m.${r.mision}`)}`); return true;
    }, () => { if (TENSION_ACTIVA) showTensionWarning(tensionRisk(inv)); });
  }
  /** La regla de la partida fija (o ninguna) y el aviso de los tres desafíos. */
  function pon(f: Fija | null, cr: CampaignRun) {
    mobs.mod = f?.mod ?? null; php.noRegen = f?.mod === "noregen"; if (f) setTimeout(() => { if (raid.campaign === cr) toast(t("rt.regla", { m: t(`wm.${f.mod}`), d: t(`wm.d.${f.mod}`) }), 5); }, 5200);
    setTimeout(() => { if (raid.campaign === cr) toast(`${t("rt.retos")}: ${cr.retos.map(challengeText).join(" · ")}`, 6); }, 1500);
  }
  /** Apunta en encargos, récords y premios una partida de Asalto o de Raid que se acaba. */
  function cierra(modo: ModoReto, gana: boolean, clave: string, f: Fija | null) {
    const cr = raid.campaign, ahora = new Date(); if (!cr || !run) return; retos = refrescaRetos(retos, ahora); const ok = cr.retos.map((c) => ({ c, si: gana && cr.challengeState(c)?.met === true })), n = ok.filter((o) => o.si).length; let pago = ok.reduce((s, o) => s + (o.si ? o.c.reward : 0), 0);
    const hechos: Encargo[] = apunta(retos, { modo, gana, s: cr.t, bajas: run.kills, cabeza: run.heads, cerca: cr.closeKills, golpes: cr.meleeKills, cofres: raid.lugar?.cofres.filter((q) => q.userData.open).length ?? 0, retos: n }, ahora); pago += hechos.reduce((s, e) => s + e.credits, 0);
    const filas = ok.map((o) => ({ k: `${o.si ? "✓" : "✗"} ${challengeText(o.c)}`, txt: o.si ? `+${o.c.reward} ${t("unit.cr")}` : "—" })); if (gana) { const rec = tiempo(retos, clave, cr.t); filas.push({ k: t("rt.mejor"), txt: `${minutos(retos.tiempos[clave])}${rec ? ` · ${t("rt.record")}` : ""}` }); }
    if (gana && f) { const p = acabaFija(retos, f, cr.t); if (p.premio) { const it = makeItem(rollWeapon(p.premio.rarity)); stow(it); pago += p.premio.credits; filas.push({ k: t(`rt.${f.plazo}`), txt: `${it.spec.name} · +${p.premio.credits} ${t("unit.cr")}` }); } }
    for (const e of hechos) filas.push({ k: `${t("rt.encargo")}: ${t(`rt.p.${e.pide}`, { n: e.meta })}`, txt: `+${e.credits} ${t("unit.cr")}` }); run.filas = filas; if (pago) earn(pago); autosave();
  }
  function edificioWin() {
    const antes = edificiosAbiertos(retos.tiempos); cierra("raid", true, `raid:${edif!.r.tipo}`, edif!.fijo); for (const id of edificiosAbiertos(retos.tiempos)) if (!antes.includes(id)) { run?.filas?.push({ k: t("ed.nuevo"), txt: t(`ed.t.${id}`) }); toast(`${t("ed.nuevo")}: ${t(`ed.t.${id}`)}`, 5); } const { r, dif } = edif!, D = RAID_DIFF[dif], k = 0.9 + r.plantas * 0.12, rarity = (D.rarity === "legendaria" && Math.random() < 0.5 ? "epica" : D.rarity) as RarityId, it = makeItem(rollWeapon(rarity)); if (rarity === "legendaria") session.event("botin-legendario"); stow(it);
    const cr = Math.round((150 + 14 * inv.progress.level) * D.cr * k * curPerks.fortune); earn(cr); gainXp(xpToNext(inv.progress.level) * D.xp * k); music.sting("victory"); toast(t("ed.won", { n: it.spec.name, c: cr })); chain("raid", 1); if (run) { run.loot = it.spec.name; run.lootColor = it.spec.rarity.color; run.result = "won"; }
    inv.raidsDone++; raidReturnT = 6;
  }
  /** Asalto: un nivel entero como los de la campaña, distinto en cada semilla (autor/asalto.ts). */
  /** Lo que se juega al pulsar Empezar: el escenario elegido (o uno cualquiera de los abiertos), con la longitud que le toca. */
  function pideAsalto(): PedidoAsalto { const ab = asaltosAbiertos(retos.tiempos), sitio = asOpt.sitio && ab.includes(asOpt.sitio) ? asOpt.sitio : ab[Math.floor(Math.random() * ab.length)]; return { dificultad: settings.dificultad, sitio, largo: largoAsalto(sitio) }; }
  function startAsalto(seed = (Math.random() * 2 ** 31) | 0, o: PedidoAsalto = pideAsalto(), fijo: Fija | null = null) {
    return withLoading([t("load.dest.raid"), `asalto-${o.sitio ?? "central"}`], () => {
      const dif = o.dificultad ?? 1, r = generaAsalto(seed, { ...o, dificultad: dif }), T = { corriente: "power", tarjeta: "retrieve", datos: "hack", valvulas: "sabotage", mando: "eliminate" } as const, F = { jefe: "eliminate", aguantar: "defend", cargas: "destroy" } as const;
      session.event("inicio", { modo: "asalto", semilla: seed, sitio: r.sitio, largo: r.largo, tareas: r.tareas.join("+"), cierre: r.cierre, dificultad: dif }); beginRun("raid"); if (run) { run.level = r.nivel.nombre![getLang() as "es" | "en"]; run.fijo = !!fijo; run.otra = (gana) => { if (gana) startAsalto(); else startAsalto(seed, o, fijo); }; } asal = { r, dif, fijo };
      const L: CampaignLevel = { id: r.nivel.id, theme: ({ hospital: "biolab", datos: "datacore", puerto: "foundry", central: "reactor", cuartel: "citadel", sede: "archive", laboratorio: "biolab", depuradora: "foundry" } as const)[r.sitio], rooms: 1, difficulty: dif, mod: null, objectives: [...r.tareas.map((q) => ({ type: T[q] })), { type: F[r.cierre] }, { type: "extract" }], reward: { credits: 0, rarity: "rara", firstBonus: 0 } } as unknown as CampaignLevel;
      const cr = new CampaignRun(L, { level: L, seed, rooms: [], chestRoom: 0, exit: null }); cr.retos = sorteaRetos(seed, dif, r.enemigos, r.nivel.contrarreloj ?? 540); const at = raid.startNivel(cr, seed, r.nivel); mobs.index = dif * 5; pon(fijo, cr); creditsHud();
      player.pos.copy(at.pos); player.vel.set(0, 0, 0); player.yaw = at.yaw; player.pitch = 0; restoreGravity(); php.reset(); waves.stop(); campWeaponUid = inv.current?.uid ?? null; campHp = php.value; toast(r.nivel.nombre![getLang() as "es" | "en"]); return true;
    }, () => { if (TENSION_ACTIVA) showTensionWarning(tensionRisk(inv)); });
  }
  const LARGO_K: Record<Largo, number> = { corto: 0.7, medio: 1.15, largo: 1.6 };
  function asaltoWin() {
    const antes = asaltosAbiertos(retos.tiempos); cierra("asalto", true, `asalto:${asal!.r.sitio}`, asal!.fijo);
    for (const id of asaltosAbiertos(retos.tiempos)) if (!antes.includes(id)) { const n = SITIOS[id].nombre[getLang() as "es" | "en"]; run?.filas?.push({ k: t("rd.nuevo"), txt: n }); toast(`${t("rd.nuevo")}: ${n}`, 5); }
    const { r, dif } = asal!, D = RAID_DIFF[dif], k = LARGO_K[r.largo], rarity = (D.rarity === "legendaria" && Math.random() < 0.5 ? "epica" : D.rarity) as RarityId, it = makeItem(rollWeapon(rarity)); if (rarity === "legendaria") session.event("botin-legendario"); stow(it);
    const cr = Math.round((150 + 14 * inv.progress.level) * D.cr * k * curPerks.fortune); earn(cr); gainXp(xpToNext(inv.progress.level) * D.xp * k); music.sting("victory"); toast(t("rd.won", { n: it.spec.name, c: cr })); chain("raid", 1); if (run) { run.loot = it.spec.name; run.lootColor = it.spec.rarity.color; run.result = "won"; }
    inv.raidsDone++; raidReturnT = 6;
  }
  function asaltoFin() { cierra("asalto", false, "", null); if (raid.campaign) raid.campaign.failed = true; toast(t("rd.lost")); returnHub(false); }
  function edificioFin() { cierra("raid", false, "", null); if (raid.campaign) raid.campaign.failed = true; toast(t("ed.lost")); returnHub(false); }
  function campaignWin() {
    const cr = raid.campaign!, id = cr.level.id, at = levelPos(id), res = finishLevel(camp, cr.level, cr.result()); camp = res.state; const R = res.rewards;
    const credits = Math.round(R.credits * curPerks.fortune); earn(credits);
    let loot = "";
    // Primera vez que se supera un nivel: si queda un tipo de arma disponible que no ha tenido nunca, se estrena aquí
    progreso.anota(inv.all.map((x) => x.spec)); const estreno = R.firstClear && !R.guaranteed ? progreso.estreno() : null;
    const it = deliverCampaignLoot(R, inv, (rarity) => makeItem(rollWeapon(rarity, estreno)));
    if (it) { loot = it.spec.name; if (run) { run.loot = it.spec.name; run.lootColor = it.spec.rarity.color; } if (it.spec.rarity.id === "legendaria") session.event("botin-legendario"); }
    progreso.anota(inv.all.map((x) => x.spec));
    if (R.rarity && cr.level.kind === "vault") { const extra = makeItem(rollWeapon(R.rarity)); stow(extra); setTimeout(() => toast(t("cp.vaultLoot", { n: extra.spec.name })), 900); }
    gainXp(xpToNext(inv.progress.level) * (0.35 + 0.1 * ((at?.n ?? 1) - 1) + 0.1 * ((at?.e ?? 1) - 1)));
    music.sting("levelDone"); toast(t("cp.won", { c: credits, n: loot }));
    if (R.firstClear && at && TOKEN_LEVELS.includes(at.n)) { inv.progress.superTokens = Math.min(MAX_SUPER_TOKENS, (inv.progress.superTokens ?? 0) + 1); setTimeout(() => toast(t("sp.tokenEarned", { n: 1 })), 1600); }
    gainData(FORGE.campaignPerLevel * (at?.e ?? 1) * (R.firstClear ? 2 : 1));
    if (R.guaranteed) setTimeout(() => toast(t("cp.legendary")), 1200);
    if (R.challenge) setTimeout(() => toast(t("cp.chWon", { c: challengeText(R.challenge!), r: R.challenge!.reward })), 1800);
    if (R.unlocked) { const nx = levelPos(R.unlocked); setTimeout(() => toast(t("cp.unlocked", { n: nx?.n ?? 0, name: t(`cp.st.e${nx?.e ?? 1}`) })), 2400); }
    if (campaignDone(camp)) setTimeout(() => checkSpiritUnlock(), 3200); // (tras los avisos de la campaña, por si cae la tercera condición)
    if (run) { run.result = "won"; run.challenge = R.challenge ? challengeText(R.challenge) : undefined; }
    chain("raid", 1);
    raidReturnT = 6;
  }
  /** Caída en un nivel de la campaña: cuenta el intento, sin botín. */
  function campaignEnd() {
    const cr = raid.campaign; if (cr) { cr.failed = true; camp = finishLevel(camp, cr.level, cr.result()).state; }
    toast(t("cp.lost")); returnHub(false);
  }
  // ---------- Cacería del clon (contenido 03/12, punto 3): distrito de ciudad procedural; se entra desde el ordenador de incursiones ----------
  const hunt = new CloneHunt(scene, {
    colliders: world.colliders, shootables: world.shootables, low: settings.quality === "low",
    spawn: (kind, pos) => mobs.spawnAt(kind as never, pos),
    player: () => ({ pos: player.pos, eye: new THREE.Vector3(player.pos.x, player.pos.y + player.eye, player.pos.z), vel: player.vel, grounded: player.onGround }),
    weapon: () => { const s = inv.equip[inv.active]?.spec; return s ? { dano: s.stats.dano, cadencia: s.stats.cadencia, type: s.type, pellets: PELLETS[claseDe(s)] ?? 1 } : null; },
    hurt: (dmg, from) => hurtPlayer(dmg, "orb", from),
    tracer: (a, b, color) => (gun as unknown as { tracer(a: THREE.Vector3, b: THREE.Vector3, c: string, life?: number): void }).tracer(a, b, color, 0.06),
    shotSound: (at, type) => {
      const eye = camera.getWorldPosition(new THREE.Vector3()), quat = camera.getWorldQuaternion(new THREE.Quaternion());
      if (type === "zip") { const l = soundManifest?.efectos.lanzar_granada; if (l?.length) playSampleAt(sample(l[Math.floor(Math.random() * l.length)]), 0.55, at, eye, quat); return; }
      // (E17: de 10 a 24 m se mezcla y desde 24 m suena solo el eco de distancia `lejano` del pack, que no se usaba;
      //  antes todo disparo del clon iba con la muestra seca, que a 24-80 m quedaba 20-31 dB por debajo de uno cercano)
      const p = soundManifest ? pickRemoteShot(soundManifest, type, at.distanceTo(eye), Math.random) : null;
      if (p?.main) playSampleAt(sample(p.main), p.mainGain, at, eye, quat, { rate: p.rate });
      if (p?.eco) playSampleAt(sample(p.eco), p.ecoGain, at, eye, quat, { rate: p.rate, rolloff: p.rolloff });
    },
    toast: (m) => toast(m), t: (k, v) => t(k, v),
    onWin: () => { if (hunt.active) { raidReturnT = -1; setTimeout(() => { if (hunt.active) huntEnd("won"); }, 3500); toast(t("hu.won")); } },
    onExtract: () => huntEnd("extracted"),
    onHack: () => lootChime(3), // (confirmación al cerrar un terminal: sonido, sin flashes)
  });
  function startHunt() {
    withLoading([t("load.dest.hunt"), "hunt"], () => {
      session.event("inicio", { modo: "cacería" });
      beginRun("hunt");
      mobs.mod = null; mobs.index = 10; php.noRegen = false; waves.stop(); sfx.reset();
      // (03/12: sin regalo) La cacería usa el equipamiento que lleves puesto, como cualquier modo: si no traes
      // gancho, no subes a los tejados a golpe de gancho. Nada de gadget añadido por el modo.
      const at = hunt.start((Math.random() * 2 ** 31) | 0);
      player.pos.copy(at.pos); player.vel.set(0, 0, 0); player.yaw = at.yaw; player.pitch = 0;
      php.reset(); toast(t("hu.go"));
    });
  }
  /** Fin de la cacería: premio al ganar (créditos, datos y experiencia), poco al extraer; vuelta al hall con resumen. */
  function huntEnd(result: "won" | "lost" | "extracted" | "left") {
    if (!hunt.active) return;
    session.event("fin-cacería", { resultado: result });
    if (result === "won") { ach.add(achs, "hunts"); earn(400 + inv.progress.level * 10); inv.data += 30; gainXp(600); }
    else if (result === "extracted") earn(60);
    if (run) run.result = result;
    hunt.end(); mobs.stop(); sfx.reset();
    creditsHud(); finishHallRun(result === "won");
    const pc = world.interactables.find((i) => i.id === "raid")!.position;
    player.pos.set(pc.x - 2.5, 0, pc.z); player.vel.set(0, 0, 0); player.yaw = Math.PI / 2; player.pitch = 0;
    php.reset(); autosave();
    if (run) { summaryPending = true; setTimeout(showRunSummary, 400); }
  }
  /** "Ordenador" del terminal/extracción en pantalla: anillo de progreso grande, tecla y estado. Sin flashes. */
  function renderHuntTerm() {
    const el = $("huntterm"); if (!el) return;
    const ui = hunt.active ? hunt.huntUi() : null;
    if (!ui) { el.hidden = true; el.innerHTML = ""; return; }
    el.hidden = false; el.dataset.kind = ui.kind; el.dataset.state = ui.phase;
    const key = input.device === "pad" ? (padName(input.padBinds.useReload) ?? "Ⓧ") : (input.binds.use.replace(/^Key/, "") || "E");
    const pct = Math.round(ui.frac * 100);
    if (ui.kind === "extract") {
      const label = ui.phase === "done" ? t("hu.exDone") : t("hu.extractingTitle");
      el.innerHTML = `<div class="ht-ring" style="--p:${ui.frac}"><i><b>${pct}%</b></i></div><div class="ht-label">${label}</div><div class="ht-sub">${t("hu.exSub")}</div>`;
      return;
    }
    const label = ui.phase === "done" ? t("hu.hackedTitle") : ui.phase === "hacking" ? t("hu.hackingTitle") : t("hu.terminalTitle");
    const sub = ui.phase === "done" ? t("hu.hackedSub") : `${t("hu.holdFor")} <kbd>${key}</kbd>`;
    el.innerHTML = `<div class="ht-ring" style="--p:${ui.frac}"><i><kbd>${ui.phase === "done" ? "✓" : key}</kbd></i></div><div class="ht-label">${label}</div><div class="ht-sub">${sub}</div>`;
  }
  function startRaid() {
    withLoading([t("load.dest.raid"), "asalto-central"], () => {
      session.event("inicio", { modo: "incursion" });
      beginRun("raid");
      mobs.mod = null; php.noRegen = false;
      // (?sala=trial fuerza una sala temática concreta: capturas y pruebas manuales)
      const forced = new URLSearchParams(location.search).get("sala");
      const at = raid.start((Math.random() * 2 ** 31) | 0, { ...raidOpt, objectives: true, secrets: true, ...(forced ? { forceStyle: forced as RoomStyle } : {}) });
      creditsHud();
      mobs.index = raidOpt.difficulty * 5; // (nivel de los enemigos: +1 por cada 5)
      player.pos.copy(at.pos); player.vel.set(0, 0, 0); player.yaw = at.yaw; player.pitch = 0;
      php.reset(); waves.stop(); toast(t("rd.go"));
    }, () => { if (TENSION_ACTIVA) showTensionWarning(tensionRisk(inv)); }); // aviso ~4 s cuando la pantalla de carga ya se ha cerrado (encargo 82b)
  }
  // ---------- Defensa del núcleo: construir entre oleadas en las plataformas y aguantar con el núcleo en pie ----------
  // ---------- SHAFT// (81c): ascensor sin fin; cada planta es una sala de nodo y la cabina viaja con el jugador ----------
  const shaft: ShaftRun = new ShaftRun(scene, world.colliders, {
    build(seed, ev, floor) {
      const diff = shaftDifficulty(floor, inv.progress.level), r = seedRng(seed);
      let enemies: string[] = [];
      const empty = SHAFT_EMPTY.includes(ev.id);
      if (ev.kind !== "loot" && !empty) {
        const mix = SHAFT_MIX[ev.id], pool = mix ? mix.keys : roomEnemies(r, Math.min(3, floor % 4), 4, Math.min(2, Math.floor(floor / 8)));
        const n = Math.round((SHAFT_HALF.includes(ev.id) ? Math.max(2, Math.ceil(diff.wave / 2)) : diff.wave) * (mix?.k ?? 1));
        for (let i = 0; i < n; i++) enemies.push(pool[i % pool.length]);
        if (ev.id === "warden") enemies = ["warden", ...enemies.slice(0, 3)];
      }
      mobs.index = Math.round(floor * 1.5); mobs.mod = diff.modifiers ? (["fast", "tough"] as const)[floor % 2] : null;
      // (04/12, notas: «bajas del ascensor y tienes que entrar en una sala como otra cualquiera»): en las plantas de
      // combate la sala es de varias alturas y la cabina se abre DENTRO de ella, junto a la pared de la entrada
      const fight = (ev.kind === "combat" || ev.kind === "boss") && !SHAFT_CLEAR.includes(ev.id);
      const at = raid.startNode(seed, ev.kind === "loot" && !empty ? "loot" : "fight", enemies, 0, floor % 5, false, SHAFT_CLEAR.includes(ev.id), fight);
      if (!fight || !raid.map) return at;
      const [a, b] = raid.map.rooms, dir = new THREE.Vector3(b.cx - a.cx, 0, b.cz - a.cz).normalize(), half = Math.abs(dir.x) > 0.5 ? b.w / 2 : b.d / 2;
      return { pos: new THREE.Vector3(RAID_ORIGIN.x + b.cx, 0, RAID_ORIGIN.z + b.cz).addScaledVector(dir, -(half - 3.6)), yaw: Math.atan2(-dir.x, -dir.z) };
    },
    done: (): boolean => shaftEv.done() ?? (raid.nodeDone && mobs.living === 0),
    arrive: (ev, floor) => shaftEv.begin(ev, floor),
    closed: () => { shaftEv.end(); shaftRadio(); },
    lockedOutWave() {
      const keys = roomEnemies(Math.random, 1, 4, 0).slice(0, 4);
      keys.forEach((k, i) => { const a = (i / keys.length) * Math.PI * 2; mobs.spawnAt(mobs.tropa(k) as never, player.pos.clone().add(new THREE.Vector3(Math.cos(a) * 7, 0, Math.sin(a) * 7))); });
    },
    restock() { php.reset(); if (pouch.g) pouch.charges = pouch.g.charges; },
    say(key, p) { const q = { ...p }; if (typeof q.e === "string") q.e = t(q.e); toast(t(key, q)); },
    shake(k) { if (settings.screenShake) shake = Math.min(0.5, shake + k); },
  });
  // 81d: lo propio de cada evento de planta (armero, cápsula, gas, eco, dos puertas, contrato, asalto a la cabina)
  /** SHAFT//: la IA del hall comenta por radio cada pocas plantas (texto; voz pendiente). */
  let shaftRadioN = 0;
  function shaftRadio() {
    const s = shaft.s; if (!s || !shaft.active || s.phase !== "travel" || s.floor % 3 !== 0) return;
    const k = s.floor >= 10 && shaftRadioN % 2 ? `sh.ai.deep.${Math.floor(Math.random() * 3)}` : `sh.ai.${Math.floor(Math.random() * 6)}`;
    shaftRadioN++; toast(`◈ ${t(k, { n: s.floor + 1 })}`);
  }
  /** Espacios que no parten línea (el HUD de SHAFT// se parte entre datos, no dentro de uno). */
  const nbsp = (x: string) => x.replace(/ /g, " ").replace(/⏱/g, "⏱⁠");
  const shaftEv: ShaftEvents = new ShaftEvents(scene, {
    room() { const r = raid.map?.rooms[1]; return r ? { center: new THREE.Vector3(RAID_ORIGIN.x + r.cx, 0, RAID_ORIGIN.z + r.cz), w: r.w, d: r.d } : null; },
    cabin: (x, y, z): THREE.Vector3 => shaft.world(x, y, z),
    pool(n, elite) {
      const floor = shaft.s?.floor ?? 1, keys = roomEnemies(Math.random, elite ? 3 : Math.min(3, floor % 4), 4, elite ? 2 : Math.min(2, Math.floor(floor / 8)));
      return Array.from({ length: n }, (_, i) => keys[i % keys.length]);
    },
    spawn: (k, at) => mobs.spawnAt(k as never, at),
    alive: (h) => (h as Dummy).alive,
    living: () => mobs.living,
    weapon(at, min) { const rar: RarityId = min === "epica" || Math.random() < 0.15 ? "epica" : "rara"; return pickups.spawn(makeItem(rollWeapon(rar)), at, new THREE.Vector3(), { compile: true }); },
    taken: (h) => !pickups.list.includes(h as never),
    discard(h) { if (pickups.list.includes(h as never)) pickups.remove(h as never); },
    supply() {
      php.reset(); if (pouch.g) pouch.charges = pouch.g.charges; if (inv.gadget) gpouch.charges = inv.gadget.charges;
      for (const it of inv.equip) if (it) it.ammo = it.spec.stats.cargador;
      if (gun.item) addUbglAmmo(gun.item.spec);
      inv.changed(); const l = soundManifest?.efectos.recoger_municion; if (l?.length) playSample(sample(l[0]), 0.5);
    },
    hurt: (dmg, element) => hurtPlayer(dmg, "melee", undefined, "otro", element), // (fuego, gas y láser del ascensor: no van al cebo)
    bonus(c) { if (shaft.s) shaft.s.credits += c; },
    loot(at, n) { for (let i = 0; i < n; i++) dropLoot("big", at.clone().add(new THREE.Vector3((i - (n - 1) / 2) * 0.8, 0, 0))); },
    glitch(k) { renderer.domElement.style.filter = k > 0 ? `hue-rotate(${Math.round(60 + Math.random() * 120)}deg) contrast(${(1 + k * 0.6).toFixed(2)}) saturate(${(1 + k).toFixed(2)})` : ""; renderer.domElement.style.transform = k > 0.4 ? `translateX(${Math.round((Math.random() - 0.5) * 10 * k)}px)` : ""; },
    hatch: (open) => shaft.hatch(open),
    say(key, p) { const q = { ...p }; if (typeof q.e === "string") q.e = t(q.e); toast(t(key, q)); },
    spend(c) { if (!shaft.s || shaft.s.credits < c) return false; shaft.s.credits -= c; return true; },
    dark(k) { if (k <= 0) applyLook(); else renderer.toneMappingExposure = (settings.night ? 1.25 : 1) * (1 - k * (1 - SHAFT_EV.blackoutExposure)); },
    heads() {
      const out: THREE.Vector3[] = [];
      for (const d of dummies) if (d.alive && !d.respawn && d.group.visible && d.group.position.distanceTo(player.pos) < 60) out.push(d.group.position.clone().setY(d.group.position.y + (d.kind.top ?? 1.8) * (d.kind.scale ?? 1) - 0.18));
      return out;
    },
    stance: () => ({ feetY: player.pos.y, crouched: player.crouchK > 0.5 }),
    destroy(h) { const d = h as Dummy; if (d.alive) d.damage(1e9, null, false, d.center); },
    buff(b) { shaftBuff = b; applyPerks(); },
    hallProps(n) {
      // Muebles reconocibles del hall (cofre, banco, armario, tablones, puestos, radio…): clones sin luces
      const seen = new Set<THREE.Object3D>(), out: THREE.Object3D[] = [];
      for (const i of world.interactables) {
        if (out.length >= n || seen.has(i.object) || i.id === "furniture") continue; seen.add(i.object);
        const c = i.object.clone(true); const lights: THREE.Object3D[] = [];
        c.traverse((o) => { if ((o as THREE.Light).isLight) lights.push(o); });
        for (const l of lights) l.removeFromParent();
        c.position.set(0, 0, 0); c.rotation.set(0, 0, 0); out.push(c);
      }
      return out;
    },
    ghostWeapon(i, into) {
      const specs = [...inv.equip, ...inv.pack].filter((x): x is Item => !!x).map((x) => x.spec);
      const spec = specs[i]; if (!spec) return false;
      asm.assemble(spec).then((b) => { if (into.parent) into.add(b.group); }).catch(() => undefined);
      return true;
    },
  });
  function startShaft() {
    withLoading([t("load.dest.shaft"), "shaft"], () => {
      session.event("inicio", { modo: "shaft" });
      mobs.mod = null; php.noRegen = false; waves.stop(); sfx.reset();
      shaftEv.reset(); const at = shaft.start((Math.random() * 2 ** 31) | 0);
      modoSnap = { cr0: inv.credits, rec0: inv.records.shaft, kills: 0 }; // modos-resumen
      player.pos.copy(at.pos); player.vel.set(0, 0, 0); player.yaw = at.yaw; player.pitch = 0;
      php.reset(); toast(t("sh.go"));
    });
  }
  /** Fin de la partida de SHAFT//: récord y, si sales por el botón, lo ganado y el cofre. */
  function shaftEnd(r: { credits: number; xp: number; chest: RarityId } | null, best: number) {
    shaftEv.reset();
    if (best > inv.records.shaft) { inv.records.shaft = best; toast(t("sh.record", { n: best })); }
    chain("shaft", best);
    if (r) {
      earn(r.credits, ""); gainXp(r.xp);
      const it = makeItem(rollWeapon(r.chest)); stow(it); lootChime(3);
      toast(t("sh.left", { c: r.credits, n: it.spec.name }));
    }
    finishHallRun(!!r, { mode: "shaft", won: !!r, kills: modoSnap?.kills ?? 0, credits: Math.max(0, inv.credits - (modoSnap?.cr0 ?? inv.credits)), recordBroken: best > (modoSnap?.rec0 ?? Infinity) }); // modos-resumen: extraer vivo = ganada (salir con el botón pasa r=null, como ya codifica returnHub)
    returnHub(!!r);
  }
  // ---------- SHAFT//, el Descenso: torre infinita por plantas (torre.ts) ----------
  /** Tus armas mientras dura el Descenso (dentro solo llevas la de entrada y lo que encuentres). */
  let torreInv: { equip: (Item | null)[]; pack: (Item | null)[]; active: number; entrada: number; prestada: boolean } | null = null;
  const torreBala = { uid: -1, n: 0 }; let torreMusica = false, torreNegro = false, torreSalida = false, torreSinMapa = false, torreLuz = 1, torreEn = false, torreSaca = -1, torreMano: Item | null = null, torreSalvo = -1;
  /** Onda de un módulo: su daño crece con el arma que llevas, para que siga contando plantas abajo. */
  function torrePulso(o: { radio: number; dano: number } | null, element: "electrico" | "explosive", color: number) {
    if (!o) return; const s = gun.spec, k = s ? Math.max(1, s.stats.dano * (PELLETS[claseDe(s)] ?? 1) / 25) : 1; gun.explode(player.pos.clone().setY(player.pos.y + 0.6), o.dano * k, element, undefined, color, false, o.radio);
  }
  const torre: Torre = new Torre(scene, {
    colliders: world.colliders, origen: RAID_ORIGIN,
    monta(seed, opt, prep, indice) { limpiaSuelo(); mobs.mod = null; const at = raid.start(seed, opt, prep); raid.guiaPuertas = false; mobs.index = indice; return at; },
    jugador: () => ({ pos: player.pos, eye: new THREE.Vector3(player.pos.x, player.pos.y + player.eye, player.pos.z), vel: player.vel, grounded: player.onGround }),
    arma: () => { const s = inv.equip[inv.active]?.spec; return s ? { dano: s.stats.dano, cadencia: s.stats.cadencia, type: s.type, pellets: PELLETS[claseDe(s)] ?? 1 } : null; },
    crea: (k, at) => mobs.spawnAt(k as never, at),
    bautiza: (d, clave = "to.purgador") => { d.apodo = () => t(clave); d.relabel(); },
    jefeSuena(que, at, tam) {
      const M: Record<typeof que, [string, number, number] | string> = { paso: ["purga_paso_", 3, 1.05], ruge: ["purga_rugido_", 3, 0.78], golpe: ["purga_garra_", 2, 0.72], carga: ["purga_carga_", 1, 0.86], boom: "boom", colada: "canon", fuego: "onda", pagina: "haz", rayo: "trueno", estante: "placa", cae: "boom", salta: "pulso" }, q = M[que]; if (typeof q === "string") { fxSounds()?.suena(q as never, at, tam, 0.85); return; }
      const b = sample(`mezcla/${q[0]}${Math.floor(Math.random() * q[1])}.ogg`); if (!b) { void loadSamples(["rugido_0", "rugido_1", "rugido_2", "paso_0", "paso_1", "paso_2", "garra_0", "garra_1", "carga_0"].map((n) => `mezcla/purga_${n}.ogg`)); return; }
      playSampleAt(b, Math.min(1.3, 0.95 * tam), at, camera.getWorldPosition(new THREE.Vector3()), camera.getWorldQuaternion(new THREE.Quaternion()), { rate: q[2] * (0.95 + Math.random() * 0.1), rolloff: que === "ruge" ? 0.5 : 0.8 }); if (que === "golpe") fxSounds()?.suena("boom", at, tam, 0.7);
    },
    salaLejos() { const l = (raid.map?.rooms ?? []).filter((r) => raid.pisada(r.i)).map((r) => new THREE.Vector3(RAID_ORIGIN.x + r.cx, 0, RAID_ORIGIN.z + r.cz)).filter((c) => c.distanceTo(player.pos) > 15).sort((a, b) => a.distanceTo(player.pos) - b.distanceTo(player.pos)); return l[0] && l[0].distanceTo(player.pos) < 48 ? l[0] : null; },
    suelo: (x, z, y) => raid.floorAt(x, z, y), repuebla: (k) => raid.repuebla(k, player.pos), salas: () => raid.cleared, vivos: () => mobs.living,
    hiere: (dmg, de) => { hurtPlayer(dmg, "orb", de); dmgFlash(); }, cura: (k) => { php.value = Math.min(php.max, php.value + php.max * k); },
    trazo: (a, b, color) => (gun as unknown as { tracer(a: THREE.Vector3, b: THREE.Vector3, c: string, life?: number): void }).tracer(a, b, color, 0.06),
    disparo(at, tipo) { const eye = camera.getWorldPosition(new THREE.Vector3()), q = camera.getWorldQuaternion(new THREE.Quaternion()), p = soundManifest ? pickRemoteShot(soundManifest, tipo, at.distanceTo(eye), Math.random) : null; if (p?.main) playSampleAt(sample(p.main), p.mainGain, at, eye, q, { rate: p.rate * 0.86 }); if (p?.eco) playSampleAt(sample(p.eco), p.ecoGain, at, eye, q, { rate: p.rate * 0.86, rolloff: p.rolloff }); },
    di: (k, p) => toast(t(k, p), 3), tiembla: (k) => { if (settings.screenShake) shake = Math.min(0.8, shake + k); },
    purgaSuena(que, at) {
      if (que === "rayo") { fxSounds()?.suena("chispa", at, 1.6, 0.5); return; } const n = que === "rugido" || que === "paso" ? 3 : que === "garra" ? 2 : 1, b = sample(`mezcla/purga_${que}_${Math.floor(Math.random() * n)}.ogg`); if (!b) return;
      playSampleAt(b, { rugido: 1.25, paso: 1, garra: 0.95, carga: 0.8, orbe: 1 }[que], at, camera.getWorldPosition(new THREE.Vector3()), camera.getWorldQuaternion(new THREE.Quaternion()), { rate: 0.94 + Math.random() * 0.1, rolloff: que === "rugido" ? 0.5 : 0.8 });
    },
    rompe: (at, r) => blastAt(at, r, 0.8), camara: () => camera,
    presencia(k) { const v = Math.round(k * 25) / 25, el = $("purgavista"); if (el.dataset.k === String(v)) return; el.dataset.k = String(v); el.hidden = v <= 0; el.style.setProperty("--k", String(v)); },
    efecto(que, at) { const F = animeFx(scene); F.humo(at, 1.6, 6, 0x2a0a10, 1.2, 0.5); F.onda(at, 0xff2a3a, que === "llega" ? 5 : 3); F.rayo(at.clone().add(new THREE.Vector3(0, que === "llega" ? 5 : 2.5, 0)), at, 0xff3a4a); fxSounds()?.suena(que === "llega" ? "trueno" : "rayo", at, 1, 0.9); },
    nivel: () => 1 + 0.03 * (torre.run?.floor ?? 1),
    sala: () => { const c = raid.current, r = c?.room; return r && r.kind === "fight" && c.cleared && Math.abs(player.pos.x - RAID_ORIGIN.x - r.cx) < r.w / 2 && Math.abs(player.pos.z - RAID_ORIGIN.z - r.cz) < r.d / 2 ? { x: RAID_ORIGIN.x + r.cx, z: RAID_ORIGIN.z + r.cz, w: r.w, d: r.d } : null; },
    zona: (i) => { const r = raid.map?.rooms[i]; return r ? { x: RAID_ORIGIN.x + r.cx, z: RAID_ORIGIN.z + r.cz, w: r.w, d: r.d } : null; },
    zonaLejos: () => { const l = raid.limpias.map((s) => ({ x: RAID_ORIGIN.x + s.room.cx, z: RAID_ORIGIN.z + s.room.cz, w: s.room.w, d: s.room.d })), d = (q: { x: number; z: number }) => Math.hypot(q.x - player.pos.x, q.z - player.pos.z); return l.filter((q) => d(q) > 30 && d(q) < 110).sort((a, b) => d(b) - d(a))[0] ?? null; },
    rayo(at) { const F = animeFx(scene); F.rayo(at.clone().add(new THREE.Vector3(0, 7, 0)), at, 0x9cc4ff); F.onda(at, 0x7fb0ff, 2.6); fxSounds()?.suena("rayo", at, 1, 0.8); },
    tirable(o, on) { const i = world.shootables.indexOf(o); if (on && i < 0) world.shootables.push(o); else if (!on && i >= 0) world.shootables.splice(i, 1); },
    regla(que, on) { if (que === "gravedad") player.gravityMult = on ? EVENTO.gravedad : 1; else if (que === "sinluz") { if (on) { torreLuz = renderer.toneMappingExposure; renderer.toneMappingExposure *= EVENTO.luz; } else renderer.toneMappingExposure = torreLuz; } else torreSinMapa = on; },
    // (en el apagón se quedan encendidos los números de las cabinas; desde entonces la de bajada sale en el plano)
    purga(f) {
      if (f === "silencio") { music.corta(3.4); void loadSamples(["rugido_0", "rugido_1", "rugido_2", "paso_0", "paso_1", "paso_2", "garra_0", "garra_1", "carga_0", "orbe_0"].map((n) => `mezcla/purga_${n}.ogg`)); return; } if (f === "esta") { torreMusica = true; return; } if (f === "fuera") { torreMusica = false; torreSalida = false; return; }
      const on = f === "negro"; if (on === torreNegro) return; torreNegro = on; torreSalida = true; renderer.toneMappingExposure *= on ? 0.05 : 20; if (on) gateSound("bolt", 5); else fxSounds()?.suena("chispa", player.pos, 1, 0.35);
    },
    modulo: (id) => { lootChime(4); applyPerks(); toast(`${t("to.ev.marcado.si")} · ${t(`to.m.${id}`)}: ${t(`to.m.${id}.d`)}`, 5); },
    escena: {
      lista: () => mobs.list, cofre: (at, color, yaw, cerrado) => raid.ponCofre(at, color, yaw, cerrado), quitaCofre: (g) => raid.quitaCofre(g), esElite: (k) => ELITE_KINDS.has(k),
      explota(at, radio, dano) { gun.explode(at, dano, "explosive", undefined, 0xff6a2a, false, radio); const d = at.distanceTo(player.pos.clone().setY(player.pos.y + 0.8)); if (d < radio) { hurtPlayer(dano * (1 - 0.5 * d / radio), "orb"); dmgFlash(); } }, // (sin from: at es el punto de la bomba, no el atacante)
      nombre: (d, afijos) => { d.prefijo = afijos.map((a) => `${t(`to.af.${a}`)} · `).join(""); d.relabel(); },
      suena: (que, at) => { if (que === "llave") lootChime(3); else fxSounds()?.suena(que === "santuario" ? "succion" : "chispa", at, 1, 0.8); },
    },
  });
  raid.jefePrestado = (d, sala) => torre.jefeEn(d, sala);
  /** Condición de la planta: a quién acelera, qué quita y cuánta luz deja. */
  function torreCondicion() {
    const c = torre.condicion; mobs.mod = c === "rapida" ? "fast" : c === "letal" ? "lethal" : null; php.noRegen = c === "sinrespiro"; if (c === "apagon") renderer.toneMappingExposure *= 0.4; applyPerks(); // (los tratos de un estrato acaban al cambiar de estrato)
    if (c) setTimeout(() => { if (torre.condicion === c && state === "play") toast(`${t(`to.cn.${c}`)}: ${t(`to.cn.${c}.d`)}`, 5); }, 3200);
  }
  /** Premio de un cofre de la bóveda. */
  function torrePremio(at: THREE.Vector3): boolean {
    const p = torre.premio(at); if (!p) return false; if (p.id === "cebo") return true; if (p.arma) soltarArma(p.arma, at.clone(), Math.random() * Math.PI * 2);
    { const l = soundManifest?.efectos.recoger_arma; if (l?.length) playSample(sample(l[0]), 0.55, 0.9); } if (p.mod) applyPerks();
    const partes = [p.mod ? `${t(`to.m.${p.mod.id}`)}: ${t(`to.m.${p.mod.id}.d`)}` : "", p.fg ? t("to.cofre", { n: p.fg }) : "", p.llave ? t("to.llave", { n: torre.llaves }) : ""].filter(Boolean); if (partes.length) toast(partes.join(" · "), 4); return true;
  }
  /** El arma del pozo que se entrega en un trato: la peor de las que llevas. */
  const torrePeor = () => torrePozo().slice().sort((a, b) => LOOT_LEVEL[a.spec.rarity.id as RarityId] - LOOT_LEVEL[b.spec.rarity.id as RarityId] || a.spec.level - b.spec.level)[0] ?? null;
  /** La que sube de rareza con la Ofrenda: la que tienes en la mano si es del pozo; si no, la mejor que se pueda subir. */
  const torreOfrenda = () => torrePozo().filter((it) => upgradeTarget(it.spec)).sort((a, b) => Number(b === inv.current) - Number(a === inv.current) || LOOT_LEVEL[b.spec.rarity.id as RarityId] - LOOT_LEVEL[a.spec.rarity.id as RarityId])[0] ?? null;
  function torrePanel(titulo: string, nota: string, cuerpo: string) {
    state = "raidmenu"; input.unlock(); $("toast").classList.remove("show"); const el = $("raidmenu"); el.hidden = false; el.classList.remove("cerrado");
    el.innerHTML = `<div class="term"><header class="termbar"><span class="sim">SHAFT//</span><h1>${titulo}</h1><span class="credits">${torre.run!.fragments} FG · ${t("to.llaves", { n: torre.llaves })}</span><button type="button" class="btn ghost sm" data-close="1">${t("ui.back")}</button></header><section class="panel ct-list"><p class="note">${nota}</p><div class="tomods">${cuerpo}</div></section><footer class="foot">${navFoot()}</footer></div>`;
    nav.setRoot(el); setTimeout(() => el.querySelector<HTMLElement>(".tomod:not(:disabled)")?.focus(), 0);
  }
  /** Santuario: dos tratos; se cierra uno. */
  function openSantuario() {
    const e = torre.escena; if (!e) return;
    torrePanel(t("to.santuario"), t("to.santuarioD"), e.tratos.map((x) => { const arma = x === "peso" ? torrePeor() : x === "ofrenda" ? torreOfrenda() : null, ok = torre.puede(x, arma ? 1 : 0); return `<button type="button" class="tomod trato" data-r="${TRATOS[x].r}" data-totrato="${x}" ${ok ? "" : "disabled"} data-nav>${tratoIcon(x)}<em>${t("to.trato")}</em><b>${t(`to.t.${x}`)}</b><span>${t(`to.t.${x}.paga`)}</span><span class="da">${t(`to.t.${x}.da`)}</span>${arma ? `<i>${displayName(arma.spec)}</i>` : ""}</button>`; }).join(""));
  }
  /** Puesto de venta de la planta. */
  function openPuesto() {
    const T = torre.tienda; if (!T) return; const fg = torre.run!.fragments, icono = (a: Articulo) => a.mod ? modIcon(a.mod.id) : tiendaIcon(a.id);
    const ficha = (a: Articulo, i: number) => { const p = torre.precioDe(a), of = a.id === "rareza" ? torreOfrenda() : null, hay = torre.hayDe(a) && (a.id !== "rareza" || !!of) && (a.id !== "vida" || php.value < php.max), vende = a.id === "vendellave", ok = hay && (vende || fg >= p);
      const nombre = a.mod ? t(`to.m.${a.mod.id}`) : a.id === "arma" ? t("to.a.arma", { r: t(`rarity.${a.rareza!}`) }) : t(`to.a.${a.id}`), dice = a.mod ? t(`to.m.${a.mod.id}.d`) : a.id === "rareza" ? (of ? `${displayName(of.spec)} → ${t(`rarity.${upgradeTarget(of.spec)!}`)}` : t("to.a.rareza.no")) : t(`to.a.${a.id}.d`, { n: a.id === "vidamax" ? TIENDA.mas * 100 : TIENDA.frena });
      const r = a.mod?.r ?? (a.rareza === "legendaria" ? "legendario" : a.rareza ? "raro" : a.id === "caja" ? "maldito" : "comun"); return `<button type="button" class="tomod art" data-r="${r}" data-toart="${i}" ${ok ? "" : "disabled"} data-nav>${icono(a)}<em>${a.mod ? t(`to.r.${a.mod.r}`) : a.quedan > 1 && !vende ? t("to.quedan", { n: a.quedan }) : ""}</em><b>${nombre}</b><span>${dice}</span><i class="precio${!vende && fg < p ? " no" : ""}">${a.quedan ? `${vende ? "+" : ""}${p} FG` : t("ev.sold")}</i></button>`; };
    const c = T.precioCambio; torrePanel(t(`to.td.${T.id}`), t(`to.td.${T.id}.d`), T.articulos.map(ficha).join("") + (c === null ? "" : `<button type="button" class="tomod art" data-r="comun" data-tocambia="1" ${fg >= c ? "" : "disabled"} data-nav>${tiendaIcon("cambia")}<em></em><b>${t("to.a.cambia")}</b><span>${t("to.a.cambia.d")}</span><i class="precio${fg < c ? " no" : ""}">${c} FG</i></button>`));
  }
  function torreCompra(i: number) {
    const a = torre.tienda?.articulos[i], of = a?.id === "rareza" ? torreOfrenda() : null; if (!a || (a.id === "rareza" && !of) || (a.id === "vida" && php.value >= php.max)) { uiSound("back"); return; }
    if (inv.full && (a.id === "arma" || a.id === "caja")) { toast(t("ui.packFull")); return; } // (la caja sortea al abrirse: con todo lleno no se compra; sin pago no se muta stock ni fragmentos)
    if (!torre.compra(a)) { uiSound("back"); return; }
    let di = ""; const arma = (r: RarityId) => { const it = makeItem(rollWeapon(r)); stow(it); di = t("ev.bought", { n: displayName(it.spec) }); };
    if (a.id === "vida") php.value = php.max; else if (a.id === "municion") { for (const it of inv.equip) if (it) it.ammo = it.spec.stats.cargador; di = t("ev.loaded"); } else if (a.id === "arma") arma(a.rareza!); else if (a.id === "rareza" && of && upgradeRarity(of.spec)) { gen.refresh(of.spec); di = t("fg.upgraded", { n: displayName(of.spec), r: rarityName(of.spec) }); }
    else if (a.id === "caja") { const p = torre.caja(); if (p.t === "arma") arma(p.rareza); else di = p.t === "nada" ? t("to.caja.nada") : p.t === "fg" ? t("to.cofre", { n: p.n }) : p.t === "llaves" ? t("to.llave", { n: torre.llaves }) : p.mod ? `${t(`to.m.${p.mod.id}`)}: ${t(`to.m.${p.mod.id}.d`)}` : ""; }
    inv.changed(); applyPerks(); if (a.id === "vidamax") php.value = Math.min(php.max, php.value * (1 + TIENDA.mas)); lootChime(a.rareza ? LOOT_LEVEL[a.rareza] : 1); openPuesto(); toast(di || (a.mod ? `${t(`to.m.${a.mod.id}`)}: ${t(`to.m.${a.mod.id}.d`)}` : t(`to.a.${a.id}`)), 4);
  }
  // Salas especiales: tragaperras y doble o nada
  const premioIcono = (p: PremioSala) => tiendaIcon(p.t === "llaves" ? "llave" : p.t === "corrupcion" ? "calavera" : p.t), premioNombre = (p: PremioSala) => p.t === "fg" ? `${porEstrato(p.n, torre.run!.floor, TORRE.tienda.estrato)} FG` : p.t === "llaves" ? t("to.llaves", { n: p.n }) : p.t === "modulo" ? `${t("to.modulo1")} · ${t(`to.r.${p.r}`)}` : p.t === "arma" ? t("to.a.arma", { r: t(`rarity.${p.r}`) }) : p.t === "corrupcion" ? t("to.sl.corr", { n: p.n }) : t("to.sl.nada");
  const premioTono = (p: PremioSala) => p.t === "modulo" ? p.r : p.t === "arma" ? (p.r === "epica" ? "maldito" : "raro") : p.t === "corrupcion" ? "maldito" : "comun";
  let tragaT = 0, tragaGira = false;
  function openMaquina() {
    const S = torre.sala; if (!S || S.id === "cebo") return; clearInterval(tragaT);
    if (esReto(S.id)) { if (torre.pulsaReto()) cueMat("alarma", 0.5); else { cueMat("fallo", 0.35); if (S.cerrada) toast(t("to.sl.apagada"), 2); } return; }
    if (S.id === "tragaperras") {
      const p = torre.precioTirada, u = S.ultima, ok = !S.cerrada && !tragaGira && torre.run!.fragments >= p;
      torrePanel(t("to.sl.tragaperras"), t("to.sl.tragaperras.d"), `<div class="traga">${(u?.rodillos ?? ["fg", "modulo", "arma"]).map((s) => `<div class="rod" data-s="${s}">${tiendaIcon(s)}</div>`).join("")}</div><p class="tragada" data-r="${u ? premioTono(u.da) : ""}">${u && !tragaGira ? premioNombre(u.da) : "&nbsp;"}</p><button type="button" class="btn big tomod tira" data-tosala="tira" ${ok ? "" : "disabled"} data-nav><b>${S.cerrada ? t("to.sl.apagada") : t("to.sl.tira")}</b><i class="precio${torre.run!.fragments < p ? " no" : ""}">${S.cerrada ? "" : `${p} FG · ${t("to.quedan", { n: S.n })}`}</i></button>`); return;
    }
    const e = S.escalon; torrePanel(t("to.sl.doble"), t("to.sl.doble.d"), `<ol class="escala">${ESCALERA.map((x, i) => `<li class="${i === S.n && !S.perdida ? "va" : i < S.n ? "ya" : ""}" data-r="${premioTono(x.da)}">${premioIcono(x.da)}<b>${premioNombre(x.da)}</b>${i < S.n || S.cerrada || i + 1 >= ESCALERA.length ? "" : `<em>${Math.round(x.sube * 100)} % ▸</em>`}</li>`).join("")}</ol>${S.cerrada ? `<p class="tragada">${t(S.perdida ? "to.sl.perdido" : "to.sl.cogido")}</p>` : `<button type="button" class="tomod tira" data-tosala="coge" data-nav><b>${t("to.sl.coge")}</b><span>${premioNombre(e.da)}</span></button>${e.sube ? `<button type="button" class="tomod tira" data-r="maldito" data-tosala="dobla" data-nav><b>${t("to.sl.dobla")}</b><span>${t("to.sl.doblaD", { p: Math.round(e.sube * 100), x: premioNombre(ESCALERA[S.n + 1].da) })}</span></button>` : ""}`}`);
  }
  /** Entrega el premio de una sala especial y lo anuncia. */
  function torreDaSala(p: PremioSala) {
    if (p.t === "nada") { cueMat("fallo", 0.35); return; } let di = premioNombre(p); const m = torre.daSala(p);
    if (p.t === "arma") { const it = makeItem(rollWeapon(p.r)); if (inv.full) stowLoot(inv, it); else stow(it); inv.changed(); di = t("ev.bought", { n: displayName(it.spec) }); lootChime(LOOT_LEVEL[p.r]); } else if (m) { applyPerks(); di = `${t(`to.m.${m.id}`)}: ${t(`to.m.${m.id}.d`)}`; lootChime(m.r === "legendario" ? 4 : 2); } else if (p.t === "corrupcion") cueMat("alarma", 0.4); else lootChime(1);
    toast(di, 4);
  }
  function torreSala(q: string) {
    const S = torre.sala; if (!S || tragaGira) return;
    if (q === "tira") {
      if (S.cerrada || !torre.paga(torre.precioTirada)) { uiSound("back"); return; } const r = S.tira()!; tragaGira = true; openMaquina(); cueMat("pieza", 0.35);
      // (los rodillos giran y se paran uno a uno; el premio se da al pararse el último)
      const els = [...document.querySelectorAll<HTMLElement>("#raidmenu .rod")]; let n = 0; els.forEach((x) => x.classList.add("gira"));
      tragaT = window.setInterval(() => { n++; els.forEach((x, i) => { const fin = 6 + i * 4; if (n > fin) return; const s = n === fin ? r.rodillos[i] : SIMBOLOS[(n + i * 2) % SIMBOLOS.length]; x.innerHTML = tiendaIcon(s); x.dataset.s = s; if (n === fin) { x.classList.remove("gira"); cueMat("chapa", 0.3); } }); if (n >= 15) { clearInterval(tragaT); tragaGira = false; if (!torre.active || torre.sala !== S) return; torreDaSala(r.da); if (state === "raidmenu") openMaquina(); } }, 70); return;
    }
    if (q === "dobla") { const ok = S.dobla(); if (ok) lootChime(1 + S.n); else { cueMat("fallo", 0.4); if (settings.screenShake) shake = Math.min(0.5, shake + 0.12); } openMaquina(); return; }
    const p = S.coge(); if (p) torreDaSala(p); openMaquina();
  }
  function torreTrato(x: TratoId) {
    const arma = x === "peso" ? torrePeor() : x === "ofrenda" ? torreOfrenda() : null; if (!torre.puede(x, arma ? 1 : 0)) { uiSound("back"); return; } const mods = torre.cierra(x); uiSound("ok");
    if (x === "peso" && arma) { const w = inv.find(arma.uid); if (w) inv.remove(w); inv.changed(); } if (x === "ofrenda" && arma && upgradeRarity(arma.spec)) { gen.refresh(arma.spec); inv.changed(); lootChime(LOOT_LEVEL[arma.spec.rarity.id as RarityId]); }
    if (mods.length > 1) { torrePanel(t("to.santuario"), t("to.eligeUno"), mods.map((m) => modFicha(m, true).replace("data-tomod=", "data-tocoge=")).join("")); return; }
    if (mods[0]) torre.mods.coge(mods[0].id); applyPerks(); $("raidmenu").hidden = true; resume(); toast(mods[0] ? `${t(`to.m.${mods[0].id}`)}: ${t(`to.m.${mods[0].id}.d`)}` : t(`to.t.${x}.da`), 4);
  }
  /** Lo que quedara por el suelo de la planta anterior no baja contigo. */
  function limpiaSuelo() {
    pickups.list.slice().forEach((p) => pickups.remove(p)); for (const n of nadeDrops.splice(0)) n.gi.remove(); for (const n of armorDrops.splice(0)) n.gi.remove(); for (const n of gadgetDrops.splice(0)) n.gi.remove();
  }
  /** Pozo diario en marcha (null: partida normal). */ let torreDiario: PozoDiario | null = null;
  /** Bajas de la partida que ya han dado su arma: la primera suelta una pistola (en el pozo diario, la del día) y la quinta, algo mejor. */
  let torreCaidas = 0;
  function torrePrimera(d: Dummy) {
    if (torre.run?.floor !== 1 || torreCaidas >= 5) return; torreCaidas++; if (torreCaidas !== 1 && torreCaidas !== 5) return; const uno = torreCaidas === 1, r = seedRng((torre.run.seed ^ 0x2f1d) >>> 0);
    const sp = gen.generate(uno && torreDiario ? torreDiario.weaponSeed : Math.floor(r() * 1e9) + torreCaidas, uno ? torreDiario?.weapon ?? (r() < 0.75 ? "pistol" : "revolver") : r() < 0.5 ? "smg" : "shotgun", uno ? "comun" : "rara"); sp.level = inv.progress.level; gen.refresh(sp);
    pickups.spawn(makeItem(sp), d.group.position.clone().setY(d.group.position.y + 1.1), lootKick(Math.random() * Math.PI * 2), { compile: true, expires: 600 }); if (uno) lootChime(2);
  }
  function startTorre(seed = (Math.random() * 2 ** 31) | 0, diario: PozoDiario | null = null) {
    torreDiario = diario; if (diario) seed = diario.seed; torreCaidas = 0; // (28/12: se entra con los puños; la primera arma la suelta el primero que caiga)
    withLoading([t("to.planta", { n: 1 }), "shaft", "SHAFT//"], () => {
      session.event("inicio", { modo: "descenso" }); waves.stop(); sfx.reset(); php.noRegen = false; beginRun("shaft");
      torreInv = { equip: [...inv.equip], pack: [...inv.pack], active: inv.active, entrada: -1, prestada: true };
      inv.equip.fill(null); inv.pack.fill(null); inv.active = 0; inv.changed();
      const at = torre.empieza(seed, { id: "punos", type: "pistol", rarity: "comun" }); if (!at) { torreDevuelve(); return; }
      torreMano = gun.item; applyPerks(); torreLlega(at); php.reset(); toast(t(diario ? "to.d.go" : "to.go"), 4);
    });
  }
  function torreLlega(at: { pos: THREE.Vector3; yaw: number }) { player.pos.copy(at.pos); player.vel.set(0, 0, 0); player.yaw = at.yaw; player.pitch = 0; if (pouch.g) pouch.charges = pouch.g.charges; if (inv.gadget) gpouch.charges = inv.gadget.charges; }
  /** Bloque del pozo diario en la ficha del modo. */
  function pozoHoy(cerrado: boolean) {
    challenges = refreshChallenges(challenges, new Date()); const d = pozoDiario(challenges.day), p = challenges.pozo;
    const no = cerrado ? " disabled" : ""; return `<h3>${t("to.d.titulo")}</h3><p class="note">${t("to.d.desc", { a: t(`type.${d.weapon}`), n: POZO_DIARIO.plantas })}</p><p class="note">${p?.paid ? t("to.d.van", { b: p.best.toLocaleString(), n: p.tries }) : t("to.d.premio")}</p><div class="actions"><button type="button" class="btn ghost" data-pozodia="1"${no} data-nav>${t("to.d.entra")}</button></div>
      <h3>${t("to.viejo")}</h3><p class="note">${t("sh.desc")}</p><p class="note">${t("sh.best", { n: inv.records.shaft })}</p><div class="actions"><button type="button" class="btn ghost" data-shaft="1"${no} data-nav>${t("sh.start")}</button></div>`;
  }
  /** Al bajar, las armas inestables que lleves cambian de efecto. */
  function torreInestables(n: number) {
    const l: string[] = []; for (const it of [...inv.equip, ...inv.pack]) { const c = it && cambiaInestable(it.spec, torre.run!.seed ^ Math.imul(n, 0x9e3779b1)); if (it && c) { gen.refresh(it.spec); l.push(t("to.w.cambia", { n: displayName(it.spec), a: effectName(c.antes), b: effectName(c.ahora) })); } }
    if (l.length) { inv.changed(); setTimeout(() => toast(l.join(" · "), 5), 3300); }
  }
  function torreBaja(mod?: string) {
    const n = torre.run!.floor + 1; $("raidmenu").hidden = true; resume(); const sin = mod ? torre.mods.coge(mod) : null; if (mod) applyPerks(); if (sin) setTimeout(() => toast(t("to.sinergia", { n: t(`to.s.${sin}`), d: t(`to.s.${sin}.d`) }), 5), 3200);
    withLoading([t("to.planta", { n }), "shaft", "SHAFT//"], () => { const at = torre.baja(); if (!at) return; torreLlega(at); torreInestables(n); torreCondicion(); php.value = Math.min(php.max, php.value + php.max * TORRE.respiro); toast(at.paga ? t("to.baja", { n, f: at.paga }) : t("to.sigue", { n }), 3); });
  }
  function torreJefe() {
    const rar = torre.jefeVencido(); if (!rar) return; const c = torre.bajada!.punto(4.4, 0, 0);
    soltarArma(rar, c, Math.random() * Math.PI * 2); lootChime(4); music.sting("victory"); toast(t("to.jefe"), 4);
  }
  /** Armas del pozo que llevas encima (todo menos la de entrada). */
  const torrePozo = () => inv.carried.filter((it) => it.uid !== torreInv?.entrada);
  /** Lo que llevas, tal como lo ve la lógica de la partida. */
  const torreSync = () => { torre.run!.carried = torrePozo().map((it) => ({ id: String(it.uid), kind: "weapon" as const, rarity: it.spec.rarity.id as RarityId })); };
  /** Devuelve tus armas a su sitio (sin nada del pozo). La de entrada vuelve con la munición que le quede. */
  function torreDevuelve() {
    const s = torreInv; if (!s) return; torreInv = null; for (let i = 0; i < inv.equip.length; i++) inv.equip[i] = s.equip[i] ?? null; for (let i = 0; i < inv.pack.length; i++) inv.pack[i] = s.pack[i] ?? null;
    inv.active = inv.equip[s.active] ? s.active : Math.max(0, inv.equip.findIndex(Boolean)); inv.changed();
  }
  function torreFin(como: "lost" | "left" | "extracted", saca = -1) {
    const r = torre.run; if (!r || !torreInv) return; torreSync(); const llevas = torrePozo(), sacada = torreDiario ? null : llevas.find((x) => x.uid === saca) ?? null, res = como === "extracted" ? exitRun(r, sacada ? String(saca) : null) : torreMuere(r);
    if (!res.ok) return; // (sin cierre válido no se toca el reto diario: ni intento, ni récord, ni premio)
    // (en el pozo diario no se cobran fragmentos ni se saca nada: solo puntos y el premio del primer intento)
    let D: ReturnType<typeof acabaPozo> | null = null; if (torreDiario) { challenges = refreshChallenges(challenges, new Date()); if (challenges.day === torreDiario.day) D = acabaPozo(challenges, r.best, torre.reloj, torre.dispersos); }
    const diario = !!torreDiario, cr = diario ? D?.credits ?? 0 : como === "extracted" ? cobroSalida(r.fragments) : convertFragments(r.fragments, "death"), planta = r.best;
    torreDiario = null; limpiaSuelo(); torre.para(); torreDevuelve(); $("torrehud").hidden = true; mobs.mod = null; php.noRegen = false; applyPerks();
    if (sacada) { delete sacada.spec.pozo; stow(sacada); } if (cr) earn(cr, ""); gainXp(Math.round(planta * (como === "extracted" ? 30 : 15)));
    const rec = planta > (inv.records.torre ?? 0); if (rec) { inv.records.torre = planta; toast(t("to.record", { n: planta }), 4); } chain("shaft", planta);
    if (run) { run.result = como === "extracted" ? "extracted" : como; run.planta = planta; run.frag = torre.ganados; if (sacada) { run.loot = displayName(sacada.spec); run.lootColor = sacada.spec.rarity.color; } }
    const perdidas = llevas.filter((x) => x !== sacada).map((x) => displayName(x.spec)); deathLoss = { credits: deathLoss?.credits ?? 0, items: perdidas.slice(0, 6) };
    inv.changed(); returnHub(false); if (diario) toast(D ? t(D.credits ? "to.d.paga" : D.record ? "to.d.record" : "to.d.fin", { s: D.score.toLocaleString(), c: D.credits, b: challenges.pozo!.best.toLocaleString() }) : t("to.d.caduca"), 6);
  }
  /** Ficha de un módulo: carta para elegir o línea de los que ya llevas. */
  const modFicha = (m: ModDef, boton: boolean) => {
    const n = torre.mods.n(m.id), par = SINERGIAS.find((s) => (s.a === m.id && torre.mods.has(s.b)) || (s.b === m.id && torre.mods.has(s.a)));
    const dentro = `${modIcon(m.id)}<em>${t(`to.r.${m.r}`)}${boton ? "" : n > 1 ? ` ×${n}` : ""}</em><b>${t(`to.m.${m.id}`)}</b><span>${t(`to.m.${m.id}.d`)}</span>${boton && n ? `<i>${t("to.tienes", { n })}</i>` : ""}${boton && par && !n ? `<i class="sin">${t("to.combina", { n: t(`to.s.${par.id}`) })}</i>` : ""}`;
    return boton ? `<button type="button" class="tomod" data-r="${m.r}" data-tomod="${m.id}" data-nav>${dentro}</button>` : `<div class="tomod mini" data-r="${m.r}">${dentro}</div>`;
  };
  /** Menú de la cabina: bajar, enviar un arma al almacén y, tras el jefe, salir con una. */
  function openTorre() {
    const r = torre.run!, fin = r.phase === "decision", ultima = !!torreDiario && fin && r.floor >= POZO_DIARIO.plantas, pozo = torrePozo(), envio = precioEnvio(), cartas = torre.cartas(fin); torreSync(); if (!pozo.some((x) => x.uid === torreSaca)) torreSaca = pozo.slice().sort((a, b) => LOOT_LEVEL[b.spec.rarity.id as RarityId] - LOOT_LEVEL[a.spec.rarity.id as RarityId])[0]?.uid ?? -1;
    state = "raidmenu"; input.unlock(); $("toast").classList.remove("show"); const el = $("raidmenu"); el.hidden = false; el.classList.remove("cerrado");
    const fila = (it: Item) => `<div class="tofila"><b class="r-${it.spec.rarity.id}">${displayName(it.spec)}</b><span>${t(`type.${it.spec.type}`)} · ${t("pg.lv")} ${it.spec.level}</span>${torreDiario ? "" : `${fin ? `<button type="button" class="chip ${it.uid === torreSaca ? "on" : ""}" data-tosaca="${it.uid}" data-nav>${t("to.sacar")}</button>` : ""}<button type="button" class="chip" data-toenvia="${it.uid}" ${r.fragments < envio ? "disabled" : ""} data-nav>${t("to.enviar", { n: envio })}</button>`}</div>`;
    el.innerHTML = `<div class="term"><header class="termbar"><span class="sim">SHAFT//</span><h1>${t(fin ? "to.menuJefe" : "to.menu")}</h1><span class="credits">${r.fragments} FG</span><button type="button" class="btn ghost sm" data-close="1">${t("ui.back")}</button></header>
      <section class="panel ct-list"><p class="note">${t(torreDiario ? ultima ? "to.d.ultima" : "to.d.menu" : fin ? "to.menuJefeD" : "to.menuD", { n: r.floor, c: cobroSalida(r.fragments), m: convertFragments(r.fragments, "death") })}</p>
      <div class="actions">${fin ? `<button type="button" class="btn" data-tosal="1" data-go="1" data-nav>${t(torreDiario ? "to.d.acaba" : torreSaca >= 0 ? "to.salirCon" : "to.salir")}</button>` : ""}</div>
      ${ultima ? "" : `<h2>${t(fin ? "to.eligeSigue" : "to.elige", { n: r.floor + 1 })}</h2><div class="tomods">${cartas.map((m) => modFicha(m, true)).join("")}</div><div class="actions"><button type="button" class="btn ghost sm" data-tobaja="1" data-nav>${t("to.sinModulo", { n: r.floor + 1 })}</button></div>`}
      ${torre.mods.tengo.size ? `<h2>${t("to.modulos")}</h2><div class="tomods lista">${[...torre.mods.tengo.keys()].map((id) => modFicha(modDef(id), false)).join("")}</div>` : ""}<h2>${t("to.pozo")}</h2>${pozo.length ? pozo.map(fila).join("") : `<p class="note">${t("to.vacio")}</p>`}</section><footer class="foot">${navFoot()}</footer></div>`;
    nav.setRoot(el); setTimeout(() => (el.querySelector<HTMLElement>("[data-go]") ?? el.querySelector<HTMLElement>("[data-tomod]"))?.focus(), 0);
  }
  const precioEnvio = () => Math.round(TORRE.envio * torre.mods.precio * 1.15 ** (torre.estrato - 1));
  function torreClic(tg: HTMLElement): boolean {
    const tr = tg.closest<HTMLElement>("[data-totrato]"); if (tr) { torreTrato(tr.dataset.totrato as TratoId); return true; }
    const ar = tg.closest<HTMLElement>("[data-toart]"); if (ar) { torreCompra(+ar.dataset.toart!); return true; }
    { const s = tg.closest<HTMLElement>("[data-tosala]"); if (s) { torreSala(s.dataset.tosala!); return true; } }
    if (tg.closest("[data-tocambia]")) { const T = torre.tienda; if (T && torre.paga(T.precioCambio ?? 0)) { T.cambia(); uiSound("ok"); openPuesto(); } else uiSound("back"); return true; }
    const co = tg.closest<HTMLElement>("[data-tocoge]"); if (co) { uiSound("ok"); torre.mods.coge(co.dataset.tocoge!); applyPerks(); $("raidmenu").hidden = true; resume(); toast(`${t(`to.m.${co.dataset.tocoge}`)}: ${t(`to.m.${co.dataset.tocoge}.d`)}`, 4); return true; }
    const md = tg.closest<HTMLElement>("[data-tomod]"); if (md) { uiSound("ok"); torreBaja(md.dataset.tomod); return true; }
    if (tg.closest("[data-tobaja]")) { torreBaja(); return true; }
    if (tg.closest("[data-tosal]")) { $("raidmenu").hidden = true; resume(); torreFin("extracted", torreSaca); return true; }
    const s = tg.closest<HTMLElement>("[data-tosaca]"); if (s) { const u = Number(s.dataset.tosaca); torreSaca = torreSaca === u ? -1 : u; openTorre(); return true; }
    const e = tg.closest<HTMLElement>("[data-toenvia]"); if (e) {
      const it = inv.byUid(Number(e.dataset.toenvia)), w = it && inv.find(it.uid); torreSync(); if (!it || !w || it.uid === torreInv?.entrada || !transport(torre.run!, String(it.uid), precioEnvio()).ok) { uiSound("back"); return true; }
      inv.remove(w); delete it.spec.pozo; const i = inv.storage.indexOf(null); if (i >= 0) inv.storage[i] = it; else inv.storage.push(it); inv.changed(); autosave(); uiSound("ok"); toast(t("to.enviada", { n: displayName(it.spec) })); openTorre(); return true;
    }
    return false;
  }
  let torreSig = "";
  function torreHud() {
    const el = $("torrehud"), on = torre.active && state === "play" && !!torre.threat; if (el.hidden === on) el.hidden = !on; if (!on) return;
    const v = Math.floor(torre.corrupcion), P = torre.purga, sig = `${v}|${torre.fase}|${torre.run!.fragments}|${torre.llaves}|${P.state}${torre.llegandoYa}|${torre.ev.activo ? `${torre.ev.activo.id}${Math.ceil(torre.ev.activo.t)}` : ""}${JSON.stringify(torre.retos?.cuenta ?? "")}|${getLang()}`; if (sig === torreSig) return; torreSig = sig;
    el.dataset.fase = P.present ? "colapso" : torre.fase; el.querySelector<HTMLElement>("i")!.style.transform = `scaleX(${v / 100})`;
    el.querySelector("b")!.innerHTML = `${torre.llaves ? `<svg class="tollave" viewBox="0 0 24 12" role="img" aria-label="${t("to.llaves", { n: torre.llaves })}"><path d="M6 1a5 5 0 1 0 4.6 7H15v3h3V8h2v3h3V4H10.600A5 5 0 0 0 6 1zm0 3a2 2 0 1 1 0 4 2 2 0 0 1 0-4z"/></svg>${torre.llaves} ` : ""}${torre.run!.fragments} FG`; el.querySelector("em")!.textContent = `×${torre.codicia.toFixed(1).replace(".", getLang() === "es" ? "," : ".")}`;
    { const a = torre.ev.activo, s = el.querySelector<HTMLElement>("small")!, Q = torre.retos?.cuenta; s.hidden = !a && !Q; if (Q) { s.dataset.tono = "mal"; s.textContent = t(`to.sl.${Q.k}.c`, { n: Q.n, s: Q.s }); } else if (a) { s.dataset.tono = EVENTOS[a.id].tono; s.textContent = `${t(`to.ev.${a.id}`)} · ${Math.ceil(a.t)} s`; } }
    el.querySelector("span")!.textContent = P.present ? torre.llegandoYa ? "" : t(`to.pg.${P.state}`) : torre.info!.boss ? t("to.congelada") : `${t("to.corr")} ${v} %`;
  }
  const defense = new DefenseFx(scene, {
    enemies: () => mobs.list,
    onHit(d, point, dmg, element) { const alive = d.alive; notGun = true; gun.hooks.onHit(d, "body", point, dmg, element, false); if (alive && !d.alive) gun.hooks.onKill?.(d); notGun = false; },
    sound: (k) => { const e = soundManifest?.efectos; if (!e) return; if (k === "boom") { const x = e.explosion; if (x?.length) playSample(sample(x[Math.floor(Math.random() * x.length)]), 0.25, 1.2); } else if (k === "zap") { const l = e.flash_aturdidora; if (l?.length) playSample(sample(l[0]), 0.12, 1.8); } else if (k === "shot") { // torreta del bastión: disparo lejano de pistola, seco y bajo
      const l = soundManifest?.tipos.pistol.lejano; if (l?.length) playSample(sample(l[Math.floor(Math.random() * l.length)]), 0.14, 1.9 + Math.random() * 0.2); } },
  });
  let waveTerm: THREE.Group | null = null;
  // Marcador del núcleo en pantalla: icono con distancia, en el borde inferior si queda fuera de cámara (sin luces).
  const coreMark = document.createElement("div");
  coreMark.id = "coremark";
  coreMark.style.cssText = "position:fixed;left:0;top:0;z-index:26;pointer-events:none;display:none;align-items:center;gap:5px;font-family:ui-monospace,Consolas,monospace;text-shadow:0 0 2px #000,0 0 3px #000,0 0 8px currentColor;transition:transform .06s linear;";
  document.body.appendChild(coreMark);
  const _coreV = new THREE.Vector3(); // (temporal de proyección del marcador, reutilizado cada fotograma: patrón _gv/_gt de dummies.ts)
  let coreMarkSig = ""; // último innerHTML escrito: solo se reescribe si cambia el texto (distancia redondeada o idioma)
  function coreMarkHud() {
    if (!dmode.active || state !== "play") { coreMark.style.display = "none"; return; }
    coreMark.style.display = "flex";
    const v = _coreV.copy(defense.core.pos).setY(2.2).project(camera), W = innerWidth, H = innerHeight;
    let sx = (v.x * 0.5 + 0.5) * W, sy = (-v.y * 0.5 + 0.5) * H;
    const off = v.z > 1 || sx < 38 || sx > W - 38 || sy < 38 || sy > H - 92;
    if (off) { sx = W / 2; sy = H - 104; }
    const dist = Math.round(player.pos.distanceTo(defense.core.pos));
    coreMark.style.transform = `translate(${Math.round(sx)}px,${Math.round(sy)}px) translate(-50%,-50%)`;
    coreMark.style.color = `#${defense.core.color.toString(16).padStart(6, "0")}`;
    const html = `<span style="font-size:calc(17px * var(--tx, 1));line-height:1">◆</span><span style="font-size:calc(11px * var(--tx, 1));letter-spacing:.14em;background:rgba(6,10,14,.68);border:1px solid currentColor;padding:2px 7px">${t("df.mark")} · ${dist} m</span>`;
    if (html !== coreMarkSig) { coreMarkSig = html; coreMark.innerHTML = html; } // (ocultar solo pone display:none: el HTML sigue en el DOM y la caché no caduca; si cambia el idioma, t() cambia el texto y reescribe)
  }
  function startDefense() {
    withLoading([t("load.dest.defense"), `defensa-${defOpt.theme}`, t(`ar.${defOpt.theme}`)], () => {
      session.event("inicio", { modo: "defensa" });
      mobs.mod = null; php.noRegen = false; // (como startRaid/startHunt/startShaft: Defensa no hereda el modificador ni el «sin regeneración» de la partida anterior)
      const seed = (Math.random() * 2 ** 31) | 0, theme = defOpt.theme, palette = theme === "ruin" ? 2 : theme === "hangar" ? 1 : 0;
      const at = raid.startNode(seed, "fight", [], 0, palette, true, false, false, "defense"), room = raid.map!.rooms[1];
      Object.assign(dmode, { active: true, wave: 0, credits: START_CREDITS, phase: "build", t: BUILD_TIME, queue: [], spawnT: 0, rnd: seedRng(seed) });
      modoSnap = { cr0: inv.credits, rec0: inv.records.defense, kills: 0 }; // modos-resumen
      defense.setup(new THREE.Vector3(RAID_ORIGIN.x + room.cx, 0, RAID_ORIGIN.z + room.cz), Math.min(room.w, room.d) / 2 - 2, seedRng(seed ^ 77), room.covers.map((c) => ({ x: RAID_ORIGIN.x + c.x, z: RAID_ORIGIN.z + c.z, r: Math.max(c.w, c.d) / 2 })), theme, world.colliders, world.shootables);
      mobs.core = { pos: defense.core.pos, targets: (k) => !HUNTERS.has(k), hit: (dmg) => { if (defense.hitCore(dmg)) defenseEnd(); } };
      player.pos.copy(defense.core.pos).add(new THREE.Vector3(0, 0, 4)); player.vel.set(0, 0, 0); player.yaw = 0; player.pitch = 0; void at;
      // Terminal junto al núcleo: E para adelantar la oleada
      if (waveTerm) scene.remove(waveTerm);
      waveTerm = new THREE.Group(); waveTerm.position.copy(defense.core.pos).add(new THREE.Vector3(3.2, 0, 1.5)); waveTerm.rotation.y = -0.6;
      { const w = waveTerm, consola = () => { const m = defensa3d("consola"); if (m) { w.clear(); w.add(m); } return !!m; };
        if (!consola()) { const st = new THREE.MeshStandardMaterial({ color: 0x3a4048, metalness: 0.5, roughness: 0.5 }), ped = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.0, 0.45), st); ped.position.y = 0.5; w.add(ped); void preparaDefensa3d().then(consola); } }
      scene.add(waveTerm);
      php.reset(); waves.stop(); creditsHud(); toast(t("df.go", { s: BUILD_TIME })); // (Defensa no es zona de tensión: creditsHud re-pinta el aviso que dejó la incursión)
      streak.reset(); impulse.reset();
    });
  }
  function defenseTick(dt: number, f: { interact: boolean; holdUse?: boolean; reload: boolean }) {
    defense.update(dt, dmode.phase === "wave");
    coreMarkHud();
    if (dmode.phase === "build") {
      dmode.t -= dt;
      // E lejos de las plataformas: lanzar ya la oleada (con premio por cada segundo adelantado)
      if (f.interact && waveTerm && player.pos.distanceTo(waveTerm.position) < 2 && dmode.t < (dmode.wave ? BUILD_BETWEEN : BUILD_TIME) - 1.5) { const bonus = Math.round(dmode.t * EARLY_BONUS); if (bonus > 0) { dmode.credits += bonus; toast(t("df.early", { c: bonus })); } dmode.t = 0; }
      if (dmode.t <= 0) { dmode.wave++; if (dmode.wave > inv.records.defense) { inv.records.defense = dmode.wave; checkSpiritUnlock(); } // récord al empezar cada oleada: también si sales o cargas sin defenseEnd (encargo 82b)
        dmode.phase = "wave"; dmode.queue = coreWave(dmode.wave, dmode.rnd); dmode.spawnT = 0.5; mobs.index = Math.floor(dmode.wave * 0.8); defense.waveStart(); toast(t("df.wave", { n: dmode.wave })); }
    } else {
      if (dmode.queue.length) { dmode.spawnT -= dt; if (dmode.spawnT <= 0) { dmode.spawnT = SPAWN_GAP; for (let k = 0; k < 2 && dmode.queue.length; k++) { const room = raid.map!.rooms[1], side = Math.floor(Math.random() * 3), u = (Math.random() - 0.5) * Math.min(room.w * 0.8, 46);
        const ox = RAID_ORIGIN.x + room.cx, oz = RAID_ORIGIN.z + room.cz, hx = Math.min(room.w / 2 - 2, 26), hz = Math.min(room.d / 2 - 2, 26); /* (en la arena grande aparecen a ~26 m del núcleo: llegan antes) */ const pos = side === 0 ? new THREE.Vector3(ox + u, 0, oz + hz) : side === 1 ? new THREE.Vector3(ox + hx, 0, oz + u) : new THREE.Vector3(ox - hx, 0, oz + u);
        mobs.spawnAt(mobs.tropa(dmode.queue.shift()!) as never, pos); } } }
      else if (mobs.living === 0) { const gain = waveReward(dmode.wave) + defense.income(); dmode.credits += gain; dmode.phase = "build"; dmode.t = BUILD_BETWEEN; toast(t("df.cleared", { n: dmode.wave, c: gain, s: BUILD_BETWEEN })); lootChime(2); }
    }
    // Construir: junto a una plataforma, E (o mantener Ⓧ)
    const pad = defense.padNear(player.pos);
    if (pad && (f.interact || f.holdUse)) openBuildMenu(pad);
  }
  let buildPad: Pad | null = null;
  function openBuildMenu(pad: Pad) {
    buildPad = pad; state = "raidmenu"; input.unlock(); const el = $("raidmenu"); el.hidden = false;
    const p = pad.placed, head = `<header class="termbar"><span class="sim">CORE//</span><h1>${t("df.title")}</h1><span class="credits">⚡ ${dmode.credits}</span><button type="button" class="btn ghost sm" data-dfclose="1">${t("ui.back")}</button></header>`;
    let body = "";
    if (p) {
      const nx = p.level < 3 ? p.b.cost[p.level] : 0;
      body = `<h2>${t(`df.b.${p.b.id}`)} · ${t("df.lvl", { n: p.level })}</h2><p class="note">${t(`df.d.${p.b.id}`)}</p>
        <div class="actions">${p.level < 3 ? `<button type="button" class="btn" data-dfup="1" data-nav ${dmode.credits < nx ? "disabled" : ""}>${t("df.upgrade", { c: nx })}</button>` : `<span class="note">${t("df.max")}</span>`}
        <button type="button" class="btn ghost" data-dfsell="1" data-nav>${t("df.sell", { c: sellValue(p.b, p.level) })}</button></div>`;
    } else {
      const cats = ["turret", "trap", "structure", "support"] as const;
      body = cats.map((c) => `<h2>${t(`df.cat.${c}`)}</h2><div class="hknodes">${BUILDS.filter((b) => b.cat === c).map((b) => `<button type="button" class="tile hknode" style="border-color:#${b.color.toString(16).padStart(6, "0")}" data-dfb="${b.id}" data-nav ${dmode.credits < b.cost[0] ? "aria-disabled=\"true\"" : ""}><b>${t(`df.b.${b.id}`)}</b><span>${t(`df.d.${b.id}`)}</span><i>⚡ ${b.cost[0]}</i></button>`).join("")}</div>`).join("");
    }
    el.innerHTML = `<div class="term">${head}<section class="panel ct-list">${body}</section></div>`;
    nav.setRoot(el); setTimeout(() => el.querySelector<HTMLElement>("[data-nav]")?.focus(), 0);
  }
  function closeBuildMenu() { $("raidmenu").hidden = true; buildPad = null; resume(); }
  $("raidmenu").addEventListener("click", (e) => {
    if (!dmode.active || !buildPad) return; const tg = e.target as HTMLElement, pad = buildPad;
    if (tg.closest("[data-dfclose]")) return closeBuildMenu();
    const b = tg.closest<HTMLElement>("[data-dfb]"); if (b) { const id = b.dataset.dfb!, c = BUILD[id].cost[0]; if (dmode.credits < c) { toast(t("df.noCr")); return; } dmode.credits -= c; defense.build(pad, id); closeBuildMenu(); return; }
    if (tg.closest("[data-dfup]") && pad.placed && pad.placed.level < 3) { const c = pad.placed.b.cost[pad.placed.level]; if (dmode.credits < c) { toast(t("df.noCr")); return; } dmode.credits -= c; defense.upgrade(pad); openBuildMenu(pad); return; }
    if (tg.closest("[data-dfsell]") && pad.placed) { dmode.credits += sellValue(pad.placed.b, pad.placed.level); defense.sell(pad); closeBuildMenu(); }
  });
  function defenseEnd() {
    if (!dmode.active) return; dmode.active = false; mobs.core = null; streak.reset(); impulse.reset();
    if (dmode.wave > inv.records.defense) { inv.records.defense = dmode.wave; checkSpiritUnlock(); } // récord: mejores oleadas superadas
    const cr = Math.round(dmode.wave * (60 + inv.progress.level * 4) * curPerks.fortune); if (cr > 0) earn(cr, ""); // (modo explícito: la recompensa de Defensa nunca lleva el +50 % de tensión — encargo 82b)
    gainXp(xpToNext(inv.progress.level) * Math.min(2, dmode.wave * 0.1));
    finishHallRun(defense.core.hp > 0 && php.value > 0, { mode: "defense", won: defense.core.hp > 0 && php.value > 0, kills: modoSnap?.kills ?? 0, credits: Math.max(0, inv.credits - (modoSnap?.cr0 ?? inv.credits)), recordBroken: inv.records.defense > (modoSnap?.rec0 ?? Infinity) }); // modos-resumen: núcleo y jugador vivos al salir = ganada
    toast(t("df.end", { n: dmode.wave, c: cr })); defense.clear(); coreMark.style.display = "none"; if (waveTerm) { scene.remove(waveTerm); waveTerm = null; } $("raidmenu").hidden = true; returnHub(false); resume();
  }

  // ---------- Modo Hack: carrera continua por sectores (mapas de 5 salas con un guardián al final) ----------
  // Cada sala despejada da datos; tras el guardián se elige una mejora y se decide: extraer (cobrar) o bajar al
  // siguiente sector, más duro. Si caes, pierdes buena parte de los datos.
  const HACK_ROOMS = 5;
  const roomData = () => Math.round((40 + hack.depth * 18) * curPerks.fortune * (mobs.mod ? 1.4 : 1));
  function startHack() {
    session.event("inicio", { modo: "hack" });
    beginRun("hack");
    Object.assign(hack, { active: true, seed: (Math.random() * 2 ** 31) | 0, depth: 1, data: 0, node: null, extractable: false, path: [] });
    for (const k of HACK_BUFFS) hack.buffs[k] = 0;
    applyPerks(); php.reset(); waves.stop(); hackSector();
  }
  function hackSector() {
    $("raidmenu").hidden = true; resume();
    withLoading([t("load.dest.hack", { n: hack.depth }), "etapa-datacore"], () => {
      hack.extractable = false;
      const at = raid.start((hack.seed + hack.depth * 7919) >>> 0, { rooms: HACK_ROOMS, difficulty: Math.min(2, Math.floor((hack.depth - 1) / 2)) as 0 | 1 | 2, props: "hack" });
      mobs.index = hack.depth * 3;
      // Regla del sector (desde el 2): enemigos rápidos, duros, letales o sin regeneración; más datos a cambio
      const mods = ["fast", "tough", "lethal", "noregen"] as const;
      mobs.mod = hack.depth >= 2 ? mods[Math.floor(Math.random() * mods.length)] : null; php.noRegen = mobs.mod === "noregen";
      player.pos.copy(at.pos); player.vel.set(0, 0, 0); player.yaw = at.yaw; player.pitch = 0;
      toast(t("hk.sector", { n: hack.depth }));
      if (mobs.mod) setTimeout(() => { if (hack.active && mobs.mod) toast(t("wm.start", { m: t(`wm.${mobs.mod}`), d: t(`wm.d.${mobs.mod}`) })); }, 2600);
    });
  }
  function hackRoom() { const n = roomData(); hack.data += n; lootChime(1); toast(t("hk.roomData", { n })); }
  function hackPanel(body: string) {
    state = "raidmenu"; input.unlock();
    const el = $("raidmenu"); el.hidden = false;
    const buffs = HACK_BUFFS.filter((b) => hack.buffs[b] > 0).map((b) => `${t(`hk.buff.${b}`)} +${Math.round(hack.buffs[b] * 100)} %`).join(" · ") || "—";
    el.innerHTML = `<div class="term"><header class="termbar"><span class="sim">PROCNET//</span><h1>${t("hk.title")}</h1><span class="credits">${t("hk.sectorN", { n: hack.depth })} · ${t("hk.data", { n: hack.data })}</span></header>
      <section class="panel ct-list"><p class="note">${t("hk.buffs")}: ${buffs}</p>${body}</section></div>`;
    nav.setRoot(el); setTimeout(() => el.querySelector<HTMLElement>("[data-nav]")?.focus(), 0);
  }
  let hackBuffOpts: HackBuff[] = [];
  /** Guardián derrotado: premio grande, elegir mejora y luego extraer o bajar. */
  function hackSectorDone() {
    ach.best(achs, "hackDepth", hack.depth);
    const bonus = Math.round(roomData() * 3.5); hack.data += bonus; hack.extractable = true; lootChime(4);
    toast(t("hk.guardDown", { n: bonus }));
    setTimeout(() => {
      if (!hack.active) return;
      hackBuffOpts = [...HACK_BUFFS].sort(() => Math.random() - 0.5).slice(0, 3);
      hackPanel(`<h2>${t("hk.pickBuff")}</h2><div class="hknodes">${hackBuffOpts.map((b, i) => `<button type="button" class="tile hknode buff" data-hkb="${i}" data-nav><b>${t(`hk.buff.${b}`)}</b><i>+${Math.round(HACK_BUFF_VALUE[b] * 100)} %</i></button>`).join("")}</div>`);
    }, 2200);
  }
  function hackChoice() {
    hackPanel(`<h2>${t("hk.sectorClear", { n: hack.depth })}</h2>
      <div class="actions"><button type="button" class="btn" data-hkgo="1" data-nav>${t("hk.deeper", { n: hack.depth + 1 })}</button>
      <button type="button" class="btn ghost" data-hkx="1" data-nav>${t("hk.extract", { n: hack.data })}</button></div>
      <p class="note">${t("hk.extractNote", { p: Math.round(DEATH_LOSS * 100) })}</p>`);
  }
  /** Datos de la ProcNet para la forja (03/12): se guardan y se avisa un poco después del resultado. */
  function gainData(n: number) { if (n <= 0) return; inv.data += n; setTimeout(() => toast(t("fg.gotData", { n })), 1500); }
  function hackEnd(extracted: boolean) {
    if (run) run.result = extracted ? "extracted" : "lost";
    const pay = Math.round(hack.data * (extracted ? 1 : 1 - DEATH_LOSS));
    hack.active = false; mobs.mod = null; php.noRegen = false; applyPerks();
    if (pay > 0) earn(pay, ""); // (modo explícito: extraer o perder el hack nunca lleva el +50 % de tensión — encargo 82b)
    gainXp(xpToNext(inv.progress.level) * Math.min(1.5, hack.depth * 0.25));
    toast(t(extracted ? "hk.extracted" : "hk.lost", { n: pay, d: hack.depth }));
    gainData(hackDataGain(pay));                              // (forja: una parte de lo traído se guarda como datos)
    $("raidmenu").hidden = true; returnHub(extracted); resume();
  }
  $("raidmenu").addEventListener("click", (e) => {
    if (!hack.active) return; const tg = e.target as HTMLElement;
    const b = tg.closest<HTMLElement>("[data-hkb]"); if (b) { const id = hackBuffOpts[Number(b.dataset.hkb)]; hack.buffs[id] += HACK_BUFF_VALUE[id]; applyPerks(); toast(t("hk.gotBuff", { b: t(`hk.buff.${id}`) })); hackChoice(); return; }
    if (tg.closest("[data-hkgo]")) { hack.depth++; hackSector(); return; }
    if (tg.closest("[data-hkx]")) hackEnd(true);
  });
  asomaPartida($("raidmenu"));
  let modeMenu: "edificio" | "raid" | "survival" | "defense" | "hack" | "shaft" | "hunt" = "raid";
  /** Etapa seleccionada en el menú de la campaña (0 = la del siguiente nivel por superar; se reinicia al abrir el menú). */
  let cpStage = 0;
  const SITIOS_ASALTO = ORDEN_ASALTO;
  /** Tablón de Asalto y Raid: la partida del día, la de la semana y los encargos. */
  function tablon(modo: ModoReto, cerrado: boolean): string {
    const ahora = new Date(); retos = refrescaRetos(retos, ahora);
    const fijas = (["dia", "semana"] as const).map((p) => { const f = fija(modo, p, ahora), k = claveFija(f), hecha = retos.hechos.includes(k), m = retos.tiempos[k], h = quedan(p, ahora); return `<button type="button" class="pt-fija${hecha ? " hecha" : ""}" data-fija="${p}"${cerrado ? " disabled" : ""} data-nav><b>${t(`rt.${p}`)}</b><em>${h > 48 ? t("rt.dias", { n: Math.ceil(h / 24) }) : t("rt.horas", { n: h })}</em><span>${t(`wm.${f.mod}`)}</span><i>${hecha ? `✓ ${m !== undefined ? t("rt.van", { t: minutos(m) }) : ""}` : t("rt.premio", { r: t(`rarity.${f.premio.rarity}`).toLowerCase(), c: f.premio.credits })}</i></button>`; }).join("");
    const lista = encargos(ahora).map((e) => { const v = retos.prog[e.id] ?? 0, ok = retos.hechos.includes(e.id); return `<li class="${ok ? "ok" : ""}"><span>${t(`rt.p.${e.pide}`, { n: e.meta })}</span><u><i style="width:${Math.round((100 * v) / e.meta)}%"></i></u><b>${ok ? "✓" : `${v}/${e.meta}`}</b><s>+${e.credits}</s></li>`; }).join("");
    return `<h3>${t("rt.fijas")}</h3>${fijas}<h3>${t("rt.encargos")}</h3><ul class="rtlista">${lista}</ul>`;
  }
  /** Menú del ordenador de un modo (cada modo tiene el suyo en la sala de modos). */
  function openRaidMenu(mode: typeof modeMenu = modeMenu, foco = "") {
    modeMenu = mode;
    state = "raidmenu"; input.unlock();
    $("toast").classList.remove("show"); // (el aviso anterior no debe tapar la tabla de resultados ni el botón)
    const el = $("raidmenu"); el.hidden = false;
    const chip = (k: string, v: number, on: boolean, label: string) => `<button type="button" class="chip ${on ? "on" : ""}" data-${k}="${v}" data-nav>${label}</button>`, len = getLang() as "es" | "en";
    // Modo cerrado: se explica igual, con su condición, lo que falta y el botón apagado (progreso.ts)
    const cerrado = !progreso.abierto(mode), falta = (id: string) => { const c = condicion(progreso, id); return { ...c, p: t(NOMBRE_PUESTO[id]) }; }, barra = (h: number, m: number) => `<span class="pr-bar">${Array.from({ length: m }, (_, i) => `<i class="${i < h ? "on" : ""}"></i>`).join("")}</span>`;
    const sig = mode === "hack" && !progreso.todo ? siguienteModo(progreso.p) : null, sf = sig ? falta(sig.id) : null, cf = cerrado ? falta(mode) : null, req = cerrado ? progreso.requisito(mode) : null;
    const aviso = cf && req ? `<div class="pr-lock"><b>${t("pr.bloqueado")}</b><span>${t(req.clase === "nivel" ? "pr.condNivel" : "pr.condSupera", { e: req.e, n: req.clase === "nivel" ? req.meta : req.n })}</span>${barra(cf.hay, cf.meta)}<em>${cf.hay}/${cf.meta}</em></div>`
      : sf ? `<div class="pr-lock next"><span>${t("pr.sigue", { p: sf.p, c: sf.titulo, h: sf.hay, m: sf.meta })}</span>${barra(sf.hay, sf.meta)}</div>` : "";
    const base = { modo: mode, nivel: `${t("pg.lv")} ${inv.progress.level}`, volver: t("ui.back"), pie: navFoot(), aviso, cerrado }, dif = { k: t("rd.difficulty"), v: t(`rd.diff${settings.dificultad}`) }, marca = (k: string) => (retos.tiempos[k] === undefined ? "—" : minutos(retos.tiempos[k]));
    const arenas = (attr: string, sel: ArenaThemeId, foto: string): Sitio[] => ARENA_THEME_IDS.map((id, i) => ({ attr: `data-${attr}="${i}"`, img: `${foto}-${id}`, nombre: t(`ar.${id}`), texto: t(`ar.d.${id}`), sel: sel === id }));
    const ficha = (): FichaPartida => {
      if (mode === "edificio") {
        const ab = edificiosAbiertos(retos.tiempos), T = edOpt.tipo && ab.includes(edOpt.tipo) ? edOpt.tipo : (edOpt.tipo = "");
        const sitios: Sitio[] = [{ attr: 'data-edtip="0"', nombre: t("ed.azar"), sub: `${ab.length}/${ORDEN_EDIFICIOS.length}`, texto: t("ed.desc"), sel: !T }, ...ORDEN_EDIFICIOS.map((id, i) => { const si = ab.includes(id); return { attr: `data-edtip="${i + 1}"`, img: `raid-${id}`, nombre: t(`ed.t.${id}`), texto: t(`ed.d.${id}`), sel: T === id, sub: si ? (retos.tiempos[`raid:${id}`] === undefined ? t("ed.sinGanar") : `✓ ${marca(`raid:${id}`)}`) : t("pr.bloqueado"), cerrado: si ? undefined : t("ed.abre", { e: t(`ed.t.${ORDEN_EDIFICIOS[i - 1]}`) }) }; })];
        const [p0, p1] = T ? TIPOS_EDIFICIO[T].p : [2, 5];
        return { ...base, titulo: t("ed.title"), img: `raid-${T || ab[ab.length - 1]}`, nombre: T ? t(`ed.t.${T}`) : t("ed.azar"), texto: T ? t(`ed.d.${T}`) : t("ed.desc"), datos: [{ k: t("pt.plantas"), v: p0 === p1 ? `${p0}` : `${p0}-${p1}` }, { k: t("ed.mision"), v: t("ed.azar") }, dif, ...(T ? [{ k: t("rt.mejor"), v: marca(`raid:${T}`) }] : [])],
          acciones: [{ attr: 'data-edif="1" data-go="1"', txt: t("ed.start") }], lado: tablon("raid", cerrado), cinta: { titulo: t("ed.tipo"), sitios } };
      }
      if (mode === "raid") {
        const ab = asaltosAbiertos(retos.tiempos), Q = asOpt.sitio && ab.includes(asOpt.sitio) ? asOpt.sitio : (asOpt.sitio = ""), F = Q ? SITIOS[Q] : null, texto = (q: (typeof SITIOS_ASALTO)[number]) => `${[...SITIOS[q].alas.map((a) => a.nombre[len]), SITIOS[q].centro[len], SITIOS[q].final.nombre[len]].join(", ")}.`;
        const sitios: Sitio[] = [{ attr: 'data-assit="0"', nombre: t("ed.azar"), sub: `${ab.length}/${SITIOS_ASALTO.length}`, texto: t("rd.desc"), sel: !Q }, ...SITIOS_ASALTO.map((q, i) => { const si = ab.includes(q); return { attr: `data-assit="${i + 1}"`, img: `asalto-${q}`, nombre: SITIOS[q].nombre[len], texto: texto(q), sel: Q === q, sub: si ? (retos.tiempos[`asalto:${q}`] === undefined ? t("ed.sinGanar") : `✓ ${marca(`asalto:${q}`)}`) : t("pr.bloqueado"), cerrado: si ? undefined : t("ed.abre", { e: SITIOS[SITIOS_ASALTO[i - 1]].nombre[len] }) }; })];
        return { ...base, titulo: t("rd.title"), img: `asalto-${Q || ab[ab.length - 1]}`, nombre: F ? F.nombre[len] : t("ed.azar"), texto: Q ? texto(Q) : t("rd.desc"), datos: [...(Q ? [{ k: t("rd.length"), v: t(`rt.l.${largoAsalto(Q)}`) }] : []), dif, ...(Q ? [{ k: t("rt.mejor"), v: marca(`asalto:${Q}`) }] : [])],
          acciones: [{ attr: 'data-asalto="1" data-go="1"', txt: t("rd.start") }], lado: tablon("asalto", cerrado), cinta: { titulo: t("rt.lugar"), sitios } };
      }
      if (mode === "hunt") return { ...base, titulo: t("hu.title"), img: "hunt", nombre: t("pt.hunt"), texto: t("hu.desc"), opciones: [{ titulo: t("pt.equipo"), html: "", nota: t("hu.gearNote") }], datos: [dif], acciones: [{ attr: 'data-hunt="1" data-go="1"', txt: t("hu.start") }] };
      if (mode === "survival") return { ...base, titulo: t("sv.title"), img: `arena-${survOpt.theme}`, nombre: t(`ar.${survOpt.theme}`), texto: t(`ar.d.${survOpt.theme}`), datos: [{ k: t("pt.oleada"), v: inv.records.survival ? `${inv.records.survival}` : "—" }, dif],
        opciones: [{ titulo: t("sv.roulette"), html: chip("rou", 0, !survOpt.roulette, t("sv.rouletteOff")) + chip("rou", 1, survOpt.roulette, t("sv.rouletteOn")), nota: t("sv.rouletteDesc") }], acciones: [{ attr: 'data-surv="1" data-go="1"', txt: t("sv.start") }], lado: `<h3>${t("pt.reglas")}</h3><p class="note">${t("sv.desc")}</p>`, cinta: { titulo: t("sv.arena"), sitios: arenas("stheme", survOpt.theme, "arena") } };
      if (mode === "defense") return { ...base, titulo: t("df.title"), img: `defensa-${defOpt.theme}`, nombre: t(`ar.${defOpt.theme}`), texto: t(`ar.d.${defOpt.theme}`), datos: [{ k: t("pt.oleada"), v: inv.records.defense ? `${inv.records.defense}` : "—" }, dif],
        acciones: [{ attr: 'data-def="1" data-go="1"', txt: t("df.start") }], lado: `<h3>${t("pt.reglas")}</h3><p class="note">${t("df.desc")}</p>`, cinta: { titulo: t("df.arena"), sitios: arenas("dtheme", defOpt.theme, "defensa") } };
      if (mode === "shaft") return { ...base, titulo: t("sh.title"), img: "shaft", nombre: t("to.title"), texto: t("to.desc"), datos: [{ k: t("pt.planta"), v: inv.records.torre ? `${inv.records.torre}` : "—" }, dif],
        opciones: [{ titulo: t("to.arma"), html: "", nota: t("to.rules") }], acciones: [{ attr: 'data-torre="1" data-go="1"', txt: t("to.start") }], lado: pozoHoy(cerrado) };
      // Into the ProcNet: abajo las ocho etapas, a la derecha los diez niveles de la elegida.
      // Foco del mando: el primer nivel desbloqueado que quede por superar (si ya están todos, el último abierto)
      const focusId = ALL_LEVEL_IDS.find((id) => isUnlocked(camp, id) && !camp.levels[id]?.done) ?? [...ALL_LEVEL_IDS].reverse().find((id) => isUnlocked(camp, id)) ?? ALL_LEVEL_IDS[0];
      const sel = cpStage >= 1 && cpStage <= STAGE_COUNT ? cpStage : levelPos(focusId)?.e ?? 1, st = STAGES[sel - 1];
      const etapas: Sitio[] = STAGES.map((q, i) => { const e = i + 1, open = isUnlocked(camp, levelId(e, 1)), done = stageDone(camp, e), n = Array.from({ length: LEVELS_PER_STAGE }, (_, k) => camp.levels[levelId(e, k + 1)]?.done === true).filter(Boolean).length;
        return { attr: `data-cpstage="${e}"`, img: stageComingSoon(e) ? undefined : `etapa-${STAGES[e - 1].theme}`, nombre: `${e} · ${t(`cp.st.e${e}`)}`, sub: open ? (done ? `✓ ${t("cp.done")}` : `${n}/${LEVELS_PER_STAGE}`) : t("cp.locked"), texto: t("cp.stageBoss", { b: kindName(q.boss) }), sel: e === sel, cerrado: open ? undefined : t("pr.condSupera", { e: e - 1, n: LEVELS_PER_STAGE }) }; });
      const niveles = Array.from({ length: LEVELS_PER_STAGE }, (_, k) => {
        const n = k + 1, id = levelId(sel, n), open = isUnlocked(camp, id), done = camp.levels[id]?.done === true, clears = challengeClears(camp, id), types = challengeTypesOf(camp, id), jefe = n === LEVELS_PER_STAGE, kind = jefe || nivelDe(id) ? "normal" : levelKindAt(sel, n), ab = progreso.todo ? null : abreNivel(progreso.p, id), L1 = nivelDe(id), propio = L1 ? [...new Set(Object.values(L1.zonas).map((z) => z.nombre?.[len]).filter((v): v is string => !!v))].slice(0, 5).join(", ") : "";
        const pie = [jefe ? kindName(st.boss) : t(`cp.kind.${kind}`), ab ? t("pr.abre", { p: t(NOMBRE_PUESTO[ab.id]) }) : "", clears ? `${t("cp.chDone", { n: clears })}${types ? ` · ${t("cp.chTypesShort", { n: types })}` : ""}` : ""].filter(Boolean).join("<br>");
        return sitioHTML({ attr: `data-level="${id}"${id === focusId ? ' data-go="1"' : ""}`, img: sel === 1 ? `nivel-${n}` : `etapa-${st.theme}`, nombre: `${sel}-${n}`, sub: pie, texto: [propio, jefe ? t("cp.bossOf", { b: kindName(st.boss) }) : kind !== "normal" ? t(`cp.kindw.${kind}`) : ""].filter(Boolean).join(". "), hecho: done, clase: jefe ? "jefe" : "", cerrado: open ? undefined : t("pt.antes") });
      }).join("");
      return { ...base, titulo: t("hk.title"), img: `etapa-${st.theme}`, ladoAncho: true, kicker: t("pt.etapa", { n: sel }), nombre: t(`cp.st.e${sel}`), texto: t("cp.stageBoss", { b: kindName(st.boss) }), datos: [dif, { k: t("rt.retos"), v: `${stageChallenges(camp, sel)}` }, { k: t("pt.retosTodos"), v: `${totalChallenges(camp)}` }, { k: t("pt.distintos"), v: `${totalChallengeTypes(camp)}/${CHALLENGE_TYPES.length}` }],
        lado: `<h3>${t("cp.menu.levels", { name: t(`cp.st.e${sel}`) })}</h3><div class="pt-niveles">${niveles}</div>`, cinta: { titulo: t("cp.menu.stages"), sitios: etapas } };
    };
    el.classList.toggle("cerrado", cerrado); el.innerHTML = partidaHTML(ficha());
    // (al elegir algo, el foco se queda en lo elegido; al abrir, en el botón de empezar o en el nivel que toca)
    nav.setRoot(el); setTimeout(() => ((foco ? el.querySelector<HTMLElement>(foco) : null) ?? (cerrado ? el.querySelector<HTMLElement>("[data-close]") : null) ?? el.querySelector<HTMLElement>("[data-go]") ?? el.querySelector<HTMLElement>("[data-nav]"))?.focus(), 0);
  }
  // (el resumen deja un keydown en captura y su animación: cualquier cierre del menú —Ⓑ/Esc incluidos—
  //  debe retirarlos igual que hace el botón «Aceptar», o después Esc no pausa y Espacio/Enter pulsan el botón oculto)
  function closeRaidMenu() { sumCleanup?.(); sumCleanup = null; $("raidmenu").hidden = true; cpStage = 0; resume(); }
  $("raidmenu").addEventListener("click", (e) => {
    const tg = e.target as HTMLElement;
    if (hack.active || dmode.active) return;
    if (torre.active && torreClic(tg)) return;
    if (tg.closest("[data-close]")) return closeRaidMenu();
    const elige = (k: string, hace: (v: number) => void) => { const q = tg.closest<HTMLElement>(`[data-${k}]`); if (!q) return false; if (q.getAttribute("aria-disabled") !== "true") { hace(Number(q.getAttribute(`data-${k}`))); openRaidMenu(modeMenu, `[data-${k}="${q.getAttribute(`data-${k}`)}"]`); } return true; };
    if (elige("edtip", (v) => { edOpt.tipo = ORDEN_EDIFICIOS[v - 1] ?? ""; }) || elige("assit", (v) => { asOpt.sitio = SITIOS_ASALTO[v - 1] ?? ""; }) || elige("rou", (v) => { survOpt.roulette = v === 1; })
      || elige("stheme", (v) => { survOpt.theme = ARENA_THEME_IDS[v] ?? survOpt.theme; }) || elige("dtheme", (v) => { defOpt.theme = ARENA_THEME_IDS[v] ?? defOpt.theme; }) || elige("cpstage", (v) => { cpStage = v; })) return;
    if (!progreso.abierto(modeMenu)) return;
    const fj = tg.closest<HTMLElement>("[data-fija]"); if (fj) { const f = fija(modeMenu === "edificio" ? "raid" : "asalto", fj.dataset.fija as Plazo, new Date()); closeRaidMenu(); if (f.modo === "raid") startEdificio(f.seed, { dificultad: settings.dificultad }, f); else startAsalto(f.seed, { dificultad: settings.dificultad, largo: f.plazo === "dia" ? "medio" : "largo" }, f); return; }
    if (tg.closest("[data-asalto]")) { closeRaidMenu(); startAsalto(); return; }
    if (tg.closest("[data-edif]")) { const ab = edificiosAbiertos(retos.tiempos); closeRaidMenu(); startEdificio(undefined, { dificultad: settings.dificultad, tipo: edOpt.tipo || ab[Math.floor(Math.random() * ab.length)] }); return; }
    if (tg.closest("[data-surv]")) { closeRaidMenu(); startSurvival(); return; }
    if (tg.closest("[data-hack]")) { $("raidmenu").hidden = true; startHack(); return; }
    if (tg.closest("[data-def]")) { $("raidmenu").hidden = true; resume(); startDefense(); return; }
    if (tg.closest("[data-pozodia]")) { $("raidmenu").hidden = true; resume(); challenges = refreshChallenges(challenges, new Date()); startTorre(0, pozoDiario(challenges.day)); return; }
    if (tg.closest("[data-torre]")) { $("raidmenu").hidden = true; resume(); startTorre(); return; }
    if (tg.closest("[data-shaft]")) { $("raidmenu").hidden = true; resume(); startShaft(); return; }
    if (tg.closest("[data-hunt]")) { closeRaidMenu(); startHunt(); return; }
    const lv = tg.closest<HTMLElement>("[data-level]");
    if (lv) { const id = lv.dataset.level!; if (!isUnlocked(camp, id)) return; $("raidmenu").hidden = true; cpStage = 0; startCampaign(id); resume(); return; }
    if (tg.closest("[data-go]")) { closeRaidMenu(); startRaid(); }
  });
  // Arena de oleadas: al azar al empezar; cambia un poco tras cada jefe
  const arena = new WaveArena(scene, world.colliders, world.shootables, { x0: world.wavesRoom.x0, x1: world.wavesRoom.x1, z0: world.wavesRoom.z0 + 0.5, z1: world.wavesRoom.z1 });
  arenaBreaks = arena.breakables; arena.onBreak = breakFx;
  arena.set(generateArena((Math.random() * 2 ** 31) | 0, arena.bounds), false);
  const hooksWaveEnd = (_i: number, last: Dummy | null) => { session.event("fin-oleada", { n: _i + 1 }); dropLoot("waveEnd", last?.group.position ?? new THREE.Vector3(0, 0, 8)); };
  const calma = new Calma(); // (hudcalma.ts: lo que lleva un rato sin cambiar se atenúa)
  function calmaHud(dt: number) {
    if (state !== "play") { calma.despierta(); return; }
    const pon = (id: string, c: boolean) => { $(id).classList.toggle("calma", c); }, it = gun.item, frac = php.value / php.max;
    pon("phealth", calma.mira("vida", `${Math.ceil(php.value)}/${Math.ceil(pshield.value)}`, dt, frac < 0.999 || pshield.value < pshield.cap - 0.5));
    pon("weaponhud", calma.mira("arma", `${it?.uid ?? 0}/${inv.credits}/${inv.equip.map((x) => x?.uid ?? 0).join()}`, dt));
    pon("eqdock", calma.mira("equipo", `${inv.grenade?.uid ?? 0}/${pouch.charges}/${inv.gadget?.uid ?? 0}/${gpouch.charges}`, dt, remote.idle));
    pon("cpobj", calma.mira("objetivo", ($("cpobj").textContent ?? "").replace(/[0-9]+ s\b/g, ""), dt));
    pon("hint", calma.mira("ayuda", input.device, dt));
    document.body.classList.toggle("apunta", gun.aimT > 0.6);
  }
  let hpPrev = -1, hpGainT = -9e9; // barrido de curación: un disparo por ganancia, con reposo
  function healthHud() {
    // Vida del jugador: barras segmentadas abajo a la izquierda; el estado del modo va aparte, arriba
    const el = $("phealth"), show = state === "play";
    el.hidden = !show; if (!show) { hitfx.vitals(1); hpPrev = -1; return; }
    const frac = Math.max(0, Math.min(1, php.value / php.max));
    hitfx.vitals(deathFx.active ? 1 : frac); // (al morir manda deathFx: fuera viñeta)
    el.querySelector<HTMLElement>(".ptrack.hp i")!.style.width = `${frac * 100}%`;
    el.querySelector<HTMLElement>(".hpghost")!.style.width = `${frac * 100}%`; /* v2: la traza sigue a la línea con retardo (CSS) */
    if (hpPrev >= 0 && frac > hpPrev + 0.004 && performance.now() - hpGainT > 900) { hpGainT = performance.now(); el.classList.remove("gain"); void el.offsetWidth; el.classList.add("gain"); }
    hpPrev = frac;
    el.classList.toggle("mid", frac <= 0.5);
    el.classList.toggle("low", frac <= 0.25);
    el.querySelector<HTMLElement>("#phpnum")!.textContent = `${Math.ceil(php.value)}`;
    // Escudo del jugador (16-12): barra azul segmentada encima de la vida; se ve solo si las piezas puestas dan escudo
    const shel = $("pshield"), shMax = pshield.cap;
    shel.hidden = shMax <= 0;
    // E36: cifra del escudo junto a la de vida (arriba, a la altura de su barra); solo si las piezas dan escudo
    const shn = $("pshnum"); shn.hidden = shMax <= 0; if (shMax > 0) shn.textContent = `${Math.ceil(pshield.value)}`;
    if (shMax > 0) shel.querySelector<HTMLElement>("i")!.style.width = `${Math.max(0, Math.min(1, pshield.value / shMax)) * 100}%`;
    const ms = $("modestatus");
    const txt = (waves.active ? `${t("ui.waveN", { n: waves.index + 1, of: "∞", left: waves.remaining })}${waves.mod ? ` · ${t(`wm.${waves.mod}`)}` : ""}${roulette.active ? ` · ${t("sv.rouletteIn", { s: Math.ceil(ROULETTE_EVERY - roulette.t) })}` : ""}` : raid.active && dmode.active ? `${t("df.hud", { w: dmode.wave, hp: Math.ceil(defense.core.hp), max: defense.core.max, c: dmode.credits })}${defense.core.shield > 0 ? ` · 🛡 ${Math.ceil(defense.core.shield)}` : ""}${dmode.phase === "build" ? ` · ${t("df.buildT", { s: Math.ceil(dmode.t) })}` : raid.enemiesLeft || mobs.living ? ` · ${t("rd.left", { n: mobs.living + dmode.queue.length })}` : ""}`: raid.active && hack.active ? `HACK · ${t("hk.sectorN", { n: hack.depth })}${mobs.mod ? ` · ${t(`wm.${mobs.mod}`)}` : ""} · ${t("rd.hud", { n: raid.cleared, of: raid.fights })} · ${t("hk.data", { n: hack.data })}${raid.enemiesLeft ? ` · ${t("rd.left", { n: raid.enemiesLeft })}` : ""}${raid.timeLeft !== null ? ` · ⏱ ${Math.ceil(raid.timeLeft)} s` : ""}` : shaft.active && shaft.s ? `${nbsp(t("sh.hud", { n: shaft.s.phase === "travel" ? shaft.s.floor + 1 : shaft.s.floor, c: shaft.s.credits }))}${raid.enemiesLeft || (shaftEv.ev && mobs.living) ? ` · ${nbsp(t("rd.left", { n: raid.enemiesLeft || mobs.living }))}` : ""}${shaft.s.phase === "open" ? ` · ⏱⁠${Math.ceil(shaft.s.t)}` : ""}${shaftEv.hud ? ` · ${nbsp(shaftEv.hud)}` : ""}` : torre.active && torre.info ? `${nbsp(t("to.hud", { n: torre.info.floor, k: t(`cp.sc.${torre.info.theme}`) }))}${torre.condicion ? ` · ${nbsp(t(`to.cn.${torre.condicion}`))}` : ""}${raid.enemiesLeft ? ` · ${nbsp(t("rd.left", { n: raid.enemiesLeft }))}` : ""}${raid.timeLeft !== null ? ` · ⏱ ${Math.ceil(raid.timeLeft)} s` : ""}` : raid.active && !raid.campaign ? `${t("rd.hud", { n: raid.cleared, of: raid.fights })}${raid.enemiesLeft ? ` · ${t("rd.left", { n: raid.enemiesLeft })}` : ""}${raid.timeLeft !== null ? ` · ⏱ ${Math.ceil(raid.timeLeft)} s` : ""}` : "");
    ms.hidden = !txt || (raid.active && !raid.campaign && (!!raid.taskHud() || !!raid.eventHud() || !!raid.extras?.hud())); if (txt && ms.dataset.txt !== txt) { ms.dataset.txt = txt; ms.replaceChildren(...txt.split(" · ").map((x) => Object.assign(document.createElement("span"), { textContent: x }))); } // (con objetivo de sala manda su panel: los dos caían en el mismo sitio)
  }
  /** Objetivo de la campaña en su propio panel (arriba a la izquierda): nivel, objetivo en curso y progreso. */
  function campaignHud() {
    const el = $("cpobj"), cr = raid.campaign, plain = raid.active ? raid.taskHud() ?? raid.eventHud() : null, dare = raid.active && !plain ? raid.extras?.hud() ?? null : null, tk = plain ?? dare, show = state === "play" && raid.active && (!!cr || !!tk);
    el.hidden = !show; if (!show) return;
    const track = (f: number | null) => { const bar = el.querySelector<HTMLElement>(".cptrack")!; bar.hidden = f === null; if (f !== null) bar.querySelector<HTMLElement>("i")!.style.width = `${Math.max(0, Math.min(1, f)) * 100}%`; };
    if (!cr) { // (incursión: solo mientras dura el objetivo de la sala)
      el.querySelector<HTMLElement>("b")!.textContent = (plain ? t("ob.title", { n: plain.n, of: plain.of }) : t("da.title")) + (raid.timeLeft !== null ? ` · ⏱ ${Math.ceil(raid.timeLeft)} s` : ""); el.querySelector<HTMLElement>("span")!.textContent = t(tk!.key, tk!.p);
      el.querySelector<HTMLElement>(".cpch")!.hidden = true; track(tk!.frac); return;
    }
    const h = tk ?? cr.hud(), p: Record<string, string | number> = { ...h.p }, at = levelPos(cr.level.id);
    if (typeof p.k === "string") p.k = kindName(p.k); // (E36: los de combate se llaman `foe.*`; antes salía «dummy.cyberelite» en crudo)
    el.querySelector<HTMLElement>("b")!.textContent = at ? t("cp.hud", { e: at.e, n: at.n, of: LEVELS_PER_STAGE, name: t(`cp.st.e${at.e}`) }) : edif ? `${edif.r.nivel.nombre![getLang() as "es" | "en"]} · ${t(`ed.m.${edif.r.mision}`)}` : asal ? asal.r.nivel.nombre![getLang() as "es" | "en"] : `HACK · ${cr.level.id}`;
    el.querySelector<HTMLElement>("span")!.textContent = t(h.key, p) + (cr.kindHud() ? ` · ${t(cr.kindHud()!.key, cr.kindHud()!.p)}` : "");
    const turno = cr.retos.length ? cr.retos[Math.floor(cr.t / 7) % cr.retos.length] : cr.challenge, ch = cr.challengeState(turno), chEl = el.querySelector<HTMLElement>(".cpch")!;
    chEl.hidden = !ch;
    if (ch && turno) chEl.textContent = t("cp.ch.hud", { c: challengeText(turno), p: t(ch.key, ch.p) });
    track(h.frac);
  }
  // Marcador discreto del objetivo de campana: rombo con etiqueta y distancia; se queda en el borde si el objetivo queda
  // fuera de camara (la posición, en objmark.ts).
  const objMark = document.createElement("div");
  objMark.id = "objmark";
  objMark.style.cssText = "position:fixed;left:0;top:0;z-index:25;pointer-events:none;display:none;align-items:center;gap:5px;font-family:ui-monospace,Consolas,monospace;font-size:calc(12px * var(--tx, 1));letter-spacing:.12em;text-shadow:0 0 2px #000,0 0 3px #000,0 0 8px currentColor;transition:transform .06s linear;";
  document.body.appendChild(objMark);
  function objMarkHud() {
    const g = settings.objMarker && state === "play" && raid.active ? raid.guideTarget() : null;
    if (!g) { objMark.style.display = "none"; return; }
    const v = g.pos.clone().project(camera), W = innerWidth, H = innerHeight;
    const at = objMarkAt((v.x * 0.5 + 0.5) * W, (-v.y * 0.5 + 0.5) * H, v.z > 1, W, H);
    const dist = Math.round(player.pos.distanceTo(g.pos)), col = tone(g.exit ? "ally" : "goal");
    objMark.style.display = "flex"; objMark.style.color = col; objMark.style.opacity = at.off ? "0.95" : "0.85";
    objMark.style.transform = `translate(clamp(8px, calc(${Math.round(at.x)}px - 50%), calc(100vw - 100% - 8px)), ${Math.round(at.y)}px) translateY(-50%)`; // (la etiqueta, siempre entera: en el borde se cortaba)
    pintaHTML(objMark, `<span style="font-size:calc(15px * var(--tx, 1));line-height:1">${g.exit && colorMode() !== "off" ? "&#9679;" : "&#9670;"}</span><span style="background:rgba(6,10,14,.6);border:1px solid currentColor;padding:1px 7px">${t(g.tag ?? (g.exit ? "cp.mark.exit" : "cp.mark.obj"))} · ${dist} m</span>`);
  }

  // Arriba a la derecha: mapa 2D de la sala/zona actual (E08), con los enemigos cercanos pintados encima (E07), o, con
  // el ajuste `minimap` apagado (o sin planta para el modo), el minirradar de siempre (dirección B): disco fino, regla de
  // brújula y puntos de enemigos.
  // Refresco a 30 Hz; el mapa es un lienzo pequeño (264²) sin luces ni barridos.
  const radarEl = $("radarhud");
  const rTape = radarEl.querySelector<HTMLElement>(".rtape")!, rBlips = radarEl.querySelector<HTMLElement>(".rblips")!;
  const rMap = radarEl.querySelector<HTMLCanvasElement>(".rmap")!, rMapCtx = rMap.getContext("2d")!;
  const R_CARDS: [string, number][] = [["radar.card.n", 0], ["radar.card.ne", Math.PI / 4], ["radar.card.e", Math.PI / 2], ["radar.card.se", 3 * Math.PI / 4], ["radar.card.s", Math.PI], ["radar.card.sw", 5 * Math.PI / 4], ["radar.card.w", 3 * Math.PI / 2], ["radar.card.nw", 7 * Math.PI / 4]];
  const rTicks = R_CARDS.map(([c, b], idx) => { const i = document.createElement("i"); i.textContent = t(c); i.dataset.i18n = c; if (idx % 2 === 0) i.className = "card"; rTape.appendChild(i); return { el: i, b }; });
  const rPool: HTMLElement[] = [];
  let radarT = 1, radarWasMap = false;
  /** Lo que se marca en el mapa de la incursión: lo que sabe raid.ts y el botín del suelo, con el color de su rareza. */
  function mapMarks(): PlanMarks {
    const m = raid.mapMarks(), add = (p: THREE.Vector3, color: string) => { if (raid.contains(p)) m.loot.push({ x: p.x - RAID_ORIGIN.x, z: p.z - RAID_ORIGIN.z, kind: "loot", color }); };
    for (const p of pickups.list) add(p.root.position, p.item.spec.rarity.color);
    for (const n of nadeDrops) add(n.mesh.position, GRENADE_RARITY[n.g.rarity].color);
    for (const n of armorDrops) add(n.mesh.position, ARMOR_RARITY[n.a.rarity].color);
    for (const n of gadgetDrops) add(n.mesh.position, GADGET_RARITY[n.g.rarity].color);
    return m;
  }
  /** Planta de la sala/zona actual según el modo (coordenadas locales del mapa cuando toca). */
  function floorPlanNow(): FloorPlan | null {
    if (torreSinMapa) return null; // (evento «Sin señal» del Descenso)
    const p = player.pos, pose = { x: p.x, z: p.z, yaw: player.yaw };
    if (raid.lugar) return raid.lugar.plano({ x: p.x - RAID_ORIGIN.x, z: p.z - RAID_ORIGIN.z, yaw: player.yaw }, mapMarks());
    if (raid.active && raid.map) { const pl = raidPlan(raid.map, { x: p.x - RAID_ORIGIN.x, z: p.z - RAID_ORIGIN.z, yaw: player.yaw }, raid.current?.room.i, mapMarks()); return torre.active && torre.planta ? conNiebla(raid.map, pl, (i) => raid.pisada(i) || (torreSalida && i === torre.planta!.salida), torre.planta.salida) : pl; }
    if (hunt.active && hunt.d) return huntPlan(hunt.d, { x: p.x - HUNT_ORIGIN.x, z: p.z - HUNT_ORIGIN.z, yaw: player.yaw });
    if (waves.active) return arenaPlan(world.wavesRoom, pose);
    if (hubZone(pose)) return hubPlan(pose);
    return null;
  }
  /** Dibuja la planta; `contacts` son los enemigos del radar (E07), que van encima con la misma transformación. */
  function drawFloorPlan(plan: FloorPlan, contacts: readonly RadarContact[]) {
    // (La planta es el mundo trasladado: el desplazamiento de la pose del jugador vale para cualquier punto.)
    const offX = plan.player.x - player.pos.x, offZ = plan.player.z - player.pos.z;
    const foes = contacts.filter((c) => Math.abs(c.y - player.pos.y) <= RADAR_FLOOR).slice(0, RADAR_MAX_BLIPS).map((c) => ({ x: c.x + offX, z: c.z + offZ, boss: !!c.boss, ally: c.ally, alpha: (0.55 + 0.45 * Math.max(0, 1 - Math.hypot(c.x - player.pos.x, c.z - player.pos.z) / RADAR_RANGE)) * (c.fade ?? 1) })); // (un marcado se ve en la planta aunque esté a más de 30 m)
    // Minimapa: con muchas salas se centra en el jugador (una sala nunca queda por debajo de lo legible)
    drawPlan(rMapCtx, plan, foes, { size: rMap.width, k: 1.15, pad: 16, minScale: MINI_SCALE, t: settings.reduceFlash ? 0 : gameTime });
    if (bigMap) drawBigMap(plan, foes);
  }
  // ---------- Mapa grande (M, ✚→ o su botón): se mira sin parar la partida ----------
  let bigMap = false, bigSig = "";
  const bigEl = $("bigmap"), bigCv = bigEl.querySelector("canvas")!, bigCtx = bigCv.getContext("2d")!;
  const LEGEND: PlanExitKind[] = ["objective", "extract", "goal", "terminal", "locked", "door", "chest", "loot"];
  function toggleMap(on = !bigMap) {
    if (on && !floorPlanNow()) { toast(t("map.none")); return; }
    if (on === bigMap) return; bigMap = on; bigEl.hidden = !on; document.body.classList.toggle("bigmap", on); radarT = 1; bigSig = ""; uiSound(on ? "ok" : "back");
  }
  // Con el mapa grande abierto el CSS oculta #cpobj/#modestatus y la partida sigue: si la sala es contrarreloj
  // (raid.timeLeft), este chip mínimo repite solo la cuenta atrás (mismo formato "⏱ N s") para no perderla de vista.
  const bmTime = document.createElement("div");
  bmTime.className = "hud"; bmTime.hidden = true;
  bmTime.style.cssText = "left:50%;top:calc(12px + env(safe-area-inset-top, 0px));transform:translateX(-50%);z-index:45;font-family:var(--display);font-size:15px;letter-spacing:.06em;color:#eef6f7;text-transform:uppercase;padding:3px 14px;background:rgba(4,8,10,.55);white-space:nowrap;";
  bigEl.after(bmTime);
  function drawBigMap(plan: FloorPlan, foes: readonly MapFoe[]) {
    const css = bigCv.clientWidth || 400, S = Math.round(css * Math.min(2, devicePixelRatio || 1)); if (bigCv.width !== S) bigCv.width = bigCv.height = S;
    const font = getComputedStyle(bigEl).fontFamily, k = Math.max(0.95, css / 460) * (S / css);
    drawPlan(bigCtx, plan, foes, { size: S, k, pad: 22 * k, minScale: 0, t: settings.reduceFlash ? 0 : gameTime, font, zoneName: t,
      label: (r) => r.role ? `${String(r.n).padStart(2, "0")}${r.role === "fight" || r.role === "boss" ? "" : `\n${t(`map.role.${r.role}`)}`}` : "" });
    const n = planCount(plan), kinds = LEGEND.filter((x) => plan.exits.some((e) => e.kind === x)), sig = `${n.seen}/${n.rooms}/${n.loot}|${kinds}|${getLang()}|${input.device}|${input.touch.active}`;
    if (sig === bigSig) return; bigSig = sig;
    const key = input.touch.active ? "" : `<kbd>${input.device === "pad" ? padName(input.padBinds.map) ?? "?" : String(input.binds.map).replace(/^Key/, "")}</kbd> ${t("map.close")}`;
    bigEl.querySelector(".bm-side")!.innerHTML = `<h2>${t("map.title")}</h2>${n.rooms ? `<p class="bm-n"><b>${n.seen}<small>/${n.rooms}</small></b>${t("map.rooms")}</p><p class="bm-n"><b>${n.loot}</b>${t("map.lootLeft")}</p>` : ""}
      <ul>${kinds.map((x) => `<li><canvas width="44" height="44" data-k="${x}"></canvas>${t(`map.${x}`)}</li>`).join("")}</ul><p class="bm-key">${key}</p>`;
    bigEl.querySelectorAll<HTMLCanvasElement>("canvas[data-k]").forEach((c) => { const g = c.getContext("2d")!; g.translate(22, 22); mapIcon(g, c.dataset.k as PlanExitKind, 13); });
  }
  // Solo salen los MARCADOS (habilidad, súper, granada, equipamiento o arma) y los que capta el sensor de latidos (24/12):
  // `contactShown` lo decide. A la altura del jugador (radarblips.ts): el filtro y la posición de cada punto
  // del disco están fuera de main.ts para poder probarlos; los que vuelan cuentan desde el suelo (sin su altura de vuelo).
  const rContacts: RadarContact[] = [];
  const rCollect = (d: Dummy) => {
    const p = d.group.position, marked = avis.marked(d) || gun.marks(d) || gadgets.markMult(d) > 1 || d.id === tmarkId || (d === hunt.clone && hunt.revealed), eco = marked || d.ally ? undefined : heartEcho.get(d.id);
    if (!contactShown({ ally: d.ally, marked, pulse: !!eco })) return;
    rContacts.push(eco ? { ...eco, boss: !!d.kind.boss, fade: heartFade } : { x: p.x, y: p.y - d.flyY, z: p.z, boss: !!d.kind.boss, ally: d.ally });
  };
  function radarHud(dt: number) {
    radarT += dt;
    const show = state === "play";
    const tl = bigMap && show ? raid.timeLeft : null; // (solo con el mapa abierto: sin él, el tiempo ya se pinta en #cpobj/#modestatus)
    bmTime.hidden = tl === null; if (tl !== null) bmTime.textContent = `⏱ ${Math.ceil(tl)} s`;
    radarEl.hidden = !show; if (!show) { radarT = 1; if (bigMap) toggleMap(false); return; }
    const all = settings.minimap || bigMap ? floorPlanNow() : null, plan = settings.minimap ? all : null, mapOn = !!plan; if (bigMap && !all) toggleMap(false);
    radarEl.classList.toggle("map", mapOn); radarEl.style.visibility = torreSinMapa ? "hidden" : "";
    rMap.hidden = !mapOn;
    if (mapOn !== radarWasMap) { radarWasMap = mapOn; radarT = 1; }
    if (radarT < 1 / 30) return; radarT = 0;
    rContacts.length = 0;
    // (los de las salas y las oleadas ya están en `dummies`; antes salían dos veces)
    for (const d of dummies) if (d.alive && d.group.visible) rCollect(d);
    if (all) drawFloorPlan(all, rContacts);
    if (plan) return; // con el mapa encendido, los enemigos van pintados sobre la planta
    const face = -player.yaw; // demarcación al norte del frente de cámara (yaw 0 mira a -Z)
    for (const tk of rTicks) tk.el.style.left = `${(wrapPi(tk.b - face) / (Math.PI * 2) + 0.5) * 100}%`;
    const blips = radarBlips(player.pos, face, rContacts);
    for (let n = 0; n < blips.length; n++) {
      const b = blips[n];
      let el = rPool[n]; if (!el) { el = document.createElement("div"); rBlips.appendChild(el); rPool.push(el); }
      el.hidden = false; el.className = b.ally ? "ally" : b.boss ? "boss" : "foe";
      el.style.left = `${b.left}%`; el.style.top = `${b.top}%`;
      el.style.opacity = b.alpha.toFixed(2);
    }
    for (let i = blips.length; i < rPool.length; i++) rPool[i].hidden = true;
  }

  // ---------- Botín de enemigos ----------
  // Probabilidad, suelo, tope y rarezas en src/data/loot.json; la lógica (sin dibujo) en weapons/loot.ts.
  const loot = new LootDirector(Math.random);
  let gameTime = 0;
  const LEVEL = LOOT_LEVEL;
  // Botín que no es un arma: su modelo real, con la misma caída y la misma marca que las armas (lootdrop.ts)
  interface GroundDrop { gi: GroundItem; mesh: THREE.Group; t: number; wait: number }
  /** Salto corto hacia un lado: lo que sale de un cuerpo o de una caja. */
  const lootKick = (a = Math.random() * Math.PI * 2) => new THREE.Vector3(Math.cos(a) * 1.2, 3.2, Math.sin(a) * 1.2);
  const landSound = (at: THREE.Vector3, force: number, rate = 1) => {
    const l = soundManifest?.efectos.rebote_granada ?? soundManifest?.efectos.bala_metal; if (!l?.length) return;
    playSampleAt(sample(l[Math.floor(Math.random() * l.length)]), Math.min(0.5, 0.09 * force), at.clone(), camera.position, camera.quaternion, { rate: rate * (0.94 + Math.random() * 0.12) });
  };
  pickups.onLand = (at, f) => landSound(at, f, 0.72);
  function groundDrop(at: THREE.Vector3, byPlayer: boolean, rarity: string, color: string, rate: number): GroundDrop {
    const vel = byPlayer ? new THREE.Vector3(-Math.sin(player.yaw) * 1.6, 1.2, -Math.cos(player.yaw) * 1.6) : lootKick();
    const gi = new GroundItem(scene, world.colliders, at.clone().setY(at.y + (byPlayer ? 0.2 : 1)), vel, rarity, color, (f) => landSound(gi.mesh.position, f, rate));
    rarityChime(LEVEL[rarity] ?? 0);
    return { gi, mesh: gi.mesh, t: LOOT.expireSeconds, wait: byPlayer ? 2.5 : 0 };
  }
  function updateDrops<T extends GroundDrop>(list: T[], dt: number) {
    for (const n of [...list]) {
      n.t -= dt; n.wait = Math.max(0, n.wait - dt); n.gi.update(dt, camera.position); n.gi.blink(n.t, gameTime);
      if (n.t <= 0) { n.gi.remove(); list.splice(list.indexOf(n), 1); }
    }
  }
  /** El objeto del suelo al que se mira (como las armas: se recoge con usar). */
  function dropTarget<T extends GroundDrop>(list: T[], look: THREE.Vector3): T | null {
    let best: T | null = null, bd = 1e9;
    for (const n of list) {
      if (n.wait > 0) continue; const to = n.mesh.position.clone().setY(n.mesh.position.y + 0.12).sub(camera.position), d = to.length();
      if (d < 3 && to.normalize().dot(look) > 0.86 && d < bd) { bd = d; best = n; }
    }
    return best;
  }
  const nadeDrops: (GroundDrop & { g: GrenadeSpec })[] = [];
  let armorNade = 1;
  const armorDrops: (GroundDrop & { a: ArmorSpec })[] = [];
  function dropArmor(a: ArmorSpec, at: THREE.Vector3, byPlayer = false) {
    const d = groundDrop(at, byPlayer, a.rarity, ARMOR_RARITY[a.rarity].color, 0.6), body = armorObject(a.slot, a.variant, a.rarity); body.scale.setScalar(0.9); d.gi.setModel(body);
    if (a.epic || a.legendary) { const au = armorAura(ARMOR_RARITY[a.rarity].color, !!a.legendary); au.position.y = 0.2; d.mesh.add(au); } // (22b: brillo de las piezas con efecto)
    armorDrops.push({ ...d, a });
  }
  function pickArmor(n: (typeof armorDrops)[number]) {
    if (inv.armors.length >= 12) { toast(t("ar.full")); return; }
    gun.gadgetGesture("soft");
    inv.armors.push(n.a); if (inv.worn[n.a.slot] == null) { inv.worn[n.a.slot] = n.a.uid; if (n.a.slot === "head") gun.helmetEquip(); applyPerks(); }
    toast(t("ar.found", { n: t(`ar.name.${n.a.slot}.${n.a.variant}`), r: t(`rarity.${n.a.rarity}`) }));
    { const l = soundManifest?.efectos.recoger_arma; if (l?.length) playSample(sample(l[0]), 0.5, 0.8); }
    n.gi.remove(); armorDrops.splice(armorDrops.indexOf(n), 1);
    autosave();
  }
  function dropNade(g: GrenadeSpec, at: THREE.Vector3, byPlayer = false) {
    const d = groundDrop(at, byPlayer, g.rarity, GRENADE_RARITY[g.rarity].color, 1);
    void loadGrenadeModel(g.kind).then((m) => d.gi.setModel(grenadeObject(m, g.kind, g.rarity, 0.22)));
    nadeDrops.push({ ...d, g });
  }
  function pickNade(n: (typeof nadeDrops)[number]) {
    if (!canCarryGrenade(inv.grenades.length)) { toast(t("gr.full")); return; }
    gun.gadgetGesture("soft");
    inv.grenades.push(n.g); if (inv.grenadeActive < 0) inv.grenadeActive = inv.grenades.length - 1;
    toast(t("gr.found", { n: t(`gr.${n.g.kind}`), r: t(`rarity.${n.g.rarity}`) }));
    { const l = soundManifest?.efectos.recoger_granada; if (l?.length) playSample(sample(l[0]), 0.6); }
    n.gi.remove(); nadeDrops.splice(nadeDrops.indexOf(n), 1);
    autosave();
  }
  // Equipamiento en el suelo: el aparato de verdad (el mismo modelo que se despliega); si no llega, su icono 3D
  const gadgetDrops: (GroundDrop & { g: GadgetSpec })[] = [];
  function dropGadget(g: GadgetSpec, at: THREE.Vector3) {
    const d = groundDrop(at, false, g.rarity, GADGET_RARITY[g.rarity].color, 0.85);
    void loadGadgetModel(g.kind).then((m) => { const o = m ?? gadgetIcon(g.kind, g.rarity), s = new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3()), big = Math.max(s.x, s.y, s.z); o.scale.multiplyScalar(THREE.MathUtils.clamp(big, 0.26, 0.5) / big); d.gi.setModel(o); });
    gadgetDrops.push({ ...d, g });
  }
  function pickGadget(n: (typeof gadgetDrops)[number]) {
    const k = `gd.${n.g.kind}`;
    if (inv.gadgets.length >= 8) { toast(t("gd.full")); return; }
    gun.gadgetGesture("soft");
    inv.gadgets.push(n.g); if (inv.gadgetActive < 0) inv.gadgetActive = inv.gadgets.length - 1;
    toast(t("gd.found", { n: t(k), r: t(`rarity.${n.g.rarity}`) }));
    hallBot.event("newGadget");
    { const l = soundManifest?.efectos.recoger_granada; if (l?.length) playSample(sample(l[0]), 0.6, 1.3); }
    n.gi.remove(); gadgetDrops.splice(gadgetDrops.indexOf(n), 1);
    autosave();
  }
  function dropLoot(source: LootSource, at: THREE.Vector3, force = false, forcedRarity?: RarityId) {
    const onGround = pickups.list.filter((p) => p.expires != null).length;
    // (force: los cofres de suministro nunca salen vacíos; se salta el tope y la probabilidad del director de botín)
    // (forcedRarity: cofre de campaña con rareza autorada: manda ella y no se sortea la banda de pesos de loot.rarity)
    const dropped = forcedRarity ?? (force ? loot.rarity(source) : loot.kill(source, gameTime, onGround));
    if (!dropped) return;
    // +1 rareza en el 25 % del botín solo en zonas de tensión (épica → legendaria sube la probabilidad de legendaria)
    const rarity = tensionLootRarity(dropped, Math.random(), tensionModeNow());
    const a = Math.random() * Math.PI * 2;
    if (torre.active) { soltarArma(rarity, at, a); return; } // (Descenso: del pozo solo salen armas; lo demás te lo llevarías gratis)
    // De vez en cuando, en lugar del arma cae una granada de esa rareza (menos común que las armas)
    if (Math.random() < 0.12) { dropGadget(makeGadget(Math.floor(Math.random() * 1e9), undefined, rarity as GadgetRarity), at); return; } // (a veces, equipamiento)
    if (Math.random() < 0.2) { dropNade(makeGrenade(Math.floor(Math.random() * 1e9), undefined, rarity as GrenadeRarity), at); return; }
    if (Math.random() < 0.15) { dropArmor(makeArmor(Math.floor(Math.random() * 1e9), undefined, rarity as ArmorRarity), at); return; } // (a veces, una pieza de armadura)
    // Los módulos internos van directos al banco de accesorios (no tienen modelo 3D que soltar al suelo).
    // 93: el botín legendario puede traer un lanzador bajo el cañón (recompensa legendaria, como en el diseño).
    if (rarity === "legendaria" && Math.random() < 0.15) {
      const u = ACCESSORIES.filter((a) => a.ubgl);
      const a = u[Math.floor(Math.random() * u.length)];
      inv.bank.push(newAcc("light", a.id));
      toast(t("ui.lootAcc", { n: accName(a.id) })); rarityChime(LEVEL[rarity] ?? 0); autosave(); return;
    }
    if (Math.random() < 0.1) { darModulo(rarity); return; }
    soltarArma(rarity, at, a);
  }
  /** Módulo interno al banco de accesorios: el mismo camino que dropLoot (sin modelo 3D en el suelo). */
  function darModulo(rarity: RarityId | undefined) { const m = MODULES[Math.floor(Math.random() * MODULES.length)]; inv.bank.push(newAcc("light", m.id)); toast(t("ui.lootAcc", { n: accName(m.id) })); if (rarity) rarityChime(LEVEL[rarity] ?? 0); autosave(); }
  function soltarArma(rarity: RarityId, at: THREE.Vector3, a: number) {
    const spec = rollWeapon(rarity); if (torre.active) { const m = marcaArma(spec, torre.run!.floor, torre.codicia, Math.random); if (m) { spec.pozo = m; toast(`${t(`to.w.${m}`)}: ${t(`to.w.${m}.d`)}`, 4); } }
    pickups.spawn(makeItem(spec), at.clone().setY(at.y + 1.1), lootKick(a), { compile: true, expires: LOOT.expireSeconds });
    rarityChime(LEVEL[rarity] ?? 0);
    if (LEVEL[rarity] >= 3) toast(t("ui.lootDrop", { r: t(`rarity.${rarity}`), n: spec.name }));
  }

  /** Compra al mercader de una sala: vida, munición o un arma (que va directa a la mochila). */
  function buyAtStall(s: NonNullable<ReturnType<typeof raid.stall>>) {
    if (torre.active) { if (s.sold) return; const p = Math.round(precioTorre(s.good, s.rarity, torre.run!.floor) * torre.mods.precio); if (s.good === "heal" && php.value >= php.max) { toast(t("ev.fullHp")); return; } if (s.good === "weapon" && inv.full) { toast(t("ui.packFull")); return; } if (!torre.paga(p)) { uiSound("back"); toast(t("to.faltan", { n: p - torre.run!.fragments })); return; } s = { ...s, price: 0 }; }
    if (s.sold) return; const less = s.price - inv.credits;
    if (less > 0) { uiSound("back"); toast(t("ev.poor", { n: Math.ceil(less) })); return; }
    let name: string = s.good, rarity: RarityId = "comun";
    if (s.good === "heal") { if (php.value >= php.max) { toast(t("ev.fullHp")); return; } php.value = php.max; name = t("stall.heal"); toast(t("ev.healed")); }
    else if (s.good === "ammo") { for (const it of inv.equip) if (it) it.ammo = it.spec.stats.cargador; name = t("stall.ammo"); toast(t("ev.loaded")); }
    else { const it = makeItem(rollWeapon(s.rarity)); stow(it); name = displayName(it.spec); rarity = s.rarity; toast(t("ev.bought", { n: displayName(it.spec) })); }
    s.take(); inv.credits -= s.price; inv.changed(); creditsHud(); lootChime(1);
    // (solo si cobró créditos de verdad: en la torre se paga con fragmentos y en campaña puede ser gratis)
    if (s.price > 0) { shopState.spent += s.price; record(shopState, { tier: `stall:${s.good}`, rarity, name, price: s.price, at: Date.now() }); }
  }

  function nearInteractable(): Interactable | null {
    const fwd = new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
    for (const i of [...world.interactables, ...hallProps.activeProps()] as Interactable[]) {
      const to = i.position.clone().sub(player.pos); to.y = 0;
      // Radio mínimo común: todas las pantallas y puestos se usan desde ~2,5 m mirándolos (antes había que pegarse,
      // y en la mesa del ProNet el cerco dejaba el disparador justo en el borde)
      const r = Math.max(i.radius, 3.2);
      if (to.length() < r && (to.length() < 1 || to.normalize().dot(fwd) > 0.3)) return i;
    }
    return null;
  }

  // ---------- Navegación de menús: teclado ----------
  const back = () => {
    uiSound("back");
    if (dialog.isOpen) return dialog.cancel();
    if (state === "raidmenu" && hack.active) return; // (la elección tras el guardián es obligatoria: Esc/Ⓑ no la cierran)
    if (state === "contracts") closeContracts();
    else if (state === "achievements") return closeAchievements();
    else if (state === "forge") closeForge();
    if (state === "furniture") closeFurniture();
    else if (state === "furnmode") stopPlacing();
    else if (state === "raidmenu") closeRaidMenu();
    else if (state === "inventory") invScreen.back();
    else if (state === "workbench") bench.back();
    else if (state === "shop") shop.back();
    else if (state === "pause" || state === "title") start.back();
  };
  // Botón o gesto "atrás" de Android (APK): cierra el menú abierto; jugando, pausa. Sin esto, Android cerraba la app.
  // (Plugin App de Capacitor, instalado al compilar la APK; en escritorio y navegador no existe y no hace nada)
  const capApp = (window as unknown as { Capacitor?: { Plugins?: { App?: { addListener?: (ev: string, cb: () => void) => void } } } }).Capacitor?.Plugins?.App;
  capApp?.addListener?.("backButton", () => { if (performance.now() - input.padAt < 600) return; if (state === "play") { input.unlock(); openStart(); } else back(); });
  const activeScreen = () => (state === "inventory" ? invScreen : state === "workbench" ? bench : state === "shop" ? shop : null);
  addEventListener("keydown", (e) => {
    if (state === "play" || dialog.isOpen) return;
    // Escribiendo en un campo de texto mandan el caret y las teclas del navegador (flechas, Retroceso, Q/E…); solo Esc vuelve
    const tg = e.target as HTMLElement | null;
    if ((tg instanceof HTMLInputElement && (tg.type === "text" || tg.type === "search")) || tg instanceof HTMLTextAreaElement) { if (e.code === "Escape") back(); return; }
    const dirs: Record<string, Dir> = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" };
    if (dirs[e.code]) { e.preventDefault(); nav.move(dirs[e.code]); return; }
    if (e.code === "Escape" || e.code === "Backspace") { e.preventDefault(); back(); return; }
    if (state === "inventory" && (e.code === "Tab" || e.code === "KeyI")) { e.preventDefault(); invScreen.back(); return; }
    if (state === "workbench" && e.code === "KeyE") { bench.back(); return; }
    if (state === "shop" && (e.code === "KeyE")) { shop.back(); return; }
    if (state === "furniture" && (e.code === "KeyQ" || e.code === "KeyE")) { furnTab = otraFurn(e.code === "KeyQ" ? -1 : 1); openFurniture(); return; }
    if (state === "forge" && (e.code === "KeyQ" || e.code === "KeyE")) { forgeTab = forgeTab === "weapon" ? "craft" : "weapon"; openForge(); return; }
    if (state === "shop" && shop.isOpen && shop.revealing) { shop.skip(); return; }
    if ((e.code === "Enter" || e.code === "Space") && !nav.current) { e.preventDefault(); nav.first(); return; }
    const scr = activeScreen(); if (scr && scr.key(e.code)) e.preventDefault();
  });
  // (solo un movimiento de verdad: los que fabrica el cursor de los menús quitaban el marco del foco nada más ponerlo y
  //  Ⓐ pulsaba lo que hubiera bajo el cursor, no lo enfocado)
  addEventListener("mousemove", (e) => { if (e.isTrusted && (e.movementX || e.movementY)) document.body.classList.remove("nav-keys"); });

  // ---------- Bucle ----------
  const clock = new THREE.Clock();
  let shownPickup: object | null = null;
  // ---------- Avisos de los primeros minutos (tips.ts) ----------
  const tips = new TipBook(); let tipShown = "";
  /** Tecla, botón o icono táctil de cada aviso. */
  const tipKey = (id: TipId): string => {
    const act = { cover: "crouch", reload: "reload", super: "super", grenade: "grenade", gadget: "gadget", workshop: "use", inventory: "inventory", skills: "inventory" }[id];
    if (input.touch.active) return { crouch: "⤓", reload: "R", super: "✦", grenade: "✹", gadget: "◆", use: "E", inventory: "☰" }[act]!;
    if (input.device === "pad") return act === "super" ? padText("LB+RB") : act === "inventory" ? padText("View") : padName(input.padBinds[act === "reload" || act === "use" ? "useReload" : act]) ?? "?";
    return act === "inventory" ? "Tab" : String(input.binds[act] ?? "").replace(/^Key|^Digit/, "").replace("ControlLeft", "Ctrl").replace("ShiftLeft", "Shift");
  };
  function tipsTick(dt: number, near: string | null) {
    const it = gun.item, hub = !raid.active && !waves.active && !hunt.active && !shaft.active, enemies = raid.active ? mobs.remaining : waves.active ? waves.remaining : 0;
    const now = performance.now() / 1000;
    tips.update(dt, {
      playing: state === "play" && !deathFx.active && !sfx.casting && !sfx.busy && toastTimer <= 0, // (con un mensaje emergente en pantalla, el aviso espera)
      fighting: enemies > 0 && now - lastFightT < 3, enemies, hub,
      hp: php.value / php.max, hurt: now - lastHurtT < 1.5, crouched: player.crouchK > 0.5,
      ammo: !it || gun.heatGauge?.orbs ? null : it.ammo / Math.max(1, gun.magCap), reloading: gun.reloading,
      nades: inv.grenade ? pouch.charges : 0, gadgets: inv.gadget ? gpouch.charges : 0,
      superReady: meter.ready && inv.hasSuper(inv.superId), armed: inv.equip.some(Boolean), benchNear: near === "workbench", spare: inv.pack.some(Boolean), points: pointsFree(inv.progress),
    }, settings.tips);
    const id = state === "play" ? tips.now : null, el = $("tip"), sig = id ? `${id}|${tipKey(id)}|${getLang()}` : "";
    if (sig === tipShown) return;
    const fresh = !!id && !tipShown.startsWith(`${id}|`); tipShown = sig; el.hidden = !id; if (!id) return;
    el.innerHTML = `<b>${t(`tip.${id}`)}</b><p>${t(`tip.${id}.d`, { k: `<kbd>${tipKey(id)}</kbd>` })}</p>`;
    if (fresh) { el.style.animation = "none"; void el.offsetWidth; el.style.animation = ""; uiSound("ok"); }
  }
  // usado por las pruebas automáticas; `manual`: el bucle se detiene y solo avanza con `__game.step(dt)` (capturas
  // fotograma a fotograma con un paso fijo, tools/capture/)
  const debug = { fire: false, aim: false, manual: false, noDraw: false, noGun: false };
  const guard = new LoopGuard(session); guard.onPart = (n, e) => { console.error(`fallo en ${n}`, e); if (settings.sessionLog || settings.dev) toast(t("sys.part", { n }), 5); };
  // ---------- Medición de rendimiento (15/12, lote 0): equipo, tiempo real de fotograma y prueba A/B (F7) ----------
  // Datos del equipo (una vez al empezar la sesión): qué GPU usa de verdad el ejecutable (integrada o dedicada), resolución, etc.
  const systemInfo = (): Record<string, unknown> => {
    let gpu = "n/d";
    try { const gl = renderer.getContext(), x = gl.getExtension("WEBGL_debug_renderer_info"); if (x) gpu = String(gl.getParameter(x.UNMASKED_RENDERER_WEBGL)); } catch { /* sin extensión */ }
    let lights = 0; scene.traverse((o) => { if ((o as THREE.Light).isLight) lights++; });
    const nav = navigator as Navigator & { deviceMemory?: number };
    return { gpu, three: THREE.REVISION, calidad: settings.quality, escalaRender: settings.renderScale ?? 1, pixelRatio: +renderer.getPixelRatio().toFixed(2), dpr: devicePixelRatio, ancho: innerWidth, alto: innerHeight,
      sombras: renderer.shadowMap.enabled, luces: lights, msaaNativo: renderer.capabilities.isWebGL2 ? "antialias" : "no", gpuTimer: gpuTimer.supported, nucleos: nav.hardwareConcurrency, memoriaGB: nav.deviceMemory ?? null, agente: nav.userAgent.slice(0, 120) };
  };
  const benchBox = document.createElement("div");
  benchBox.id = "benchbox"; benchBox.hidden = true;
  benchBox.style.cssText = "position:fixed;left:10px;top:44px;z-index:70;max-width:min(860px,92vw);font:12px/1.45 monospace;color:#d7ffe9;background:rgba(0,0,0,0.78);border:1px solid #2f7f5f;padding:8px 10px;white-space:pre-wrap;pointer-events:none";
  document.body.appendChild(benchBox);
  const recompileAll = () => scene.traverse((o) => { const m = (o as THREE.Mesh).material; if (m) for (const x of ([] as THREE.Material[]).concat(m)) x.needsUpdate = true; });
  const benchSteps = (): BenchStep[] => {
    const hidden: THREE.Light[] = [];
    return [
      { id: "base-1", label: "Normal", settleS: 3, apply() {}, revert() {} },
      { id: "res50", label: "Resolución a la mitad", settleS: 3, apply() { renderer.setPixelRatio(renderer.getPixelRatio() * 0.5); resize(); }, revert() { applyScale(); } },
      { id: "sinbloom", label: "Sin bloom", settleS: 3, apply() { post.bloomLook(false, 0); }, revert() { post.bloomLook(settings.bloom, settings.night ? 0.55 : 0.3); } },
      { id: "sinpost", label: "Sin postproceso (render directo)", settleS: 5, apply() { post.setQuality("low"); }, revert() { post.setQuality(settings.quality); } },
      { id: "sinluces", label: "Sin las luces puntuales (recompila)", settleS: 9, apply() { hidden.length = 0; scene.traverse((o) => { const l = o as THREE.PointLight; if (l.isPointLight && l.visible) { hidden.push(l); l.visible = false; } }); }, revert() { for (const l of hidden) l.visible = true; hidden.length = 0; } },
      { id: "sinsombras", label: "Sin sombras (recompila)", settleS: 9, apply() { renderer.shadowMap.enabled = false; recompileAll(); }, revert() { applyGfx(); } },
      { id: "base-2", label: "Normal (comprobación final)", settleS: 6, apply() {}, revert() {} },
    ];
  };
  const showBench = (text: string, keepMs = 0) => { benchBox.textContent = text; benchBox.hidden = !text; if (keepMs) setTimeout(() => { if (benchBox.textContent === text) benchBox.hidden = true; }, keepMs); };
  const perfBench = new PerfBench(benchSteps(), {
    progress: (text) => showBench(`PRUEBA DE RENDIMIENTO (F7 para cancelar) — no muevas la cámara ni abras menús\n${text}`),
    done: (results) => {
      benchOn = false;
      const v = benchVerdict(results), info = systemInfo();
      const lines = [`PRUEBA TERMINADA · calidad ${settings.quality} · ${info.ancho}×${info.alto} · pixelRatio ${info.pixelRatio} · GPU: ${String(info.gpu).slice(0, 70)}`, ...v.lines, v.best ? `MAYOR MEJORA: ${v.best}` : "Ningún ajuste mejora ≥ 5 %: el cuello no es ninguno de los probados."];
      showBench(`${lines.join("\n")}\n(se cierra solo en 2 min o con F7)`, 120000);
      const rep = { version: 1, fecha: new Date().toISOString(), equipo: info, resultados: results, veredicto: { baseFps: v.baseFps, mayorMejora: v.best, lineas: v.lines } };
      const io = (globalThis as unknown as { ppSession?: SessionIO }).ppSession ?? sessionIo; // (integra: browserSessionIo es ya una fabrica, sesion-f10)
      void io.write(`bench/bench-${sessionName(new Date())}.json`, textToBase64(JSON.stringify(rep, null, 2))).catch(() => undefined);
      session.event("bench", { equipo: info, veredicto: v.lines, mayorMejora: v.best });
      console.info(lines.join("\n"));
    },
  });
  window.addEventListener("keydown", (e) => { if (e.key === "F7" && !e.repeat) { e.preventDefault(); pruebaRendimiento(); } });
  window.addEventListener("pp:bench", () => setTimeout(pruebaRendimiento, 400)); // (botón de Ajustes: en consolas y móviles no hay F7)
  function pruebaRendimiento() {
    if (perfBench.active) { perfBench.abort("cancelada por el usuario"); benchOn = false; setTimeout(() => { benchBox.hidden = true; }, 2500); return; }
    if (!benchBox.hidden) { benchBox.hidden = true; return; } // (cierra el informe anterior)
    if (state !== "play" || loading.active || sessionCtx().modo !== "hall") { showBench("La prueba se hace en el vestíbulo, jugando (sin menús ni cargas). Entra al vestíbulo y pulsa F7 otra vez.", 6000); return; }
    benchOn = true; perfBench.start();
  }
  let lastLoopT = performance.now();
  const loop = () => {
    const t0 = performance.now(); if (!debug.manual && !tope.toca(t0, settings.fpsMax)) { requestAnimationFrame(loop); return; }
    const realMs = t0 - lastLoopT; lastLoopT = t0; // (tiempo REAL entre fotogramas: el `dt` del juego se limita a 50 ms)
    // Una excepción en un fotograma se registra y el bucle sigue (antes mataba el bucle: imagen congelada, sin aviso).
    const res = guard.run(() => frame());
    // (si algo ha cortado el fotograma, al menos la vista sigue al jugador y se dibuja: nunca una imagen quieta con el juego en marcha)
    if (!res.ok && state === "play" && !loading.active && !debug.manual) try { player.applyCamera(camera, 0); draw(1 / 60); } catch { /* el fallo ya está en el registro */ }
    // Fotograma de más de 1 s (bloqueo, compilación, GC o driver): queda en el registro con el estado y el modo.
    try { session.slowFrame(res.ms, { estado: state, ...sessionCtx() }); } catch { /* el registro no puede tumbar el bucle */ }
    try {
      const g = lastGpuMs; lastGpuMs = null;
      session.frame(realMs, res.ms, g);
      if (settings.autoRes && state === "play" && !loading.active && !perfBench.active && !debug.manual && resAuto.mide(realMs, Math.max(1000 / 60, tope.refresco, settings.fpsMax ? 1000 / settings.fpsMax : 0))) applyScale();
      if (perfBench.active) {
        if (state !== "play" || loading.active || sessionCtx().modo !== "hall") { perfBench.abort("saliste del vestíbulo o abriste un menú"); benchOn = false; }
        else perfBench.feed(realMs, res.ms, g);
      }
    } catch { /* la medición no puede tumbar el bucle */ }
    if (!debug.manual) requestAnimationFrame(loop);
  };
  let frameNo = 0;
  // ---------- Ambiente sonoro (ambience.ts): sitio, sala y momento 10 veces por segundo; puertas y despejes al instante ----------
  let ambT = 0, ambMap: RaidMap | null = null, ambRoom: unknown = null, ambGates: THREE.Vector3[] = [], ambCleared = 0, ambDoor = false, ambTravel = false;
  const ambEar = { pos: new THREE.Vector3(), quat: new THREE.Quaternion() };
  /** Explosión cerca: la sala cruje. Se envuelve el método de armas y granadas (como hace la física) sin tocar su código. */
  const boomAt = (at: THREE.Vector3) => { ambient()?.react("explosion", at); raid.lugar?.ruido("explosion"); };
  { const gx = gun.explode.bind(gun); gun.explode = (at, dmg, el, ...o) => { if (el === "explosive") boomAt(at); if (el === "explosive" || dmg > 30) blastAt(at, Math.max(2, (o[3] as number | undefined) ?? 2.2), 0.6); return gx(at, dmg, el, ...o); };
    const n = nades as unknown as { explode(g: { radius: number }, at: THREE.Vector3, scale: number): void }, nx = n.explode.bind(nades); n.explode = (g, at, scale) => { boomAt(at); blastAt(at, g.radius, scale); nx(g, at, scale); }; }
  document.addEventListener("visibilitychange", () => { if (document.hidden) { ambient()?.stop(); foeSounds()?.stop(); fxSounds()?.stop(); } }); // (oculta no hay fotogramas: las camas se quedarían sonando solas)
  function ambientTick(dt: number) {
    const amb = ambient(); if (!amb) return;
    // Nivel nuevo: se calcula en su pantalla de carga (o con la cabina cerrada, en el ascensor)
    if (raid.map !== ambMap) { ambMap = raid.map; ambRoom = null; ambGates = []; ambCleared = raid.cleared; if (ambMap) amb.prepare(ambMap.theme, raid.acoustics()); }
    camera.getWorldPosition(ambEar.pos); camera.getWorldQuaternion(ambEar.quat);
    if (raid.active) {
      const g = raid.doorSpots;
      if (raid.current !== ambRoom) ambRoom = raid.current;
      else if (g.length > ambGates.length) for (const p of g.slice(0, 2)) amb.react("cierre", p);
      else if (g.length < ambGates.length) for (const p of ambGates.slice(0, 2)) amb.react("apertura", p);
      ambGates = [...g];
      if (raid.cleared > ambCleared && raid.current) { const r = raid.current.room; amb.react("despejada", { x: RAID_ORIGIN.x + r.cx, y: 2, z: RAID_ORIGIN.z + r.cz }); } ambCleared = raid.cleared;
    }
    if (shaft.active) {
      const travel = shaft.s?.phase === "travel", open = shaft.doorsOpen, door = () => shaft.world(2, 1.4, 0);
      if (ambTravel && !travel) amb.react("llegada", shaft.world(0, 2.6, 0));
      if (open !== ambDoor) amb.react("compuerta", door()); ambTravel = travel; ambDoor = open;
    } else if (!raid.active) {
      const travel = ascensor.enMarcha, open = ascensor.abierta;
      if (ambTravel && !travel) amb.react("llegada", ascensor.puerta()); if (open !== ambDoor) amb.react("compuerta", ascensor.puerta()); ambTravel = travel; ambDoor = open;
    } else ambTravel = ambDoor = false;
    if ((ambT -= dt) <= 0) {
      ambT = 0.1;
      const hot = musicInt.value === 2, frozen = state === "play" && sfx.timeScale < 0.1; // (parada del tiempo: el mundo entero calla)
      amb.set(ambScene({
        screen: loading.active || state === "title" ? "portada" : state === "pause" || frozen ? "pausa" : state === "play" || state === "furnmode" ? "juego" : "menu",
        pos: player.pos, night: settings.night, fighting: hot ? 2 : !raid.active && waves.active && waves.remaining > 0 ? 1 : 0,
        raid: raid.active ? raid.acousticAt(player.pos) : null, hunt: hunt.active, waves: waves.active ? world.wavesRoom : null,
        cabin: shaft.active ? shaft.inside && !shaft.doorsOpen : !raid.active && ascensor.cerrado(player.pos),
      }));
    }
    amb.update(dt, ambEar);
    foeTick(dt); const fx = fxSounds(); if (fx) { fx.preparar(); if (state === "play" && !loading.active) fx.update(ambEar); else fx.stop(); }
  }
  /** Efectos (fxsound.ts): lo que dibuja `animefx.ts` suena desde donde está. El tamaño decide si es un estallido o uno de los gordos. */
  AnimeFx.oye = (que, p, tam, k) => {
    const s = fxSounds(); if (!s || state !== "play" || loading.active) return;
    if (que === "explosion") s.suena(k ? (tam > 3 ? "plasmaGrande" : "plasma") : tam > 3 ? "boomGrande" : "boom", p, tam > 3 ? tam / 5 : tam / 2, Math.min(1.1, 0.5 + tam * 0.22));
    else if (que === "rayo") s.suena(k ? "trueno" : tam >= 0.055 ? "rayo" : "chispa", p, k ? tam / 0.14 : tam / 0.07, Math.min(1, 0.5 + tam * 4));
    else if (que === "haz") s.suena("haz", p, tam * 2, k * Math.min(1, 0.5 + tam)); else if (que === "onda") s.suena("onda", p, tam / 8); else if (que === "hielo") s.suena("hielo", p, tam, Math.min(1, 0.45 + tam * 0.2)); else if (que === "pulso") s.suena("pulso", p, tam / 3, Math.min(1, 0.4 + tam * 0.12));
    else if (que === "carga") s.sigue("carga", p, 0.25 + 0.75 * k, 0.75 + 0.9 * k); else if (que === "zumbido") s.sigue("zumbido", p, 0.35 + tam, 1.5 - Math.min(0.9, tam * 0.55)); else if (que === "chorro") s.sigue("chorro", p, k, 1); else if (que === "vortice") s.sigue("vortice", p, 0.4 + tam * 0.1, 1); else s.sigue("fuego", p, (0.4 + tam * 0.2) * k, 1);
  };
  /** Enemigos (foesound.ts): pasos, motores, voces y disparos. Callan con el mundo parado: menús, pausa, carga y parada del tiempo. */
  function foeTick(dt: number) {
    const fs = foeSounds(); if (!fs) return;
    if (state !== "play" || loading.active || sfx.timeScale < 0.1) { fs.stop(); return; }
    if (!fs.floorAt) {
      fs.line = (q, n) => sample(mechFile(q, n)); // (la primera vez la pide y calla: quedan cargadas al aparecer el mech)
      fs.boxes = blockers; fs.floorAt = (p) => surfaceUnder(p.x, p.y, p.z);
      fs.pack = (w) => { const l = soundManifest?.tipos[w]?.disparo; const k = Math.floor(Math.random() * (l?.length ?? 0)); for (let i = 0; i < (l?.length ?? 0); i++) { const b = sample(l![(k + i) % l!.length]); if (b) return b; } return null; }; // (la que toque; si aún se está cargando, otra)
    }
    fs.update(dt, dummies, ambEar);
  }
  sessionCtx = () => ({ modo: hack.active ? "hack" : dmode.active ? "defensa" : raid.active ? "incursion" : waves.active ? "supervivencia" : "hall", arma: inv.current ? displayName(inv.current.spec) : "puños", nivel: inv.progress.level, calidad: settings.quality, pr: +renderer.getPixelRatio().toFixed(2) });
  // ---------- Tarea 7: pasos según el suelo, salto, aterrizaje y equipo al esprintar ----------
  const stepRay = new THREE.Raycaster(), stepPick = new NoRepeat(), stepDown = new THREE.Vector3(0, -1, 0);
  let stepDist = 0, wasGround = true, sprintGearT = 0;
  const playKey = (key: string, gain: number, rate = 1) => { const f = stepPick.pick(key, soundManifest?.efectos[key]); if (f) playSample(sample(f), gain, rate * pitchVar()); };
  /** Superficie bajo los pies: lo primero que toca un rayo hacia abajo (malla etiquetada o por su material). */
  const floorSurface = () => surfaceUnder(player.pos.x, player.pos.y, player.pos.z);
  function surfaceUnder(x: number, y: number, z: number) {
    stepRay.set(new THREE.Vector3(x, y + 0.5, z), stepDown); stepRay.far = 1.2;
    const hit = stepRay.intersectObjects(world.shootables, false)[0];
    if (!hit) return surfaceOf({});
    const m = (Array.isArray((hit.object as THREE.Mesh).material) ? ((hit.object as THREE.Mesh).material as THREE.Material[])[0] : (hit.object as THREE.Mesh).material) as THREE.MeshStandardMaterial | undefined;
    return surfaceOf({ tag: hit.object.userData.surface, metalness: m?.metalness, roughness: m?.roughness, transparent: m?.transparent, opacity: m?.opacity, color: m?.color?.getHex() });
  }
  function moveSounds(dt: number) {
    const sp = Math.hypot(player.vel.x, player.vel.z), ground = player.onGround;
    if (!ground && wasGround && player.vel.y > 1) playKey("salto", 0.45);
    if (ground && !wasGround) playKey(stepKey(floorSurface()), 0.55, 0.9); // (aterrizaje: un paso fuerte y grave)
    wasGround = ground;
    // Deslizarse (24/12): roce continuo que se apaga con la velocidad y polvo a los lados
    if (player.sliding && ground) {
      const k = Math.min(1, sp / 9), dx = player.vel.x / Math.max(sp, 0.1), dz = player.vel.z / Math.max(sp, 0.1); fxSounds()?.sigue("roce", player.pos, k, 0.8 + 0.35 * k);
      if (Math.random() < dt * 16 * k) { const s = Math.random() < 0.5 ? -1 : 1, d = 0.9 + Math.random() * 0.5, o = 0.45 + Math.random() * 0.35; animeFx(scene).humo(new THREE.Vector3(player.pos.x + dx * d - dz * s * o, player.pos.y + 0.1, player.pos.z + dz * d + dx * s * o), 0.2, 1, 0xa8a298, 0.6, 0.5); }
    } else if (ground && sp > 0.6) {
      stepDist += sp * dt;
      const stride = strideLength(player.sprinting, player.crouchK > 0.5);
      if (stepDist >= stride) { stepDist -= stride; playKey(stepKey(floorSurface()), player.sprinting ? 0.42 : player.crouchK > 0.5 ? 0.16 : 0.3); }
    } else stepDist = Math.min(stepDist, 0.5);
    // (al esprintar, el equipo suena cada poco; al empezar, enseguida)
    if (player.sprinting && ground) { sprintGearT -= dt; if (sprintGearT <= 0) { playKey("sprint_equipo", 0.22); sprintGearT = 1.3 + Math.random() * 0.4; } } else sprintGearT = 0.15;
  }
  // ---------- Tarea 1: física con Rapier (encendida por defecto; `settings.physics = false` la apaga) ----------
  let phys: PhysicsLayer | null = null, physLoading = false;
  // Desmembramiento (05/12): cubitos, manchas y piezas sueltas; las piezas usan la física si está cargada
  gore.attach(scene); gore.getPhys = () => phys?.ph ?? null;
  function physicsTick(dt: number) {
    gore.update(dt); gore.prewarm(scene);
    if (!phys && !physLoading && settings.physics !== false) {
      physLoading = true;
      // (carga perezosa: Rapier y la capa solo se descargan al activar la física)
      void import("./physworld").then(({ PhysicsLayer, conEmpuje }) => {
        phys = new PhysicsLayer(scene, world.shootables, camera, settings.dev); // (los objetos sueltos de prueba, solo en desarrollo)
        // Explosiones: se engancha a las de las armas y las granadas sin tocar su código (envolviendo el método)
        const gx = gun.explode.bind(gun);
        gun.explode = conEmpuje(gx, (at, r) => phys?.explode(at, r, 6));
        const nx = (nades as unknown as { explode: (g: { radius: number }, at: THREE.Vector3, scale: number) => void });
        const ng = nx.explode.bind(nades);
        nx.explode = (g, at, scale) => { phys?.explode(at, g.radius * 1.3, 7 * scale); return ng(g, at, scale); };
        phys.holdZones = () => nades.stasisZones(); // (granada de tiempo: quien muere dentro se queda suspendido)
        (window as unknown as Record<string, unknown>).__phys = phys;
      }).catch((e) => console.warn("física no disponible", e)); // (sin ella, las muertes de siempre)
    }
    phys?.update(dt, [...dummies, ...waves.list, ...mobs.list]);
  }
  let wasLoading = false;
  function frame(manualDt?: number) {
    if (debug.manual && manualDt === undefined) { clock.getDelta(); return; }
    const dt = manualDt ?? Math.min(clock.getDelta(), 0.05);
    const registra = settings.sessionLog || enEnlace(); if (registra && inGame && !session.active) { session.start(); try { session.event("equipo", systemInfo()); } catch { /* sin datos del equipo */ } } else if (session.active && (!registra || !inGame)) session.stop();
    if (session.noteOpen) return; // escribiendo una nota: el juego espera (el bucle sigue pidiendo el fotograma)
    session.tick(dt);
    const edges = input.padEdges(); { const id = input.pad()?.id ?? padId; if (id !== padId) { padId = id; if (setPadStyle(padStyleOf(id))) document.querySelectorAll("kbd.pad").forEach((k) => { k.textContent = padText(k.textContent ?? ""); }); } }
    const navEdges = input.padRepeat(dt, edges); // (4d: cruceta con repetición en los menús)
    if (session.active && edges[8]) session.mark(); // botón Atrás del mando = marca
    const f = input.read(dt, edges);
    // Cargando: la pantalla tapa el mundo y no se acepta ninguna acción (ni siquiera pausa).
    if (loading.active) {
      if (!wasLoading) { gadgets.clear(); remote.clear(); nades.clear(); energia.clear(); magneto.clear(); } // (lo desplegado se queda en la zona que se deja; las granadas en vuelo y sus efectos tampoco viajan)
      for (const k of Object.keys(f) as (keyof typeof f)[]) if (typeof f[k] === "boolean") (f as unknown as Record<string, boolean>)[k] = false;
      f.moveX = f.moveZ = f.lookX = f.lookY = 0;
    }
    wasLoading = loading.active;
    // Muriendo: sin control (la animación de muerte manda)
    if (deathFx.active) { f.moveX = f.moveZ = f.lookX = f.lookY = 0; f.fire = f.aim = f.jump = f.reload = f.interact = f.swap = f.sprint = f.crouch = false; f.grenade = f.gadget = f.gadgetHeld = f.super = f.kick = f.inspect = f.holdUse = f.useHeld = false; f.inventory = false; }
    // Con un aparato en las manos, los mandos son suyos: el cuerpo se queda agachado (se puede pausar)
    const rf = remote.active && state === "play" && !deathFx.active ? { ...f } : null;
    if (rf) { player.applyCamera(camera, 0); f.moveX = f.moveZ = f.lookX = f.lookY = 0; f.fire = f.aim = f.jump = f.reload = f.interact = f.swap = f.sprint = f.grenade = f.gadget = f.gadgetHeld = f.super = f.kick = f.inspect = f.holdUse = f.useHeld = f.light = f.slot1 = f.slot2 = f.inventory = f.map = false; f.crouch = true; }
    else if (deathFx.active && (remote.active || remote.idle)) remote.clear();
    if (debug.fire) f.fire = true;
    if (debug.aim) f.aim = true;
    const pad = input.pad();
    const menu = state !== "play";
    cursor.show(menu && state !== "furnmode"); gun.hidden = menu || remote.linked || deathFx.active || debug.noGun || sheet.length > 0;

    if (state === "play") {
      if (f.pause) { if (bigMap) toggleMap(false); else { input.unlock(); openStart(); } } // (Esc/Start cierran primero la capa de arriba: el mapa)
      if (f.map) toggleMap();
      // Inventario: primero el gesto (la mano izquierda pulsa un botón del casco) y se abre al pulsar
      if (f.inventory && !gun.helmetBusy && !gun.superPose) { gun.helmetTap(); setTimeout(() => { if (state === "play") openScreen("inventory"); }, Gun.HELMET_PRESS * 1000); }
      syncNade();
      if (settings.dev) meter.charge = 1;
      if (f.super && !inv.hasSuper(inv.superId)) toast(t("sp.noSuper"));
      else if (f.super && !sfx.casting && !sfx.busy) { if (meter.use()) { sfx.cast(inv.superId); if (sk.has("t_refill")) for (const p of [pouch, gpouch]) if (p.g) { p.charges = p.g.charges; } tips.learn("super"); } else toast(t("sp.notReady")); }
      grappleUpdate(dt, f);
      if (sfx.plus.blindado) f.gadget = f.grenade = false;
      if (f.gadget && inv.gadget) tips.learn("gadget");
      if (remote.idle && inv.gadget?.kind === "rturret") { if (remote.button(dt, !!f.gadget, !!f.gadgetHeld, player.pos) === "coge") gun.gadgetGesture("activate"); f.gadget = false; } // (la torreta suelta: un toque la retoma sin gastar carga y mantener la rompe)
      if (f.gadget) {
        if (!inv.gadget) toast(t("gd.none"));
        else if (inv.gadget.kind === "teleport" && gadgets.tryTeleport()) { gun.gadgetGesture("activate"); raid.campaign?.useGadget(); } // (segunda pulsación: viaje sin gastar carga)
        else if (inv.gadget.kind === "hook") { if (!canAttach(grapple)) { /* (recarga de 1,2 s o cuerda activa) */ } else if (gadgets.use(inv.gadget)) { gun.gadgetGesture("activate"); raid.campaign?.useGadget(); } else toast(t("gd.fail")); } // (gancho estilo Just Cause: sin cargas)
        else if (inv.gadget.kind === "magshield") { if (!gpouch.ready) toast(t("gd.empty")); else if (!energia.ocupada && magneto.abre(inv.gadget)) { gun.gadgetGesture("palm", null, 2.4); raid.campaign?.useGadget(); } }
        else if (gpouch.charges <= 0) toast(t("gd.empty"));
        else if (inv.gadget.kind === "inject" || inv.gadget.kind === "chrono") { // (hace efecto al clavarse, no al pulsar)
          const g = inv.gadget; if (gun.gesture.kind !== "inject") { gun.injectColor = GADGET_KINDS[g.kind].color; gun.gadgetGesture("inject", () => { if (inv.gadget !== g || !gadgets.use(g)) return; gpouch.use(); injectSfx(); stimFlash(g.kind); raid.campaign?.useGadget(); }); }
        }
        else if (isRemote(inv.gadget.kind)) { if (remote.start(inv.gadget, player.pos, player.yaw)) { gpouch.use(); gun.gadgetGesture(inv.gadget.kind === "recon" ? "throw" : "activate"); raid.campaign?.useGadget(); } }
        else if (gadgets.use(inv.gadget)) {
          gpouch.use();
          if (inv.gadget.kind === "teleport") gun.gadgetGesture("throw");
          else if (SE_DESPLIEGA.has(inv.gadget.kind)) gun.gadgetGesture("soft");
          else gun.gadgetGesture("activate");
          raid.campaign?.useGadget();
        } else toast(t("gd.fail"));
      }
      if (f.grenade && inv.grenade) tips.learn("grenade");
      if (f.grenade) {
        const g = inv.grenade;
        if (!g) toast(t("gr.none"));
        else if (g.kind !== "remote") lanzaGranada(g);
      }
      if (inv.grenade?.kind === "remote") botonRemoto(dt, !!f.grenade, !!f.grenadeHeld, inv.grenade); else { nadeT = -1; if (f.grenade && nades.remotas && !inv.grenade) detona(); }
      const key = input.device === "pad" ? `<kbd class="hold" style="--p:${Math.round(input.useHold * 100)}%">${padName(input.padBinds.useReload)}</kbd>${t("ui.holdBtn")} ` : `<kbd>${input.binds.use.replace(/^Key/, "")}</kbd>`;
      const look = camera.getWorldDirection(new THREE.Vector3());
      const ground = pickups.target(camera.position, look);
      const gnade = ground ? null : dropTarget(nadeDrops, look), garmor = ground || gnade ? null : dropTarget(armorDrops, look), ggad = ground || gnade || garmor ? null : dropTarget(gadgetDrops, look);
      const near = ground || gnade || garmor || ggad ? null : nearInteractable();
      const cerrado = !!near && !progreso.abierto(near.id); if (near && !cerrado && f.interact && progreso.visita(near.id) && near.id === "contracts") contracts = refreshContracts(null, new Date(), limites()); // (primera visita: encargos a la medida de lo que ya hay)
      tipsTick(dt, cerrado ? null : near?.id ?? null);
      $("prompt").hidden = !ground && !near && !gnade && !garmor && !ggad;
      if (ground) $("prompt").innerHTML = `${key}${t("ui.pickup")}`;
      else if (gnade) $("prompt").innerHTML = `${key}${t("ui.pickupNade")}`;
      else if (garmor) $("prompt").innerHTML = `${key}${t("ar.pickup")}`;
      else if (ggad) $("prompt").innerHTML = `${key}${t("gd.pickup")}`;
      else if (near && cerrado) { const c = condicion(progreso, near.id), modo = desbloqueo(near.id)!.clase === "modo"; $("prompt").innerHTML = `${modo ? key : ""}${t(modo ? "pr.verModo" : "pr.cerrado", { p: t(NOMBRE_PUESTO[near.id]), c: c.titulo, h: c.hay, m: c.meta })}`; }
      else if (near && near.id === "furniture") $("prompt").innerHTML = `${key}${t("fs.use")}`;
      else if (near && HALL_PROP.has(near.id)) $("prompt").innerHTML = `${key}${hallProps.prompt(near.id as HallPropId)}`;
      else if (near) $("prompt").innerHTML = `${key}${t(near.id === "gallery" ? (gallery?.active ? "gl.stop" : "gl.use") : near.id === "forge" ? "fg.use" : near.id === "chest" ? "ui.useShop" : near.id === "waves" ? (waves.active ? "ui.wavesStop" : "ui.wavesStart") : near.id === "storage" ? "ui.useStorage" : near.id === "contracts" ? "ct.use" : near.id === "hunt" ? "hu.use" : near.id === "raid" ? "rd.use" : near.id === "edificio" ? "ed.use" : near.id === "survival" ? "sv.use" : near.id === "defense" ? "df.use" : near.id === "shaft" ? "sh.use" : near.id === "hack" ? "hk.use" : "ui.useBench")}`;
      const sube = raid.active || ground || gnade || garmor || ggad ? null : ascensor.accion(player.pos);
      if (sube) { $("prompt").hidden = false; $("prompt").innerHTML = `${key}${t(sube)}`; }
      if (shaft.canLeave && !ground && !gnade && !garmor && !ggad) { $("prompt").hidden = false; $("prompt").innerHTML = `${key}${t("sh.leave")}`; }
      else if (shaft.active && shaftEv.prompt && !ground && !gnade && !garmor && !ggad) { $("prompt").hidden = false; $("prompt").innerHTML = `${key}${t(shaftEv.prompt, shaftEv.promptP)}`; }
      if (torreEn && torre.active && !ground && !gnade && !garmor && !ggad) { $("prompt").hidden = false; $("prompt").innerHTML = `${key}${t(torre.run!.phase === "decision" ? "to.decide" : "to.usar")}`; }
      const cosa = torre.active && !torreEn && !near && !ground && !gnade && !garmor && !ggad ? torre.escena?.delante() ?? null : null; // (cofre cerrado o santuario)
      if (cosa) { const n = cosa.tipo === "cofre" ? COFRES[cosa.cofre.id].llaves : 0; $("prompt").hidden = false; $("prompt").innerHTML = cosa.tipo === "maquina" ? `${key}${t(`to.sl.${torre.sala!.id}`)}` : cosa.tipo === "tienda" ? `${key}${t(`to.td.${torre.tienda!.id}`)}` : cosa.tipo === "santuario" ? `${key}${t("to.usaSantuario")}` : torre.llaves >= n ? `${key}${t("to.abre", { n })}` : t("to.sinLlave", { n, h: torre.llaves }); }
      // Sala secreta, atajo o reto delante (raidextras.ts): con la tecla si se usa; si no, solo el aviso
      const fl = Math.hypot(look.x, look.z) || 1, extra = raid.active && !ground && !gnade && !garmor && !ggad && !near ? raid.extraPrompt(player.pos, look.x / fl, look.z / fl) : null;
      if (extra) { $("prompt").hidden = false; $("prompt").innerHTML = `${extra.use ? key : ""}${t(extra.key)}`; }
      // Mercader de la sala: lo que tienes delante y lo que cuesta
      const stall = raid.active && !near && !ground && !gnade && !garmor && !ggad ? raid.stall(player.pos, inv.progress.level) : null;
      if (stall) { $("prompt").hidden = false; $("prompt").innerHTML = stall.sold ? t("ev.sold") : `${key}${t(`ev.buy.${stall.good}`, { r: t(`rarity.${stall.rarity}`), c: torre.active ? `${Math.round(precioTorre(stall.good, stall.rarity, torre.run!.floor) * torre.mods.precio)} FG` : stall.price ? t("ev.price", { n: stall.price }) : t("ev.free") })}`; }
      if (dmode.active && !near && !ground && !gnade && !garmor) { const pad = defense.padNear(player.pos); if (pad) { $("prompt").hidden = false; $("prompt").innerHTML = `${key}${pad.placed ? t("df.padUpgrade", { n: t(`df.b.${pad.placed.b.id}`), l: pad.placed.level }) : t("df.padBuild")}`; } }
      if (dmode.active && dmode.phase === "build" && waveTerm && player.pos.distanceTo(waveTerm.position) < 2) { $("prompt").hidden = false; $("prompt").innerHTML = `${key}${t("df.startNow")}`; }
      // Ficha del arma del suelo comparada con la que llevas
      const card = $("pickcard");
      if ((ground ?? gnade ?? garmor ?? ggad) !== shownPickup) {
        shownPickup = ground ?? gnade ?? garmor ?? ggad;
        const worn = garmor ? inv.wornOf(garmor.a.slot) : null;
        card.innerHTML = ground ? weaponCard(ground.item.spec, inv.current && inv.current !== ground.item ? inv.current.spec : null, inv.current ? t("ui.compared") : "") : gnade ? grenadeCard(gnade.g, inv.grenade ? t("ui.compared") : "", inv.grenade) : garmor ? armorCard(garmor.a, worn ? t("ui.compared") : "", worn) : ggad ? gadgetCard(ggad.g, inv.gadget ? t("gd.compared") : "", inv.gadget) : "";
        card.hidden = !ground && !gnade && !garmor && !ggad; if (gnade) fillNadeThumbs(card); if (garmor) fillArmorThumbs(card);
      }
      // Objetos del suelo: pulsar usar (X / E) los guarda; mantenerlo (PICK_HOLD) los equipa en lugar del que llevas,
      // con el objeto volando a la mano. Mientras se decide no se recarga (en el mando, Ⓧ también es recargar).
      const target = (ground ?? gnade ?? garmor ?? ggad) as object | null;
      if (f.useHeld && target && (pickT >= 0 || f.interact || input.device === "pad")) {
        if (pickT < 0) { pickT = 0; pickDone = false; } pickT += dt; f.reload = false;
        if (!pickDone && pickT >= PICK_HOLD) { pickDone = true; equipFromGround(ground, gnade, garmor, ggad); }
      } else if (!f.useHeld && pickT >= 0) {
        if (!pickDone && target) { if (ground) pickUp(ground); else if (gnade) pickNade(gnade); else if (garmor) pickArmor(garmor); else if (ggad) pickGadget(ggad); }
        pickT = -1; f.reload = false;
      }
      if (target) $("prompt").innerHTML = `${input.device === "pad" ? `<kbd class="hold" style="--p:${Math.round(Math.max(0, pickT) / PICK_HOLD * 100)}%">${padName(input.padBinds.useReload)}</kbd>` : `<kbd>${input.binds.use.replace(/^Key/, "")}</kbd>`} ${t("ui.pickTap")} · ${t("ui.pickHold")}`;
      // Ⓧ del mando: mantener = usar lo que hay cerca (pulsar y soltar recarga)
      if (f.holdUse && !target && (near || stall || extra?.use || torreEn || cosa || sube)) f.interact = true;
      if (f.interact) {
        if (target) { /* (recoger y equipar del suelo: arriba, al soltar o al mantener) */ }
        else if (sube) ascensor.usa(player.pos);
        else if (torreEn && torre.active) openTorre();
        else if (cosa) { if (cosa.tipo === "maquina") openMaquina(); else if (cosa.tipo === "tienda") openPuesto(); else if (cosa.tipo === "santuario") openSantuario(); else if (torre.abreCerrado(cosa.cofre)) lootChime(2); else cueMat("fallo", 0.35); }
        else if (stall) buyAtStall(stall);
        else if (extra?.use) raid.extraUse(player.pos, look.x / fl, look.z / fl);
        else if (near && cerrado && desbloqueo(near.id)!.clase === "mostrador") cueMat("fallo", 0.35);
        else if (near && near.id === "furniture") openFurniture();
        else if (near && HALL_PROP.has(near.id)) hallProps.interact(near.id as HallPropId);
        else if (near) {
          if (near.id === "gallery") { modoSnap = { cr0: inv.credits, rec0: inv.records.gallery, kills: 0 }; if (gallery?.active) gallery.stop(); else gallery?.start(); }
          else if (near.id === "chest") openScreen("shop");
          else if (near.id === "waves") { if (waves.active) { waves.stop(); arena.dropEvent(); } else { php.reset(); modoSnap = { cr0: inv.credits, rec0: inv.records.survival, kills: 0 }; arena.set(generateArena((Math.random() * 2 ** 31) | 0, arena.bounds, 22, survOpt.theme), true, player.pos); waves.start(); toast(t("ui.wavesGo")); } }
          else if (near.id === "storage") openScreen("inventory", true);
          else if (near.id === "contracts") openContracts();
          else if (near.id === "forge") openForge();
          else if (near.id === "raid" || near.id === "edificio" || near.id === "hunt" || near.id === "survival" || near.id === "defense" || near.id === "hack" || near.id === "shaft") openRaidMenu(near.id);
          else { bench.inspect = false; openScreen("workbench"); }
        }
      }
      if (sfx.plus.blindado) { f.crouch = f.light = f.inspect = f.reload = f.slot1 = f.slot2 = f.swap = false; } // (dentro del Coloso solo se anda, se salta y se pelea)
      if (f.slot1 && inv.equip[0]) { inv.active = 0; inv.changed(); }
      if (f.slot2 && inv.equip[1]) { inv.active = 1; inv.changed(); }
      if (f.swap && inv.equip[1 - inv.active]) { inv.active = 1 - inv.active; inv.changed(); }
      if (f.reload && !sfx.handsBusy) gun.startReload();
      // Encadenar acciones y ayuda al apuntado con mando o táctil (flujo.ts, aimassist.ts)
      applyFlow(flow, dt, f, gun, sfx.handsBusy, afx.reloadMult(true) < 1, () => input.dropRun());
      input.turbo = applyAssist(aimGuide, dt, f, { device: input.device, touch: input.touch.active, eye: camera.position, bodies: dummies, player, recoil: gun.recoil, recoilYaw: gun.recoilYaw, aimT: gun.aimT, busy: sfx.handsBusy, level: settings.aimAssist, padAds: settings.padAdsSens });
      armorFrame(dt);
      player.update(dt, f, gun.aimT, lookScale(settings, gun.zoom, gun.aimT)); input.running = player.sprinting;
      moveSounds(dt);
      if (f.light) {
        const ubgl = ubglOf(gun.item?.spec);
        const on = gun.toggleDevice();
        if (on !== null) toast(t(ubgl ? (on ? "ui.ubglOn" : "ui.ubglOff") : on ? "ui.lightOn" : "ui.lightOff"));
      }
      setWatch(inv.watch); if (inv.watch) datosReloj(dt); relojLuz += ((inv.watch === "luz" ? 1 : 0) - relojLuz) * Math.min(1, dt * 7); ponEntorno(relojLuz < 0.01 ? 0 : relojLuz); tickWatch(dt, getLang());
      const manoOcupada = energia.ocupada || magneto.activo; gun.palmHold = energia.sostiene || magneto.activo; gun.palmWait = energia.aguanta;
      if (f.kick && !sfx.handsBusy && !manoOcupada && patadaVoladora()) f.kick = false;
      gun.update(dt, { kick: f.kick && !sfx.handsBusy && !manoOcupada, fire: f.fire && !sfx.handsBusy && !manoOcupada, aim: f.aim && !sfx.handsBusy && !manoOcupada, moving: Math.min(1, Math.hypot(player.vel.x, player.vel.z) / 5), sprinting: player.sprinting && gun.dropT <= 0, lookX: f.lookX, lookY: f.lookY, vy: player.vel.y, grounded: player.onGround, inspect: f.inspect, crouched: player.crouchK > 0.5 && !player.sliding, sliding: player.sliding });
      { const n = gun.vmNear; if (Math.abs(vmCam.near - n) > 1e-4) { vmCam.near = n; vmCam.updateProjectionMatrix(); } } // (02/12: alza de las miras de hierro fuera al apuntar)
      const base = settings.fov, aimFov = gun.sight === "scope" ? fovAlrededor(base) : gun.sight === "irons" ? base / gun.zoom : gun.sight === "iron" ? base / 1.35 : base / 1.6;
      camera.fov = THREE.MathUtils.lerp(base + 7 * player.runK + 9 * player.slideK, aimFov, gun.aimT);
      sfx.plus.gatillo = !!f.fire; Object.assign(sfx.plus.mando, { fire: !!f.fire, aim: !!f.aim, kick: !!f.kick, vel: Math.hypot(player.vel.x, player.vel.z), suelo: player.onGround });
      const sp = sfx.pose(); gun.superPose = sp; gun.buff = sfx.buff;
      gun.perks.dmg = curPerks.dmg * (gun.spec ? overPenalty(gun.spec.level, inv.progress.level) : 1) * (shaftBuff === "dmg" ? 1 + SHAFT_EV.proxyDmg : 1) * sk.dmg;
      if (torre.active) { if (!gun.item) gun.perks.melee *= 2.4; /* (solo con los puños: que la primera pelea se pueda ganar) */ if (gun.item !== torreMano) { torreMano = gun.item; torre.mods.saca(performance.now() / 1000); } const co = gun.item?.spec.pozo === "corrupta" ? gun.item : null; gun.perks.dmg *= torre.mods.dano(torre.corrupcion, torre.purga.present, inv.equip.filter(Boolean).length) * (co ? ARMA_POZO.dano : 1); if (co && co.uid === torreBala.uid && torreBala.n > 0 && co.ammo === 0) torre.corrompe(ARMA_POZO.vacia); torreBala.uid = co?.uid ?? -1; torreBala.n = co?.ammo ?? 0; }
      if (sp) camera.fov += sp.fov * settings.screenShake;
      camera.fov += sfx.cinemaFov * settings.screenShake; // (puntapié de cámara de los súperes: acerca en la carga y aleja en el estallido)
      camera.updateProjectionMatrix();
      playSeconds += dt; autosaveT += dt; if (autosaveT > 60) autosave(); // autoguardado cada minuto de juego
    } else if (state === "furnmode") {
      // (79b) Modo colocación: se anda y se mira, pero sin arma ni disparos; el ratón coloca el fantasma.
      $("prompt").hidden = true; $("pickcard").hidden = true;
      player.update(dt, { ...f, fire: false, aim: false, jump: false, crouch: false }, false, 1); moveSounds(dt);
      gun.update(dt, { fire: false, aim: false, moving: 0, sprinting: false, lookX: 0, lookY: 0, vy: 0, grounded: true, inspect: false }); // (oculta brazos y arma)
      furnMode.tick({ ...f, fire: input.device === "pad" ? false : f.fire }, edges, pad); // (con mando, los gatillos giran y A coloca)
      if (!furnMode.active) { state = "play"; input.lock(); }
    } else {
      $("prompt").hidden = true; $("pickcard").hidden = true; $("huntterm").hidden = true; shownPickup = null; sfx.cancel(); gun.superPose = null; $("superhud").hidden = true;
      gun.update(dt, { fire: false, aim: false, moving: 0, sprinting: false, lookX: 0, lookY: 0, vy: 0, grounded: true, inspect: false });
      document.body.classList.toggle("pad", input.device === "pad"); // (los iconos y Ⓐ cambian también si coges el mando con el menú ya abierto)
      start.sticks(pad ? pad.axes : null);
      if (pad && !dialog.isOpen) {
        if (settings.padCursor) { if (cursor.update(dt, pad.axes[0] ?? 0, pad.axes[1] ?? 0, settings.padDeadL)) document.body.classList.remove("nav-keys"); cursor.edgeScroll(dt, pad.axes[1] ?? 0, settings.padDeadL); }
        if (Math.max(Math.abs(pad.axes[2] ?? 0), Math.abs(pad.axes[3] ?? 0)) > Math.max(0.15, settings.padDeadR)) view.rotate((pad.axes[2] ?? 0) * dt * 2.5, (pad.axes[3] ?? 0) * dt * 1.2);
        if ((pad.buttons[7]?.value ?? 0) > 0.2) view.zoomBy(1 - dt * 1.2); if ((pad.buttons[6]?.value ?? 0) > 0.2) view.zoomBy(1 + dt * 1.2);
        if (navEdges[12]) nav.move("up"); if (navEdges[13]) nav.move("down"); if (navEdges[14]) nav.move("left"); if (navEdges[15]) nav.move("right");
        if (input.device === "pad" && !settings.padCursor) { document.body.classList.add("nav-keys"); nav.keep(); }
        nav.sync();
        if (edges[0]) { if (state === "shop" && shop.revealing) shop.skip(); else if (nav.current && document.body.classList.contains("nav-keys")) nav.activate(); else cursor.click(); }
        // Arrastrar de verdad: Ⓐ mantenido sobre un arma la coge y al soltarlo encima de un hueco la deja (coger y soltar con dos pulsaciones sigue valiendo)
        if (state === "inventory") {
          const a = !!pad.buttons[0]?.pressed, c = cursor.pos;
          if (edges[0]) dragA = invScreen.holding ? { ...c } : null;
          if (!a && dragA) { if (invScreen.holding && Math.hypot(c.x - dragA.x, c.y - dragA.y) > 40) cursor.click(); dragA = null; }
        } else dragA = null;
        if (edges[1]) back();
        const scr = activeScreen(); if (scr) for (const b of [2, 3, 4, 5, 6, 7, 9, 10, 11]) if (edges[b]) scr.pad(b);
        { const ry = pad.axes[3] ?? 0, rx = pad.axes[2] ?? 0; // (stick derecho: desplaza la ficha o el panel; en el inventario, a un lado cambia de apartado)
          if (Math.abs(ry) > Math.max(0.2, settings.padDeadR) && Math.abs(ry) > Math.abs(rx)) { const px = Math.sign(ry) * ry * ry * dt * 1500; if (settings.padCursor && !document.body.classList.contains("nav-keys") && cursor.scroll(px)) { /* (lo que hay bajo el cursor: la mochila, la ficha…) */ } else if (state !== "workbench" || !settings.padCursor) nav.scroll(px); }
          if (Math.abs(rx) < 0.35) flickR = 0; else if (state === "inventory" && Math.abs(rx) > 0.7 && !flickR && Math.abs(rx) > Math.abs(ry)) { flickR = 1; invScreen.stepCat(rx > 0 ? 1 : -1); } }
        if ((state === "furniture" || state === "forge") && (edges[4] || edges[5])) { if (state === "furniture") { furnTab = otraFurn(edges[4] ? -1 : 1); openFurniture(); } else { forgeTab = forgeTab === "weapon" ? "craft" : "weapon"; openForge(); } }
        if (state === "inventory" && edges[8]) invScreen.back();
        if ((state === "pause") && edges[9]) start.back();
      } else if (pad && dialog.isOpen) {
        if (settings.padCursor) { if (cursor.update(dt, pad.axes[0] ?? 0, pad.axes[1] ?? 0, settings.padDeadL)) document.body.classList.remove("nav-keys"); cursor.edgeScroll(dt, pad.axes[1] ?? 0, settings.padDeadL); }
        nav.setRoot($("dialog"));
        if (navEdges[12]) nav.move("up"); if (navEdges[13]) nav.move("down"); if (navEdges[14]) nav.move("left"); if (navEdges[15]) nav.move("right");
        if (edges[0]) { if (nav.current && document.body.classList.contains("nav-keys")) nav.activate(); else cursor.click(); }
        if (edges[1]) dialog.cancel();
      }
      if (!dialog.isOpen && nav.current === null && document.activeElement?.closest("#dialog") === null) nav.setRoot($(state === "pause" || state === "title" ? "start" : state === "workbench" ? "workbench" : state));
    }
    { const carry = gun.takeRecoilCarry(); if (carry) player.pitch = Math.min(1.45, Math.max(-1.45, player.pitch + carry)); } // (ADS: parte del retroceso queda en la mirada)
    player.applyCamera(camera, gun.recoil);
    if (rematPending && !deathFx.active && state === "play" && $("raidmenu").hidden) { rematWait += dt; if (rematWait > 0.3) { rematPending = false; rematWait = 0; deathFx.materialize(t("respawn.title"), t("respawn.sub")); } } else rematWait = 0;
    { const d = deathFx.update(state === "play" ? dt : 0); if (state === "play" && gun.item) deathFx.release(gun.viewmodel); camera.rotation.x += d.pitch; camera.rotation.z += d.roll; camera.position.y -= d.drop; }
    camera.rotation.y += gun.recoilYaw; camera.rotation.z -= gun.helmetNudge * 0.012 * settings.screenShake; camera.rotation.y -= gun.helmetNudge * 0.006 * settings.screenShake; // (el dedo empuja el casco)
    { const sp = sfx.pose(); if (sp) { camera.rotation.z += THREE.MathUtils.degToRad(sp.roll * settings.screenShake); camera.rotation.x += THREE.MathUtils.degToRad(sp.pitch * settings.screenShake); } }
    camera.rotation.z += THREE.MathUtils.degToRad(sfx.cinemaRoll * settings.screenShake); // (alabeo del puntapié de cámara de los súperes)
    if (settings.padRumble && shake > shakeSeen + 0.05) input.rumble(Math.min(1, (shake - shakeSeen) * 1.4), Math.min(1, (shake - shakeSeen) * 1.1), 110 + Math.min(250, (shake - shakeSeen) * 400));
    if (shake > 0) { shake = Math.max(0, shake - dt * 1.6); const s = shake * settings.screenShake; camera.rotation.x += (Math.random() - 0.5) * s * 0.04; camera.rotation.z += (Math.random() - 0.5) * s * 0.03; }
    shakeSeen = shake;
    if (landK > 0) { landK = Math.max(0, landK - dt / 0.28); const c = Math.sin((1 - landK) * Math.PI) * settings.screenShake; camera.position.y -= landA * c; camera.rotation.x -= landA * 0.3 * c; }
    { const kb = hitfx.step(dt); if (kb.yaw || kb.pitch) { camera.rotation.y += kb.yaw; camera.rotation.x += kb.pitch; } }

    if (state === "play") guard.part("aparato", () => remote.update(dt, rf, lookScale(settings, 1, 0)));
    { const v = remote.camera(camera, settings.fov); if (v !== null) { if (shake > 0) camera.rotation.z += (Math.random() - 0.5) * shake * settings.screenShake * 0.04; camera.fov = v; camera.updateProjectionMatrix(); } }

    // Máquina: tapa y luz al entregar
    if (machineT >= 0) {
      machineT += dt;
      world.chestLid.rotation.x = -Math.min(1, machineT / 0.35) * 1.9 * (machineT > 1.6 ? Math.max(0, 1 - (machineT - 1.6) / 0.4) : 1);
      world.chestGlow.intensity = machineT < 1.6 ? 6 : Math.max(0, 6 * (1 - (machineT - 1.6) / 0.4));
      if (machineT > 2) { machineT = -1; world.chestLid.rotation.x = 0; }
    }
    toastTimer -= dt; if (toastTimer <= 0) $("toast").classList.remove("show");
    saveAlertTick(dt); saveDotT -= dt; $("savedot").hidden = saveDotT <= 0; if (saveDotT > 0) $("savedot").textContent = t("save.autoDot");

    pickups.update(state === "play" ? dt : 0, camera.position); // (en los menús el botín del suelo tampoco caduca)
    if (state === "play") {
      // Las oleadas viven en su sala: salir por la puerta las detiene
      if (waves.active && (player.pos.z < world.wavesRoom.z0 || player.pos.z > world.wavesRoom.z1)) { waves.stop(); arena.dropEvent(); toast(t("ui.wavesLeft")); }
      if (tsInvT > 0) tsInvT -= dt; if (tsRes >= 0 && (tsRes += dt) > 0.6) tsRes = -1; if (chronoT > 0) chronoT -= dt;
      const ts = sfx.timeScale * (chronoT > 0 ? chronoK : 1) * muerteJefes.ritmo; // (parada del tiempo / inyección temporal)
      const wdt = hitstop > 0 ? 0 : dt;
      guard.part("oleadas", () => waves.update(wdt * ts)); guard.part("arena", () => arena.update(dt, player.pos));
      if (roulette.active) { if (!waves.active) rouletteEnd(); else if ((roulette.t += dt) >= ROULETTE_EVERY) { roulette.t = 0; rouletteRoll(); } }
      raid.holdBegin = shaft.active && !shaft.doorsOpen; // (SHAFT//: la sala no empieza con las puertas de la cabina cerradas)
      if (shaft.active) { const best = shaft.s?.best ?? 0, r = shaft.update(dt, player.pos, f.interact); if (r) shaftEnd(r, best); else if (shaft.active) shaftEv.update(dt, player.pos, f.interact && !shaft.canLeave, shaft.inside, shaft.doorsOpen); }
      if (!raid.active) guard.part("ascensor", () => { ascensor.reinicia(hubZone(player.pos) === "range" ? "campo" : "hall"); ascensor.update(dt, player.pos); });
      torreEn = false; if (torre.active) guard.part("torre", () => { torreEn = torre.update(dt, wdt * ts); });
      if (hunt.active) { guard.part("enemigos", () => mobs.update(wdt * ts)); hunt.update(dt, !!f.useHeld); renderHuntTerm(); } else renderHuntTerm();
      if (raid.active) { guard.part("enemigos", () => mobs.update(wdt * ts)); guard.part("nivel", () => { raid.update(dt, player.pos); }); if (dmode.active) defenseTick(dt, f); if (raidReturnT > 0 && (raidReturnT -= dt) <= 0) returnHub(true); }
      // Nova espiritual: hay que quedarse quieto mientras se carga; si te mueves se cancela y pierdes la carga
      if (sfx.castingId === "spirit" && !sfx.castHit && (Math.abs(f.moveX) > 0.15 || Math.abs(f.moveZ) > 0.15 || f.jump)) { sfx.cancel(); toast(t("sp.spiritCancel")); }
      lastMove.x = f.moveX; lastMove.z = f.moveZ;
      rewindHist.push({ t: performance.now(), p: player.pos.clone(), hp: php.value }); while (rewindHist.length > 2 && performance.now() - rewindHist[0].t > 6000) rewindHist.shift();
      if (!sfx.casting && !sfx.busy) meter.update(dt); guard.part("súper", () => sfx.update(dt, player.pos)); superHud();
      // Círculo de pruebas del campo de tiro: súper siempre cargada y equipamiento sin gastar cargas mientras estás dentro
      { const inZone = !raid.active && Math.hypot(player.pos.x - world.testZone.x, player.pos.z - world.testZone.z) < 1.5;
        if (inZone) { meter.charge = 1; if (inv.gadget) gpouch.charges = inv.gadget.charges; }
        if (inZone && !wasInZone) toast(t("ui.testZone")); wasInZone = inZone; }
      syncGadget(); gpouch.update(dt * curPerks.gear); guard.part("energía", () => { energia.update(dt, !!f.grenadeHeld, pouch.charges, (n) => pouch.drain(n)); magneto.update(dt, !!f.gadgetHeld, gpouch.charges, (n) => gpouch.drain(n)); }); guard.part("equipamiento", () => gadgets.update(state === "play" ? dt : 0)); gadgetHud();
      if (injectT > 0 && (injectT -= dt) <= 0) { injectV = false; applyPerks(); }
      guard.part("jefe", () => { for (const d of dummies) if (d.kind.boss) muerteJefes.mira(d); muerteJefes.update(dt, wdt * ts); });
      guard.part("física", () => physicsTick(bodyDt(dt, ts))); // (E09: en la parada del tiempo, los cuerpos muertos también se quedan quietos)
      pouch.update(dt * curPerks.nadeRecharge * armorNade); updateDrops(armorDrops, dt); for (const n of armorDrops) { const au = n.mesh.getObjectByName("aura"); if (au) animateArmorAura(au, gameTime, dt); } updateDrops(gadgetDrops, dt); updateFlyers(dt); guard.part("granadas", () => nades.update(dt)); nadeHud(); updateDrops(nadeDrops, dt); php.update(dt); gameTime += dt; loot.tick(dt, gameTime); impulse.update(dt, gameTime, Math.hypot(player.vel.x, player.vel.z) > 0.5);
      if (raid.active && raid.campaign && state === "play") {
        if (php.value > campHp + 0.001) raid.campaign.heal(php.value - campHp);
        campHp = php.value;
        const uid = inv.current?.uid ?? null;
        if (campWeaponUid !== null && uid !== campWeaponUid) raid.campaign.swapWeapon();
        campWeaponUid = uid;
      }
    }
    { // Música: sitio, modo e intensidad (sube al momento, baja con retardo)
      const now = performance.now() / 1000;
      const enemies = raid.active ? raid.enemiesLeft > 0 || mobs.living > 0 : waves.active && waves.remaining > 0;
      const boss = raid.active ? dummies.find((d) => d.alive && !!d.kind.boss) : undefined;
      const inten = musicInt.update(dt, enemies, now - lastFightT < 1.5);
      const cp = raid.campaign ? levelPos(raid.campaign.level.id) : null;
      const scene: MusicScene = loading.active ? "hold" : state === "title" ? "title" : raid.active && boss && inten > 0 ? "boss" : shaft.active || torre.active ? "shaft" : raid.active && dmode.active ? "defense"
        : raid.active && (raid.campaign || hack.active) ? (cp?.e === STAGE_COUNT ? "procnet5" : "procnet") : raid.active ? "raid"
        : waves.active ? "defense" : "hall"; // (hall, campo de tiro, sala de mando y sus menús: la misma música, sin saltos)
      music.update(dt, { scene, intensity: inten, bossPhase: boss && boss.hurt >= 0.5 ? 2 : 1, wave: dmode.active ? dmode.phase === "wave" : inten > 0, travel: shaft.active && shaft.s?.phase === "travel", purga: torre.active && torreMusica });
    }
    guard.part("ambiente", () => ambientTick(dt));
    guard.part("hud", () => { healthHud(); torreHud(); campaignHud(); objMarkHud(); radarHud(dt); xpHud(dt); calmaHud(dt); });
    {
      const now = performance.now() / 1000;
      while (sim.log.length && now - sim.log[0][0] > 3) sim.log.shift();
      const dps = sim.log.reduce((a, x) => a + x[1], 0) / 3;
      { const p = player.pos, inHall = state === "play" && !raid.active && hubZone(p) === "hall";
        // Entras al hall con menos de 50 CR: el asistente se ríe un poco de tu bolsillo (si no hay otra cosa pendiente)
        if (inHall && !wasInHall && inv.credits < LOW_CREDITS_BOT && !hallBot.hasPending) hallBot.event("lowCredits");
        wasInHall = inHall;
        hallBloqueo?.update(dt, state === "play", raid.active || waves.active || hunt.active, p, camera.getWorldDirection(new THREE.Vector3()));
        hallBot.update(dt, inHall, p, camera.getWorldDirection(new THREE.Vector3())); hallProps.update(dt, p, inHall);
        gallery?.update(dt, state === "play"); if (gallery?.active && (raid.active || hubZone(p) !== "range")) gallery.stop(); }
      { const fo = forgeObj ??= world.interactables.find((x) => x.id === "forge")?.object ?? null;   // forja: anillo holográfico y plato
        const ring = fo?.getObjectByName("mov_anillo"), plate = fo?.getObjectByName("mov_plato"); if (ring) { ring.rotation.y += dt * 0.9; ring.position.y = 1.05 + Math.sin(performance.now() / 700) * 0.04; } if (plate) plate.rotation.y -= dt * 0.35; }
      world.update(dt, { dps, ttk: sim.ttk, accuracy: sim.shots ? Math.min(1, sim.hits / sim.shots) : null, distance: sim.distance, message: t(now - sim.lastShot < 2 ? "sim.active" : "sim.calibrating") });
    }
    // Miras: visor a pantalla completa o retícula de punto rojo / holográfica
    gun.visor.update(state === "play" && gun.sight === "scope" ? gun.aimT : 0, gun.zoom, settings.fov, camera, vmCam); const camMira = gun.visor.activo && gun.aimT > 0.9 ? gun.visor.camara : camera; // (números y barras, sobre lo que se ve por el cristal)
    // (tarea 5: la retícula elegida en el taller y su color, si está desbloqueada; si no, la de la óptica)
    const sp = gun.item?.spec, rcol = isReticleColor(sp?.reticleColor) ? sp!.reticleColor : "rojo";
    const reticle = reticleShown(sp?.optic ?? null, gun.sight, isReticleId(sp?.reticle) ? sp!.reticle : undefined, new Set(inv.reticles.unlocked));
    gun.reticula.update(reticle, rcol, state === "play" && (gun.sight === "dot" || gun.sight === "holo") ? Math.max(0, (gun.aimT - 0.6) / 0.4) : 0, vmCam);
    // (pausa, inventario y demás menús paran el mundo: los enemigos no se mueven ni atacan)
    const stop = (state === "play" && hitstop > 0) || state !== "play"; hitstop = Math.max(0, hitstop - dt);
    if ((aimSenseT -= dt) <= 0) { aimSenseT = 0.1; aimSenseId = aimedEnemy(); }
    for (const d of dummies) {
      d.aimed = d.id === aimSenseId;
      guard.part(d.kind.key, () => d.update(stop ? 0 : dt * sfx.timeScale * (chronoT > 0 ? chronoK : 1) * muerteJefes.ritmo, camMira, innerWidth, innerHeight));
    }
    numbers.update(state === "play" ? dt : 0, camMira, innerWidth, innerHeight);
    if (state === "workbench" || state === "pause" || state === "title") view.update(dt);
    if (state === "shop") shop.update(dt);
    hud();
    moduleHudTick(dt);
    // Detrás del inventario, el taller y la máquina la sala apenas se ve: se redibuja 1 de cada 4 fotogramas
    // (el inicio y la pausa la mantienen viva). Así abrir un menú no cuesta más que jugar.
    frameNo++; fpsTick();
    // Sombras: solo en el complejo (la luz que las proyecta no llega a la incursión), cada 1–3 fotogramas según la calidad
    world.duerme(raid.active); world.soloSala(waves.active && !raid.active);
    renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = !raid.active && shadowFrame(gfx, frameNo); // (cada cuántos, según la calidad)
    if (!debug.noDraw && (state === "play" || state === "furnmode" || state === "title" || state === "pause" || frameNo % 4 === 0)) draw(dt);
  }
  player.applyCamera(camera, 0);
  await refreshLatest();
  openStart();
  // La descarga/parseo de los GLB de enemigos se solapa con la compilación de escena y con la lectura del título
  // (preloadEnemyModels cachea su promesa y es idempotente; la llamada de later.add queda de refuerzo inocuo).
  void preloadEnemyModels().catch(() => {});
  // Precalentado (en la pantalla de inicio): se montan armas de muestra de cada tipo y se compilan sus materiales,
  // aquí y en el renderizador de miniaturas. Así la primera vez que
  // aparece un arma en la tienda, el suelo o la mano no hay que compilar nada en mitad del juego.
  setTimeout(async () => {
    const warm = new THREE.Group(); warm.position.set(0, -60, 0); scene.add(warm);
    const types = ["rifle", "smg", "pistol", "shotgun", "sniper", "lmg", "bullpup", "revolver"] as const;
    const floja = settings.quality === "low"; // (en un móvil, una de cada tipo y con aire entre medias: compiten con las armas que sí se van a ver)
    for (let i = 0; i < types.length * (floja ? 1 : 2); i++) {
      try {
        const spec = gen.generate(7001 + i * 37, types[i % types.length]);
        const built = await asm.assemble(spec);
        // (rendimiento) bajo el suelo y fuera de la vista, pero la camara de sombras si lo alcanzaba: hasta ~280 llamadas
        // de dibujo extra en cada pasada de sombras mientras dura el precalentado. Compilar no necesita proyectar sombra.
        built.group.traverse((o) => { o.castShadow = false; });
        warm.add(built.group);
        thumbs.warm(built.group);
      } catch { /* (un arma de muestra que falle no importa) */ }
      await new Promise((r) => setTimeout(r, floja ? 150 : 30));
    }
    try { await prewarm(warm); } catch { /* sin compilación en paralelo: se compila al dibujar */ }
    scene.remove(warm);
  }, 1500);
  let sheet: THREE.Object3D[] = [];
  // (tarea 31) Primero el menú y luego el mundo: el primer fotograma compila todos los materiales del hall y, hecho de
  //  golpe, dejaba la página en negro. Se deja pintar el menú y se compila en segundo plano, con un tope de espera.
  await new Promise<void>((r) => { const go = () => { clearTimeout(k); r(); }, k = setTimeout(go, 250); requestAnimationFrame(() => requestAnimationFrame(go)); });
  await Promise.race([compileScene().catch(() => undefined), new Promise((r) => setTimeout(r, 6000))]);
  loop(); later.start();
  const propSheet = (part = 0, at = new THREE.Vector3(2000, 0, 2000)) => {
    // Hoja de contacto del atrezo (capturas y revisión): un cuarto del catálogo por captura, dos variantes por celda,
    // sobre una tarima oscura lejos del complejo. El arma en primera persona se oculta para no tapar la rejilla.
    for (const o of sheet) scene.remove(o);
    const n = Math.ceil(PROP_KINDS.length / 4), ids = PROP_KINDS.slice(part * n, part * n + n);
    const g = propGallery(0x66d8ff, ids, 7, 2);
    g.position.copy(at);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(48, 28), new THREE.MeshStandardMaterial({ color: 0x14181e, roughness: 0.95 }));
    floor.rotation.x = -Math.PI / 2; floor.position.copy(at).add(new THREE.Vector3(0, -0.02, 0)); floor.receiveShadow = true;
    scene.add(g, floor); sheet = [g, floor]; gun.hidden = true;
    scene.background = new THREE.Color(0x0b0f14); scene.fog = null;
    return g;
  };
  (window as unknown as Record<string, unknown>).__game = { THREE, RAID_ORIGIN, camera, sliceKill, gore, hunt, startHunt, huntEnd, music, ambient, hallBot, deathFx, hallProps, loading, furnMode, startPlacing, openFurniture, propSheet, pshield,
    debug, step: (dt = 1 / 60) => frame(dt), gen, inv, gun, nades, pouch, pickups, pickUp, player, setSetting, renderer, scene, dummies, waves, php, bench, shop, start, invScreen, dialog, nav, saves, t,
    makeGadget, gadgets, remote, progreso, ascensor, get gallery() { return gallery; }, torre, startTorre, torreBaja, openTorre, buyAtStall, sampleMemory, get torreInv() { return torreInv; }, get hallBloqueo() { return hallBloqueo; }, rollWeapon, loot, startEdificio, startAsalto, get edif() { return edif; }, get asal() { return asal; }, dropLoot, openScreen, openStart, resume, newGame, foeSounds, collect, apply, autosave, setLang, earn, meter, sfx, gainXp, applyPerks, world, raid, startRaid, startHack, startCampaign, get camp() { return camp; }, set camp(v: CampaignState) { camp = v; }, startDefense, defense, dmode, returnHub, shaft, shaftEv, startShaft, dropArmor, mobs, openRaidMenu, arena, mutateArena, startSurvival, survOpt, defOpt,
    cardHTML: (s: WeaponSpec) => weaponCard(s), openChest: () => openScreen("shop"), get state() { return state; }, set state(v: State) { state = v; }, get shopState() { return shopState; },
    gpuWatch, guard,
    /** Menús que solo se abren jugando: para la auditoría automática (tools/audit/menus.mjs). */
    openForge, openContracts, openBuildMenu, hackChoice,
    showSummary: (r: Partial<Run>, loss: typeof deathLoss, drops: number[]) => { beginRun(r.mode ?? "raid"); Object.assign(run!, r, { uids0: new Set(inv.all.map((x) => x.uid).filter((u) => !drops.includes(u))) }); deathLoss = loss; showRunSummary(); },
    /** Recursos vivos de la escena (geometrías, materiales y texturas): para comprobar fugas al ir y volver del nivel. */
    sceneResources: () => countResources(scene),
    /** Materiales PBR KTX2: promesa de aplicación, modo viejo (?mats=old) y VRAM estimada. */
    pbrReady, matsOld: matsOld(), pbrVram: () => estimatePbrVramMb(scene),
  };
}

boot().catch((e) => { $("start-text").textContent = t("ui.loadError", { e: e.message }); console.error(e); });
