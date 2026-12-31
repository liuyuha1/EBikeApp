import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CONSUMER_RIDE_CHANNELS, EbikeApiClient, gearLevelForMode, modeForGearLevel, resolveLiveSpeed,
  SIGNAL_CATALOG, validChannels,
} from '../src/protocol/ebikeProtocol';
import { currentFaults } from '../src/protocol/engineering';
import { DemoConsole } from '../src/store/demoConsole';

test('Controller requests match bridge methods and query strings', async t => {
  const calls: string[] = [];
  const ctrl = new DemoConsole().data.ctrl;
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    calls.push(init.method + ' ' + url);
    return Response.json(init.method === 'GET' ? ctrl : { ok: true, error: null, ctrl });
  });
  const api = new EbikeApiClient('http://bike/');
  assert.deepEqual(await api.ctrlStatus(), ctrl);
  assert.deepEqual((await api.ctrlStat()).ctrl, ctrl);
  const levels = [0, 1, 2, 3, 4, 5];
  for (const level of levels) await api.ctrlGear(level);
  await api.ctrlLight(true);
  await api.ctrlLight(false);
  assert.deepEqual(calls, [
    'GET http://bike/api/ctrl/status', 'POST http://bike/api/ctrl/stat',
    ...levels.map(level => 'POST http://bike/api/ctrl/gear?level=' + level),
    'POST http://bike/api/ctrl/light?on=1', 'POST http://bike/api/ctrl/light?on=0',
  ]);
});

test('Display conflicts preserve the actual gear, unrelated busy responses still reject', async t => {
  const ctrl = { ...new DemoConsole().data.ctrl, owned_by_display: true, gear: 0 };
  t.mock.method(globalThis, 'fetch', async () => Response.json({ ok: false, ctrl }, { status: 409 }));
  const api = new EbikeApiClient('http://bike');
  const reply = await api.ctrlGear(4);
  assert.equal(reply.ok, false);
  assert.equal(reply.ctrl.owned_by_display, true);
  assert.equal(reply.ctrl.gear, 0);
  ctrl.owned_by_display = false;
  await assert.rejects(api.ctrlGear(2), /409/);
});

test('Demo state round-trips gear and light independently', async () => {
  const demo = new DemoConsole();
  for (const gear of [0, 5, 2]) {
    const result = await demo.ctrlGear(gear);
    assert.equal(result.ok, true);
    assert.equal(result.ctrl.gear, gear);
    for (const on of [true, false]) {
      assert.equal((await demo.ctrlLight(on)).ctrl.light, on);
      assert.equal((await demo.ctrlStat()).ctrl.gear, gear);
      assert.equal((await demo.ctrlStatus()).light, on);
    }
  }
  await assert.rejects(demo.ctrlGear(6), RangeError);
  assert.equal((await demo.ctrlStatus()).gear, 2);
});

test('Controller reports use absolute levels, requests respect configured gears', () => {
  const modes = ['OFF', 'ECO', 'NORM', 'SPORT', 'TURBO', 'SMART'] as const;
  for (const count of [3, 5] as const) {
    assert.deepEqual(modes.map(mode => gearLevelForMode(mode, count)),
      count === 3 ? [0, 1, 2, 3, 3, 3] : [0, 1, 2, 3, 4, 5]);
    modes.forEach((mode, level) => assert.equal(modeForGearLevel(level, count), mode));
    for (const invalid of [null, undefined, -1, 1.2, NaN, 6]) assert.equal(modeForGearLevel(invalid, count), null);
  }
});

test('Speed prioritizes finite wheel, stat and calculated RPM including standstill', () => {
  const ctrl = { kmh: 19 };
  for (const wheel_kmh of [23.5, 0, -1]) {
    assert.deepEqual(resolveLiveSpeed({ wheel_kmh, rpm: 100 }, ctrl),
      { speed: Math.max(0, wheel_kmh), hasSpeed: true, source: 'wheel' });
  }
  assert.deepEqual(resolveLiveSpeed({ wheel_kmh: NaN, rpm: 100 }, ctrl), { speed: 19, hasSpeed: true, source: 'stat' });
  assert.deepEqual(resolveLiveSpeed(undefined, { kmh: -3 }), { speed: 0, hasSpeed: true, source: 'stat' });
  assert.deepEqual(resolveLiveSpeed({ rpm: -1000 }, { kmh: Infinity }),
    { speed: 1000 / 5 * 2198 * 60 / 1_000_000, hasSpeed: true, source: 'rpm' });
  assert.equal(resolveLiveSpeed({ rpm: 200 }, null, 2000, 0).speed, 24);
  assert.equal(resolveLiveSpeed({ rpm: 200 }, null, 2000, 2.5).speed, 9.6);
  const missing = { speed: 0, hasSpeed: false, source: 'none' };
  assert.deepEqual(resolveLiveSpeed({ wheel_kmh: null, rpm: NaN }, { kmh: null }), missing);
  assert.deepEqual(resolveLiveSpeed(), missing);
});

test('Ride stream requests all eight expected signals in order', () => {
  assert.equal(validChannels(CONSUMER_RIDE_CHANNELS), true);
  assert.deepEqual(CONSUMER_RIDE_CHANNELS, [16, 22, 6, 23, 4, 19, 7, 21]);
  assert.deepEqual(CONSUMER_RIDE_CHANNELS.slice(0, 4).map(i => SIGNAL_CATALOG[i].key),
    ['wheel_kmh', 'cadence', 'vbus', 'temp_c']);
});

test('Nonzero controller fault masks affect health status', () => {
  const ctrl = new DemoConsole().data.ctrl;
  assert.equal(currentFaults({ ctrl }).length, 0);
  assert.equal(currentFaults({ ctrl: { ...ctrl, fault_hex: '0x000A' } }).length, 1);
});
