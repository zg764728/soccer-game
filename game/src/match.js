// The match: phases (title, play, goal, fulltime), the clock, the score,
// kickoffs after goals, and the helpers the AI calls to pass and shoot.
// A 90-second match is shown as a 90-minute game: one second is a minute.

import { Ball } from './ball.js';
import { AWAY, HOME, buildTeams, bestPassTarget, nearestPlayer, trapLooseBall, trySteal, updateAiPlayer } from './teams.js';

export const MATCH_SECONDS = 90;
export const PITCH = { x: 70, y: 110, w: 1140, h: 650 };
export const GOAL_HALF = 70; // half the height of a goal mouth, in pixels
export const GOAL_DEPTH = 26;

export function formatClock(elapsed) {
  const minutes = Math.floor(elapsed);
  const seconds = Math.floor((elapsed - minutes) * 60);
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export class Match {
  constructor() {
    this.phase = 'title'; // title | play | goal | fulltime
    this.elapsed = 0;
    this.scoreHome = 0;
    this.scoreAway = 0;
    this.goalBanner = null; // { text, team, timer }
    this.goalScorer = null;
    this.teams = buildTeams(PITCH);
    this.ball = new Ball(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2);
    this.controlled = this.teams.home[3]; // the home midfielder starts on the ball
    this.kickoffTeam = HOME;
    this.paused = false;
    this.events = []; // short log shown on the full-time screen
    this.resetPositions(HOME);
  }

  resetPositions(kickoffTeam) {
    this.kickoffTeam = kickoffTeam;
    for (const p of [...this.teams.home, ...this.teams.away]) p.placeAtHome(PITCH);
    const kickers = kickoffTeam === HOME ? this.teams.home : this.teams.away;
    const kicker = kickers[4]; // the forward takes the kickoff
    kicker.x = PITCH.x + PITCH.w / 2 - kickoffTeam.attackX * 26;
    kicker.y = PITCH.y + PITCH.h / 2;
    this.ball.reset(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2);
    this.ball.owner = kicker;
    this.ball.lastTouch = kickoffTeam;
    this.controlled = kickoffTeam === HOME ? kicker : this.teams.home[3];
    this.goalBanner = null;
  }

  startMatch() {
    this.phase = 'play';
    this.elapsed = 0;
    this.scoreHome = 0;
    this.scoreAway = 0;
    this.events = [];
    this.resetPositions(HOME);
  }

  restart() {
    this.startMatch();
  }

  opponentsOf(team) {
    return team === HOME ? this.teams.away : this.teams.home;
  }

  outfieldersOf(team) {
    return (team === HOME ? this.teams.home : this.teams.away).filter((p) => p.role !== 'GK');
  }

  teammatesOf(player) {
    return player.team === HOME ? this.teams.home : this.teams.away;
  }

  goalXFor(team) {
    return team.attackX === 1 ? PITCH.x + PITCH.w : PITCH.x;
  }

  aiPass(player) {
    const mates = this.teammatesOf(player);
    const aim = { x: player.team.attackX, y: (Math.random() - 0.5) * 0.6 };
    const target = bestPassTarget(player, mates, aim);
    if (target) this.ball.passTo(player, target);
  }

  aiShoot(player, goalX, goalY) {
    this.ball.shootAt(player, goalX, goalY, 0.9 + Math.random() * 0.15);
  }

  playerPass(player, aimPoint) {
    const mates = this.teammatesOf(player);
    let target = null;
    if (aimPoint) {
      // Mouse pass: the teammate nearest the clicked spot, in that direction.
      let best = Infinity;
      for (const t of mates) {
        if (t === player) continue;
        const d = Math.hypot(t.x - aimPoint.x, t.y - aimPoint.y);
        const dx = t.x - player.x;
        const dy = t.y - player.y;
        const dist = Math.hypot(dx, dy) || 1;
        const align = ((dx / dist) * (aimPoint.x - player.x) + (dy / dist) * (aimPoint.y - player.y)) / (Math.hypot(aimPoint.x - player.x, aimPoint.y - player.y) || 1);
        if (align > 0.1 && d < best) {
          best = d;
          target = t;
        }
      }
    }
    if (!target) {
      const aim = player.facing.x !== 0 || player.facing.y !== 0
        ? player.facing
        : { x: player.team.attackX, y: 0 };
      target = bestPassTarget(player, mates, aim);
    }
    if (target) this.ball.passTo(player, target);
  }

  playerShoot(player) {
    const goalX = this.goalXFor(player.team);
    const cy = PITCH.y + PITCH.h / 2;
    const spread = (Math.random() - 0.5) * 84;
    this.ball.shootAt(player, goalX, cy + spread, 1);
  }

  checkGoal() {
    if (this.ball.owner) return;
    const cy = PITCH.y + PITCH.h / 2;
    const inMouth = Math.abs(this.ball.y - cy) < GOAL_HALF - 4;
    if (!inMouth) return;
    if (this.ball.x <= PITCH.x - 2) {
      this.onGoal(AWAY); // into the left goal: away scores
    } else if (this.ball.x >= PITCH.x + PITCH.w + 2) {
      this.onGoal(HOME); // into the right goal: home scores
    }
  }

  onGoal(team) {
    if (team === HOME) this.scoreHome++;
    else this.scoreAway++;
    this.phase = 'goal';
    this.goalScorer = team;
    this.goalBanner = { text: 'GOAL!', team, timer: 2.6 };
    this.events.push(`${formatClock(this.elapsed)} — ${team.name} score (${this.scoreHome}–${this.scoreAway})`);
    this.ball.reset(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2);
  }

  endGoalCelebration() {
    this.goalBanner = null;
    // The team that conceded kicks off.
    this.resetPositions(this.goalScorer === HOME ? AWAY : HOME);
    this.phase = 'play';
  }

  onFullTime() {
    this.phase = 'fulltime';
    this.events.push(`Full time — ${HOME.name} ${this.scoreHome}–${this.scoreAway} ${AWAY.name}`);
  }

  resultLine() {
    if (this.scoreHome > this.scoreAway) return `${HOME.name} win the Harbor Lights Cup!`;
    if (this.scoreAway > this.scoreHome) return `${AWAY.name} win the Harbor Lights Cup!`;
    return 'Honours even — a draw at Harbor Lights!';
  }

  update(dt, input, sounds) {
    if (this.paused) return;
    if (this.phase === 'goal') {
      this.goalBanner.timer -= dt;
      this.updateCrowdOnly(dt);
      if (this.goalBanner.timer <= 0) this.endGoalCelebration();
      return;
    }
    if (this.phase !== 'play') return;

    this.elapsed += dt;
    if (this.elapsed >= MATCH_SECONDS) {
      this.elapsed = MATCH_SECONDS;
      this.onFullTime();
      sounds.whistle(3);
      return;
    }

    // Auto-switch control to the home outfielder nearest the ball.
    if (!this.ball.owner || this.ball.owner.team !== HOME) {
      const near = nearestPlayer(this.outfieldersOf(HOME), this.ball.x, this.ball.y, true);
      if (near && near !== this.controlled) this.controlled = near;
    }

    // The controlled player runs on the keys; the other nine are AI.
    const dir = input.moveVector();
    const sprint = input.isDown('ShiftLeft') || input.isDown('ShiftRight');
    const ctrl = this.controlled;
    if (this.ball.owner === ctrl) {
      ctrl.moveDirection(dir, dt, PITCH, sprint);
    } else {
      ctrl.moveDirection(dir, dt, PITCH, sprint);
      if (this.ball.owner && this.ball.owner.team === AWAY) trySteal(ctrl, this.ball);
    }
    if (this.ball.owner === ctrl) {
      if (input.wasPressed('Space')) {
        this.playerPass(ctrl, null);
        sounds.pass();
      }
      if (input.wasPressed('KeyK') || input.wasPressed('Enter')) {
        this.playerShoot(ctrl);
        sounds.kick();
      }
    }
    const click = input.consumeClick();
    if (click && this.ball.owner === ctrl) {
      this.playerPass(ctrl, click);
      sounds.pass();
    }

    for (const p of [...this.teams.home, ...this.teams.away]) {
      if (p === ctrl) {
        p.tick(dt);
        continue;
      }
      updateAiPlayer(p, this.ball, this, dt, PITCH);
      p.tick(dt);
    }

    this.ball.update(dt, PITCH);

    // Trap a loose ball that rolls into a player's feet.
    if (!this.ball.owner) {
      const trapper = trapLooseBall([...this.teams.home, ...this.teams.away], this.ball);
      if (trapper) {
        this.ball.owner = trapper;
        this.ball.passTarget = null;
        this.ball.lastTouch = trapper.team;
        if (trapper.team === HOME && trapper.role !== 'GK') this.controlled = trapper;
      }
    }

    this.checkGoal();
  }

  updateCrowdOnly(dt) {
    void dt;
  }
}
