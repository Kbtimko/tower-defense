import { describe, it, expect, vi } from 'vitest';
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
});
