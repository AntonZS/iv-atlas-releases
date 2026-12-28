/**
 * scene-coordinate-transfer.mjs
 *
 * Переносимый модуль преобразования координат между:
 * - legacy-системой атласа: горизонтальная точка [x, n] + относительная высота y;
 * - viewer world: [X, Y, Z] в метрах, Y вверх;
 * - Unreal: [X, Y, Z] в сантиметрах;
 * - Blender: [X, Y, Z] в метрах, Z вверх.
 *
 * Чистый ES-модуль без зависимостей, без DOM и без API Node.js.
 *
 * Соглашения:
 * - legacy -> viewer: [x * F, y, -n * F], F = 1.043231746605853.
 *   F применяется ровно один раз и только по горизонтали (к x и n).
 *   viewer Y = y (относительная высота) и не масштабируется.
 * - viewer -> legacy: x = X / F, n = -Z / F, relativeElevationM = Y.
 * - viewer -> Unreal: [100 * X, -100 * Z, 100 * Y] см (+ originOffsetCm, см).
 * - viewer -> Blender: [X, -Z, Y] м, Z-up (+ originOffsetM, м).
 * - relativeElevationM не включает базовую высоту 105 м. Базовая высота
 *   передаётся явным отдельным параметром baseElevationM в
 *   relativeToAbsoluteElevation() / absoluteToRelativeElevation().
 *
 * Величины viewer здесь физические при масштабе вертикали 1:1; при
 * визуальной exaggeration group.scale.y != 1 сначала получить Y физический.
 * Unreal и Blender используют заданное соглашение осей, не полноценное
 * преобразование handedness/настроек импортера.
 * Ограничение: преобразуются только позиции точек. Повороты, меши, нормали,
 * UV, скелеты и анимации не экспортируются и не преобразуются.
 */

/** Горизонтальный масштаб legacy -> viewer (F). Применяется ровно один раз и только к x и n. */
export const ATLAS_HORIZONTAL_SCALE = 1.043231746605853;

/** Базовая высота атласа, м. Передаётся явным отдельным параметром в функции elevation. */
export const ATLAS_BASE_ELEVATION_M = 105;

/** Сантиметров Unreal в одном метре viewer world. */
export const UNREAL_CM_PER_METER = 100;

/** Нулевой origin offset по умолчанию (для Unreal — сантиметры, для Blender — метры). */
export const DEFAULT_ORIGIN_OFFSET = Object.freeze([0, 0, 0]);

function assertFiniteNumber(value, name) {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    throw new TypeError(`${name} must be a finite number, received: ${String(value)}`);
  }
  if (!Number.isFinite(value)) {
    throw new RangeError(`${name} must be finite, received: ${String(value)}`);
  }
  return value;
}

function finiteResult(value, name) {
  if (!Number.isFinite(value)) {
    throw new RangeError(`${name} is outside the finite numeric range`);
  }
  return value;
}

function finiteTuple(tuple, name) {
  return tuple.map((value, index) => finiteResult(value, `${name}[${index}]`));
}

function assertScale(scale, name = 'scale') {
  assertFiniteNumber(scale, name);
  if (scale <= 0) {
    throw new RangeError(`${name} must be > 0, received: ${String(scale)}`);
  }
  return scale;
}

function readTuple(value, length, name) {
  if (
    value === null ||
    typeof value !== 'object' ||
    typeof value.length !== 'number' ||
    value.length !== length
  ) {
    throw new TypeError(`${name} must be an array of ${length} finite numbers`);
  }
  const tuple = new Array(length);
  for (let index = 0; index < length; index += 1) {
    tuple[index] = assertFiniteNumber(value[index], `${name}[${index}]`);
  }
  return tuple;
}

function readOffset(value, name) {
  if (value === undefined) {
    return [0, 0, 0];
  }
  return readTuple(value, 3, name);
}

function negate(value) {
  return value === 0 ? 0 : -value;
}

