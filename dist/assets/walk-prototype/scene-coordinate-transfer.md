# Перенос координат сцены: legacy-атлас → viewer world → Unreal / Blender

Модуль: `src/scene-coordinate-transfer.mjs`
Тесты: `tests/scene-coordinate-transfer.test.mjs` (node:test)

Чистый ES-модуль без зависимостей, без DOM и без API Node.js. Преобразует **только позиции точек**; см. раздел «Ограничения».

## 1. Системы координат и формулы

### 1.1. Legacy-атлас → viewer world

Вход: горизонтальная точка `[x, n]` локальной карты и относительная высота `relativeElevationM` (y), метры.

```
viewer = [x · F, y, −n · F]
F = 1.043231746605853  (ATLAS_HORIZONTAL_SCALE)
```

- `F` применяется **ровно один раз** и **только по горизонтали** — к `x` и `n`.
- `viewer Y = y` — относительная высота без умножения на `F` и без добавления базовой высоты.
- Здесь viewer world означает физические координаты при вертикальном масштабе 1:1. Интерактивный режим сайта может использовать независимое вертикальное преувеличение `group.scale.y` (например, 2): прежде чем передавать уже отображённую точку, снимите его (`Y_physical = Y_display / group.scale.y`) или используйте исходную относительную высоту рельефа. Не делите на F вертикаль.
- viewer world: метры, `Y` вверх, `X` направлено вдоль legacy `x`, `Z` направлено вдоль `−n`.

Обратное преобразование (`viewerToLegacy`):

```
x = X / F
n = −Z / F
relativeElevationM = Y
```

### 1.2. Viewer world → Unreal (сантиметры)

Вход: viewer `[X, Y, Z]` в метрах. Выход: Unreal `[Ux, Uy, Uz]` в сантиметрах.

```
[Ux, Uy, Uz] = [100·X + ox, −100·Z + oy, 100·Y + oz]
[ox, oy, oz] = originOffsetCm   (см; по умолчанию [0, 0, 0])
```

**Ориентация:** Unreal X ← viewer X (legacy x); Unreal Y ← −viewer Z (legacy n); Unreal Z ← viewer Y (вверх). Правило `[100X, −100Z, 100Y]` — авторитетное соглашение модуля; никакие дополнительные отражения или повороты не добавляются.

**Origin offset:** `originOffsetCm` — позиция origin viewer world `[0, 0, 0]` в координатах Unreal (сантиметры). Offset добавляется после осевого преобразования. При нулевом offset origin legacy `(0, 0)` с относительной высотой 0 даёт Unreal `[0, 0, 0]`.

Обратное преобразование (`unrealToViewer`):

```
X = (Ux − ox) / 100
Y = (Uz − oz) / 100
Z = −(Uy − oy) / 100
```

`F` в этих функциях не применяется и не принимается: viewer world уже находится в масштабе `F`, поэтому при композиции legacy → viewer → Unreal масштаб применяется ровно один раз.

### 1.3. Viewer world → Blender (метры, Z-up)

Вход: viewer `[X, Y, Z]` в метрах. Выход: Blender `[Bx, By, Bz]` в метрах, **Z вверх**.

```
[Bx, By, Bz] = [X + ox, −Z + oy, Y + oz]
[ox, oy, oz] = originOffsetM   (м; по умолчанию [0, 0, 0])
```

**Ориентация:** Blender — правая система координат, Z-up, метры (без множителя 100). Blender X ← viewer X (legacy x); Blender Y ← −viewer Z (legacy n); Blender Z ← viewer Y (вверх, высота). То есть при нулевых offset'ах оси Blender `(X, Y, Z)` соответствуют `(legacy x, legacy n, вверх)`.

**Origin offset:** `originOffsetM` — позиция origin viewer world `[0, 0, 0]` в координатах Blender (метры). Offset добавляется после осевого преобразования. Origin offset задаёт размещение сцены, а не elevation: базовая высота 105 м в него автоматически не входит.

Обратное преобразование (`blenderToViewer`):

```
X = Bx − ox
Y = Bz − oz
Z = −(By − oy)
```

`F` здесь также не применяется: при композиции legacy → viewer → Blender масштаб применяется ровно один раз.

> Важно: одинаковая перестановка осей `[X,-Z,Y]` имеет determinant +1, то есть не является полноценной конверсией handedness в нативную сцену Unreal. Здесь сохраняется только объявленное соглашение координат точек. Импортёр, ориентация/отражение геометрии, winding, повороты и реальные единицы целевого проекта требуют отдельной проверки по трём асимметричным опорным точкам. Реальный импорт не проверен.

