/**
 * utils/ads.js
 * Google AdMob integration — banner + interstitial ads for free-tier users
 *
 * ANSWER TO "does the App Store add ads": No. Apple/Google never insert ads
 * automatically. You choose an ad network (AdMob is the standard, free,
 * highest-fill-rate option), embed their SDK, and YOU decide where ads appear.
 * Ads are entirely opt-in on your part — most apps with a Pro tier show ads
 * ONLY to free users and hide them completely once isPro === true.
 *
 * SETUP:
 * 1. npx expo install react-native-google-mobile-ads
 * 2. Sign up at https://admob.google.com (free)
 * 3. Create an "App" in AdMob for iOS and one for Android
 * 4. Create ad units: one Banner, one Interstitial (per platform)
 * 5. Paste your App ID into app.json (see bottom of file)
 * 6. Paste your ad unit IDs below
 */

import { Platform } from 'react-native';
import mobileAds, {
  BannerAd, BannerAdSize, InterstitialAd, AdEventType, TestIds,
} from 'react-native-google-mobile-ads';

// ─── YOUR AD UNIT IDS (replace before launch — these are Google's TEST ids) ──
const BANNER_ID_IOS        = __DEV__ ? TestIds.BANNER : 'ca-app-pub-XXXXXXXXXXXXXXXX/IOS_BANNER_ID';
const BANNER_ID_ANDROID    = __DEV__ ? TestIds.BANNER : 'ca-app-pub-XXXXXXXXXXXXXXXX/ANDROID_BANNER_ID';
const INTERSTITIAL_ID_IOS  = __DEV__ ? TestIds.INTERSTITIAL : 'ca-app-pub-XXXXXXXXXXXXXXXX/IOS_INTERSTITIAL_ID';
const INTERSTITIAL_ID_AND  = __DEV__ ? TestIds.INTERSTITIAL : 'ca-app-pub-XXXXXXXXXXXXXXXX/ANDROID_INTERSTITIAL_ID';

export const BANNER_AD_UNIT_ID       = Platform.OS === 'ios' ? BANNER_ID_IOS : BANNER_ID_ANDROID;
export const INTERSTITIAL_AD_UNIT_ID = Platform.OS === 'ios' ? INTERSTITIAL_ID_IOS : INTERSTITIAL_ID_AND;

// ─── INITIALIZE (call once in App.js on mount) ───────────────────────────────
export async function initAds() {
  await mobileAds().initialize();
}

// ─── INTERSTITIAL (full-screen) AD MANAGER ───────────────────────────────────
// Best practice: show MAX once per session, and only at natural breakpoints
// (e.g. after viewing 3 fault detail screens) — never on app open, never
// interrupting an alert. Aggressive interstitials are the #1 cause of bad reviews.
let interstitial = null;
let interstitialLoaded = false;

export function preloadInterstitial(onLoaded) {
  interstitial = InterstitialAd.createForAdRequest(INTERSTITIAL_AD_UNIT_ID);
  const unsubscribeLoaded = interstitial.addAdEventListener(AdEventType.LOADED, () => {
    interstitialLoaded = true;
    onLoaded?.();
  });
  const unsubscribeError = interstitial.addAdEventListener(AdEventType.ERROR, (e) => {
    console.log('Interstitial failed to load:', e);
  });
  interstitial.load();
  return () => { unsubscribeLoaded(); unsubscribeError(); };
}

export function showInterstitialIfReady() {
  if (interstitial && interstitialLoaded) {
    interstitial.show();
    interstitialLoaded = false; // must reload after showing
    return true;
  }
  return false;
}

/**
 * ── RECOMMENDED AD PLACEMENT STRATEGY ──
 *
 * ✅ DO show banner ads:
 *    - Bottom of Home screen (free users only)
 *    - Bottom of Rankings screen (free users only)
 *
 * ✅ DO show interstitial:
 *    - After viewing 3rd fault detail screen in a session (natural break)
 *    - Never more than once every 5 minutes
 *
 * ❌ NEVER show ads:
 *    - On the Alerts screen (this is a safety feature — ads here feel
 *      exploitative and Apple has rejected apps for this)
 *    - During or immediately after a real earthquake alert fires
 *    - To Pro subscribers, ever, on any screen
 *    - On app launch / splash screen
 *
 * REVENUE EXPECTATION:
 *    AdMob banner: ~$0.50–$3 per 1,000 impressions (varies wildly by region —
 *    US/CA traffic pays much better than global average)
 *    Interstitial: ~$3–$10 per 1,000 impressions
 *    Realistically, at 5,000 free monthly active users, expect $50-$300/month
 *    from ads — this is supplementary income, NOT a primary revenue driver.
 *    Your subscription tier is and should remain the main engine.
 */