/**
 * legacy-атлас -> viewer world.
 *
 * [x, n] + relativeElevationM (y) -> [x * F, y, -n * F], метры, Y вверх.
 * F применяется ровно один раз и только к x и n; Y равен входной
 * относительной высоте без масштабирования.
 *
 * @param {[number, number]} legacyHorizontal — горизонтальная точка legacy [x, n].
 * @param {number} relativeElevationM — относительная высота y, м (не включает базу 105 м).
 * @param {{ scale?: number }} [options] — scale по умолчанию ATLAS_HORIZONTAL_SCALE.
 * @returns {[number, number, number]} viewer world [X, Y, Z], метры.
 */
export function legacyToViewer(legacyHorizontal, relativeElevationM, options = {}) {
  const [x, n] = readTuple(legacyHorizontal, 2, 'legacyHorizontal');
  const y = assertFiniteNumber(relativeElevationM, 'relativeElevationM');
  const { scale = ATLAS_HORIZONTAL_SCALE } = options ?? {};
  const factor = assertScale(scale);
  return finiteTuple([x * factor, y, negate(n * factor)], 'viewer');
}

/**
 * viewer world -> legacy-атлас.
 *
 * [X, Y, Z] -> { x: X / F, n: -Z / F, relativeElevationM: Y }.
 *
 * @param {[number, number, number]} viewerPoint — viewer world [X, Y, Z], метры.
 * @param {{ scale?: number }} [options] — scale по умолчанию ATLAS_HORIZONTAL_SCALE.
 * @returns {{ x: number, n: number, relativeElevationM: number }} горизонтальная точка и относительная высота.
 */
export function viewerToLegacy(viewerPoint, options = {}) {
  const [X, Y, Z] = readTuple(viewerPoint, 3, 'viewerPoint');
  const { scale = ATLAS_HORIZONTAL_SCALE } = options ?? {};
  const factor = assertScale(scale);
  return { x: finiteResult(X / factor, 'legacy.x'), n: finiteResult(negate(Z / factor), 'legacy.n'), relativeElevationM: Y };
}

/**
 * viewer world (метры) -> Unreal (сантиметры).
 *
 * [Ux, Uy, Uz] = [100 * X, -100 * Z, 100 * Y] + originOffsetCm.
 * Оси: Unreal X <- viewer X, Unreal Y <- -viewer Z, Unreal Z <- viewer Y (вверх).
 * originOffsetCm — позиция origin viewer world в Unreal, см; добавляется после
 * осевого преобразования. F здесь не применяется: viewer world уже в масштабе.
 *
 * @param {[number, number, number]} viewerPoint — viewer world [X, Y, Z], метры.
 * @param {{ originOffsetCm?: [number, number, number] }} [options] — offset в см, по умолчанию [0, 0, 0].
 * @returns {[number, number, number]} Unreal [X, Y, Z], сантиметры.
 */
export function viewerToUnreal(viewerPoint, options = {}) {
  const [X, Y, Z] = readTuple(viewerPoint, 3, 'viewerPoint');
  const { originOffsetCm } = options ?? {};
  const [ox, oy, oz] = readOffset(originOffsetCm, 'originOffsetCm');
  return finiteTuple([
    X * UNREAL_CM_PER_METER + ox,
    negate(Z * UNREAL_CM_PER_METER) + oy,
    Y * UNREAL_CM_PER_METER + oz,
  ], 'Unreal');
}

/**
 * Unreal (сантиметры) -> viewer world (метры).
 *
 * X = (Ux - ox) / 100, Y = (Uz - oz) / 100, Z = -(Uy - oy) / 100.
 *
 * @param {[number, number, number]} unrealPoint — Unreal [X, Y, Z], сантиметры.
 * @param {{ originOffsetCm?: [number, number, number] }} [options] — offset в см, по умолчанию [0, 0, 0].
 * @returns {[number, number, number]} viewer world [X, Y, Z], метры.
 */
