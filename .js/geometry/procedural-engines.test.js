'use strict';
const assert = require('assert');
const crypto = require('crypto');
require('./procedural-engines.js');

const api = global.StudioProceduralEngines;
assert(api, 'procedural engine registry should attach to globalThis');
const engines = api.list();
assert.strictEqual(engines.length, 10, 'nine standalone engines plus Nexus Hybrid');
assert.deepStrictEqual(engines.map((engine) => engine.id), [
  'blue-noise', 'prim-maze', 'entropy-quilt', 'voronoi-circuit', 'hilbert-cascade',
  'wilson-circuit', 'astar-waypoint', 'resonant-weave', 'isoline-field', 'nexus-hybrid'
], 'only the supported catalogue plus Nexus Hybrid should be selectable');

const cases = [
  { mode: 'physical', width: 160, height: 100, padding: 6, count: 12, density: 50, seed: 48271, spacing: 0.085, branching: 35, companions: 1, irregularity: 48 },
  { mode: 'seamless', width: 160, height: 100, padding: 6, count: 18, density: 65, seed: 99173, spacing: 0.07, branching: 48, companions: 2, irregularity: 55 },
  { mode: 'physical', width: 90, height: 60, padding: 18, count: 1, density: 1, seed: 0, spacing: 0.025, branching: 0, companions: 0, irregularity: 0 }
];

cases.forEach((config) => {
  engines.forEach((engine) => {
    const first = api.generate(engine.id, config);
    const second = api.generate(engine.id, config);
    assert.deepStrictEqual(first, second, engine.id + ' must be deterministic');
    assert(first.paths.length > 0, engine.id + ' must create at least one path');
    first.paths.forEach((path) => {
      if (engine.id !== 'nexus-hybrid') assert.strictEqual(path.engineId, engine.id, engine.id + ' must populate paths from its own engine');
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
assert.deepStrictEqual(hybrid.contributors, ['uniform-matrix', 'routed-field', 'toroidal-drift', 'chrome-conduit', 'blue-noise', 'prim-maze', 'entropy-quilt']);
assert.strictEqual(crypto.createHash('sha256').update(JSON.stringify(hybrid)).digest('hex'), '5705e0bf0d175bc42b33c1c2fbc415884a618f5243f4023f4dd40d7d49c63e3a', 'Nexus Hybrid output must remain unchanged');
assert.strictEqual(api.generate('unknown-engine', cases[0]).engineId, 'blue-noise');
engines.filter((engine) => engine.id !== 'nexus-hybrid').forEach((engine) => {
  const low = api.generate(engine.id, Object.assign({}, cases[0], { density: 15 }));
  const high = api.generate(engine.id, Object.assign({}, cases[0], { density: 85 }));
  assert.notDeepStrictEqual(low, high, engine.id + ' density must affect generated geometry');
});
assert.deepStrictEqual(
  api.generate('nexus-hybrid', Object.assign({}, cases[0], { density: 15 })),
  api.generate('nexus-hybrid', Object.assign({}, cases[0], { density: 85 })),
  'Nexus Hybrid must ignore the new density control and preserve its established output'
);
console.log('procedural-engines: ' + engines.length + ' engines passed physical, seamless, repeatability, bounds, density and Nexus-compatibility checks');
