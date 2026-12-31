import { gearLevelForMode, modeForGearLevel, type Tasks } from '../protocol/ebikeProtocol';
import type { AssistMode } from '../theme/tokens';

type Controls = { assistMode: AssistMode; headlightOn: boolean };
type Commands = {
  gearBusy: boolean;
  pendingGear: AssistMode | null;
  lastAppGearCtrlAt: number;
  lightBusy: boolean;
  lastAppLightCtrlAt: number;
};

// Each command protects only its own field. Compare bridge timestamps, never the phone clock.
export function controllerChanges(
  prefs: Controls,
  ctrl: Pick<Tasks['ctrl'], 'gear' | 'light' | 'updated_at'> | undefined,
  count: 3 | 5,
  commands: Commands,
): Partial<Controls> | null {
  const at = ctrl?.updated_at ?? 0;
  let changes: Partial<Controls> | null = null;
  if (!commands.gearBusy && !commands.pendingGear && at >= commands.lastAppGearCtrlAt) {
    const level = ctrl?.gear ?? gearLevelForMode(prefs.assistMode, count);
    const mode = modeForGearLevel(level, count);
    if (mode && mode !== prefs.assistMode) changes = { assistMode: mode };
  }
  if (!commands.lightBusy && at >= commands.lastAppLightCtrlAt &&
      ctrl?.light != null && ctrl.light !== prefs.headlightOn) {
    changes = { ...changes, headlightOn: ctrl.light };
  }
  return changes;
}
