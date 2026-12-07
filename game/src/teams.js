// The two teams: formations, stamina, the player you control, and the AI
// that runs the other nine players — chasing, marking, supporting runs and
// goalkeeping. Home (Ember Foxes) attacks right; away (Azure Waves) left.

import { BALL_RADIUS } from './ball.js';

export const HOME = {
  id: 'home',
  name: 'Ember Foxes',
  short: 'FOX',
  shirt: '#e23b2e',
  shorts: '#ffffff',
  socks: '#e23b2e',
  attackX: 1, // attacks the right-hand goal
};

export const AWAY = {
  id: 'away',
  name: 'Azure Waves',
  short: 'WAV',
  shirt: '#2b6fe0',
  shorts: '#0d2f66',
  socks: '#2b6fe0',
  attackX: -1, // attacks the left-hand goal
};

const FORMATION = [
  // role, home x (0..1 across the pitch), y (0..1 down the pitch)
  { role: 'GK', x: 0.06, y: 0.5 },
  { role: 'DF', x: 0.24, y: 0.24 },
  { role: 'DF', x: 0.24, y: 0.76 },
  { role: 'MF', x: 0.46, y: 0.5 },
  { role: 'FW', x: 0.66, y: 0.5 },
];

export class Player {
  constructor(team, index, formation, pitch) {
    this.team = team;
    this.index = index;
    this.role = formation.role;
    this.number = index + 1;
    this.homeX = formation.x;
    this.homeY = formation.y;
    this.x = 0;
    this.y = 0;
    this.vx = 0;
    this.vy = 0;
    this.facing = { x: team.attackX, y: 0 };
    this.radius = 13;
    this.stamina = 100;
    this.sprinting = false;
    this.stealCooldown = 0;
    this.kickCooldown = 0;
    this.placeAtHome(pitch);
  }

  placeAtHome(pitch) {
    const x = this.team.attackX === 1 ? this.homeX : 1 - this.homeX;
    this.x = pitch.x + x * pitch.w;
    this.y = pitch.y + this.homeY * pitch.h;
    this.vx = 0;
    this.vy = 0;
    this.facing = { x: this.team.attackX, y: 0 };
  }

  basePosition(pitch, ball) {
    // Formation spot, shifted toward the ball so the team stays compact.
    const x = this.team.attackX === 1 ? this.homeX : 1 - this.homeX;
    const shiftX = ((ball.x - (pitch.x + pitch.w / 2)) / pitch.w) * 0.22;
    const shiftY = ((ball.y - (pitch.y + pitch.h / 2)) / pitch.h) * 0.18;
    return {
      x: pitch.x + (x + shiftX) * pitch.w,
      y: pitch.y + (this.homeY + shiftY) * pitch.h,
    };
  }

  speed() {
    const fresh = 0.72 + 0.28 * (this.stamina / 100);
    const base = this.role === 'FW' ? 178 : this.role === 'MF' ? 172 : 166;
    return base * fresh * (this.sprinting ? 1.32 : 1);
  }

  moveToward(tx, ty, dt, pitch, sprint) {
    const dx = tx - this.x;
    const dy = ty - this.y;
    const dist = Math.hypot(dx, dy);
    this.sprinting = sprint && dist > 8 && this.stamina > 5;
    if (dist < 4) {
      this.vx = 0;
      this.vy = 0;
      return;
    }
    const sp = this.speed();
    this.vx = (dx / dist) * sp;
    this.vy = (dy / dist) * sp;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.facing = { x: dx / dist, y: dy / dist };
    if (this.sprinting) this.stamina = Math.max(0, this.stamina - 26 * dt);
    this.clampToPitch(pitch);
  }

  moveDirection(dir, dt, pitch, sprint) {
    this.sprinting = sprint && (dir.x !== 0 || dir.y !== 0) && this.stamina > 5;
    const sp = this.speed();
    this.vx = dir.x * sp;
    this.vy = dir.y * sp;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (dir.x !== 0 || dir.y !== 0) this.facing = { x: dir.x, y: dir.y };
    if (this.sprinting) this.stamina = Math.max(0, this.stamina - 26 * dt);
    this.clampToPitch(pitch);
  }

  clampToPitch(pitch) {
    const m = this.radius + 2;
    this.x = Math.min(pitch.x + pitch.w - m, Math.max(pitch.x + m, this.x));
    this.y = Math.min(pitch.y + pitch.h - m, Math.max(pitch.y + m, this.y));
  }

  tick(dt) {
    this.stamina = Math.min(100, this.stamina + (this.sprinting ? 0 : 13) * dt);
    this.stealCooldown = Math.max(0, this.stealCooldown - dt);
    this.kickCooldown = Math.max(0, this.kickCooldown - dt);
  }

  nearBall(ball, range) {
    return Math.hypot(ball.x - this.x, ball.y - this.y) < range;
  }
}

export function buildTeams(pitch) {
  const home = FORMATION.map((f, i) => new Player(HOME, i, f, pitch));
  const away = FORMATION.map((f, i) => new Player(AWAY, i, f, pitch));
  return { home, away };
}

