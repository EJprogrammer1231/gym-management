$ownerEmail = Read-Host "Owner email"
$securePassword = Read-Host "Owner password (12-72 characters)" -AsSecureString
$pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)

try {
    Set-Location C:\GMS\gym-management-system
    $env:GYM_OWNER_EMAIL = $ownerEmail
    $env:GYM_OWNER_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer)
    npm run create-owner --prefix server
    if ($LASTEXITCODE -ne 0) { throw "Owner setup failed. Check the error above." }
}
finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer)
    Remove-Item Env:\GYM_OWNER_EMAIL, Env:\GYM_OWNER_PASSWORD -ErrorAction SilentlyContinue
    $securePassword.Dispose()
}