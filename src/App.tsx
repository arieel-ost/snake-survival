import { useState } from 'react';
import Game from './components/Game';
import { PixiPrototypeScreen } from './ui/PixiPrototypeScreen.tsx';
import './App.css';

export default function App() {
  const [mode, setMode] = useState<'pixi' | 'grid'>('pixi');

  return (
    <div className="app-shell">
      <nav className="mode-switch" aria-label="Prototype mode">
        <button
          type="button"
          className={mode === 'pixi' ? 'active' : ''}
          onClick={() => setMode('pixi')}
        >
          Continuous Pixi
        </button>
        <button
          type="button"
          className={mode === 'grid' ? 'active' : ''}
          onClick={() => setMode('grid')}
        >
          Grid Convoy
        </button>
      </nav>
      {mode === 'pixi' ? <PixiPrototypeScreen /> : <Game />}
    </div>
  );
}
