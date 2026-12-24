param(
  [string]$BackupDirectory = (Join-Path ([Environment]::GetFolderPath("MyDocuments")) "personal-tracker-backups")
)

$ErrorActionPreference = "Stop"

$envFileValues = @{}
$envFile = Join-Path (Split-Path -Parent $PSScriptRoot) ".env"

if (Test-Path -LiteralPath $envFile) {
  foreach ($line in Get-Content -LiteralPath $envFile) {
    if ($line -match '^\s*(DATABASE_URL_UNPOOLED|DATABASE_URL)\s*=\s*(.*?)\s*$') {
      $name = $Matches[1]
      $value = $Matches[2].Trim()
      if (
        ($value.StartsWith('"') -and $value.EndsWith('"')) -or
        ($value.StartsWith("'") -and $value.EndsWith("'"))
      ) {
        $value = $value.Substring(1, $value.Length - 2)
      }
      $envFileValues[$name] = $value
    }
  }
}

$connectionString = $env:DATABASE_URL_UNPOOLED
if ([string]::IsNullOrWhiteSpace($connectionString)) {
  $connectionString = $envFileValues["DATABASE_URL_UNPOOLED"]
}
if ([string]::IsNullOrWhiteSpace($connectionString)) {
  $connectionString = $env:DATABASE_URL
}
if ([string]::IsNullOrWhiteSpace($connectionString)) {
  $connectionString = $envFileValues["DATABASE_URL"]
}

if ([string]::IsNullOrWhiteSpace($connectionString)) {
  throw "Set DATABASE_URL_UNPOOLED or DATABASE_URL in the environment or project .env file."
}

try {
  $databaseHost = ([Uri]$connectionString).Host
} catch {
  throw "The database URL is invalid. Check the DATABASE_URL value without sharing it."
}

if ($databaseHost -match "-pooler") {
  throw "This URL uses Neon connection pooling. For pg_dump, set DATABASE_URL_UNPOOLED to the direct Neon URL (the host must not contain '-pooler')."
}

$pgDump = Get-Command "pg_dump" -ErrorAction SilentlyContinue
if (-not $pgDump) {
  throw "pg_dump was not found. Install PostgreSQL command-line tools and ensure pg_dump is on PATH."
}

New-Item -ItemType Directory -Path $BackupDirectory -Force | Out-Null
$timestamp = Get-Date -Format "yyyyMMdd-HHmmss"
$backupPath = Join-Path $BackupDirectory "personal-tracker-$timestamp.dump"

& $pgDump.Source `
  --format=custom `
  --no-owner `
  --no-acl `
  --dbname $connectionString `
  --file="$backupPath"

if ($LASTEXITCODE -ne 0) {
  throw "pg_dump failed with exit code $LASTEXITCODE."
}

Write-Host "Database backup created: $backupPath"
