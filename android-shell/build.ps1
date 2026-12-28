$ErrorActionPreference="Stop"
$PSNativeCommandUseErrorActionPreference=$true
$jdk="$env:USERPROFILE\.jdks\ms-17.0.18\bin"
node build.cjs
node android-shell/assets.cjs
Push-Location .local-android
try {
$tools=".\android-15"
$jar="android-35\android.jar"
New-Item -ItemType Directory -Force res/drawable-nodpi,classes | Out-Null
Copy-Item ../android-shell/res/* res -Recurse -Force
Copy-Item ../art/icon.png res/drawable-nodpi/stompwood.png
& "$jdk\javac.exe" --release 8 -cp $jar -d classes ../android-shell/GameActivity.java
& "$jdk\jar.exe" cf activity.jar -C classes .
& "$jdk\java.exe" -cp "$tools\lib\d8.jar" com.android.tools.r8.D8 --min-api 26 --lib $jar activity.jar
& "$tools\aapt.exe" package -f -M ../android-shell/AndroidManifest.xml -I $jar -S res -A assets -F unsigned.apk
& "$tools\aapt.exe" add unsigned.apk classes.dex
& "$tools\zipalign.exe" -f 4 unsigned.apk aligned.apk
if(!(Test-Path release.p12)){
  [Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(36)) | Set-Content -Encoding ascii release.pass
  & "$jdk\keytool.exe" -genkeypair -keystore release.p12 -storepass:file release.pass -alias stompwood -keyalg RSA -keysize 3072 -validity 12000 -dname "CN=Stompwood"
}
& "$jdk\java.exe" -jar "$tools\lib\apksigner.jar" sign --ks release.p12 --ks-pass file:release.pass --v4-signing-enabled false --out Stompwood.apk aligned.apk
& "$jdk\java.exe" -jar "$tools\lib\apksigner.jar" verify --verbose Stompwood.apk
Copy-Item Stompwood.apk ../guide/Stompwood.apk
Get-FileHash Stompwood.apk
} finally {Pop-Location}
