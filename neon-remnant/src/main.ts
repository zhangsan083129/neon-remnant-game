import './style.css';
import { Game } from './Game';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
const hiDpiCanvas = document.getElementById('hidpi-overlay') as HTMLCanvasElement | null;
const overlay = document.getElementById('ui-overlay') as HTMLElement | null;

if (!canvas || !overlay) {
  throw new Error('NEON REMNANT mount elements (#game-canvas, #ui-overlay) not found.');
}

const game = new Game(canvas, overlay, hiDpiCanvas);
game.start();

if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('trailer') === '1') {
  void import('./demo/TrailerDirector').then(({ startTrailerMode }) => {
    startTrailerMode(game);
  });
}
