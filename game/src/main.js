// Bootstrap and the game loop. Loads the match, the renderer and the
// sounds, runs the title screen, the match and the full-time screen, and
// owns the deterministic screenshot mode (?shot=start|play|end&seed=1)
// that stages a fixed scene so screenshots are reproducible.
//
// window.__soccer exposes the live state for play-testing: the phase, the
// score, the clock, the ball and every player, plus helpers that set the
// clock or move the ball so a test can drive a goal or the final whistle.

import { Input } from './input.js';
import { Match, PITCH } from './match.js';
import { Renderer } from './render.js';
import { SoundBank } from './audio.js';
import { mulberry32 } from './rng.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seed = Number.parseInt(params.get('seed') || '1', 10) || 1;

const match = new Match();
const renderer = new Renderer(canvas);
const input = new Input(canvas);
const sounds = new SoundBank();
sounds.setMuted(shot !== null); // screenshots stay silent

input.onFirstGesture = () => sounds.unlock();

function announce(text) {
  statusEl.textContent = text;
}

function stageShotScene(kind, rng) {
  // Fixed, seeded scenes: the same query always renders the same frame.
  if (kind === 'start') {
    match.phase = 'title';
    match.elapsed = 0;
    match.scoreHome = 0;
    match.scoreAway = 0;
    match.resetPositions(match.kickoffTeam);
  } else if (kind === 'play') {
    match.phase = 'play';
    match.elapsed = 54.2; // 54:12, second half, home ahead
    match.scoreHome = 1;
    match.scoreAway = 0;
    match.resetPositions(match.kickoffTeam);
    const home = match.teams.home;
    const away = match.teams.away;
    const cx = PITCH.x + PITCH.w / 2;
    const cy = PITCH.y + PITCH.h / 2;
    // A shot in flight toward the away goal, players converging on it.
    home[4].x = cx + 260; home[4].y = cy - 30; // striker, just shot
    home[3].x = cx + 120; home[3].y = cy + 110; // midfielder supporting
    home[2].x = cx - 60; home[2].y = cy - 150;
    home[1].x = cx - 220; home[1].y = cy + 170;
    home[0].x = PITCH.x + 40; home[0].y = cy + 40;
    away[0].x = PITCH.x + PITCH.w - 46; away[0].y = cy - 52; // keeper diving across
    away[1].x = cx + 330; away[1].y = cy - 90;
    away[2].x = cx + 300; away[2].y = cy + 130;
    away[3].x = cx + 90; away[3].y = cy - 60;
    away[4].x = cx - 140; away[4].y = cy + 40;
    match.ball.owner = null;
    match.ball.x = cx + 330;
    match.ball.y = cy - 34;
    match.ball.z = 34;
    match.ball.vx = 430;
    match.ball.vy = -40;
    match.ball.vz = 60;
    match.ball.lastTouch = home[4].team;
    match.controlled = home[4];
    void rng;
  } else if (kind === 'end') {
    match.phase = 'fulltime';
    match.elapsed = 90;
    match.scoreHome = 2;
    match.scoreAway = 1;
    match.events = [
      '23:14 — Ember Foxes score (1–0)',
      '58:40 — Azure Waves score (1–1)',
      '81:05 — Ember Foxes score (2–1)',
      'Full time — Ember Foxes 2–1 Azure Waves',
    ];
    match.resetPositions(match.kickoffTeam);
  }
  renderer.draw(match, 1.234); // fixed timestamp: identical pixels every run
}

if (shot) {
  stageShotScene(shot, mulberry32(seed));
} else {
  let last = performance.now();
  let announced = '';
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    if (match.phase === 'title') {
      if (input.pressed.size > 0 || input.consumeClick()) {
        sounds.unlock();
        sounds.whistle(1);
        match.startMatch();
        announce('Kickoff! Ember Foxes versus Azure Waves.');
      }
    } else if (match.phase === 'fulltime') {
      if (input.wasPressed('KeyR') || input.consumeClick()) {
        sounds.whistle(1);
        match.restart();
        announce('Kickoff! A new match begins.');
      }
    } else if (match.phase === 'play' || match.phase === 'goal') {
      if (input.wasPressed('KeyP')) match.paused = !match.paused;
      if (input.wasPressed('KeyM')) sounds.setMuted(!sounds.muted);
      if (input.wasPressed('KeyR')) {
        match.restart();
        announce('Kickoff! A new match begins.');
      }
      const before = match.phase;
      match.update(dt, input, sounds);
      if (before === 'play' && match.phase === 'goal') {
        sounds.cheer();
        sounds.whistle(1);
        announce(`Goal! ${match.goalScorer.name} score. ${match.scoreHome} to ${match.scoreAway}.`);
      }
      if (match.phase === 'fulltime' && before !== 'fulltime') {
        announce(`Full time. Ember Foxes ${match.scoreHome}, Azure Waves ${match.scoreAway}. ${match.resultLine()}`);
      }
    }

    const line = `Ember Foxes ${match.scoreHome}, Azure Waves ${match.scoreAway}, ${match.phase}`;
    if (line !== announced) {
      announced = line;
      if (match.phase !== 'title') announce(line);
    }

    renderer.draw(match, now / 1000);
    input.endFrame();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

// Play-test handle: read state, or set up a scenario and let the real
// physics play it out (no shortcuts through goal detection or the clock).
window.__soccer = {
  match,
  state() {
    return {
      phase: match.phase,
      elapsed: match.elapsed,
      scoreHome: match.scoreHome,
      scoreAway: match.scoreAway,
      paused: match.paused,
      ball: { x: match.ball.x, y: match.ball.y, z: match.ball.z, owner: match.ball.owner ? `${match.ball.owner.team.id}#${match.ball.owner.number}` : null },
      controlled: match.controlled ? `${match.controlled.team.id}#${match.controlled.number}` : null,
      players: [...match.teams.home, ...match.teams.away].map((p) => ({
        team: p.team.id, n: p.number, role: p.role,
        x: Math.round(p.x), y: Math.round(p.y), stamina: Math.round(p.stamina),
      })),
    };
  },
  start() { match.startMatch(); },
  setClock(seconds) { match.elapsed = seconds; },
  teleportBall(x, y) {
    match.ball.owner = null;
    match.ball.x = x;
    match.ball.y = y;
    match.ball.z = 0;
    match.ball.vx = 0;
    match.ball.vy = 0;
  },
  giveBallToHomeStriker() {
    const striker = match.teams.home[4];
    striker.x = PITCH.x + PITCH.w - 320;
    striker.y = PITCH.y + PITCH.h / 2;
    match.ball.owner = striker;
    match.ball.lastTouch = striker.team;
    match.controlled = striker;
  },
};
