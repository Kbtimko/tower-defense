import { ENEMY_DEFS } from './enemies.js';

describe('ENEMY_DEFS', () => {
  const REQUIRED = ['type', 'name', 'hp', 'speed', 'reward', 'armor', 'color', 'radius', 'flying'];
  for (const [key, def] of Object.entries(ENEMY_DEFS)) {
    it(`${key} has all required fields`, () => {
      for (const field of REQUIRED) expect(def).toHaveProperty(field);
    });
    it(`${key}.type matches its key`, () => {
      expect(def.type).toBe(key);
    });
  }

  it('phantom.flying is true', () => {
    expect(ENEMY_DEFS.phantom.flying).toBe(true);
  });

  it('titan.armor equals 20 (flat damage reduction)', () => {
    expect(ENEMY_DEFS.titan.armor).toBe(20);
  });

  it('mender is the Veth Mender, a ground healer', () => {
    expect(ENEMY_DEFS.mender).toEqual({
      type: 'mender', name: 'Veth Mender', icon: '💚', hp: 120, speed: 45, reward: 22, armor: 0,
      color: 0x6effaa, radius: 10, flying: false,
      heal: { radius: 90, interval: 2.5, fraction: 0.15 },
    });
  });

  // Swapping brutes for menders one for one must leave HP and gold budgets alone.
  it('mender carries a brute\'s HP and reward', () => {
    expect([ENEMY_DEFS.mender.hp, ENEMY_DEFS.mender.reward])
      .toEqual([ENEMY_DEFS.brute.hp, ENEMY_DEFS.brute.reward]);
  });
});

describe('ENEMY_DEFS icon field', () => {
  it('every enemy def has a non-empty icon string', () => {
    for (const [type, def] of Object.entries(ENEMY_DEFS)) {
      expect(typeof def.icon).toBe('string');
      expect(def.icon.length).toBeGreaterThan(0);
    }
  });
});