export function nearestPlayer(players, x, y, excludeGoalkeeper = false) {
  let best = null;
  let bestDist = Infinity;
  for (const p of players) {
    if (excludeGoalkeeper && p.role === 'GK') continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}

// A loose ball is caught by the first player close enough to trap it.
// The pass's intended receiver can trap a firm pass; anyone else must wait
// until the ball has slowed to a roll — so a hard shot beats the keeper.
export function trapLooseBall(players, ball) {
  if (ball.owner || ball.z > 26) return null;
  for (const p of players) {
    if (!p.nearBall(ball, p.radius + BALL_RADIUS + 2)) continue;
    if (p === ball.passTarget && ball.speed() < 520) return p;
    if (ball.speed() < 200) return p;
  }
  return null;
}

// Steal: an opponent shoulder-to-shoulder with the carrier can win it,
// but only once a second per player, so tackles feel fair.
export function trySteal(defender, ball) {
  if (!ball.owner || ball.owner.team === defender.team) return false;
  if (defender.stealCooldown > 0) return false;
  if (!defender.nearBall(ball, defender.radius + BALL_RADIUS + 6)) return false;
  defender.stealCooldown = 1.0;
  ball.owner = defender;
  ball.lastTouch = defender.team;
  return true;
}

// Pick the teammate ahead of the carrier for a pass: prefer players in
// front, closer to the opponent goal, and roughly in the aim direction.
export function bestPassTarget(carrier, teammates, aim) {
  let best = null;
  let bestScore = -Infinity;
  for (const t of teammates) {
    if (t === carrier) continue;
    const dx = t.x - carrier.x;
    const dy = t.y - carrier.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 30 || dist > 620) continue;
    const dirX = dx / dist;
    const dirY = dy / dist;
    const alignment = dirX * aim.x + dirY * aim.y;
    const forward = (t.x - carrier.x) * carrier.team.attackX;
    const score = alignment * 2.2 + forward / 320 - dist / 900 + (t.role === 'FW' ? 0.25 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = t;
    }
  }
  return best;
}

export function updateAiPlayer(p, ball, match, dt, pitch) {
  const goalX = p.team.attackX === 1 ? pitch.x + pitch.w : pitch.x;
  const ownGoalX = p.team.attackX === 1 ? pitch.x : pitch.x + pitch.w;
  const cy = pitch.y + pitch.h / 2;
  const hasBall = ball.owner && ball.owner.team === p.team;
  const isCarrier = ball.owner === p;
  const teamHasBall = hasBall;

  if (p.role === 'GK') {
    // Stay on the line, shuffle with the ball, rush out for loose balls
    // rolling into the box.
    const inBox = p.team.attackX === 1
      ? ball.x < pitch.x + 190 && !ball.owner
      : ball.x > pitch.x + pitch.w - 190 && !ball.owner;
    if (inBox && ball.speed() < 300) {
      p.moveToward(ball.x, ball.y, dt, pitch, false);
    } else {
      const gx = ownGoalX + (p.team.attackX === 1 ? 14 : -14);
      const gy = cy + (ball.y - cy) * 0.32;
      p.moveToward(gx, gy, dt, pitch, false);
    }
    return;
  }

  // The pass's receiver runs to meet the ball while it is loose, so a
  // pass finds its man instead of rolling past a static teammate.
  if (!ball.owner && ball.passTarget === p) {
    p.moveToward(ball.x, ball.y, dt, pitch, true);
    return;
  }

  if (isCarrier) {
    // Dribble at the goal; shoot when close, pass when pressed.
    const distToGoal = Math.hypot(goalX - p.x, cy - p.y);
    const pressed = match.opponentsOf(p.team).some((o) => o.nearBall(ball, 46));
    if (distToGoal < 250 && p.kickCooldown <= 0) {
      p.kickCooldown = 1.4;
      match.aiShoot(p, goalX, cy + (Math.random() - 0.5) * 70);
      return;
    }
    if (pressed && p.kickCooldown <= 0 && Math.random() < 0.5) {
      p.kickCooldown = 1.2;
      match.aiPass(p);
      return;
    }
    const targetX = goalX + (p.team.attackX === 1 ? -40 : 40);
    const targetY = cy + (p.y - cy) * 0.4;
    p.moveToward(targetX, targetY, dt, pitch, distToGoal > 320);
    return;
  }

  if (teamHasBall) {
    // Support run: push up the pitch into space ahead of the ball.
    const base = p.basePosition(pitch, ball);
    const push = p.team.attackX * 90;
    p.moveToward(base.x + push, base.y, dt, pitch, false);
    return;
  }

  // Defending: the closest outfielder presses the ball, the rest hold shape.
  const chaser = nearestPlayer(match.outfieldersOf(p.team), ball.x, ball.y, true);
  if (chaser === p) {
    const target = ball.owner ? { x: ball.x, y: ball.y } : { x: ball.x, y: ball.y };
    p.moveToward(target.x, target.y, dt, pitch, true);
    if (ball.owner) trySteal(p, ball);
  } else {
    const base = p.basePosition(pitch, ball);
    p.moveToward(base.x, base.y, dt, pitch, false);
  }
}
