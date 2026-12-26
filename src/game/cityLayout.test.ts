import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COASTLINE_POINTS,
  DISTRICTS,
  HAKIMIYET_ROAD_Z,
  USKUDAR_LANDMARKS,
  coastalRoadXAt,
  getDistrictAt,
  isOnExpandedRoad,
  shoreXAt,
  worldToMinimapUv,
} from './cityLayout';
import {
  MIHRIMAH_COURTYARD,
  SIDEWALK_HEIGHT,
  isInsideCafe,
  isWalkable,
  supportHeightAt,
  surfaceTypeAt,
} from './terrain';

test('shoreXAt traces real Uskudar to Salacak Anatolian coastline smoothly', () => {
  const northX = shoreXAt(-110);
  const pierX = shoreXAt(-4);
  const semsiX = shoreXAt(34);
  const salacakX = shoreXAt(92);

  assert.ok(northX > pierX, 'Paşalimanı curves east of Üsküdar pier');
  assert.ok(pierX > semsiX, 'Şemsi Paşa juts west of Üsküdar pier');
  assert.ok(semsiX > salacakX, 'Salacak bay continues southwest');
  assert.equal(COASTLINE_POINTS.length >= 8, true);
});

test('coastalRoadXAt stays safely inland of the Bosphorus seawall across entire shore', () => {
  for (let z = -108; z <= 120; z += 8) {
    const roadX = coastalRoadXAt(z);
    const seaX = shoreXAt(z);
    assert.ok(
      roadX - 4.4 > seaX + 2.0,
      `coastal road at z=${z} (roadX=${roadX}) must leave waterfront promenade inland of seaX=${seaX}`,
    );
  }
});

test('getDistrictAt resolves all 6 real Uskudar & Salacak districts accurately', () => {
  assert.equal(DISTRICTS.length, 6);
  assert.equal(getDistrictAt(-8, 6).id, 'uskudar-meydani');
  assert.equal(getDistrictAt(32, -4).id, 'mihrimah-kulliyesi');
  assert.equal(getDistrictAt(-8, -76).id, 'pasalimani');
  assert.equal(getDistrictAt(-32, 34).id, 'semsi-pasa');
  assert.equal(getDistrictAt(-35, 88).id, 'salacak');
  assert.equal(getDistrictAt(46, 36).id, 'carsi');
});

test('isWalkable blocks the Bosphorus sea while allowing Uskudar square, Salacak, and cafe', () => {
  // West of seawall is Bosphorus water -> never walkable
  assert.equal(isWalkable(shoreXAt(0) - 2, 0), false);
  assert.equal(isWalkable(-86, 88), false, 'Kız Kulesi islet is off-limits scenic landmark');
  // Üsküdar Meydanı spawn, Mihrimah courtyard, Salacak promenade, and cafe interior -> walkable
  assert.equal(isWalkable(-8.5, 6.5), true);
  assert.equal(isWalkable(24, -2), true);
  assert.equal(isWalkable(-36, 88), true);
  assert.equal(isInsideCafe(23, 24.5), true);
  assert.equal(isWalkable(23, 24.5), true);
});

test('Mihrimah Sultan Camii courtyard and western steps provide smooth elevation', () => {
  const plazaY = supportHeightAt(10, 0);
  const midStepY = supportHeightAt(13.6, 0);
  const courtyardY = supportHeightAt(24, 0);

  assert.equal(plazaY, SIDEWALK_HEIGHT);
  assert.ok(midStepY > plazaY && midStepY < MIHRIMAH_COURTYARD.height);
  assert.equal(courtyardY, MIHRIMAH_COURTYARD.height);
  assert.equal(surfaceTypeAt(24, 0), 'stone');
});

test('expanded road network connects coastal avenue with Hakimiyet-i Milliye Caddesi and UV normalizes safely', () => {
  assert.equal(isOnExpandedRoad(coastalRoadXAt(10), 10), true);
  assert.equal(isOnExpandedRoad(40, HAKIMIYET_ROAD_Z), true);
  assert.ok(USKUDAR_LANDMARKS.some((l) => l.id === 'mihrimah'));
  assert.ok(USKUDAR_LANDMARKS.some((l) => l.id === 'kiz-kulesi'));
  assert.ok(USKUDAR_LANDMARKS.some((l) => l.id === 'marmaray'));

  const uv = worldToMinimapUv(-8.5, 6.5);
  assert.ok(uv.u > 0 && uv.u < 1);
  assert.ok(uv.v > 0 && uv.v < 1);
});
