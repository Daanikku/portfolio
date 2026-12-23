import { describe, expect, it } from 'vitest';
import {
  FOV,
  type Frame,
  framePort,
  GAL_FOV,
  type Subject,
} from '../../src/scripts/constellation/port';
import { discAt, sunAt } from '../../src/scripts/constellation/reader';

const screen: Frame = { w: 1280, h: 720, left: 0, top: 0, middle: 640 };
const rect = { left: 160, top: 60, width: 960, height: 300 };
const galaxy: Subject = { galaxy: true, R: 45, badge: 18, rest: 170 };
const system: Subject = { galaxy: false, R: 3.7, badge: 9, rest: 36 };

/** Where the centre of what is framed shows (px), and how large `R` is. */
const seen = (shot: ReturnType<typeof framePort>, what: Subject) => ({
  x: screen.w / 2 - shot.ox,
  y: screen.h / 2 - shot.oy,
  px: (what.R * screen.h) / (2 * shot.r * Math.tan((shot.fov * Math.PI) / 360)),
});

describe('framePort', () => {
  it('puts each where its window has room for it, at that size', () => {
    for (const [what, frame] of [
      [galaxy, discAt],
      [system, sunAt],
    ] as const) {
      const at = frame(rect.width, rect.height);
      const s = seen(framePort({ rect, k: 0, ride: 1 }, what, screen, true), what);
      expect(s.x).toBeCloseTo(rect.left + rect.width * at.x);
      expect(s.y).toBeCloseTo(rect.top + rect.height * at.y);
      expect(s.px).toBeCloseTo(at.r);
    }
  });

  it('closes into the badge at the left end, through the usual lens', () => {
    const closed = { ...rect, height: 64 };
    for (const what of [galaxy, system]) {
      const shot = framePort({ rect: closed, k: 1, ride: 1 }, what, screen, true);
      const s = seen(shot, what);
      expect(s.x).toBeCloseTo(rect.left + 40);
      expect(s.y).toBeCloseTo(rect.top + 32);
      expect(s.px).toBeCloseTo(what.badge);
      expect(shot.fov).toBeCloseTo(what.galaxy ? GAL_FOV : FOV);
    }
  });

  it('starts from the middle of the screen, at the size it landed with', () => {
    const shot = framePort({ rect, k: 0, ride: 0 }, system, screen, true);
    const s = seen(shot, system);
    expect(s.x).toBeCloseTo(screen.middle);
    expect(shot.fov).toBeCloseTo(FOV);
    expect(shot.r).toBeCloseTo(system.rest);
    // what did not land on the centre has nothing to ride from
    const beside = framePort({ rect, k: 0, ride: 0 }, system, screen, false);
    expect(beside).toEqual(framePort({ rect, k: 0, ride: 1 }, system, screen, false));
  });

  it('follows the canvas, wherever the page puts it', () => {
    const at = framePort({ rect, k: 0, ride: 1 }, galaxy, screen, true);
    const lower = framePort({ rect, k: 0, ride: 1 }, galaxy, { ...screen, top: 50 }, true);
    expect(lower.oy - at.oy).toBeCloseTo(50);
    expect(lower.ox).toBeCloseTo(at.ox);
  });
});