export function unrealToViewer(unrealPoint, options = {}) {
  const [ux, uy, uz] = readTuple(unrealPoint, 3, 'unrealPoint');
  const { originOffsetCm } = options ?? {};
  const [ox, oy, oz] = readOffset(originOffsetCm, 'originOffsetCm');
  return finiteTuple([
    (ux - ox) / UNREAL_CM_PER_METER,
    (uz - oz) / UNREAL_CM_PER_METER,
    negate(uy - oy) / UNREAL_CM_PER_METER,
  ], 'viewer');
}

/**
 * viewer world (метры, Y вверх) -> Blender (метры, Z вверх).
 *
 * [Bx, By, Bz] = [X, -Z, Y] + originOffsetM.
 * Ориентация: Blender X <- viewer X, Blender Y <- -viewer Z, Blender Z <- viewer Y
 * (вверх); правая система, метры, без множителя 100. originOffsetM — позиция
 * origin viewer world в Blender, м; добавляется после осевого преобразования.
 * F здесь не применяется: viewer world уже в масштабе.
 *
 * @param {[number, number, number]} viewerPoint — viewer world [X, Y, Z], метры.
 * @param {{ originOffsetM?: [number, number, number] }} [options] — offset в метрах, по умолчанию [0, 0, 0].
 * @returns {[number, number, number]} Blender [X, Y, Z], метры, Z-up.
 */
export function viewerToBlender(viewerPoint, options = {}) {
  const [X, Y, Z] = readTuple(viewerPoint, 3, 'viewerPoint');
  const { originOffsetM } = options ?? {};
  const [ox, oy, oz] = readOffset(originOffsetM, 'originOffsetM');
  return finiteTuple([X + ox, negate(Z) + oy, Y + oz], 'Blender');
}

/**
 * Blender (метры, Z вверх) -> viewer world (метры, Y вверх).
 *
 * X = Bx - ox, Y = Bz - oz, Z = -(By - oy).
 *
 * @param {[number, number, number]} blenderPoint — Blender [X, Y, Z], метры.
 * @param {{ originOffsetM?: [number, number, number] }} [options] — offset в метрах, по умолчанию [0, 0, 0].
 * @returns {[number, number, number]} viewer world [X, Y, Z], метры.
 */
export function blenderToViewer(blenderPoint, options = {}) {
  const [bx, by, bz] = readTuple(blenderPoint, 3, 'blenderPoint');
  const { originOffsetM } = options ?? {};
  const [ox, oy, oz] = readOffset(originOffsetM, 'originOffsetM');
  return finiteTuple([bx - ox, bz - oz, negate(by - oy)], 'viewer');
}

/**
 * Относительная высота -> абсолютная высота.
 *
 * absoluteElevationM = baseElevationM + relativeElevationM.
 * baseElevationM — обязательный явный отдельный параметр (для атласа — 105,
 * константа ATLAS_BASE_ELEVATION_M); относительная высота его не содержит.
 *
 * @param {number} relativeElevationM — относительная высота, м.
 * @param {number} baseElevationM — базовая высота, м (обязательна).
 * @returns {number} абсолютная высота, м.
 */
export function relativeToAbsoluteElevation(relativeElevationM, baseElevationM) {
  const relative = assertFiniteNumber(relativeElevationM, 'relativeElevationM');
  const base = assertFiniteNumber(baseElevationM, 'baseElevationM');
  return finiteResult(base + relative, 'absoluteElevationM');
}

/**
 * Абсолютная высота -> относительная высота.
 *
 * relativeElevationM = absoluteElevationM - baseElevationM.
 * baseElevationM — обязательный явный отдельный параметр.
 *
 * @param {number} absoluteElevationM — абсолютная высота, м.
 * @param {number} baseElevationM — базовая высота, м (обязательна).
 * @returns {number} относительная высота, м.
 */
export function absoluteToRelativeElevation(absoluteElevationM, baseElevationM) {
  const absolute = assertFiniteNumber(absoluteElevationM, 'absoluteElevationM');
  const base = assertFiniteNumber(baseElevationM, 'baseElevationM');
  return finiteResult(absolute - base, 'relativeElevationM');
}
