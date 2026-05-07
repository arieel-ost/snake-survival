import { observer } from 'mobx-react-lite';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { bonusSound, buffSound, debuffSound, eatSound, killSound, waveSound, winSound } from '../game/audio.ts';
import { isDirectionalGameKey, makeDirectionalPlayerInput } from '../game/input/directController.ts';
import { PixiGameView } from '../game/render/PixiGameView.ts';
import { applyUpgrade, createWorld, skipUpgrade, stepWorld } from '../game/sim/world.ts';
import type { GameEvent, World } from '../game/sim/types.ts';
import { RunStore } from '../game/stores/RunStore.ts';
import './PixiPrototypeScreen.css';

const STEP_MS = 1000 / 60;
const PIXI_WORLD_CONFIG = { upgradeStopsEnabled: true, upgradeStopInterval: 900 };

function playEventFeedback(events: GameEvent[]) {
  if (events.some(event => event.type === 'core_damaged' || event.type === 'body_segment_destroyed')) {
    debuffSound();
  } else if (events.some(event => event.type === 'survival_clear')) {
    winSound();
  } else if (events.some(event => event.type === 'survival_start')) {
    waveSound();
  } else if (events.some(event => event.type === 'gold_deposited' || event.type === 'upgrade_bought')) {
    bonusSound();
  } else if (events.some(event => event.type === 'gold_loaded' || event.type === 'pickup_collected')) {
    eatSound();
  } else if (events.some(event => event.type === 'weapon_mounted' || event.type === 'buff_applied')) {
    buffSound();
  } else if (events.some(event => event.type === 'enemy_destroyed')) {
    killSound();
  }
}

