import { useRef, useEffect, useCallback, useState } from "react";
import { CANVAS_SIZE, MAX_WAVES } from "../game/constants";
import {
  createInitialState,
  snakeTick,
  smoothUpdate,
  handleKeyDown,
} from "../game/engine";
import { draw } from "../game/renderer";
import "./Game.css";

type Screen = "start" | "playing" | "gameover" | "victory";
type PlayerCount = 1 | 2 | 3;

const PLAYER_META = [
  { label: "P1 (Orange)", controls: "Pfeiltasten", className: "p1c" },
  { label: "P2 (Blau)", controls: "W A S D", className: "p2c" },
  { label: "P3 (Gruen)", controls: "Numpad 8 4 5 6", className: "p3c" },
] as const;

function getControlMeta(playerCount: PlayerCount) {
  if (playerCount === 1) {
    return [
      { label: "P1 (Orange)", controls: "W A S D", className: "p1c" },
    ] as const;
  }
  if (playerCount === 2) {
    return PLAYER_META.slice(0, 2);
  }
  return PLAYER_META;
}

export default function Game() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef<ReturnType<typeof createInitialState> | null>(null);
  const animFrameRef = useRef<number>(0);
  const lastTimeRef = useRef(0);
  const lastWaveRef = useRef(1);
  const [screen, setScreen] = useState<Screen>("start");
  const [playerCount, setPlayerCount] = useState<PlayerCount>(3);
  const [hudData, setHudData] = useState({
    score: 0,
    wave: 1,
    alive: 3,
    totalPlayers: 3,
    enemies: 0,
    barriers: 0,
    towers: 0,
    progress: 0,
    nest: "36/36",
    route: "0%",
    health: ["4/4", "4/4", "4/4"],
    coreBlocked: false,
  });
  const [endText, setEndText] = useState("");
  const [newWaveRecord, setNewWaveRecord] = useState(false);
  const [waveBanner, setWaveBanner] = useState("");

  const startGame = useCallback(() => {
    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);

    const state = createInitialState(playerCount);
    stateRef.current = state;
    lastWaveRef.current = 1;
    setNewWaveRecord(false);
    setScreen("playing");
    setWaveBanner("Welle 1!");
    setTimeout(() => setWaveBanner(""), 1500);

    let firstFrame = true;

    const loop = (time: number) => {
      const s = stateRef.current;
      if (!s) return;

      // Skip first frame dt to avoid accumulated time
      if (firstFrame) {
        lastTimeRef.current = time;
        firstFrame = false;
        animFrameRef.current = requestAnimationFrame(loop);
        return;
      }

      const dt = Math.min(time - lastTimeRef.current, 50);
      lastTimeRef.current = time;

      // Snake ticks — gated on hitstop. While paused, accumulator doesn't grow,
      // so there's no lurch when the freeze ends. smoothUpdate handles the
      // hitstop countdown internally.
      let tickCount = 0;
      if (s.hitstopMs <= 0) {
        s.snakeAccum += dt;
      }
      while (
        s.hitstopMs <= 0 &&
        s.snakeAccum >= s.speed &&
        s.running &&
        tickCount < 5
      ) {
        const result = snakeTick(s);
        s.snakeAccum -= s.speed;
        tickCount++;

        if (result === "victory") {
          setNewWaveRecord(s.newWaveRecord);
          setEndText(
            `Core extrahiert! Score: ${s.teamScore} | Strecke: ${s.routeDistance}/${s.routeGoal}`,
          );
          setTimeout(() => setScreen("victory"), 500);
        } else if (result === "gameover") {
          setNewWaveRecord(s.newWaveRecord);
          const reason =
            s.nest.hp <= 0
              ? "Der Core ist gebrochen."
              : "Alle Schlangen sind tot.";
          setEndText(
            `${reason} Score: ${s.teamScore} | Strecke: ${s.routeDistance}/${s.routeGoal} | Score-Rekord: ${s.highscore}`,
          );
          setTimeout(() => setScreen("gameover"), 500);
        }

        if (s.wave !== lastWaveRef.current && s.wave <= MAX_WAVES) {
          lastWaveRef.current = s.wave;
          setWaveBanner(
            s.wave === 4 ? "Boss: Nacht-Einhorn!" : `Welle ${s.wave}!`,
          );
          setTimeout(() => setWaveBanner(""), 1500);
        }
      }

      if (s.running) smoothUpdate(s, dt);

      // Draw
      const ctx = canvasRef.current?.getContext("2d");
      if (ctx) draw(ctx, s);

      // Update HUD (~10fps)
      if (Math.floor(time / 100) !== Math.floor((time - dt) / 100)) {
        const aliveCount = s.players.filter((p) => p.alive).length;
        const remainingTargets =
          s.waveEnemyQueue.length +
          s.waveTowerSpawnsRemaining +
          s.enemies.length +
          s.enemyTowers.length;
        const routeProgress = (s.routeDistance / s.routeGoal) * 100;
        setHudData({
          score: s.teamScore,
          wave: s.wave,
          alive: aliveCount,
          totalPlayers: s.players.length,
          enemies: remainingTargets,
          barriers: s.barriers.length,
          towers: s.enemyTowers.length,
          progress: Math.min(100, routeProgress),
          nest: `${s.nest.hp}/${s.nest.maxHp}`,
          route: `${Math.min(100, Math.floor(routeProgress))}%`,
          health: s.players.map((p) =>
            p.alive ? `${p.health}/${p.maxHealth}` : "tot",
          ),
          coreBlocked: s.coreBlocked,
        });
      }

      if (s.running) {
        animFrameRef.current = requestAnimationFrame(loop);
      }
    };

    animFrameRef.current = requestAnimationFrame(loop);
  }, [playerCount]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const s = stateRef.current;
      if (!s || !s.running) return;
      handleKeyDown(s, e.key, e.code);
      e.preventDefault();
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, []);

  useEffect(() => {
    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, []);

  const aliveColor =
    hudData.alive === hudData.totalPlayers
      ? "#00ff88"
      : hudData.alive >= 2
        ? "#ffaa00"
        : "#ff4466";
  const activePlayers = getControlMeta(playerCount);

  return (
    <div className="game-wrapper">
      <h1>SNAKE CONVOY</h1>
      <div className="subtitle">
        Escort the core through the crawling battlefield
      </div>

      <canvas ref={canvasRef} width={CANVAS_SIZE} height={CANVAS_SIZE} />

      <div className="progress-bar">
        <div
          className="progress-fill"
          style={{ width: `${hudData.progress}%` }}
        />
      </div>

      <div className="hud">
        <div className="lives-info" style={{ color: aliveColor }}>
          Schlangen: {hudData.alive}/{hudData.totalPlayers}
        </div>
        <div className="team-score">{hudData.score}</div>
        <div className="wave-info">Welle {hudData.wave}</div>
      </div>

      {hudData.enemies > 0 && (
        <div className="hud" style={{ marginTop: "0.3rem" }}>
          <div className="enemy-info">Gegner: {hudData.enemies}</div>
          <div className="barrier-info">Barrieren: {hudData.barriers}</div>
          <div className="tower-info">Tuerme: {hudData.towers}</div>
          <div className="nest-info">Core: {hudData.nest}</div>
          <div className="route-info">Route: {hudData.route}</div>
          <div className="health-info">
            HP:{" "}
            {PLAYER_META.slice(0, hudData.totalPlayers).map((player, idx) => (
              <span key={player.label}>
                {idx > 0 && " / "}
                <span className={player.className}>{hudData.health[idx]}</span>
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="controls-hint">
        {activePlayers.map((player, idx) => (
          <span key={player.label}>
            {idx > 0 && "  |  "}
            <span className={player.className}>{player.label}:</span>{" "}
            {player.controls}
          </span>
        ))}
      </div>

      {waveBanner && <div className="wave-banner show">{waveBanner}</div>}

      {hudData.coreBlocked && screen === "playing" && (
        <div className="path-blocked-banner">
          ⚠ Pfad blockiert — Schlange muss graben!
        </div>
      )}

      {screen === "start" && (
        <div className="overlay">
          <div className="overlay-box">
            <h2>SNAKE CONVOY</h2>
            <div className="player-select" aria-label="Spieleranzahl waehlen">
              {[1, 2, 3].map((count) => (
                <button
                  key={count}
                  type="button"
                  className={`player-count-btn ${playerCount === count ? "active" : ""}`}
                  onClick={() => setPlayerCount(count as PlayerCount)}
                >
                  {count} Spieler
                </button>
              ))}
            </div>
            <p>
              Eskortiert den Core durch die scrollende Route!
              <br />
              Wenn nur 1 Spieler aktiv ist, spielt ihr mit WASD.
              <br />
              Die Welt kriecht nach links; eure Schlangenkoerper sind Schild,
              Waffe und Sammler.
              <br />
              Stellt euch zwischen Core und Schuesse, holt riskante Pickups und
              raeumt Hindernisse.
              <br />
              Kirschen geben +1 Koerperblock.
              <br />
              Manche Gegner lassen Waffen auf der Karte fallen.
              <br />
              Waffen installieren sich auf freie Koerperblocks von vorne nach
              hinten.
              <br />
              Rote-X-Barrieren und stationaere Tuerme spawnen waehrend der
              Welle.
              <br />
              Manche Waffen priorisieren Barrieren, andere Gegner und Tuerme.
              <br />
              Schaden senkt HP; bei 0 HP verliert ihr einen Schwanzblock.
              <br />
              <br />
              {activePlayers.map((player, idx) => (
                <span key={player.label}>
                  {idx > 0 && " "}
                  <span className={player.className}>
                    {player.label}
                  </span> = {player.controls}
                </span>
              ))}
            </p>
            <button className="btn" onClick={startGame}>
              Los geht's!
            </button>
          </div>
        </div>
      )}

      {screen === "gameover" && (
        <div className="overlay">
          <div className="overlay-box">
            <h2>{newWaveRecord ? "Neuer Wellen-Rekord!" : "Game Over!"}</h2>
            <p>{endText}</p>
            <button className="btn" onClick={startGame}>
              Nochmal!
            </button>
          </div>
        </div>
      )}

      {screen === "victory" && (
        <div className="overlay">
          <div className="overlay-box">
            <h2 className="victory-title">GEWONNEN!</h2>
            <p>{endText}</p>
            <button className="btn" onClick={startGame}>
              Nochmal!
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
