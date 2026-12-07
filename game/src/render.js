// All drawing: the striped pitch and its markings, both goals with nets,
// the crowd in the stands, the two teams and the ball with its shadow,
// and the HUD — scoreboard, clock, stamina and the title, goal and
// full-time overlays. One canvas, no images, no fonts from the network.

import { AWAY, HOME } from './teams.js';
import { GOAL_DEPTH, GOAL_HALF, MATCH_SECONDS, PITCH, formatClock } from './match.js';
import { BALL_RADIUS } from './ball.js';

const W = 1280;
const H = 800;
const CY = PITCH.y + PITCH.h / 2;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.crowd = this.buildCrowd();
    this.time = 0;
  }

  buildCrowd() {
    // Fixed crowd dots so the stands look the same every run.
    const dots = [];
    let seed = 1234567;
    const rnd = () => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed / 0x7fffffff;
    };
    const palette = ['#f4d35e', '#ee964b', '#f95738', '#ffffff', '#8ecae6', '#ff8fa3', '#b5e48c', '#c77dff'];
    for (let row = 0; row < 2; row++) {
      for (let i = 0; i < 220; i++) {
        dots.push({
          x: 40 + rnd() * (W - 80),
          y: row === 0 ? 84 + rnd() * 18 : 772 + rnd() * 18,
          r: 2.4 + rnd() * 2.2,
          color: palette[Math.floor(rnd() * palette.length)],
          phase: rnd() * Math.PI * 2,
        });
      }
    }
    return dots;
  }

  draw(match, now) {
    this.time = now;
    const ctx = this.ctx;
    ctx.clearRect(0, 0, W, H);
    this.drawStands(ctx, match);
    this.drawPitch(ctx);
    this.drawGoals(ctx);
    this.drawPlayers(ctx, match);
    this.drawBall(ctx, match);
    this.drawHud(ctx, match);
    if (match.phase === 'title') this.drawTitle(ctx, match);
    if (match.phase === 'goal' && match.goalBanner) this.drawGoalBanner(ctx, match);
    if (match.phase === 'fulltime') this.drawFullTime(ctx, match);
    if (match.paused) this.drawPaused(ctx);
  }

  drawStands(ctx, match) {
    ctx.fillStyle = '#123524';
    ctx.fillRect(0, 0, W, H);
    const cheering = match.phase === 'goal';
    for (const d of this.crowd) {
      const bounce = cheering ? Math.abs(Math.sin(this.time * 9 + d.phase)) * 7 : Math.sin(this.time * 1.4 + d.phase) * 0.8;
      ctx.fillStyle = d.color;
      ctx.beginPath();
      ctx.arc(d.x, d.y - bounce, d.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawPitch(ctx) {
    // Mow stripes, then the white markings.
    const stripes = 12;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2b8a3e';
      ctx.fillRect(PITCH.x + (i * PITCH.w) / stripes, PITCH.y, PITCH.w / stripes + 1, PITCH.h);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(PITCH.x + PITCH.w / 2, PITCH.y);
    ctx.lineTo(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.w / 2, CY, 78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.w / 2, CY, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes, six-yard boxes, penalty spots and arcs.
    for (const side of [0, 1]) {
      const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
      const dir = side === 0 ? 1 : -1;
      ctx.strokeRect(Math.min(x0, x0 + dir * 150), CY - 170, 150, 340);
      ctx.strokeRect(Math.min(x0, x0 + dir * 62), CY - 96, 62, 192);
      ctx.beginPath();
      ctx.arc(x0 + dir * 108, CY, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x0 + dir * 108, CY, 62, side === 0 ? -0.93 : Math.PI - 0.93, side === 0 ? 0.93 : Math.PI + 0.93);
      ctx.stroke();
    }
    // Corner arcs.
    for (const [cx, cy, a0] of [
      [PITCH.x, PITCH.y, 0], [PITCH.x + PITCH.w, PITCH.y, Math.PI / 2],
      [PITCH.x + PITCH.w, PITCH.y + PITCH.h, Math.PI], [PITCH.x, PITCH.y + PITCH.h, -Math.PI / 2],
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 14, a0, a0 + Math.PI / 2);
      ctx.stroke();
    }
  }

  drawGoals(ctx) {
    for (const side of [0, 1]) {
      const isLeft = side === 0;
      const x = isLeft ? PITCH.x - GOAL_DEPTH : PITCH.x + PITCH.w;
      // Net: pale mesh behind the mouth.
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(x, CY - GOAL_HALF, GOAL_DEPTH, GOAL_HALF * 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 1;
      for (let i = 0; i <= 4; i++) {
        const ny = CY - GOAL_HALF + (i * GOAL_HALF * 2) / 4;
        ctx.beginPath(); ctx.moveTo(x, ny); ctx.lineTo(x + GOAL_DEPTH, ny); ctx.stroke();
      }
      for (let i = 0; i <= 2; i++) {
        const nx = x + (i * GOAL_DEPTH) / 2;
        ctx.beginPath(); ctx.moveTo(nx, CY - GOAL_HALF); ctx.lineTo(nx, CY + GOAL_HALF); ctx.stroke();
      }
      // Posts and crossbar.
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x + (isLeft ? GOAL_DEPTH : 0), CY - GOAL_HALF);
      ctx.lineTo(x + (isLeft ? GOAL_DEPTH : 0), CY + GOAL_HALF);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x, CY - GOAL_HALF);
      ctx.lineTo(x + GOAL_DEPTH, CY - GOAL_HALF);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x, CY + GOAL_HALF);
      ctx.lineTo(x + GOAL_DEPTH, CY + GOAL_HALF);
      ctx.stroke();
    }
  }

  drawPlayers(ctx, match) {
    const players = [...match.teams.away, ...match.teams.home];
    for (const p of players) this.drawPlayer(ctx, p, match);
  }

  drawPlayer(ctx, p, match) {
    const controlled = match.controlled === p && match.phase === 'play';
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + p.radius - 2, p.radius * 0.95, p.radius * 0.38, 0, 0, Math.PI * 2);
    ctx.fill();
    if (controlled) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius + 6, 0, Math.PI * 2);
      ctx.stroke();
      // Little arrow above the player you control.
      const bob = Math.sin(this.time * 5) * 3;
      ctx.fillStyle = '#ffd43b';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - p.radius - 16 + bob);
      ctx.lineTo(p.x - 7, p.y - p.radius - 26 + bob);
      ctx.lineTo(p.x + 7, p.y - p.radius - 26 + bob);
      ctx.closePath();
      ctx.fill();
    }
    // Shirt, shorts, number.
    ctx.fillStyle = p.team.shirt;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = p.team.shorts;
    ctx.beginPath();
    ctx.arc(p.x, p.y + p.radius * 0.62, p.radius * 0.55, 0, Math.PI);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.number), p.x, p.y - 1);
    ctx.textBaseline = 'alphabetic';
    if (p.role === 'GK') {
      ctx.fillStyle = '#ffd43b';
      ctx.font = 'bold 10px system-ui, sans-serif';
      ctx.fillText('GK', p.x, p.y + p.radius + 13);
    }
  }

  drawBall(ctx, match) {
    const b = match.ball;
    const lift = b.z * 0.55;
    const shadowScale = Math.max(0.45, 1 - b.z / 320);
    ctx.fillStyle = 'rgba(0,0,0,0.30)';
    ctx.beginPath();
    ctx.ellipse(b.x, b.y + 4, BALL_RADIUS * shadowScale, BALL_RADIUS * 0.42 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();
    const by = b.y - lift;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(b.x, by, BALL_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#222222';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#222222';
    ctx.beginPath();
    ctx.arc(b.x, by, 2.6, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.5;
      ctx.beginPath();
      ctx.arc(b.x + Math.cos(a) * 5.4, by + Math.sin(a) * 5.4, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawHud(ctx, match) {
    // Scoreboard bar.
    ctx.fillStyle = 'rgba(8,20,14,0.92)';
    roundRect(ctx, W / 2 - 330, 8, 660, 56, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillStyle = HOME.shirt;
    ctx.fillText('FOX', W / 2 - 268, 36);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText(`${match.scoreHome}  –  ${match.scoreAway}`, W / 2 - 168, 37);
    ctx.fillStyle = AWAY.shirt;
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('WAV', W / 2 - 68, 36);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText(formatClock(match.elapsed), W / 2 + 72, 36);
    ctx.fillStyle = '#ffd43b';
    ctx.font = 'bold 15px system-ui, sans-serif';
    const half = match.elapsed < MATCH_SECONDS / 2 ? '1ST HALF' : '2ND HALF';
    ctx.fillText(match.phase === 'fulltime' ? 'FULL TIME' : half, W / 2 + 200, 36);
    ctx.textBaseline = 'alphabetic';

    // Team names under the bar, left and right.
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText('Ember Foxes (you)', 16, 36);
    ctx.textAlign = 'right';
    ctx.fillText('Azure Waves', W - 16, 36);

    // Stamina of the player you control, bottom left.
    const p = match.controlled;
    if (p && match.phase === 'play') {
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(8,20,14,0.85)';
      roundRect(ctx, 12, H - 44, 220, 32, 8);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.fillText(`#${p.number} ${p.role} — stamina`, 22, H - 24);
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.fillRect(150, H - 32, 68, 9);
      ctx.fillStyle = p.stamina > 30 ? '#69db7c' : '#ffa94d';
      ctx.fillRect(150, H - 32, 68 * (p.stamina / 100), 9);
    }

    // Controls hint, bottom right, on its own dark pill so the crowd
    // behind it never eats the letters.
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(8,20,14,0.9)';
    roundRect(ctx, W - 528, H - 32, 516, 24, 8);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText('WASD move · Space pass · K shoot · Click pass · Shift sprint', W - 22, H - 15);
  }

  overlayPanel(ctx, x, y, w, h) {
    ctx.fillStyle = 'rgba(6,18,12,0.88)';
    roundRect(ctx, x, y, w, h, 18);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  drawTitle(ctx, match) {
    ctx.fillStyle = 'rgba(6,18,12,0.45)';
    ctx.fillRect(0, 0, W, H);
    this.overlayPanel(ctx, W / 2 - 380, 150, 760, 430);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd43b';
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.fillText('HARBOR LIGHTS CUP', W / 2, 235);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText('Ember Foxes  vs  Azure Waves', W / 2, 292);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillStyle = '#d3f9d8';
    ctx.fillText('Five-a-side soccer under the lights. Outplay the Waves,', W / 2, 340);
    ctx.fillText('find the net, and lift the cup before the whistle.', W / 2, 368);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('Click or press any key to kick off', W / 2, 440);
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.fillText('WASD / arrows — move    Space — pass    K — shoot    Click — pass to a spot', W / 2, 490);
    ctx.fillText('Shift — sprint (uses stamina)    90 seconds = a full 90-minute match', W / 2, 518);
    void match;
  }

  drawGoalBanner(ctx, match) {
    const b = match.goalBanner;
    const pop = 1 + Math.max(0, b.timer - 2.2) * 0.12;
    ctx.save();
    ctx.translate(W / 2, 300);
    ctx.scale(pop, pop);
    ctx.textAlign = 'center';
    ctx.font = 'bold 92px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillText('GOAL!', 4, 6);
    ctx.fillStyle = '#ffd43b';
    ctx.fillText('GOAL!', 0, 0);
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${b.team.name} score — ${match.scoreHome}–${match.scoreAway}`, 0, 56);
    ctx.restore();
    // Confetti over the pitch.
    for (let i = 0; i < 90; i++) {
      const seed = i * 137.5;
      const x = ((seed * 7.3) % W);
      const y = ((seed * 3.1 + this.time * 160) % 500) + 90;
      ctx.fillStyle = ['#ffd43b', '#ff6b6b', '#ffffff', '#74c0fc'][i % 4];
      ctx.fillRect(x, y, 6, 9);
    }
  }

  drawFullTime(ctx, match) {
    ctx.fillStyle = 'rgba(6,18,12,0.5)';
    ctx.fillRect(0, 0, W, H);
    this.overlayPanel(ctx, W / 2 - 360, 170, 720, 400);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd43b';
    ctx.font = 'bold 58px system-ui, sans-serif';
    ctx.fillText('FULL TIME', W / 2, 255);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.fillText(`Ember Foxes  ${match.scoreHome} – ${match.scoreAway}  Azure Waves`, W / 2, 330);
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillStyle = '#d3f9d8';
    ctx.fillText(match.resultLine(), W / 2, 380);
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    let y = 420;
    for (const line of match.events.slice(-4)) {
      ctx.fillText(line, W / 2, y);
      y += 24;
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('Press R or click to play again', W / 2, 528);
  }

  drawPaused(ctx) {
    ctx.fillStyle = 'rgba(6,18,12,0.6)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillText('PAUSED — press P to resume', W / 2, H / 2);
  }
}
