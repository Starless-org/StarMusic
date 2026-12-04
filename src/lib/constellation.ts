/**
 * Where each star of the Friends sky goes (`DESIGN.md`, "The Friends sky").
 * Positions are percentages of the sky.
 */

export type Spot = { x: number; y: number };

/** You. Everything else is placed around this point. */
export const CENTRE: Spot = { x: 50, y: 47 };

/** A seeded generator: the same seat always rolls the same numbers. */
export function seeded(seed: number): () => number {
  let a = seed * 9973 + 7;
  return () => {
    a = (a * 48271) % 2147483647;
    return a / 2147483647;
  };
}

/**
 * The scattered places, for seats `0..total`.
 *
 * **A seat's place depends only on the seats before it**, never on how many
 * friends there are: a new friend must not move anybody. That is why the gap
 * tightens by seat number and not by the size of the crowd.
 */
export function scatter(total: number): Spot[] {
  const taken: Spot[] = [];
  for (let seat = 0; seat < total; seat++) {
    const random = seeded(seat + 3);
    const gap = seat < 20 ? 24 : 12;
    let spot = CENTRE;
    for (let attempt = 0; attempt < 400; attempt++) {
      const angle = random() * Math.PI * 2;
      const far = 0.68 + random() * 0.36;
      spot = {
        x: CENTRE.x + Math.cos(angle) * far * 46,
        y: CENTRE.y + Math.sin(angle) * far * 39,
      };
      const min = gap * (1 - attempt / 450);
      // The sky is wider than tall, so a step sideways counts for more.
      if (taken.every((o) => Math.hypot((o.x - spot.x) * 2.2, o.y - spot.y) > min)) break;
    }
    taken.push(spot);
  }
  return taken;
}

/** The pinned live close to you, in the order that draws the figure. */
export function near(index: number, count: number): Spot {
  const angle = -Math.PI / 2 + 0.7 + (index / Math.max(count, 3)) * Math.PI * 2;
  const wobble = index % 2 ? 1.12 : 0.9;
  return {
    x: CENTRE.x + Math.cos(angle) * 17 * wobble,
    y: CENTRE.y + Math.sin(angle) * 23 * wobble,
  };
}

/** The dotted figure: you, the pinned, and back to you once it can close. */
export function figure(pinned: Spot[]): [Spot, Spot][] {
  const path = [CENTRE, ...pinned];
  if (pinned.length > 1) path.push(CENTRE);
  return path.slice(1).map((to, i) => [path[i] as Spot, to]);
}

/** Past this many friends, only pinned and listening stars carry a name. */
export const CROWD = 16;
