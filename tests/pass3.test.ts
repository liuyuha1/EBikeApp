import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { createElement, type ComponentType } from 'react';
import { JsxEmit, ModuleKind, ScriptTarget, transpileModule } from 'typescript';
import {
  CONSUMER_RIDE_CHANNELS, EbikeApiClient, gearLevelForMode, modeForGearLevel, resolveGearCount, resolveLiveSpeed,
  SIGNAL_CATALOG, validChannels,
} from '../src/protocol/ebikeProtocol';
import { currentFaults, factoryLimits } from '../src/protocol/engineering';
import { controllerChanges } from '../src/store/controllerSync';
import { DemoConsole } from '../src/store/demoConsole';
import * as tokens from '../src/theme/tokens';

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

test('Gear count prefers controller configuration, then limits, observed level and connection defaults', () => {
  const three = { snap: { gears: 3 } };
  const five = { snap: { gears: 5 } };
  assert.equal(resolveGearCount({ gear_count: 3, gear: 5 }, five), 3);
  assert.equal(resolveGearCount({ gear_count: 5 }, three), 5);
  assert.equal(resolveGearCount({ gear_count: null, gear: 4 }, three), 3);
  assert.equal(resolveGearCount({ gear_count: 4, gear: 1 }, five), 5);
  assert.equal(resolveGearCount({ gear: 4 }, { snap: { gears: 0 } }), 5);
  assert.equal(resolveGearCount({ gear: 5 }, { snap: null }), 5);
  assert.equal(resolveGearCount({ gear: 3 }), 3);
  assert.equal(resolveGearCount(), 3);
  assert.equal(resolveGearCount(null, null, false), 5);
  assert.equal(resolveGearCount({ gear_count: 3 }, null, false), 3);
});

test('Demo starts at five gears and keeps its reported count and level aligned with saved limits', async () => {
  const demo = new DemoConsole();
  const initial = demo.data.limits.snap!;
  assert.equal(resolveGearCount(demo.data.ctrl, demo.data.limits, false), 5);
  assert.equal(initial.gears, 5);
  await demo.ctrlGear(5);
  await demo.limitsSave(factoryLimits);
  assert.equal(demo.data.ctrl.gear_count, 3);
  assert.equal(demo.data.ctrl.gear, 3);
  await assert.rejects(demo.ctrlGear(4), RangeError);
  await demo.limitsSave(initial);
  assert.equal(demo.data.ctrl.gear_count, 5);
  assert.equal((await demo.ctrlGear(4)).ctrl.gear, 4);
});

test('Controller reports use absolute levels, requests respect configured gears', () => {
  const modes = ['OFF', 'ECO', 'NORM', 'SPORT', 'TURBO', 'SMART'] as const;
  for (const count of [3, 5] as const) {
    assert.deepEqual(modes.map(mode => gearLevelForMode(mode, count)),
      count === 3 ? [0, 1, 2, 3, 3, 3] : [0, 1, 2, 3, 4, 5]);
    modes.forEach((mode, level) => assert.equal(modeForGearLevel(level, count), mode));
    for (const invalid of [null, undefined, -1, 1.2, NaN, Infinity]) assert.equal(modeForGearLevel(invalid, count), null);
    for (const high of [6, 255]) assert.equal(modeForGearLevel(high, count), 'SMART');
  }
});

test('The first WS ctrl after app confirmation immediately updates both controls, including equal timestamps', () => {
  const prefs = { assistMode: 'ECO', headlightOn: true } as const;
  const confirmed = { gearBusy: false, pendingGear: null, lightBusy: false, lastAppGearCtrlAt: 10, lastAppLightCtrlAt: 10 };
  const frame = { gear: 0, light: false, updated_at: 10.001 };
  const change = { assistMode: 'OFF', headlightOn: false } as const;
  assert.deepEqual(controllerChanges(prefs, frame, 3, confirmed), change);
  assert.deepEqual(controllerChanges(prefs, { ...frame, updated_at: 10 }, 3, confirmed), change);
  assert.equal(controllerChanges(prefs, { ...frame, updated_at: 9.999 }, 3, confirmed), null);
  assert.equal(controllerChanges(change, frame, 3, confirmed), null);
});

