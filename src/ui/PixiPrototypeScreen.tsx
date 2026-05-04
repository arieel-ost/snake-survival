import { observer } from 'mobx-react-lite';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { isDirectionalGameKey, makeDirectionalPlayerInput } from '../game/input/directController.ts';
import { PixiGameView } from '../game/render/PixiGameView.ts';
import { createWorld, stepWorld } from '../game/sim/world.ts';
import type { GameEvent, World } from '../game/sim/types.ts';
import { RunStore } from '../game/stores/RunStore.ts';
import './PixiPrototypeScreen.css';

const STEP_MS = 1000 / 60;

export const PixiPrototypeScreen = observer(function PixiPrototypeScreen() {
  const containerRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<World>(createWorld(20260504));
  const store = useMemo(() => {
    const nextStore = new RunStore();
    nextStore.syncFromWorld(worldRef.current, []);
    return nextStore;
  }, []);
  const keysRef = useRef(new Set<string>());

  const restart = useCallback(() => {
    worldRef.current = createWorld(Date.now() % 100000);
    store.reset();
    store.syncFromWorld(worldRef.current, []);
  }, [store]);

  const startOrRestart = useCallback(() => {
    if (store.phase === 'ready') {
      store.start();
    } else {
      restart();
    }
  }, [restart, store]);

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
  const formationLabel = store.formationMode === 'frontArc'
    ? 'Front arc'
    : store.formationMode === 'circle'
      ? 'Circle'
      : 'Follow';

  return (
    <main className="pixi-prototype">
      <section className="pixi-stage-panel">
        <div className="pixi-stage-header">
          <div>
            <h1>Snake Convoy</h1>
            <p>Continuous foundation prototype</p>
          </div>
          <button type="button" onClick={startOrRestart}>
            {store.phase === 'ready' ? 'Start' : 'Restart'}
          </button>
        </div>

        <div className="pixi-stage" ref={containerRef} />

        <div className="pixi-hud" aria-label="Prototype stats">
          <span>Core {store.coreHp}/{store.coreMaxHp}</span>
          <span>Dist {distanceMeters}m / {routePercent}%</span>
          <span>Score {store.score}</span>
          <span>Body {store.snakeLength} / Guns {store.weapons}</span>
          <span>Tail {formationLabel}</span>
          <span>Threats {store.enemies}</span>
          <span>Shield {store.shieldStacks} / Fire {Math.ceil(store.fireSpeedMs / 1000)}s</span>
          <span>{store.latestEvent}</span>
        </div>

        <div className="pickup-legend" aria-label="Pickup legend">
          <span><i className="pickup-mark food" />Grow body</span>
          <span><i className="pickup-mark weapon" />Add gun</span>
          <span><i className="pickup-mark shield" />Shield hits</span>
          <span><i className="pickup-mark fire" />Fast fire</span>
        </div>
      </section>

      <div className="pixi-controls">WASD/arrows steer. Release to crawl. Space brakes. Shift dashes. Hold Q for circle tail, E for front arc.</div>
    </main>
  );
});
