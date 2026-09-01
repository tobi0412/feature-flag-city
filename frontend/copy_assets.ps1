$ErrorActionPreference = "Stop"

$publicModels = "c:\Users\tobia\Desktop\feature-flag-city\frontend\public\models"

# Copy nature
Write-Host "Copying nature models..."
Copy-Item -Path "c:\Users\tobia\Desktop\feature-flag-city\kenney\nature\Models\GLTF format\*.glb" -Destination $publicModels -Force

# Copy industrial city with prefix
Write-Host "Copying industrial city models..."
Get-ChildItem -Path "c:\Users\tobia\Desktop\feature-flag-city\kenney\industrial_city\Models\GLB format\*.glb" | ForEach-Object {
    $newName = "industrial-" + $_.Name
    Copy-Item -Path $_.FullName -Destination (Join-Path $publicModels $newName) -Force
}

# Copy industrial textures
Write-Host "Copying industrial textures..."
Get-ChildItem -Path "c:\Users\tobia\Desktop\feature-flag-city\kenney\industrial_city\Models\Textures\*.png" | ForEach-Object {
    $newName = "industrial-" + $_.Name
    Copy-Item -Path $_.FullName -Destination (Join-Path $publicModels $newName) -Force
}

# Copy suburb city models
Write-Host "Copying suburb city models..."
Get-ChildItem -Path "c:\Users\tobia\Desktop\feature-flag-city\Models\GLB format\*.glb" | ForEach-Object {
    $newName = "suburb-" + $_.Name
    Copy-Item -Path $_.FullName -Destination (Join-Path $publicModels $newName) -Force
}

# Copy suburb city textures
Write-Host "Copying suburb textures..."
Get-ChildItem -Path "c:\Users\tobia\Desktop\feature-flag-city\Models\Textures\*.png" | ForEach-Object {
    $newName = "suburb-" + $_.Name
    Copy-Item -Path $_.FullName -Destination (Join-Path $publicModels $newName) -Force
}

Write-Host "Done!"
