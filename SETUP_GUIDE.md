# 🌐 Fault Tracker Pro — Setup Guide
### No coding experience needed. Follow these steps exactly.

---

## STEP 1 — Install the tools you need (one-time setup)

### A) Install Node.js
1. Go to: https://nodejs.org
2. Click the green **"LTS"** button (big green button on the left)
3. Download and install it like any app — just click Next/Next/Install
4. When done, open **Terminal** (Mac) or **Command Prompt** (Windows)
5. Type: `node --version` and press Enter
6. You should see something like: `v20.11.0` — that means it worked ✅

### B) Install Expo CLI
In the same Terminal/Command Prompt, type:
```
npm install -g expo-cli
```
Wait for it to finish (1-2 min).

### C) Install the Expo Go app on your phone
- iPhone: Search "Expo Go" on the App Store → Install
- Android: Search "Expo Go" on Google Play → Install

---

## STEP 2 — Get the project files

1. Download or unzip the **FaultTrackerPro** folder to your Desktop
2. In Terminal/Command Prompt, navigate to it:
   - Mac: `cd ~/Desktop/FaultTrackerPro`
   - Windows: `cd C:\Users\YourName\Desktop\FaultTrackerPro`

3. Install dependencies (one time):
```
npm install
```
This downloads all required packages (~3-5 min). You'll see a `node_modules` folder appear.

---

## STEP 3 — Run the app on your phone

In Terminal, type:
```
npx expo start
```

A QR code will appear in the terminal.

- **iPhone**: Open the Camera app → point at the QR code → tap the banner that says "Open in Expo Go"
- **Android**: Open Expo Go app → tap "Scan QR code" → scan it

The app will load on your phone! 🎉

---

## STEP 4 — Add a placeholder icon (required before publishing)

Create a simple 1024×1024 PNG image named `icon.png` and place it in the `assets/` folder.
You can use Canva (free at canva.com) to make a simple one.

Also create a `notification-icon.png` (96×96 PNG, white icon on transparent background) in `assets/`.

---

## STEP 5 — Test everything

Open the app and try:
- Tap different fault systems on the Home screen
- Tap a fault to see its 18-factor breakdown
- Go to Alerts tab → tap "Detect My Location"
- Tap "UPGRADE TO PRO" to preview the Pro screen

---

## STEP 6 — Connect real payments (before publishing)

The app is built for **RevenueCat** — the easiest way to handle subscriptions.

1. Sign up free at: https://revenuecat.com
2. Create a new project
3. Follow their "Expo" quickstart guide
4. In `App.js`, replace the `handleUpgrade` function with RevenueCat's purchase call
5. RevenueCat takes ~1% of revenue (far less than building it yourself)

Pricing to set up in App Store Connect / Google Play Console:
- Monthly: **$4.99/month**
- Annual: **$29.99/year** (mark as "Best Value")
- Free trial: **7 days**

---

## STEP 7 — Publish to App Store & Google Play

### Apple App Store
1. You need an Apple Developer account ($99/year): https://developer.apple.com
2. In Terminal: `npx expo build:ios` — or use EAS Build (newer): `npx eas build --platform ios`
3. Upload the .ipa file to App Store Connect: https://appstoreconnect.apple.com
4. Fill in app name, description, screenshots, pricing
5. Submit for review (1-3 days)

### Google Play Store
1. You need a Google Play Developer account ($25 one-time): https://play.google.com/console
2. In Terminal: `npx eas build --platform android`
3. Upload the .aab file to Google Play Console
4. Fill in listing details and submit

---

## STEP 8 — What to write in your App Store description

**Short description:**
> Real-time earthquake probability tracker. Live USGS data. 20 major fault systems. 18-factor scientific model. Proximity alerts when earthquakes hit near you.

**Long description:**
> Fault Tracker Pro monitors the world's 20 most dangerous fault systems in real time using live data from the USGS Earthquake Hazards Program.
>
> • Live earthquake feed from official USGS data
> • Probability analysis across 18 scientific factors including fault strain, foreshock activity, lunar tidal loading, and tectonic plate velocity
> • Proximity alerts — get notified when earthquakes occur within your chosen radius
> • Top 5 highest-risk fault rankings updated in real time
> • Detailed factor breakdown for every major fault
>
> Pro subscribers get unlimited event history, CSV export, custom alert radius, and all 20 fault systems.
>
> ⚠️ For educational and research purposes. Not a substitute for official emergency alerts.

---

## REVENUE PROJECTIONS

| Subscribers | Monthly Revenue | Annual Revenue |
|-------------|----------------|----------------|
| 100 Pro     | ~$420/mo       | ~$5,000/yr     |
| 500 Pro     | ~$2,100/mo     | ~$25,000/yr    |
| 2,000 Pro   | ~$8,400/mo     | ~$100,000/yr   |
| 5,000 Pro   | ~$21,000/mo    | ~$250,000/yr   |

*(After Apple/Google 15-30% cut + RevenueCat ~1%)*

**Best growth moves:**
1. Post on Reddit: r/earthquakes, r/preppers, r/geology, r/losangeles
2. TikTok/Instagram — "Live earthquake probability for LA right now" content
3. Reach out to emergency preparedness bloggers for reviews
4. Press release to local California/Pacific NW news ("App tracks Big One probability")

---

## NEED HELP?

If you get stuck on any step, reach out to:
- Expo docs: https://docs.expo.dev
- RevenueCat docs: https://docs.revenuecat.com
- Stack Overflow: search "expo react native [your problem]"

Or come back here and I'll walk you through it!