test('In-flight, queued and stale control updates block only the affected field', () => {
  const prefs = { assistMode: 'SPORT', headlightOn: false } as const;
  const idle = { gearBusy: false, pendingGear: null, lightBusy: false, lastAppGearCtrlAt: 0, lastAppLightCtrlAt: 0 };
  const frame = { gear: 1, light: true, updated_at: 12 };
  for (const guard of [{ gearBusy: true }, { pendingGear: 'SPORT' as const }, { lastAppGearCtrlAt: 13 }]) {
    assert.deepEqual(controllerChanges(prefs, frame, 3, { ...idle, ...guard }), { headlightOn: true });
  }
  for (const guard of [{ lightBusy: true }, { lastAppLightCtrlAt: 13 }]) {
    assert.deepEqual(controllerChanges(prefs, frame, 3, { ...idle, ...guard }), { assistMode: 'ECO' });
  }
  const unknown = { ...frame, gear: null, light: null };
  assert.deepEqual(controllerChanges({ ...prefs, assistMode: 'SMART' }, unknown, 3, idle), { assistMode: 'SPORT' });
  assert.equal(controllerChanges({ ...prefs, assistMode: 'TURBO' }, unknown, 5, idle), null);
});

test('Home renders one vehicle heading, mode subtitle and a text-free connection button in both themes', () => {
  // The Node suite runs without Metro. Render the actual screen with React Native Web
  // and stand-ins for native animation, vector artwork and navigation.
  const { renderToStaticMarkup } = require('react-dom/server');
  const { View, Text, Pressable, StyleSheet } = require('react-native-web');
  const prefs = { vehicleName: '松林号', assistMode: 'ECO', rideHistory: [], unit: 'km', totalOdoKm: 0 };
  const bike = { prefs, telemetry: { range: 40 }, connected: false, dark: false, theme: tokens.lightTheme };
  const empty = () => null;
  const modules: Record<string, unknown> = {
    'react-native': { View, StyleSheet, ScrollView: View, useWindowDimensions: () => ({ width: 390, height: 844 }) },
    'react-native-reanimated': { __esModule: true, default: { View, Image: empty }, useSharedValue: empty, useAnimatedStyle: empty },
    'react-native-safe-area-context': { useSafeAreaInsets: () => ({ top: 47, bottom: 34 }) },
    'expo-router': { useFocusEffect: empty },
    'expo-linear-gradient': { LinearGradient: empty },
    'react-native-svg': { __esModule: true, default: empty },
    '../assets/motinova': {},
    '../components/HeadlightButton': { HeadlightButton: empty },
    '../components/Icons': { ChevronRightIcon: empty, MotinovaWordmark: empty, BatteryIcon: empty,
      BoltIcon: empty, SignalBars: empty, PlayIcon: empty },
    '../components/TabBar': { tabBarHeight: () => 108 },
    '../components/Typography': { Text },
    '../components/UI': { Page: View, Card: View, Primary: empty, SpringPressable: Pressable, ui: {} },
    '../store/EbikeContext': { useEbike: () => bike, useBikeSettings: () => bike },
    '../store/ride': { distanceIn: (value: number) => value },
    '../theme/tokens': tokens,
  };
  const { outputText } = transpileModule(readFileSync('src/screens/HomeScreen.tsx', 'utf8'), {
    compilerOptions: { jsx: JsxEmit.ReactJSX, module: ModuleKind.CommonJS, target: ScriptTarget.ES2022 },
  });
  const screen = {} as { default: ComponentType };
  runInNewContext(outputText, { exports: screen, require: (id: string) => modules[id] ?? require(id) });
  for (const dark of [false, true]) {
    bike.dark = dark;
    bike.theme = dark ? tokens.darkTheme : tokens.lightTheme;
    for (const connected of [false, true]) {
      bike.connected = connected;
      const html: string = renderToStaticMarkup(createElement(screen.default));
      const visible = html.replace(/<[^>]+>/g, '');
      assert.match(html, /<h1[^>]*>松林号<\/h1>/);
      assert.match(visible, /^松林号节能模式 · L1/);
      assert.equal(visible.split(prefs.vehicleName).length, 2);
      assert.doesNotMatch(visible, /首页|未连接|已连接|体验模式/);
      const label = connected ? '已连接，管理连接' : '未连接，前往连接';
      const color = connected ? (dark ? '48,209,88' : '52,199,89') : (dark ? '255,69,58' : '255,59,48');
      assert.ok(html.includes('aria-label="' + label + '"'));
      assert.ok(html.includes('background-color:rgba(' + color + ',1.00)'));
    }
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
