$ErrorActionPreference="Stop"
$PSNativeCommandUseErrorActionPreference=$true
if (Test-Path "$env:USERPROFILE\.jdks\ms-17.0.18") { $env:JAVA_HOME="$env:USERPROFILE\.jdks\ms-17.0.18" }
if (Test-Path .local-android/sdk) { $env:ANDROID_HOME="$pwd\.local-android\sdk" }
$gradle=(Get-ChildItem "$env:USERPROFILE/.gradle/wrapper/dists/gradle-8.9-bin" -Recurse -Filter gradle.bat -ErrorAction SilentlyContinue | Select-Object -First 1).FullName
if (!$gradle) { $gradle="gradle.bat" }
if (!(Test-Path .local-android/release.p12) -or !(Test-Path .local-android/release.pass)) { throw "Original release key required." }
node android-shell/assets.cjs
New-Item -ItemType Directory -Force .local-android/generated-res/drawable-nodpi | Out-Null
Copy-Item art/icon.png .local-android/generated-res/drawable-nodpi/stompwood.png
& $gradle -p android-shell --max-workers 4 --console=plain assembleRelease
$signer="$env:ANDROID_HOME/build-tools/35.0.0/lib/apksigner.jar"
$apk=".local-android/Stompwood.apk"
& "$env:JAVA_HOME/bin/java.exe" -jar $signer sign --ks .local-android/release.p12 --ks-pass file:.local-android/release.pass --v4-signing-enabled false --out $apk android-shell/build/outputs/apk/release/Stompwood-release-unsigned.apk
$report=& "$env:JAVA_HOME/bin/java.exe" -jar $signer verify --verbose --print-certs $apk
if (!($report -match 'SHA-1 digest: f30082e0dd016b45ed65e680765ae3521c89d1ce')) { throw "Signing certificate does not match Android OAuth registration." }
Copy-Item $apk guide/Stompwood.apk
Get-FileHash $apk