export const PixiPrototypeScreen = observer(function PixiPrototypeScreen() {
  const containerRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<World>(createWorld(20260504, PIXI_WORLD_CONFIG));
  const store = useMemo(() => {
    const nextStore = new RunStore();
    nextStore.syncFromWorld(worldRef.current, []);
    return nextStore;
  }, []);
  const keysRef = useRef(new Set<string>());

  const restart = useCallback(() => {
    worldRef.current = createWorld(Date.now() % 100000, PIXI_WORLD_CONFIG);
    store.reset();
    store.syncFromWorld(worldRef.current, []);
  }, [store]);

  const startOrRestart = useCallback(() => {
    if (store.phase === 'ready') {
      store.start();
    } else if (store.phase === 'upgrade') {
      if (skipUpgrade(worldRef.current)) {
        store.phase = 'playing';
        store.syncFromWorld(worldRef.current, [{ type: 'upgrade_skipped' }]);
      }
    } else {
      restart();
    }
  }, [restart, store]);

  const buyUpgrade = useCallback((choiceId: string) => {
    const world = worldRef.current;
    if (applyUpgrade(world, choiceId)) {
      store.phase = 'playing';
      store.syncFromWorld(world, []);
    }
  }, [store]);

  const continueWithoutUpgrade = useCallback(() => {
    const world = worldRef.current;
    if (skipUpgrade(world)) {
      store.phase = 'playing';
      store.syncFromWorld(world, [{ type: 'upgrade_skipped' }]);
    }
  }, [store]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!isDirectionalGameKey(event.code)) return;
      keysRef.current.add(event.code);
      store.start();
      event.preventDefault();
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (!isDirectionalGameKey(event.code)) return;
      keysRef.current.delete(event.code);
      event.preventDefault();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [store]);

  useEffect(() => {
    let disposed = false;
    let frame = 0;
    let lastTime = 0;
    let accumulator = 0;
    const view = new PixiGameView();

    async function start() {
      if (!containerRef.current) return;
      await view.mount(containerRef.current);
      if (disposed) {
        view.destroy();
        return;
      }

      let wasPlaying = false;
      const loop = (time: number) => {
        if (disposed) return;
        const playing = store.phase === 'playing';
        if (!wasPlaying && playing) {
          lastTime = time;
          accumulator = 0;
        }
        if (lastTime === 0) lastTime = time;
        accumulator += Math.min(80, time - lastTime);
        lastTime = time;
        wasPlaying = playing;

        const world = worldRef.current;
        const events: GameEvent[] = [];
        let steps = 0;
        while (accumulator >= STEP_MS && steps < 4 && store.phase === 'playing') {
          const player = world.players[0];
          const input = makeDirectionalPlayerInput(keysRef.current, player.angle);
          const result = stepWorld(world, [input], STEP_MS);
          events.push(...result.events);
          accumulator -= STEP_MS;
          steps++;
        }

        if (steps > 0) {
          store.syncFromWorld(world, events);
          playEventFeedback(events);
        }

        view.render(world);
        frame = requestAnimationFrame(loop);
      };

      frame = requestAnimationFrame(loop);
    }

    void start();

    return () => {
      disposed = true;
      if (frame) cancelAnimationFrame(frame);
      view.destroy();
    };
  }, [store]);

  const routePercent = Math.floor(store.routeProgress * 100);
  const distanceMeters = Math.floor(store.routeDistance / 10);
  const phaseLabel = store.runPhase === 'survival'
    ? `Anchor ${store.survivalWave} / ${store.survivalRemaining}`
    : 'Crawl';
  const formationLabel = store.formationMode === 'frontArc'
    ? 'Front arc'
    : store.formationMode === 'circle'
      ? 'Circle'
      : 'Follow';
  const objectiveLabel = store.runPhase === 'survival'
    ? 'Hold the core. Clear the anchor wave.'
    : store.cargoGold > 0
      ? 'Bring loaded wagons back to the core.'
      : 'Carve ahead. Mine gold. Keep the core alive.';

  return (
    <main className="pixi-prototype">
      <section className="pixi-stage-panel">
        <div className="pixi-stage-header">
          <div>
            <h1>Snake Convoy</h1>
            <p>{objectiveLabel}</p>
          </div>
          <button type="button" onClick={startOrRestart}>
            {store.phase === 'ready' ? 'Start' : store.phase === 'upgrade' ? 'Continue' : 'Restart'}
          </button>
        </div>

        <div className={`objective-strip ${store.runPhase === 'survival' ? 'survival' : ''}`}>
          <strong>{objectiveLabel}</strong>
          <span>{store.latestEvent}</span>
        </div>

        <div className="pixi-stage" ref={containerRef} />

        <div className="pixi-hud" aria-label="Prototype stats">
          <span>Core {store.coreHp}/{store.coreMaxHp}</span>
          <span>{phaseLabel}</span>
          <span>Dist {distanceMeters}m / {routePercent}%</span>
          <span>Score {store.score}</span>
          <span>Credits {store.goldCredits}</span>
          <span>Body {store.snakeLength} / Guns {store.weapons}</span>
          <span>Wagons {store.cargoGold}/{store.cargoCapacity}</span>
          <span>Jaw +{store.digRadiusBonus}</span>
          <span>Tail {formationLabel}</span>
          <span>Threats {store.enemies}</span>
          <span>Shield {store.shieldStacks} / Fire {Math.ceil(store.fireSpeedMs / 1000)}s</span>
        </div>

        <div className="pickup-legend" aria-label="Pickup legend">
          <span><i className="pickup-mark food" />Grow body</span>
          <span><i className="pickup-mark weapon" />Add gun</span>
          <span><i className="pickup-mark shield" />Shield hits</span>
          <span><i className="pickup-mark fire" />Fast fire</span>
          <span><i className="pickup-mark mud" />Mud terrain</span>
        </div>
      </section>

      {store.phase === 'upgrade' && (
        <section className="upgrade-panel" aria-label="Upgrade chamber">
          <div>
            <h2>Upgrade Chamber</h2>
            <p>Spend delivered gold credits, or keep crawling and save for later.</p>
          </div>
          <div className="upgrade-options">
            {store.upgradeChoices.map(choice => (
              <button
                key={choice.id}
                type="button"
                className="upgrade-card"
                disabled={store.goldCredits < choice.cost}
                onClick={() => buyUpgrade(choice.id)}
              >
                <span>{choice.title}</span>
                <strong>{choice.cost} credits</strong>
                <small>{choice.desc}</small>
              </button>
            ))}
            <button
              type="button"
              className="upgrade-card continue-card"
              onClick={continueWithoutUpgrade}
            >
              <span>Keep Crawling</span>
              <strong>No cost</strong>
              <small>Save credits and move the core forward.</small>
            </button>
          </div>
        </section>
      )}

      <div className="pixi-controls">WASD/arrows steer. The head grinds mud into tunnels for the core; empty body wagons carry mined gold back for upgrade credits.</div>
    </main>
  );
});
