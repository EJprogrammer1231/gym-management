$ErrorActionPreference = 'Stop'

$projectRoot = 'C:\GMS\gym-management-system'
$previousMongoUri = $env:MONGODB_URI
$previousOwnerEmail = $env:GYM_OWNER_EMAIL
$previousOwnerPassword = $env:GYM_OWNER_PASSWORD
$secureMongoUri = $null
$secureOwnerPassword = $null
$mongoUriPointer = [IntPtr]::Zero
$ownerPasswordPointer = [IntPtr]::Zero
$mongoUriText = $null
$ownerPasswordText = $null
$originalLocation = Get-Location

try {
    if (-not (Test-Path (Join-Path $projectRoot 'server\package.json'))) {
        throw "Project not found at $projectRoot."
    }

    $ownerEmail = (Read-Host 'Owner email').Trim().ToLowerInvariant()
    if ($ownerEmail -notmatch '^[^\s@]+@[^\s@]+\.[^\s@]+$') {
        throw 'Enter a valid owner email.'
    }

    $secureMongoUri = Read-Host 'Production MongoDB URI (input is hidden)' -AsSecureString
    $mongoUriPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secureMongoUri)
    $mongoUriText = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($mongoUriPointer)
    $uriMatch = [regex]::Match($mongoUriText, '^(?<scheme>mongodb(?:\+srv)?)://(?<authority>[^/?#]+)(?<path>/[^?#]*)?(?:[?#].*)?$')
    if (-not $uriMatch.Success) {
        throw 'The MongoDB URI is invalid.'
    }

    $authority = $uriMatch.Groups['authority'].Value
    $atIndex = $authority.LastIndexOf('@')
    $hostList = if ($atIndex -ge 0) { $authority.Substring($atIndex + 1) } else { $authority }
    $firstHost = $hostList.Split(',')[0]
    if ($firstHost.StartsWith('[')) {
        $hostName = $firstHost.Split(']')[0].TrimStart('[')
    } else {
        $hostName = $firstHost.Split(':')[0]
    }
    $databaseName = [Uri]::UnescapeDataString($uriMatch.Groups['path'].Value.Trim('/'))

    if ([string]::IsNullOrWhiteSpace($databaseName)) {
        throw 'The MongoDB URI must include a database name.'
    }
    if ($hostName -in @('localhost', '127.0.0.1', '::1') -or $hostName.EndsWith('.localhost')) {
        throw 'A local MongoDB host is not allowed for this production setup.'
    }

    Write-Host "Target host: $hostName"
    Write-Host "Target database: $databaseName"
    if ((Read-Host 'Type the exact database name to confirm') -cne $databaseName) {
        throw 'Database confirmation did not match; no account was created.'
    }
    if ((Read-Host 'Type CREATE OWNER to continue') -cne 'CREATE OWNER') {
        throw 'Confirmation did not match; no account was created.'
    }

    $secureOwnerPassword = Read-Host 'Owner password (12-72 characters, input is hidden)' -AsSecureString
    $ownerPasswordPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secureOwnerPassword)
    $ownerPasswordText = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ownerPasswordPointer)
    if ($ownerPasswordText.Length -lt 12 -or $ownerPasswordText.Length -gt 72) {
        throw 'Owner password must be 12-72 characters.'
    }

    $env:MONGODB_URI = $mongoUriText
    $env:GYM_OWNER_EMAIL = $ownerEmail
    $env:GYM_OWNER_PASSWORD = $ownerPasswordText
    Set-Location $projectRoot
    npm run create-owner --prefix server
    if ($LASTEXITCODE -ne 0) {
        throw 'Owner setup failed. Check the error above; no credentials were printed by this helper.'
    }
}
finally {
    if ($mongoUriPointer -ne [IntPtr]::Zero) {
        [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($mongoUriPointer)
    }
    if ($ownerPasswordPointer -ne [IntPtr]::Zero) {
        [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ownerPasswordPointer)
    }
    if ($null -ne $secureMongoUri) { $secureMongoUri.Dispose() }
    if ($null -ne $secureOwnerPassword) { $secureOwnerPassword.Dispose() }

    if ($null -eq $previousMongoUri) { Remove-Item Env:\MONGODB_URI -ErrorAction SilentlyContinue } else { $env:MONGODB_URI = $previousMongoUri }
    if ($null -eq $previousOwnerEmail) { Remove-Item Env:\GYM_OWNER_EMAIL -ErrorAction SilentlyContinue } else { $env:GYM_OWNER_EMAIL = $previousOwnerEmail }
    if ($null -eq $previousOwnerPassword) { Remove-Item Env:\GYM_OWNER_PASSWORD -ErrorAction SilentlyContinue } else { $env:GYM_OWNER_PASSWORD = $previousOwnerPassword }

    Set-Location $originalLocation
    $mongoUriText = $null
    $ownerPasswordText = $null
}
