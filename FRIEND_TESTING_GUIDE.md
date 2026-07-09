# 📲 TEST IT YOURSELF & SEND TO FRIENDS — QUICK GUIDE

This is the **fastest free way** to get Fault Tracker Pro running on real
phones, including your friends' phones, without needing an Apple Developer
account ($99/yr) or Google Play account yet. We'll use **Expo Go** — an
app that runs your project live, like a preview.

⏱️ Total time: ~20 minutes the first time, then instant after that.

---

## STEP 1 — Install Node.js (one-time, you only do this once)

1. Go to https://nodejs.org
2. Click the big green **"LTS"** button
3. Install it like any normal app (click Next → Next → Install)
4. Open **Terminal** (Mac: Cmd+Space, type "Terminal") or **Command Prompt** (Windows: search "cmd")
5. Type: `node --version` and hit Enter — if you see a version number, you're good ✅

---

## STEP 2 — Get the project onto your computer

1. Unzip the `FaultTrackerFinal.zip` file I sent you to your Desktop
2. In Terminal/Command Prompt:
   ```
   cd Desktop/FaultTrackerFinal
   npm install
   ```
3. Wait ~3-5 minutes while it downloads everything. You'll see a `node_modules` folder appear when it's done.

---

## STEP 3 — Install Expo Go on YOUR phone
- **iPhone**: App Store → search "Expo Go" → Install
- **Android**: Google Play → search "Expo Go" → Install

---

## STEP 4 — Start the app

In Terminal, still inside the `FaultTrackerFinal` folder, type:
```
npx expo start
```

A QR code appears in your terminal window.

- **iPhone**: Open the **Camera app** → point it at the QR code → tap the yellow "Open in Expo Go" banner
- **Android**: Open **Expo Go app** → tap "Scan QR code" → scan it

The app loads on your phone within a few seconds. 🎉

---

## STEP 5 — Send it to friends

This is the part you actually asked about. You have two options:

### Option A: Same WiFi network (easiest, instant)
If your friend is in the same house/office on the same WiFi:
1. They install Expo Go on their phone (Step 3 above)
2. They scan the same QR code from your terminal
3. Done — they're now running the live app on their phone too

### Option B: Different WiFi / remote friends (use "tunnel" mode)
If your friend is NOT on your WiFi (they're at home, another city, etc.):
1. Stop the server (Ctrl+C in terminal)
2. Restart it in tunnel mode:
   ```
   npx expo start --tunnel
   ```
3. This generates a QR code that works over the **internet**, not just local WiFi
4. Screenshot that QR code, or copy the link shown (looks like `exp://u.expo.dev/...`)
5. Text or email it to your friend
6. They open Expo Go → tap the link (or scan the screenshot) → it loads

**Important:** Your computer needs to stay on and the terminal needs to keep running for as long as you want friends to access it. Closing your laptop = the app goes offline for them. This is fine for quick demo sessions, but NOT how you'd actually distribute a finished app — that's what the App Store steps (later in this process) are for.

---

## STEP 6 — For a more "permanent" test link (optional, still free)

If you want friends to be able to open the app anytime without your
computer needing to be running, use **EAS Update** (Expo's free hosting
for preview builds):

```
npx eas login
npx eas update --branch preview
```

This publishes your app to Expo's servers. You'll get a permanent link
you can text to anyone — they open it in Expo Go anytime, even when your
laptop is off. Free for reasonable usage.

---

## WHAT YOUR FRIENDS WILL SEE

The test build currently shows the **International variant** — all 20
global fault systems, including San Andreas, Cascadia, Turkey, Japan,
Indonesia, etc. — so it's the most complete demo of what the app can do.

They can:
- ✅ Browse the live USGS earthquake feed
- ✅ See the fault map with color-coded risk lines
- ✅ Tap into any fault's 18-factor breakdown
- ✅ Try the Alerts tab (will ask for location permission — totally normal for them to allow or deny, app still works either way)
- ✅ Preview the Pro screen (tapping "Try Pro Free" just unlocks the preview locally — no real payment, clearly labeled as test mode)

---

## SWITCHING TO THE CALIFORNIA-ONLY VERSION

If you want to send THAT version to friends instead:
1. Open `config/appVariant.js`
2. Change line 1: `export const APP_VARIANT = 'california';`
3. Save the file
4. In your terminal, the app auto-reloads — no need to restart anything
5. Re-share the QR code / tunnel link as normal

---

## TROUBLESHOOTING

**"Something went wrong" in Expo Go**
→ Usually means a typo crept in somewhere. In your terminal, look for a red error message — it'll usually name the exact file and line.

**QR code won't scan**
→ Make sure your phone and computer are on the same WiFi (for non-tunnel mode), or use `--tunnel` mode instead.

**Map tab is blank / crashes**
→ `react-native-maps` sometimes needs a fresh `npm install` after being added. Run `npm install` again, then `npx expo start -c` (the `-c` clears cache).

**Friend's phone says "Expo Go" can't connect**
→ They likely need tunnel mode (Option B above) if they're not on your WiFi.
