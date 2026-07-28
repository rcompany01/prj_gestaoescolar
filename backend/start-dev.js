#!/usr/bin/env node

const { spawn } = require('child_process');
const path = require('path');

console.log('🚀 SchoolHub Backend - Iniciando...\n');

// Executar servidor em modo produção (já compilado)
const server = spawn('node', ['dist/server.js'], {
  cwd: __dirname,
  stdio: 'inherit',
  shell: true,
});

server.on('close', (code) => {
  console.log(`\n❌ Servidor encerrado com código ${code}`);
  process.exit(code);
});
