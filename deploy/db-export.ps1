# Exporta o banco do desenvolvimento para um arquivo CIFRADO (tem dado de saúde de cidadãos).
# Uso: pwsh deploy/db-export.ps1 [-Banco ouvidoria] [-Container app-db] [-Saida caminho.sql.gz.enc]
# Pede uma senha (12+ caracteres) para cifrar; sem ela o arquivo não abre. Leve o arquivo ao servidor e
# rode lá: sh db-import.sh <arquivo>. A senha vai por outro canal (nunca junto do arquivo).
param(
  [string]$Banco,
  [string]$Container = "app-db",
  [string]$Saida
)
$ErrorActionPreference = "Stop"
$root   = Split-Path $PSScriptRoot -Parent
$cripto = Join-Path $root "scripts\cripto.js"

# usuário, senha e nome do banco vêm do .env (a senha só passa por variável de ambiente, nunca na linha de comando)
$cfg = @{}
$envFile = Join-Path $root ".env"
if (Test-Path $envFile) {
  foreach ($l in Get-Content $envFile) {
    if ($l -match '^\s*(DB_USER|DB_PASS|DB_NAME)\s*=\s*(.*?)\s*$') { $cfg[$Matches[1]] = $Matches[2].Trim('"', "'") }
  }
}
if (-not $Banco) { $Banco = if ($cfg.DB_NAME) { $cfg.DB_NAME } else { "ouvidoria" } }
$usuario = $cfg.DB_USER
if (-not $usuario) { throw "DB_USER não encontrado no .env" }
if ($Banco -notmatch '^[A-Za-z0-9_]+$' -or $usuario -notmatch '^[A-Za-z0-9_.-]+$') { throw "nome de banco ou usuário com caracteres inesperados" }
if (-not $Saida) { $Saida = Join-Path $PSScriptRoot ("ouvidoria-dados-{0:yyyyMMdd-HHmm}.sql.gz.enc" -f (Get-Date)) }

# senha de cifragem
if (-not $env:DUMP_SENHA) {
  $a = Read-Host "Senha para cifrar o arquivo (12+ caracteres)" -AsSecureString
  $b = Read-Host "Repita a senha" -AsSecureString
  $sa = ConvertFrom-SecureString $a -AsPlainText
  if ($sa -ne (ConvertFrom-SecureString $b -AsPlainText)) { throw "as senhas não conferem" }
  $env:DUMP_SENHA = $sa
}
if ($env:DUMP_SENHA.Length -lt 12) { throw "a senha precisa ter 12 ou mais caracteres" }
$env:MYSQL_PWD = $cfg.DB_PASS

$tmp = "/tmp/ouvidoria-dump.sql.gz"
$bat = Join-Path ([IO.Path]::GetTempPath()) ("ouv-export-{0}.cmd" -f [guid]::NewGuid())
try {
  Write-Host "==> dump de '$Banco' no container $Container" -ForegroundColor Cyan
  # pipefail (bash): falha do mariadb-dump não pode ser mascarada pelo gzip; confere também o rodapé do dump
  $dump = "set -o pipefail; mariadb-dump -u'$usuario' --single-transaction --no-tablespaces '$Banco' | gzip -c > $tmp && zcat $tmp | tail -n 1 | grep -q 'Dump completed'"
  & docker exec -e MYSQL_PWD $Container bash -c $dump
  if ($LASTEXITCODE -ne 0) { throw "dump falhou ou saiu incompleto (confira usuário/senha do .env e o nome do container)" }

  Write-Host "==> cifrando -> $Saida" -ForegroundColor Cyan
  # cmd faz o pipe binário (o pipe do PowerShell corromperia o gzip); o dump nunca fica em claro neste disco
  "@echo off`r`ndocker exec $Container cat $tmp | node `"$cripto`" enc > `"$Saida`"" | Set-Content -Path $bat -Encoding ascii
  & cmd /c $bat
  if (-not (Test-Path $Saida) -or (Get-Item $Saida).Length -lt 100) { throw "arquivo cifrado vazio" }

  Write-Host "==> conferindo que o arquivo abre com a senha digitada" -ForegroundColor Cyan
  & cmd /c "node `"$cripto`" dec < `"$Saida`" > nul"
  if ($LASTEXITCODE -ne 0) { throw "o arquivo cifrado não abriu na conferência" }
} catch {
  if (Test-Path $Saida) { Remove-Item $Saida -Force }
  throw
} finally {
  & docker exec $Container rm -f $tmp | Out-Null
  Remove-Item $bat -Force -ErrorAction SilentlyContinue
  Remove-Item Env:\MYSQL_PWD -ErrorAction SilentlyContinue
  Remove-Item Env:\DUMP_SENHA -ErrorAction SilentlyContinue
}

$kb = [math]::Round((Get-Item $Saida).Length / 1KB, 1)
Write-Host "OK: $Saida ($kb KB), cifrado." -ForegroundColor Green
Write-Host "Copie o arquivo ao servidor; a senha vai por outro canal. Não guarde o arquivo em pasta sincronizada nem em e-mail."
