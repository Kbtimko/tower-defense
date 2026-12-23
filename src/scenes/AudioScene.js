import Phaser from 'phaser';

// Loads every sound behind the menu, through its own loader. The menu must never
// wait for audio: Phaser finishes a load only when each sound has been DECODED,
// and a phone browser that never answers one decode left the boot screen at
// "Loading 100%" for good. Here a stuck sound costs only itself.
export default class AudioScene extends Phaser.Scene {
  constructor() { super('AudioScene'); }

  preload() {
    // Few downloads at a time, so decodes trickle in rather than start in one burst
    // (hard on iOS Safari). Not a cap on decodes: Phaser frees the slot before decoding.
    this.load.maxParallelDownloads = 4;
    this.game.registry.get('audio')?.loadAssets(this);
  }
}
