'use strict';
const assert = require('assert');
require('./procedural-engines.js');

const api = global.StudioProceduralEngines;
assert(api, 'procedural engine registry should attach to globalThis');
const engines = api.list();
assert.strictEqual(engines.length, 9, 'eight base engines plus Nexus Hybrid');

const cases = [
  { mode: 'physical', width: 160, height: 100, padding: 6, count: 12, seed: 48271, spacing: 0.085, branching: 35, companions: 1, irregularity: 48 },
  { mode: 'seamless', width: 160, height: 100, padding: 6, count: 18, seed: 99173, spacing: 0.07, branching: 48, companions: 2, irregularity: 55 },
  { mode: 'physical', width: 90, height: 60, padding: 18, count: 1, seed: 0, spacing: 0.025, branching: 0, companions: 0, irregularity: 0 }
];

cases.forEach((config) => {
  engines.forEach((engine) => {
    const first = api.generate(engine.id, config);
    const second = api.generate(engine.id, config);
    assert.deepStrictEqual(first, second, engine.id + ' must be deterministic');
    assert(first.paths.length > 0, engine.id + ' must create at least one path');
    first.paths.forEach((path) => {
      assert(path.points.length >= 2, engine.id + ' paths need at least two points');
      path.points.forEach((point) => {
        assert(Number.isFinite(point.x) && Number.isFinite(point.y), engine.id + ' coordinates must be finite');
        assert(point.x >= 0 && point.x <= 1 && point.y >= 0 && point.y <= 1, engine.id + ' coordinates must be normalized');
        if (config.mode === 'physical') {
          const padX = Math.min(config.padding / config.width, 0.45);
          const padY = Math.min(config.padding / config.height, 0.45);
          assert(point.x >= padX - 1e-8 && point.x <= 1 - padX + 1e-8, engine.id + ' must respect horizontal board padding');
          assert(point.y >= padY - 1e-8 && point.y <= 1 - padY + 1e-8, engine.id + ' must respect vertical board padding');
        }
        assert.strictEqual(point.corner, 'bevel', 'procedural degree-two vertices use the shared bevel default');
      });
    });
  });
});

const seamlessWithPadding = cases[1];
const seamlessWithoutPadding = Object.assign({}, seamlessWithPadding, { padding: 0 });
engines.forEach((engine) => {
  assert.deepStrictEqual(
    api.generate(engine.id, seamlessWithPadding),
    api.generate(engine.id, seamlessWithoutPadding),
    engine.id + ' must ignore physical padding in seamless mode'
  );
});

const hybrid = api.generate('nexus-hybrid', cases[0]);
assert.deepStrictEqual(hybrid.contributors, engines.filter((e) => e.id !== 'nexus-hybrid').map((e) => e.id));
assert.strictEqual(api.generate('unknown-engine', cases[0]).engineId, 'signal-lanes');
console.log('procedural-engines: ' + engines.length + ' engines passed physical, seamless, repeatability, bounds and hybrid-contributor checks');
