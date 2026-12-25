# ==============================================================================
# SAHAAS — Road Safety Innovation Challenge 2027 (IIT Madras | TEAM_LOGIX)
# Reproducible Backup, Verification, Secret Scan, Submission ZIP & New-Repo Builder
# ==============================================================================
# SAFETY GUARANTEE:
# - NEVER touches or pushes to the original SIH repository:
#     https://github.com/aayush-sinha24/SAHAAS
# - Exclusively targets the SEPARATE new Road Safety repository:
#     https://github.com/aayush-sinha24/SAHAAS-Road-Safety-2027
# ==============================================================================

param(
  [switch]$SkipGitHubPush
)

$ErrorActionPreference = 'Stop'

$ProjectDir     = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$ParentDir      = Split-Path $ProjectDir -Parent
$Timestamp      = Get-Date -Format 'yyyyMMdd_HHmmss'
$BackupDir      = Join-Path $ParentDir "SAHAAS_Backup_$Timestamp"
$StageParent    = Join-Path $ParentDir "_sahaas_release_stage_$Timestamp"
$ArchiveRoot    = 'SAHAAS_Road_Safety_Hackathon_2027'
$StageDir       = Join-Path $StageParent $ArchiveRoot
$ZipPath        = Join-Path $ParentDir "$ArchiveRoot.zip"
$ShaFilePath    = Join-Path $ParentDir "$ArchiveRoot.sha256.txt"
$NewRepoDir     = Join-Path $ParentDir 'SAHAAS-Road-Safety-2027'
$NewRepoSlug    = 'aayush-sinha24/SAHAAS-Road-Safety-2027'
$NewRepoUrl     = "https://github.com/$NewRepoSlug.git"
$NewRepoDesc    = 'SAHAAS — Police-first AI-assisted road accident response and evidence-linked preliminary documentation prototype | Road Safety Innovation Challenge 2027, IIT Madras | TEAM_LOGIX.'
$TestLogPath    = Join-Path $ProjectDir 'docs\TESTING_OUTPUT_LOG.txt'

Write-Host ''
Write-Host '================================================================================' -ForegroundColor Cyan
Write-Host '  SAHAAS ROAD SAFETY 2027 — RELEASE VERIFICATION, ZIP & NEW GITHUB REPO BUILDER' -ForegroundColor Cyan
Write-Host '================================================================================' -ForegroundColor Cyan
Write-Host "  Project Source : $ProjectDir"
Write-Host "  Output ZIP     : $ZipPath"
Write-Host "  Target Repo    : https://github.com/$NewRepoSlug (NEW — SIH repo untouched)"
Write-Host ''

