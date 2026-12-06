'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const source = fs.readFileSync(path.join(__dirname, 'component-library-worker.js'), 'utf8');
let onMessage = null;
let response = null;
const self = {
  addEventListener(type, handler) {
    if (type === 'message') onMessage = handler;
  },
  postMessage(value) {
    response = value;
  }
};
vm.runInNewContext(source, { self }, { filename: 'component-library-worker.js' });
assert.strictEqual(typeof onMessage, 'function', 'worker should register its message handler');

onMessage({ data: {
  type: 'verify-components',
  projectId: 'worker-test',
  assets: [
    { id: 'asset-live', name: 'Live component' },
    { id: 'asset-bin', name: 'Recycled component', deleted: true }
  ],
  history: [
    { id: 'history-purged', name: 'Archived component', icon: 'icon-data', asset: { id: 'asset-history' } }
  ],
  components: [
    { id: 'instance-live', assetId: 'asset-live', name: 'Live component' },
    { id: 'instance-bin', assetId: 'asset-bin', name: 'Recycled component' },
    { id: 'instance-history', assetId: 'asset-history', name: 'Archived component' },
    { id: 'instance-missing', assetId: 'asset-gone', name: 'Missing component' },
    { id: 'instance-legacy', label: 'Legacy marker' }
  ]
} });

assert.strictEqual(response.type, 'component-verification-result');
const statusById = Object.fromEntries(response.results.map(item => [item.instanceId, item.status]));
assert.strictEqual(statusById['instance-live'], 'available');
assert.strictEqual(statusById['instance-bin'], 'recycled');
assert.strictEqual(statusById['instance-history'], 'history');
assert.strictEqual(statusById['instance-missing'], 'missing');
assert.strictEqual(statusById['instance-legacy'], 'legacy');
console.log('component-library-worker: all five reference states passed');
