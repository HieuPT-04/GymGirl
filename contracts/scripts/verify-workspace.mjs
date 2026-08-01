import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const contractsDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const repositoryDir = path.resolve(contractsDir, '..');

const steps = [
  {
    label: 'Admin Web · test',
    cwd: path.join(repositoryDir, 'frontend', 'admin-web'),
    command: 'npm',
    args: ['test', '--', '--run'],
  },
  {
    label: 'Admin Web · build',
    cwd: path.join(repositoryDir, 'frontend', 'admin-web'),
    command: 'npm',
    args: ['run', 'build'],
  },
  {
    label: 'Mobile · typecheck',
    cwd: path.join(repositoryDir, 'frontend', 'mobile'),
    command: 'npx',
    args: ['tsc', '--noEmit'],
  },
  {
    label: 'Mobile · Expo Web export',
    cwd: path.join(repositoryDir, 'frontend', 'mobile'),
    command: 'npx',
    args: ['expo', 'export', '--platform', 'web', '--output-dir', 'dist-web-check'],
  },
  {
    label: 'Shared contracts · typecheck',
    cwd: contractsDir,
    command: 'npm',
    args: ['run', 'typecheck'],
  },
  {
    label: 'Docker/Testcontainers · readiness',
    cwd: contractsDir,
    command: 'docker',
    args: ['info', '--format', '{{.ServerVersion}}'],
  },
  {
    label: 'Backend · full unit/integration/E2E suite',
    cwd: repositoryDir,
    command: './mvnw',
    args: ['test'],
  },
  {
    label: 'Backend/API · integration readiness',
    cwd: contractsDir,
    command: 'node',
    args: ['scripts/integration-readiness.mjs'],
  },
];

const results = [];

for (const step of steps) {
  console.log(`\n${'='.repeat(72)}\n${step.label}\n${'='.repeat(72)}`);
  const result = spawnSync(step.command, step.args, {
    cwd: step.cwd,
    env: process.env,
    stdio: 'inherit',
  });
  const ok = result.status === 0;
  results.push({ label: step.label, ok });
  if (!ok) {
    console.error(`\n✗ ${step.label} thất bại.`);
    break;
  }
}

console.log(`\n${'='.repeat(72)}\nTỔNG KẾT\n${'='.repeat(72)}`);
for (const result of results) {
  console.log(`${result.ok ? '✓' : '✗'} ${result.label}`);
}

const failed = results.find((result) => !result.ok);
if (failed) {
  const remaining = steps.length - results.length;
  if (remaining > 0) {
    console.log(`– ${remaining} bước sau chưa chạy vì bước trước thất bại.`);
  }
  process.exitCode = 1;
} else {
  console.log('Toàn bộ kiểm tra workspace và API readiness đã đạt.');
}