> Примечание об offset'ах: в мире (legacy x, legacy n, вверх) Unreal и Blender получают одинаковые по смыслу оси, но Unreal — в сантиметрах, Blender — в метрах. Поэтому одинаковый сдвиг сцены в метрах задаётся как `originOffsetCm = 100 × originOffsetM` (покоординатно).

### 1.4. Относительное и абсолютное elevation

- `relativeElevationM` (y) — высота относительно базы. Именно она попадает в viewer `Y`, в Unreal `Z / 100` и в Blender `Z` (с учётом только явного вертикального origin offset). Базовая высота в эти преобразования **не подмешивается**.
- `absoluteElevationM` — абсолютная высота:

```
absoluteElevationM = baseElevationM + relativeElevationM
relativeElevationM = absoluteElevationM − baseElevationM
```

`baseElevationM` — **обязательный явный отдельный параметр** функций `relativeToAbsoluteElevation()` и `absoluteToRelativeElevation()`; значение по умолчанию отсутствует. Для данного атласа базовая высота равна 105 м и экспортируется константой `ATLAS_BASE_ELEVATION_M = 105`, которую нужно передавать явно.

Пример: относительная высота `y = 12` м →

| Величина | Значение |
|---|---|
| viewer Y (относительная) | `12` м |
| абсолютная высота при базе 105 м | `105 + 12 = 117` м |
| Unreal Z (относительная) | `100 · 12 = 1200` см |
| Blender Z (относительная) | `12` м |

Если в целевой сцене нужна абсолютная вертикаль, базу прибавляют явно: `Unreal Z_abs = 100 · relativeToAbsoluteElevation(Y, base)` см (при нулевом вертикальном offset), `Blender Z_abs = relativeToAbsoluteElevation(Y, base)` м.

## 2. API

| Экспорт | Сигнатура | Результат |
|---|---|---|
| `ATLAS_HORIZONTAL_SCALE` | константа | `1.043231746605853` (F) |
| `ATLAS_BASE_ELEVATION_M` | константа | `105` (базовая высота, м) |
| `UNREAL_CM_PER_METER` | константа | `100` |
| `DEFAULT_ORIGIN_OFFSET` | замороженный массив | `[0, 0, 0]` |
| `legacyToViewer(legacyHorizontal, relativeElevationM, options?)` | `legacyHorizontal: [x, n]`, `options: { scale? }` | `[X, Y, Z]`, метры |
| `viewerToLegacy(viewerPoint, options?)` | `viewerPoint: [X, Y, Z]`, `options: { scale? }` | `{ x, n, relativeElevationM }` |
| `viewerToUnreal(viewerPoint, options?)` | `options: { originOffsetCm? }` | `[Ux, Uy, Uz]`, см |
| `unrealToViewer(unrealPoint, options?)` | `unrealPoint: [Ux, Uy, Uz]`, `options: { originOffsetCm? }` | `[X, Y, Z]`, метры |
| `viewerToBlender(viewerPoint, options?)` | `options: { originOffsetM? }` | `[Bx, By, Bz]`, метры, Z-up |
| `blenderToViewer(blenderPoint, options?)` | `blenderPoint: [Bx, By, Bz]`, `options: { originOffsetM? }` | `[X, Y, Z]`, метры |
| `relativeToAbsoluteElevation(relativeElevationM, baseElevationM)` | оба аргумента обязательны | `baseElevationM + relativeElevationM` |
| `absoluteToRelativeElevation(absoluteElevationM, baseElevationM)` | оба аргумента обязательны | `absoluteElevationM − baseElevationM` |

`scale` в `legacyToViewer` / `viewerToLegacy`: если не передан или равен `undefined`, используется `ATLAS_HORIZONTAL_SCALE` (F). Функции возвращают новые массивы/объекты и не мутируют входные данные и `options`.

## 3. Пример

```js
import {
  ATLAS_BASE_ELEVATION_M,
  legacyToViewer,
  viewerToLegacy,
  viewerToUnreal,
  unrealToViewer,
  viewerToBlender,
  blenderToViewer,
  relativeToAbsoluteElevation,
} from './src/scene-coordinate-transfer.mjs';

const viewer = legacyToViewer([100, 50], 12);
// [104.3231746605853, 12, -52.16158733029265]  — метры, Y вверх

const unreal = viewerToUnreal(viewer);              // [10432.317…, 5216.158…, 1200] — см
const blender = viewerToBlender(viewer);            // [104.323…, 52.161…, 12] — м, Z-up
const back = viewerToLegacy(viewer);                // { x: 100, n: 50, relativeElevationM: 12 }

const absolute = relativeToAbsoluteElevation(12, ATLAS_BASE_ELEVATION_M); // 117 м

// offset'ы и обратные преобразования
const unrealShifted = viewerToUnreal(viewer, { originOffsetCm: [500, -300, 1200] });
const blenderShifted = viewerToBlender(viewer, { originOffsetM: [5, -3, 12] });
unrealToViewer(unrealShifted, { originOffsetCm: [500, -300, 1200] }); // снова viewer
blenderToViewer(blenderShifted, { originOffsetM: [5, -3, 12] });       // снова viewer
```

