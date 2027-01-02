import { describe, it, expect } from 'vitest';
import { readdirSync } from 'node:fs';
import { BOSS_MUSIC, BOSS_MUSIC_CUE, musicKeysFor } from './music.js';
import { MAP_WAVES } from './waves.js';
import { MAPS } from './maps.js';

const IDS = ['menu', ...MAPS.map(m => m.id)];

describe('musicKeysFor', () => {
  it('the menu has one track', () => {
    expect(musicKeysFor('menu')).toEqual(['menu']);
  });

  it('a map has ambient then combat, then its boss track if it has one', () => {
    expect(musicKeysFor(0)).toEqual(['map-0-ambient', 'map-0-combat']);
    expect(musicKeysFor(4)).toEqual(['map-4-ambient', 'map-4-combat']);
    expect(musicKeysFor(5)).toEqual(['map-5-ambient', 'map-5-combat', 'boss-mid']);
    expect(musicKeysFor(9)).toEqual(['map-9-ambient', 'map-9-combat', 'boss-final']);
    expect(BOSS_MUSIC).toEqual({ 5: 'boss-mid', 9: 'boss-final' });
  });

  it('every boss track has a cue, and every cue a boss track', () => {
    expect(Object.keys(BOSS_MUSIC_CUE)).toEqual(Object.keys(BOSS_MUSIC));
  });

  it.each(Object.keys(BOSS_MUSIC))("map id %s's boss track is cued by an enemy that map really sends", (id) => {
    expect(BOSS_MUSIC_CUE[id]).toBeDefined();
    expect(MAP_WAVES[id].flat().some(g => g.type === BOSS_MUSIC_CUE[id])).toBe(true);
  });

  it.each(['ogg', 'mp3'])('asks for exactly the shipped .%s tracks across the menu and every map', (ext) => {
    const shipped = readdirSync('public/audio/music')
      .filter(f => f.endsWith(`.${ext}`)).map(f => f.slice(0, -ext.length - 1));
    expect([...new Set(IDS.flatMap(musicKeysFor))].sort()).toEqual(shipped.sort());
  });
});
