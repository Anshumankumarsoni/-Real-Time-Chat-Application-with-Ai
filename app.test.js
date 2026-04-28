const http = require('http');
const assert = require('assert');

// ─── Simple test runner ───────────────────────────────────────────────────────
let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`  ✓ ${name}`);
    passed++;
  } catch (err) {
    console.error(`  ✗ ${name}`);
    console.error(`    ${err.message}`);
    failed++;
  }
}

// ─── Unit tests for sanitisation helpers ─────────────────────────────────────
// We extract the helpers by temporarily re-requiring the module
const { handleSocketEvents } = require('../server/socket/socketHandler');

console.log('\n── Socket Handler ──────────────────────────────────────────');
test('handleSocketEvents is a function', () => {
  assert.strictEqual(typeof handleSocketEvents, 'function');
});

// ─── Health endpoint test (integration) ──────────────────────────────────────
console.log('\n── Health Endpoint ─────────────────────────────────────────');
test('GET /health returns 200 with JSON body', (done) => {
  // Start a temporary server
  process.env.PORT = '3099';
  const server = require('../server/index');

  const req = http.get('http://localhost:3099/health', (res) => {
    let body = '';
    res.on('data', (chunk) => (body += chunk));
    res.on('end', () => {
      assert.strictEqual(res.statusCode, 200);
      const json = JSON.parse(body);
      assert.strictEqual(json.status, 'ok');
      assert.ok(typeof json.uptime === 'number');
      server.close();
    });
  });

  req.on('error', (err) => {
    server.close();
    throw err;
  });
});

// ─── Summary ──────────────────────────────────────────────────────────────────
setTimeout(() => {
  console.log(`\n── Results ─────────────────────────────────────────────────`);
  console.log(`   Passed: ${passed}`);
  console.log(`   Failed: ${failed}`);
  if (failed > 0) process.exit(1);
  else process.exit(0);
}, 1500);
