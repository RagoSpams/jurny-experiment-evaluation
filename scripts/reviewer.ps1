$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { throw 'Install Node.js 24 before launching.' }
if (-not (Get-Command docker -ErrorAction SilentlyContinue)) { throw 'Install and start Docker Desktop before launching.' }
if (-not (Test-Path -LiteralPath '.env.local')) { Copy-Item -LiteralPath '.env.example' -Destination '.env.local' }
npm ci
if ($LASTEXITCODE) { throw 'npm ci failed.' }
docker compose up -d db
if ($LASTEXITCODE) { throw 'Database startup failed. Check Docker Desktop.' }
for ($attempt = 0; $attempt -lt 30; $attempt++) {
  docker compose exec -T db pg_isready -U counterpart | Out-Null
  if ($LASTEXITCODE -eq 0) { break }
  Start-Sleep -Seconds 1
}
npm run db:migrate
if ($LASTEXITCODE) { throw 'Migration failed.' }
npm run demo:seed
if ($LASTEXITCODE) { throw 'Demo seeding failed.' }
npm run demo
