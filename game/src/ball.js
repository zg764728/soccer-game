// The ball: position, velocity, a little height when a shot rises, and
// the rules that decide when it is loose, dribbled, passed or in the net.
// Pitch coordinates come from the match; this file owns only the ball.

export const BALL_RADIUS = 8;

export class Ball {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.z = 0; // height above the pitch; shots rise, then fall back
    this.vz = 0;
    this.owner = null; // player currently dribbling it, or null when loose
    this.lastTouch = null; // team that last touched it
    this.passTarget = null; // teammate a pass was played to
    this.freeTimer = 0; // seconds since it left a foot
  }

  reset(x, y) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.z = 0;
    this.vz = 0;
    this.owner = null;
    this.lastTouch = null;
    this.passTarget = null;
    this.freeTimer = 0;
  }

  kick(vx, vy, vz, team) {
    this.owner = null;
    this.passTarget = null;
    this.vx = vx;
    this.vy = vy;
    this.vz = vz;
    this.lastTouch = team;
    this.freeTimer = 0;
  }

  // A pass travels toward a teammate and arrives catchable: it is aimed a
  // step ahead of the receiver's run, and the receiver can trap a firm
  // pass that anyone else would have to let slow down first.
  passTo(from, target) {
    const dx = target.x - from.x;
    const dy = target.y - from.y;
    const dist = Math.hypot(dx, dy) || 1;
    const speed = Math.min(560, 300 + dist * 0.55);
    const flight = dist / speed;
    const tx = target.x + (target.vx || 0) * flight * 0.85;
    const ty = target.y + (target.vy || 0) * flight * 0.85;
    const ax = tx - from.x;
    const ay = ty - from.y;
    const alen = Math.hypot(ax, ay) || 1;
    this.kick((ax / alen) * speed, (ay / alen) * speed, 0, from.team);
    this.passTarget = target;
  }

  shootAt(from, goalX, goalY, power = 1) {
    const dx = goalX - from.x;
    const dy = goalY - from.y;
    const dist = Math.hypot(dx, dy) || 1;
    const speed = 540 * power;
    // Aim a little inside the post so shots stay on target.
    const aimY = goalY + (dy >= 0 ? -6 : 6) * (Math.abs(dy) > 40 ? 1 : 0);
    const ax = goalX - from.x;
    const ay = aimY - from.y;
    const alen = Math.hypot(ax, ay) || 1;
    void dist;
    this.kick((ax / alen) * speed, (ay / alen) * speed, 170 * power, from.team);
  }

  update(dt, pitch) {
    if (this.owner) {
      // Dribbled: tucked just ahead of the carrier's run.
      const o = this.owner;
      const ox = o.facing.x || 1;
      const oy = o.facing.y || 0;
      this.x = o.x + ox * (o.radius + BALL_RADIUS - 2);
      this.y = o.y + oy * (o.radius + BALL_RADIUS - 2);
      this.z = 0;
      this.vx = 0;
      this.vy = 0;
      return;
    }
    this.freeTimer += dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.z += this.vz * dt;
    if (this.z > 0) this.vz -= 520 * dt;
    if (this.z <= 0) {
      this.z = 0;
      if (this.vz < 0) this.vz = 0;
    }
    // Rolling friction on the grass, plus a little extra drag in the air.
    const drag = this.z > 0 ? 0.35 : 1.35;
    const damp = Math.exp(-drag * dt);
    this.vx *= damp;
    this.vy *= damp;
    if (Math.hypot(this.vx, this.vy) < 6) {
      this.vx = 0;
      this.vy = 0;
    }
    // Bounce off the touchlines and the goal-line outside the mouths.
    const goalHalf = 70;
    const cy = pitch.y + pitch.h / 2;
    if (this.y < pitch.y + BALL_RADIUS) { this.y = pitch.y + BALL_RADIUS; this.vy = Math.abs(this.vy) * 0.55; }
    if (this.y > pitch.y + pitch.h - BALL_RADIUS) { this.y = pitch.y + pitch.h - BALL_RADIUS; this.vy = -Math.abs(this.vy) * 0.55; }
    const inMouth = Math.abs(this.y - cy) < goalHalf - 4;
    if (!inMouth) {
      if (this.x < pitch.x + BALL_RADIUS) { this.x = pitch.x + BALL_RADIUS; this.vx = Math.abs(this.vx) * 0.55; }
      if (this.x > pitch.x + pitch.w - BALL_RADIUS) { this.x = pitch.x + pitch.w - BALL_RADIUS; this.vx = -Math.abs(this.vx) * 0.55; }
    }
  }

  speed() {
    return Math.hypot(this.vx, this.vy);
  }
}
