import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import AudioScene from './AudioScene.js';

vi.mock('phaser', () => ({ default: { Scene: class { constructor(key) { this.key = key; } } } }));

describe('AudioScene', () => {
  it('loads the audio through its own loader, a few files at a time', () => {
    const am = { loadAssets: vi.fn() };
    const scene = new AudioScene();
    scene.game = { registry: { get: k => (k === 'audio' ? am : undefined) } };
    scene.load = { maxParallelDownloads: 32 };
    scene.preload();
    expect(scene.key).toBe('AudioScene');
    expect(am.loadAssets).toHaveBeenCalledWith(scene);
    expect(scene.load.maxParallelDownloads).toBe(4);
  });

  it('is registered with the game: launching an unknown scene is silent, and so would the game be', () => {
    const main = readFileSync('src/main.js', 'utf8');
    expect(main.match(/scene: \[([^\]]*)\]/)[1].split(',').map(s => s.trim())).toContain('AudioScene');
  });
});