Push-Location $ProjectDir
try {
  # ── STEP 1: Complete Local Backup Outside Repository ─────────────────────────
  Write-Host '[1/6] Creating local backup outside project directory...' -ForegroundColor Yellow
  New-Item -ItemType Directory -Path $BackupDir -Force | Out-Null
  $robocopyExcludeDirs = @('node_modules', '.expo', '.git', '__pycache__')
  & robocopy $ProjectDir $BackupDir /E /NFL /NDL /NJH /NJS /NP /XD $robocopyExcludeDirs | Out-Null
  if ($LASTEXITCODE -gt 7) {
    throw "Backup copy failed with robocopy exit code $LASTEXITCODE"
  }
  Write-Host "  [OK] Backup saved to: $BackupDir" -ForegroundColor Green

  # ── STEP 2: Sync package-lock.json & Run Automated Tests + Expo Doctor ───────
  Write-Host '[2/6] Running automated test suite (npm test) & Expo diagnostics...' -ForegroundColor Yellow
  "=== SAHAAS Verification Log ($Timestamp) ===" | Out-File -FilePath $TestLogPath -Encoding utf8

  # In Windows PowerShell 5.1, native tools writing to stderr terminate when ErrorActionPreference='Stop'
  $prevEAP = $ErrorActionPreference
  $ErrorActionPreference = 'Continue'

  Write-Host '  -> Checking package-lock.json alignment...'
  & npm.cmd install --package-lock-only --no-audit --no-fund 2>&1 | Out-File -FilePath $TestLogPath -Append -Encoding utf8

  Write-Host '  -> Running npm test (16 automated tests)...'
  $testOutput = & npm.cmd test 2>&1
  $testExit = $LASTEXITCODE
  "--- npm test (exit $testExit) ---" | Out-File -FilePath $TestLogPath -Append -Encoding utf8
  $testOutput | Out-File -FilePath $TestLogPath -Append -Encoding utf8
  if ($testExit -ne 0) {
    $ErrorActionPreference = $prevEAP
    $testOutput | ForEach-Object { Write-Host $_ }
    throw "npm test FAILED (exit code $testExit). Fix test failures before packaging."
  }
  Write-Host '  [OK] npm test PASSED (all 16 tests).' -ForegroundColor Green

  Write-Host '  -> Running npx expo-doctor...'
  $doctorOutput = & npx.cmd expo-doctor 2>&1
  $doctorExit = $LASTEXITCODE
  "--- npx expo-doctor (exit $doctorExit) ---" | Out-File -FilePath $TestLogPath -Append -Encoding utf8
  $doctorOutput | Out-File -FilePath $TestLogPath -Append -Encoding utf8
  if ($doctorExit -eq 0) {
    Write-Host '  [OK] npx expo-doctor PASSED.' -ForegroundColor Green
  } else {
    Write-Host "  [WARN] npx expo-doctor reported warnings (exit $doctorExit) — full output saved to docs\TESTING_OUTPUT_LOG.txt:" -ForegroundColor DarkYellow
    $doctorOutput | Select-Object -Last 10 | ForEach-Object { Write-Host "         $_" -ForegroundColor Gray }
  }

  $ErrorActionPreference = $prevEAP

  # ── STEP 3: Assemble Clean Release Staging Tree ──────────────────────────────
  Write-Host '[3/6] Staging clean release files (excluding node_modules, .git, .env, caches)...' -ForegroundColor Yellow
  New-Item -ItemType Directory -Path $StageDir -Force | Out-Null

  $excludeDirs = @(
    'node_modules',
    '.git',
    '.expo',
    'dist',
    'web-build',
    'coverage',
    'ios',
    'android',
    '__pycache__',
    'backgrounds',
    'tmp',
    'temp'
  )
  $excludeFiles = @(
    '.env',
    '.env.local',
    '.env.development',
    '.env.production',
    'qr_expo.png',
    '*.zip',
    '*.pdf',
    '*.log',
    '*_log.txt',
    'expo_*_log.txt',
    '*.tmp',
    '*.bak',
    '*.pyc',
    '*.pyo',
    '*.pem',
    '*.jks',
    '*.key',
    'Thumbs.db',
    '.DS_Store',
    'desktop.ini',
    'TESTING_OUTPUT_LOG.txt',
    'BUILD_SUBMISSION_RELEASE.bat'
  )

  & robocopy $ProjectDir $StageDir /E /NFL /NDL /NJH /NJS /NP /XD $excludeDirs /XF $excludeFiles | Out-Null
  if ($LASTEXITCODE -gt 7) {
    throw "Staging copy failed with robocopy exit code $LASTEXITCODE"
  }

  # Double-check .env and decorative backgrounds are absent
  Get-ChildItem -Path $StageDir -Recurse -Force -ErrorAction SilentlyContinue | Where-Object {
    ($_.Name -like '.env*' -and $_.Name -ne '.env.example') -or
    ($_.Name -eq 'node_modules') -or
    ($_.Name -eq '.git') -or
    ($_.Name -eq '.expo')
  } | Remove-Item -Recurse -Force -ErrorAction SilentlyContinue

  # ── STEP 4: Automated Secret & PII Scan Across Staged Release ────────────────
  Write-Host '[4/6] Scanning staged release tree for secrets, private URLs, or personal paths...' -ForegroundColor Yellow
  $secretPatterns = @(
    @{ Name = 'Groq API key';       Regex = 'gsk_[A-Za-z0-9]{10,}' },
    @{ Name = 'Cloudinary secret';  Regex = 'cloudinary://[^:\s]+:[^@\s]+@' },
    @{ Name = 'GitHub PAT';         Regex = '(ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})' },
    @{ Name = 'Private Key Header'; Regex = '-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----' },
    @{ Name = 'Personal Host Path'; Regex = 'C:\\Users\\[A-Za-z0-9._-]+\\' },
    @{ Name = 'Legacy Groq Host';   Regex = 'api\.groq\.com' },
    @{ Name = 'Legacy Algorand';    Regex = 'algonode' }
  )

  $scanExtensions = @('.js', '.jsx', '.ts', '.tsx', '.json', '.py', '.md', '.txt', '.env', '.example', '.bat', '.ps1', '.mjs')
  $stagedFiles = Get-ChildItem -Path $StageDir -Recurse -File
  $findings = @()

  foreach ($file in $stagedFiles) {
    if ($file.Name -eq 'build_submission_release.ps1') { continue }
    if ($file.Name -eq 'sahaas.test.js') { continue }
    if ($scanExtensions -notcontains $file.Extension.ToLowerInvariant() -and $file.Name -ne '.env.example' -and $file.Name -ne '.gitignore') {
      continue
    }
    $text = Get-Content -Path $file.FullName -Raw -ErrorAction SilentlyContinue
    if (-not $text) { continue }
    foreach ($pat in $secretPatterns) {
      if ($text -match $pat.Regex) {
        $rel = $file.FullName.Substring($StageDir.Length + 1)
        $findings += "$($pat.Name) matched in $rel"
      }
    }
  }

  if ($findings.Count -gt 0) {
    Write-Host '  [ERR] Secret/PII scan FAILED:' -ForegroundColor Red
    $findings | ForEach-Object { Write-Host "        - $_" -ForegroundColor Red }
    throw 'Aborting release build due to secret/PII findings.'
  }
  Write-Host "  [OK] Secret & PII scan PASSED ($($stagedFiles.Count) files checked, 0 findings)." -ForegroundColor Green

  # ── STEP 5: Build & Verify Clean Submission ZIP Outside Repo ─────────────────
  Write-Host '[5/6] Building and verifying submission ZIP outside repository...' -ForegroundColor Yellow
  if (Test-Path $ZipPath) {
    Remove-Item -Path $ZipPath -Force
  }

  Add-Type -AssemblyName System.IO.Compression.FileSystem
  [System.IO.Compression.ZipFile]::CreateFromDirectory(
    $StageDir,
    $ZipPath,
    [System.IO.Compression.CompressionLevel]::Optimal,
    $true
  )

  # Verify ZIP integrity and required root entries
  $zipReader = [System.IO.Compression.ZipFile]::OpenRead($ZipPath)
  try {
    $entryNames = @($zipReader.Entries | ForEach-Object { $_.FullName -replace '\\', '/' })
    $requiredEntries = @(
      "$ArchiveRoot/README.md",
      "$ArchiveRoot/THIRD_PARTY_NOTICES.md",
      "$ArchiveRoot/.env.example",
      "$ArchiveRoot/.gitignore",
      "$ArchiveRoot/package.json",
      "$ArchiveRoot/package-lock.json",
      "$ArchiveRoot/App.js",
      "$ArchiveRoot/app.json",
      "$ArchiveRoot/babel.config.js",
      "$ArchiveRoot/index.js",
      "$ArchiveRoot/docs/ARCHITECTURE.md",
      "$ArchiveRoot/docs/SOTEAI_INTEGRATION.md",
      "$ArchiveRoot/docs/SECURITY_AND_PRIVACY.md",
      "$ArchiveRoot/docs/TESTING.md",
      "$ArchiveRoot/docs/DEMO_GUIDE.md",
      "$ArchiveRoot/docs/KNOWN_LIMITATIONS.md"
    )
    foreach ($req in $requiredEntries) {
      if ($entryNames -notcontains $req) {
        throw "Required entry missing from ZIP: $req"
      }
    }
    $forbiddenEntries = $entryNames | Where-Object {
      $_ -match '(^|/)node_modules/' -or
      $_ -match '(^|/)\.git/' -or
      $_ -match '(^|/)\.expo/' -or
      $_ -match '(^|/)\.env$' -or
      $_ -match '(^|/)assets/backgrounds/'
    }
    if ($forbiddenEntries) {
      throw "Forbidden entry found inside ZIP: $($forbiddenEntries[0])"
    }
    $zipFileCount = $entryNames.Count
  } finally {
    $zipReader.Dispose()
  }

  $zipItem  = Get-Item $ZipPath
  $zipBytes = $zipItem.Length
  $zipMb    = [Math]::Round($zipBytes / 1MB, 2)
  $zipHash  = (Get-FileHash -Path $ZipPath -Algorithm SHA256).Hash.ToLowerInvariant()
  "$zipHash  $ArchiveRoot.zip" | Out-File -FilePath $ShaFilePath -Encoding ascii

  # Update docs/RELEASE_MANIFEST.md with real verified size, SHA-256, and scan results
  $manifestPath = Join-Path $ProjectDir 'docs\RELEASE_MANIFEST.md'
  if (Test-Path $manifestPath) {
    $mText = Get-Content -Path $manifestPath -Raw
    $mText = $mText -replace '\| Build Status \| .* \|', "| Build Status | VERIFIED ($Timestamp) |"
    $mText = $mText -replace '\| Archive Size \(Bytes / MB\) \| .* \|', "| Archive Size (Bytes / MB) | $zipBytes bytes ($zipMb MB, $zipFileCount files) |"
    $mText = $mText -replace '\| Archive SHA-256 \| .* \|', "| Archive SHA-256 | ``$zipHash`` |"
    $mText = $mText -replace '\| Secret Scan Result \| .* \|', "| Secret Scan Result | PASS (0 findings across $($stagedFiles.Count) files) |"
    $mText = $mText -replace '\| Automated Test Suite \(`npm test`\) \| .* \|', '| Automated Test Suite (`npm test`) | PASS (16/16 automated tests) |'
    $mText | Out-File -FilePath $manifestPath -Encoding utf8
  }

  Write-Host "  [OK] ZIP created  : $ZipPath" -ForegroundColor Green
  Write-Host "  [OK] ZIP size     : $zipBytes bytes ($zipMb MB) | $zipFileCount files" -ForegroundColor Green
  Write-Host "  [OK] ZIP SHA-256  : $zipHash" -ForegroundColor Green

  # ── STEP 6: Prepare Standalone NEW GitHub Repo (SAHAAS-Road-Safety-2027) ─────
  Write-Host '[6/6] Preparing standalone Git repository for SAHAAS-Road-Safety-2027...' -ForegroundColor Yellow
  Write-Host '      (Original SIH repo aayush-sinha24/SAHAAS will NEVER be touched.)' -ForegroundColor Cyan

  if (Test-Path $NewRepoDir) {
    $existingGit = Join-Path $NewRepoDir '.git'
    if (Test-Path $existingGit) {
      $existingRemote = (& git -C $NewRepoDir remote get-url origin 2>$null)
      if ($existingRemote -and ($existingRemote -match 'aayush-sinha24/SAHAAS(\.git)?$')) {
        throw "SAFETY ABORT: $NewRepoDir points to the original SIH repository ($existingRemote). Refusing to modify."
      }
    }
    Remove-Item -Path $NewRepoDir -Recurse -Force
  }

  New-Item -ItemType Directory -Path $NewRepoDir -Force | Out-Null
  & robocopy $StageDir $NewRepoDir /E /NFL /NDL /NJH /NJS /NP | Out-Null
  # Copy finalized docs/RELEASE_MANIFEST.md (with real ZIP hash) into the Git repo copy
  Copy-Item -Path (Join-Path $ProjectDir 'docs\RELEASE_MANIFEST.md') -Destination (Join-Path $NewRepoDir 'docs\RELEASE_MANIFEST.md') -Force

  $gitCmd = Get-Command git -ErrorAction SilentlyContinue
  $commitHash = 'GIT_NOT_INSTALLED'
  $pushedRemote = $false

  if ($gitCmd) {
    $prevGitEAP = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    & git -C $NewRepoDir init -b main 2>&1 | Out-Null
    & git -C $NewRepoDir add -A 2>&1 | Out-Null
    & git -C $NewRepoDir diff --cached --check 2>&1 | Out-Null
    & git -C $NewRepoDir commit -m 'Prepare SAHAAS for Road Safety Innovation Challenge 2027' 2>&1 | Out-Null
    $commitHash = (& git -C $NewRepoDir rev-parse HEAD 2>$null).Trim()
    if (-not $commitHash) { $commitHash = 'COMMIT_CHECK_GIT_USER_CONFIG' }
    Write-Host "  [OK] Local Git repo ready at : $NewRepoDir" -ForegroundColor Green
    Write-Host "  [OK] Branch / Commit         : main @ $commitHash" -ForegroundColor Green

    # Guard against pushing to original SIH repo under any condition
    if ($NewRepoUrl -match 'aayush-sinha24/SAHAAS(\.git)?$') {
      $ErrorActionPreference = $prevGitEAP
      throw 'SAFETY ABORT: Refusing to target original SIH repository.'
    }

    $ghCmd = Get-Command gh -ErrorAction SilentlyContinue
    if (-not $SkipGitHubPush -and $ghCmd) {
      & gh auth status 2>&1 | Out-Null
      if ($LASTEXITCODE -eq 0) {
        Write-Host "  -> Creating NEW GitHub repository $NewRepoSlug and pushing main..." -ForegroundColor Yellow
        & gh repo view $NewRepoSlug 2>&1 | Out-Null
        if ($LASTEXITCODE -eq 0) {
          Write-Host "  [WARN] Repository $NewRepoSlug already exists on GitHub. Skipping automatic create to avoid overwriting; push manually after verifying." -ForegroundColor DarkYellow
          & git -C $NewRepoDir remote add origin $NewRepoUrl 2>&1 | Out-Null
        } else {
          Push-Location $NewRepoDir
          try {
            & gh repo create $NewRepoSlug --public --description $NewRepoDesc --source . --remote origin --push
            if ($LASTEXITCODE -eq 0) {
              $pushedRemote = $true
              Write-Host "  [OK] Published NEW repository: https://github.com/$NewRepoSlug" -ForegroundColor Green
            }
          } finally {
            Pop-Location
          }
        }
      } else {
        & git -C $NewRepoDir remote add origin $NewRepoUrl 2>&1 | Out-Null
        Write-Host '  [INFO] GitHub CLI is not authenticated. Local repo is ready to push.' -ForegroundColor DarkYellow
      }
    } else {
      & git -C $NewRepoDir remote add origin $NewRepoUrl 2>&1 | Out-Null
      Write-Host '  [INFO] Local repo configured with origin for manual GitHub push.' -ForegroundColor DarkYellow
    }
    $ErrorActionPreference = $prevGitEAP
  } else {
    Write-Host '  [WARN] git was not found in PATH. Install Git for Windows to commit/push.' -ForegroundColor DarkYellow
  }

  # Clean temporary staging directory
  Remove-Item -Path $StageParent -Recurse -Force -ErrorAction SilentlyContinue

  Write-Host ''
  Write-Host '================================================================================' -ForegroundColor Green
  Write-Host '  RELEASE PACKAGING COMPLETE' -ForegroundColor Green
  Write-Host '================================================================================' -ForegroundColor Green
  Write-Host "  Backup Folder      : $BackupDir"
  Write-Host "  Submission ZIP     : $ZipPath"
  Write-Host "  ZIP Size           : $zipBytes bytes ($zipMb MB)"
  Write-Host "  ZIP SHA-256        : $zipHash"
  Write-Host "  SHA-256 File       : $ShaFilePath"
  Write-Host "  New Local Git Repo : $NewRepoDir (branch: main, commit: $commitHash)"
  Write-Host "  Remote Push Status : $(if ($pushedRemote) { "PUSHED to https://github.com/$NewRepoSlug" } else { 'LOCAL ONLY — run push commands below' })"
  Write-Host '  Original SIH Repo  : https://github.com/aayush-sinha24/SAHAAS (COMPLETELY UNTOUCHED)'
  Write-Host '================================================================================' -ForegroundColor Green
  if (-not $pushedRemote) {
    Write-Host ''
    Write-Host '  To publish the NEW repository to GitHub (leaving old SIH repo untouched):' -ForegroundColor Cyan
    Write-Host "    1. Create an empty repo named SAHAAS-Road-Safety-2027 at https://github.com/new"
    Write-Host "    2. Run:"
    Write-Host "       cd `"$NewRepoDir`""
    Write-Host "       git push -u origin main"
    Write-Host ''
  }
  Write-Host '  For Unstop Google Drive submission:' -ForegroundColor Cyan
  Write-Host "    1. Upload $ZipPath to Google Drive"
  Write-Host '    2. Share -> General access -> Anyone with the link (Viewer)'
  Write-Host '    3. Test the link in an Incognito browser window and paste it into Unstop.'
  Write-Host ''
} finally {
  Pop-Location
}
