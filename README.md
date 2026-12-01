# Word Pop: Definition 🫧

Read the word, then pop the bubble with the right meaning. For adults: four levels (Easy, Medium, Hard, Extreme) with 300 words each, Solo, Battle (2–4 players on one phone) and Teams (2 vs 2). Three wrong answers and you're out. Every word and its meaning is read aloud.

- `www/` – the game itself (this is what goes on Cloudflare, for iPhone and any browser)
- `.github/workflows/android-apk.yml` – builds the Android APK on GitHub automatically
- `package.json`, `capacitor.config.json` – settings the Android build uses
- `STORE-GUIDE.md` – step by step for Google Play and the App Store, with listing text
- `.github/workflows/ios-build.yml` – builds the iPhone and iPad app on GitHub and sends it to App Store Connect
- `assets/icon-1024.png` – App Store icon
- `android-res/` – the Android app icon (adaptive icon layers and older-style icons)
- `online-server/` – the online game server (Cloudflare); see section 4
- `www/online-config.js` – the online server's address
- `www/privacy.html` – the privacy policy page (fill in the two blanks before release)

---

## 1. Put it on GitHub

1. Go to github.com → **+** → **New repository**. Name it `word-pop-definition`. Make it **Public** (so the APK download link works for anyone). Tick **Add a README file**, then **Create repository**.
2. Upload the game: **Add file → Upload files**, choose **`word-pop-definition.zip`** (the zip itself, not unzipped), and **Commit changes**.
3. Add the build file: **Add file → Create new file**. In the name box type exactly `.github/workflows/android-apk.yml`, paste in the build file from the bottom of this guide, and **Commit changes**.

On a phone, do this in Safari or Chrome, not the GitHub app. On a computer you can instead unzip the package and drag in everything inside the `word-pop-definition` folder, including the hidden `.github` folder.

The first build unpacks the zip into the repository for you.

## 2. Get the Android APK

1. In the repo, open the **Actions** tab. "Build Android APK" starts by itself (about 5–8 minutes). If Actions asks you to enable workflows, tap enable.
2. When it shows a green check, go to the repo's **Releases** (on the main page) → **Word Pop: Definition (latest build)** → tap **WordPopDefinition.apk**.
3. Open the downloaded file on the Android phone. Android will ask to allow installs from your browser or files app. Allow it, then **Install**.

Every time you change a file on `main`, a fresh APK is built and replaces the old one on the same Releases page.

> This APK is for sharing directly. The Google Play Store needs a different, signed file: see `STORE-GUIDE.md` for how to turn that on and for both stores' steps.

If a build fails: **Actions** → the failed run → **build** → the step with the red ❌. The red lines near the bottom of that step say what went wrong.

## 3. Put it on Cloudflare (iPhone + any browser)

1. Sign in at dash.cloudflare.com → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**.
2. Pick the `word-pop-definition` GitHub repo.
3. Build settings:
   - Framework preset: **None**
   - Build command: *(leave empty)*
   - Build output directory: **`www`**
4. **Save and Deploy.** You get a link like `https://word-pop-definition.pages.dev`. Share that.

Do this after the first GitHub build has finished, so the `www` folder is in the repository. Cloudflare redeploys automatically whenever the GitHub repo changes, so one edit updates both the website and the APK.

### Install on iPhone
Open the Cloudflare link in **Safari** → **Share** → **Add to Home Screen**. It opens full-screen like an app and works offline after the first visit. The icon is labelled "Word Pop Def" because iPhones cut off longer names.

Tip: if words aren't read aloud on iPhone, check that the silent switch is off.

This is a web app installed from Safari. For the real App Store version, see `STORE-GUIDE.md` Part 2; GitHub's Mac machines build it.

## 4. Turn on online play (Cloudflare)

Online play (1 on 1, 2 on 2, up to 4, against anyone or with friends by code) needs a small game server. It's in the `online-server` folder and runs free on Cloudflare. You set it up once; every copy of the app then uses it.

1. Sign in at **dash.cloudflare.com** → **Workers & Pages** → **Create** → under **Workers**, choose **Import a repository** (it may say **Connect to Git**).
2. Pick the `word-pop-definition` GitHub repository.
3. Settings:
   - Project name: **word-pop-online**
   - **Advanced settings → Root directory / Path:** `online-server`
   - Build command: *(leave empty)*
   - Deploy command: `npx wrangler deploy` (usually already filled in)
