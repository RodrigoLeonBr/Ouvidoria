# Constrói as imagens aqui (máquina forte) e monta deploy/pacote/ para levar ao servidor fraco, que não compila.
# Uso: pwsh deploy/save.ps1
# Resultado: deploy/pacote/ com ouvidoria-deploy.tar, docker-compose.yml, load.sh, db-import.sh e env.example.
$ErrorActionPreference = "Stop"
$deploy = $PSScriptRoot
$root   = Split-Path $deploy -Parent
$pacote = Join-Path $deploy "pacote"

function Invoke-Docker {
  param([Parameter(ValueFromRemainingArguments)]$a)
  & docker @a
  if ($LASTEXITCODE -ne 0) { throw "docker $($a -join ' ') falhou" }
}

# --provenance=false: evita manifest list de atestação que docker load antigo rejeita
Write-Host "==> build ouvidoria-deploy-api:latest (Node + build do frontend)" -ForegroundColor Cyan
Invoke-Docker build --provenance=false -f (Join-Path $deploy "Dockerfile") -t ouvidoria-deploy-api:latest $root

# a web copia o dist de dentro da imagem da API: a API precisa estar construída antes
Write-Host "==> build ouvidoria-deploy-web:latest (nginx + dist)" -ForegroundColor Cyan
Invoke-Docker build --provenance=false -f (Join-Path $deploy "Dockerfile.web") -t ouvidoria-deploy-web:latest $root

# o banco vai junto: o servidor não precisa de internet nem de MariaDB instalado
Write-Host "==> pull mariadb:11.8" -ForegroundColor Cyan
Invoke-Docker pull mariadb:11.8

if (Test-Path $pacote) { Remove-Item $pacote -Recurse -Force }
New-Item -ItemType Directory $pacote | Out-Null

$tar = Join-Path $pacote "ouvidoria-deploy.tar"
Write-Host "==> save -> $tar" -ForegroundColor Cyan
Invoke-Docker save "-o" $tar ouvidoria-deploy-api:latest ouvidoria-deploy-web:latest mariadb:11.8

# .sh precisa de fim de linha LF (CRLF do Windows quebra o shebang no Linux)
foreach ($f in "docker-compose.yml", "load.sh", "db-import.sh", "env.example") {
  $txt = (Get-Content (Join-Path $deploy $f) -Raw) -replace "`r`n", "`n"
  [IO.File]::WriteAllText((Join-Path $pacote $f), $txt, (New-Object Text.UTF8Encoding $false))
}

$mb = [math]::Round((Get-Item $tar).Length / 1MB, 1)
Write-Host "OK: $pacote ($mb MB no .tar)" -ForegroundColor Green
Write-Host "Copie a pasta pacote/ para o servidor, crie o .env a partir de env.example e rode: sh load.sh"
Write-Host "Para levar os dados: pwsh deploy/db-export.ps1 e copie o arquivo .enc junto (veja docs/DEPLOY.md)."
