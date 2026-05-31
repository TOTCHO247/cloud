const { spawn } = require('child_process');
const path = require('path');

console.log('Starting Team Cloud Workspace local development services...');

// 1. Start WebSocket Realtime Server
const wsServer = spawn('node', [`"${path.join(__dirname, 'realtime-server.js')}"`], {
  stdio: 'inherit',
  shell: true
});

// 2. Start Next.js Development Server
const nextDev = spawn('npx', ['next', 'dev', '--hostname', '0.0.0.0'], {
  stdio: 'inherit',
  shell: true
});

process.on('SIGINT', () => {
  wsServer.kill();
  nextDev.kill();
  process.exit();
});