4. **Deploy.** When it finishes, Cloudflare shows the server's address, something like `https://word-pop-online.yourname.workers.dev`.
5. Open that address in a browser. It should say **"Word Pop: Definition online server is running."**
6. Give the game that address, in one of two ways:
   - **Easiest:** send it to Claude, who puts it in the next zip for you.
   - **Yourself:** in GitHub, open `www/online-config.js`, tap the ✏️ pencil, paste the address between the quotes on the last line, and **Commit changes**. That rebuilds the app.

   If you set it yourself, keep in mind that uploading a game zip replaces this file. If the zip doesn't have your address in it, paste it in again afterwards.

7. Install the new APK (or reload the web version). In the menu, **Online** should no longer say "isn't switched on".

Cloudflare's free plan covers this. If the game ever gets very busy, Cloudflare stops new games for the rest of the day (UTC) instead of charging you.

### How online play works
- **Find players:** tap a level and the game matches you with anyone else waiting for the same type and level. "Up to 4" starts with 2 or 3 people if no fourth shows up within about 20 seconds.
- **Play friends:** each player has their own **friend code**, shown under Play friends. The game makes one the first time, and it stays the same on that phone. Players can type their own instead (4 to 8 letters or numbers) or tap **New** for a fresh one. Tapping a level opens a game with your code; **Copy invite** copies a message with the code to paste into a text. Friends tap **Online → Play friends**, type the code under "Or join a friend" and tap **Join**. In "Up to 4", the host can tap **Start now** once 2 or more are in. If someone else is already using the same code for a game at that moment, the game says so; tap **New** or wait a minute.
- **Rules:** everyone gets the same word at the same time and has 15 seconds. A right answer is +1, and the fastest right answer is +2. A wrong answer or running out of time is a miss, and 3 misses puts you out (you can keep watching). The first player to 10 points wins (first team to 15 in 2 on 2, with both players' points added together), or the last one left wins.
- **Leaving:** if someone leaves or loses their connection, they're out and the others keep playing.
- There's no chat. Players only see each other's names and scores.

---

## Updating the game
Edit `www/index.html`. Also change `VERSION` in `www/sw.js` (for example to `word-pop-definition-v2`) so installed phones pick up the change.

---

## The Android build file

Paste this as `.github/workflows/android-apk.yml`:

```yaml
name: Build Android APK

on:
  push:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: write

jobs:
  build:
    runs-on: ubuntu-24.04
    env:
      KEYSTORE_BASE64: ${{ secrets.KEYSTORE_BASE64 }}
      KEYSTORE_PASSWORD: ${{ secrets.KEYSTORE_PASSWORD }}
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0

      # Lets you upload the whole game as one zip from a phone: this unpacks it into the repository.
      # Phones often rename repeat downloads (word-pop-definition4.zip, word-pop-definition (1).zip),
      # so any zip whose name starts with word-pop-definition is accepted; the newest upload wins.
      - name: Unpack the uploaded game zip
        run: |
          Z=$(git log --diff-filter=AM --name-only --format= -- 'word-pop-definition*.zip' | while read -r f; do [ -f "$f" ] && echo "$f" && break; done)
          if [ -n "$Z" ]; then
            echo "Unpacking $Z"
            rm -rf /tmp/wpd && unzip -q -o "$Z" -d /tmp/wpd
            rm -rf /tmp/wpd/word-pop-definition/.github
            cp -r /tmp/wpd/word-pop-definition/. .
            git rm -q -- word-pop-definition*.zip
            git add -A
            git config user.name "github-actions[bot]"
            git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
            git commit -q -m "Unpack game files from $Z"
            git push
          else
            echo "No game zip to unpack"
          fi
          grep -c "voiceInfo" www/index.html && echo "Game version: has the voice fix" || echo "Game version: OLD (no voice fix)"

      - uses: actions/setup-node@v4
        with:
          node-version: 22

      - uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: 21

      - name: Install Capacitor
        run: npm install --no-audit --no-fund --legacy-peer-deps

      - name: Create Android project
        run: npx cap add android

      - name: Copy the game into the app
        run: npx cap sync android

      - name: Allow access to the phone's speech engine
        run: |
          M=android/app/src/main/AndroidManifest.xml
          grep -q TTS_SERVICE "$M" || sed -i 's#</manifest>#    <queries>\n        <intent>\n            <action android:name="android.intent.action.TTS_SERVICE" />\n        </intent>\n    </queries>\n</manifest>#' "$M"

      # Google Play needs a higher version number for every upload, so use the build number.
      - name: Set version number
        run: |
          G=android/app/build.gradle
          sed -i -E "s/versionCode [0-9]+/versionCode ${{ github.run_number }}/; s/versionName \"[^\"]*\"/versionName \"1.0.${{ github.run_number }}\"/" "$G"
          grep -E "versionCode|versionName" "$G"
          grep -E "Sdk" android/variables.gradle

      # The Word Pop: Definition icon, made ahead of time in the android-res folder (Android only).
      - name: Add app icon
        run: |
          R=android/app/src/main/res
          if [ -d android-res ]; then
            rm -f $R/mipmap-*/ic_launcher*.png $R/mipmap-*/ic_launcher*.webp
            cp -r android-res/. $R/
            echo "Word Pop: Definition icon added:"; ls $R/mipmap-anydpi-v26 $R/mipmap-xxxhdpi
          else
            echo "::warning::The android-res folder is missing, so the app has the default icon. Upload the newest word-pop-definition.zip."
          fi

      - name: Build APK (for sharing directly)
        working-directory: android
        run: |
          chmod +x gradlew
          ./gradlew assembleDebug --no-daemon --stacktrace

      - name: Rename APK
        run: cp android/app/build/outputs/apk/debug/app-debug.apk WordPopDefinition.apk

      # The Play Store file. Only runs once the two signing secrets are saved in the repository settings.
      - name: Build and sign the Play Store bundle
        if: env.KEYSTORE_BASE64 != ''
        continue-on-error: true
        run: |
          (cd android && ./gradlew bundleRelease --no-daemon --stacktrace)
          A=android/app/build/outputs/bundle/release/app-release.aab
          echo "$KEYSTORE_BASE64" | base64 -d > "$RUNNER_TEMP/upload.jks"
          jarsigner -keystore "$RUNNER_TEMP/upload.jks" -storepass "$KEYSTORE_PASSWORD" -keypass "$KEYSTORE_PASSWORD" \
            -sigalg SHA256withRSA -digestalg SHA-256 "$A" upload
          rm -f "$RUNNER_TEMP/upload.jks"
          cp "$A" WordPopDefinition.aab

      - name: Keep a copy on the run page
        uses: actions/upload-artifact@v4
        with:
          name: WordPopDefinition
          path: |
            WordPopDefinition.apk
            WordPopDefinition.aab

      - name: Publish to Releases
        uses: softprops/action-gh-release@v2
        with:
          tag_name: latest
          name: "Word Pop: Definition (latest build)"
          body: |
            WordPopDefinition.apk - open it on an Android phone to install the game directly.
            WordPopDefinition.aab - the file to upload to the Google Play Console (only present once signing is set up).
          files: |
            WordPopDefinition.apk
            WordPopDefinition.aab
          make_latest: true
```

## The iPhone build file

Paste this as `.github/workflows/ios-build.yml`:

```yaml
name: Build iPhone app

# Run it by hand: Actions -> Build iPhone app -> Run workflow.
# It builds the game for iPhone and iPad, signs it with your Apple account and sends it to App Store Connect (TestFlight).
on:
  workflow_dispatch:

permissions:
  contents: read

jobs:
  ios:
    runs-on: macos-26
    env:
      ASC_KEY_ID: ${{ secrets.ASC_KEY_ID }}
      ASC_ISSUER_ID: ${{ secrets.ASC_ISSUER_ID }}
      ASC_KEY_P8: ${{ secrets.ASC_KEY_P8 }}
      APPLE_TEAM_ID: ${{ secrets.APPLE_TEAM_ID }}
    steps:
      - uses: actions/checkout@v4

      - name: Check the four Apple secrets are saved
        run: |
          for v in ASC_KEY_ID ASC_ISSUER_ID ASC_KEY_P8 APPLE_TEAM_ID; do
            if [ -z "${!v}" ]; then echo "::error::Missing repository secret $v (see the store guide, Apple step 3)"; exit 1; fi
          done

      - uses: actions/setup-node@v4
        with:
          node-version: 22

      - name: Install Capacitor
        run: npm install --no-audit --no-fund --legacy-peer-deps

      - name: Create iPhone project
        run: npx cap add ios

      - name: Copy the game into the app
        run: npx cap sync ios

      - name: App settings
        run: |
          P=ios/App/App/Info.plist
          # The game uses no encryption, so App Store Connect won't ask about export rules for each build.
          /usr/libexec/PlistBuddy -c "Add :ITSAppUsesNonExemptEncryption bool false" "$P" || /usr/libexec/PlistBuddy -c "Set :ITSAppUsesNonExemptEncryption false" "$P"
          # Short name under the home-screen icon.
          /usr/libexec/PlistBuddy -c "Set :CFBundleDisplayName Word Pop Def" "$P" || /usr/libexec/PlistBuddy -c "Add :CFBundleDisplayName string Word Pop Def" "$P"
          # iPad: allow every orientation, which Apple requires for iPad split-screen support.
          /usr/libexec/PlistBuddy -c "Delete :UISupportedInterfaceOrientations~ipad" "$P" || true
          /usr/libexec/PlistBuddy -c "Add :UISupportedInterfaceOrientations~ipad array" "$P"
          for o in Portrait PortraitUpsideDown LandscapeLeft LandscapeRight; do
            /usr/libexec/PlistBuddy -c "Add :UISupportedInterfaceOrientations~ipad: string UIInterfaceOrientation$o" "$P"
          done

      - name: Add app icon
        run: |
          I=$(ls ios/App/App/Assets.xcassets/AppIcon.appiconset/*.png | head -1)
          cp assets/icon-1024.png "$I"
          echo "Icon written to $I"

      - name: Save the App Store Connect key
        run: |
          mkdir -p ~/.appstoreconnect/private_keys
          printf '%s\n' "$ASC_KEY_P8" > ~/.appstoreconnect/private_keys/AuthKey_$ASC_KEY_ID.p8

      - name: Build
        run: |
          xcodebuild archive \
            -project ios/App/App.xcodeproj -scheme App -configuration Release \
            -destination 'generic/platform=iOS' -archivePath "$RUNNER_TEMP/App.xcarchive" \
            MARKETING_VERSION=1.0 CURRENT_PROJECT_VERSION=${{ github.run_number }} \
            TARGETED_DEVICE_FAMILY="1,2" DEVELOPMENT_TEAM="$APPLE_TEAM_ID" \
            CODE_SIGNING_ALLOWED=NO

      - name: Sign for the App Store
        run: |
          cat > "$RUNNER_TEMP/ExportOptions.plist" <<PLIST
          <?xml version="1.0" encoding="UTF-8"?>
          <!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
          <plist version="1.0">
          <dict>
            <key>method</key><string>app-store-connect</string>
            <key>signingStyle</key><string>automatic</string>
            <key>teamID</key><string>$APPLE_TEAM_ID</string>
            <key>destination</key><string>export</string>
            <key>uploadSymbols</key><true/>
          </dict>
          </plist>
          PLIST
          xcodebuild -exportArchive \
            -archivePath "$RUNNER_TEMP/App.xcarchive" \
            -exportPath "$RUNNER_TEMP/export" \
            -exportOptionsPlist "$RUNNER_TEMP/ExportOptions.plist" \
            -allowProvisioningUpdates \
            -authenticationKeyPath ~/.appstoreconnect/private_keys/AuthKey_$ASC_KEY_ID.p8 \
            -authenticationKeyID "$ASC_KEY_ID" \
            -authenticationKeyIssuerID "$ASC_ISSUER_ID"
          cp "$RUNNER_TEMP"/export/*.ipa WordPopDefinition.ipa

      - name: Send to App Store Connect
        run: xcrun altool --upload-app -f WordPopDefinition.ipa -t ios --apiKey "$ASC_KEY_ID" --apiIssuer "$ASC_ISSUER_ID"

      - name: Keep a copy on the run page
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: WordPopDefinition-ios
          path: WordPopDefinition.ipa
          if-no-files-found: ignore

      - name: Remove the key from the build machine
        if: always()
        run: rm -rf ~/.appstoreconnect
```
