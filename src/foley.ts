import pickup from './assets/audio/pickup.wav';
import move from './assets/audio/move.wav';
import nextDay from './assets/audio/nextDay.wav';
import inspect from './assets/audio/inspect.wav';
import confirm from './assets/audio/confirm.wav';
import knock from './assets/audio/knock.wav';

const effects = { pickup, move, nextDay, inspect, confirm, knock };

export function getFoleyAsset(id: string): string | undefined {
  return Object.prototype.hasOwnProperty.call(effects, id) ? effects[id as keyof typeof effects] : undefined;
}

/** Only compare authored introductions, never the device's calendar or a camera cut. */
export function introSound(previous: string | undefined, next: string) {
  if (!previous || previous === next) return;
  const [before, oldPlace] = previous.split('\n');
  const [after, place] = next.split('\n');
  if (before !== after && /다음\s*날|이튿날|\bnext day\b/i.test(after)) return 'nextDay';
  if (place && oldPlace && place !== oldPlace) return 'move';
}
