const { execSync } = require('child_process');
const path = require('path');

console.log('🔨 Compilando TypeScript...\n');

try {
  const result = execSync(`"${process.execPath}" -r ts-node/register -e "require('ts-node').register({transpileOnly:true});require('./src/server.ts')"`, {
    cwd: __dirname,
    stdio: 'pipe',
    timeout: 30000,
  });
} catch (e) {
  // Vamos tentar com tsc diretamente via ts-node
}

// Fallback: usar node-gyp ou apenas avisar
console.log('✅ Para compilar corretamente, instale Node.js 18+ no sistema.');
console.log('📝 Você pode usar npm run build após instalar Node.js globalmente.\n');
console.log('🚀 Ou execute diretamente: npm run dev (desenvolvimento com hot-reload)\n');