## 4. Валидация и ошибки

| Ситуация | Исключение |
|---|---|
| Координата/высота/offset/base — не число или `NaN` | `TypeError` |
| Координата/высота/offset/base — `Infinity` или `-Infinity` | `RangeError` |
| Конечные входы дают не конечный вычисленный результат из-за переполнения/экстремальной шкалы | `RangeError` |
| `scale` ≤ 0 (`0`, `-0`, отрицательное) | `RangeError` |
| `scale` — не число или `NaN` (`null`, строка, объект, массив, функция) | `TypeError` |
| `scale` — `Infinity` / `-Infinity` | `RangeError` |
| Точка не array-like нужной длины (2 для legacy, 3 для viewer/Unreal/Blender) | `TypeError` |
| `originOffsetCm` / `originOffsetM` — не 3 конечных числа (`null`, строка, объект и т. п.) | `TypeError` / `RangeError` |
| `baseElevationM` не передан, `undefined`, `NaN` или не число | `TypeError` |
| `baseElevationM` — `Infinity` / `-Infinity` | `RangeError` |

`scale: undefined` и `originOffset*: undefined` трактуются как отсутствие параметра (значение по умолчанию). `null` не является допустимой заменой `undefined`.

## 5. Ограничения

- **Только позиции точек.** Модуль выполняет осевое преобразование, перевод единиц (м ↔ см для Unreal), горизонтальный масштаб legacy → viewer и сдвиг origin offset.
- **Полноценный экспорт поворотов и мешей не поддерживается.** Повороты (Euler, кватернионы, матрицы), меши, нормали, касательные, UV, материалы, скелеты, анимации, камеры и источники света не преобразуются и не экспортируются.
- Модуль не создаёт файлы `.uasset`, `.blend`, `.fbx` или `.glb` и не взаимодействует с редакторами Unreal/Blender; настройки осей конкретного проекта Unreal/Blender не учитываются — действует фиксированное соглашение из раздела 1.
- `F` — единый горизонтальный коэффициент legacy → viewer. В преобразованиях Unreal/Blender он не применяется; при любой композиции legacy → viewer → цель масштаб применяется ровно один раз. Нулевая и невалидная шкала отклоняются.
- Elevation: `relativeElevationM` не содержит базовой высоты; 105 м — базовая высота атласа, передаваемая явным отдельным параметром `baseElevationM`. Модуль не вычисляет исторические или геодезические высоты и не заменяет данные рельефа.
- Модуль автономен: не зависит от DOM, Node.js API, других модулей проекта (включая модуль walk-path) и не изменяет их.

## 6. Тестирование

Требуется Node.js 18+ (проверено на Node v24.19.0).

```bash
node --test tests/scene-coordinate-transfer.test.mjs
# или обнаружение тестов по проекту:
node --test
```

Покрытие исходных 28 тестов и 3 дополнительных проверок:

- константы F, база 105 м, множитель Unreal 100;
- прямое и обратное преобразование legacy ↔ viewer, отрицательные и нулевые значения;
- применение F ровно один раз и только по горизонтали (включая композицию legacy → viewer → Unreal/Blender);
- нулевая шкала (`0`, `-0`) и невалидная шкала (`NaN`, `±Infinity`, отрицательные, строки, `null`, объекты, массивы, функции, bigint);
- нестандартная положительная шкала и шкала по умолчанию;
- Unreal `[100X, −100Z, 100Y]` и обратное преобразование, origin offset в см, round-trip в обе стороны;
- Blender Z-up в метрах `[X, −Z, Y]`, origin offset в м, round-trip в обе стороны;
- относительное elevation (viewer Y = y, база не подмешивается) и абсолютное elevation (база 105 м — явный отдельный параметр), round-trip relative ↔ absolute;
- обязательность и валидация `baseElevationM`, валидация точек и offset'ов, отсутствие мутации входов;
- конечность вычисленных выходов при крайних числах, ориентация точек и явный нормализованный viewer Y;
- полная цепочка legacy → viewer → Unreal/Blender → viewer → legacy с offset'ами, нестандартной шкалой и отрицательными числами.
