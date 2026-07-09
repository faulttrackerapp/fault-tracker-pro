/**
 * config/appVariant.js
 *
 * THE MASTER SWITCH — this one file determines which app you're building.
 * Same codebase, two products. Change APP_VARIANT and rebuild.
 *
 * Usage: set APP_VARIANT below, then run `npx expo start` or `npx eas build`
 * Each variant has its own bundle ID, RevenueCat project, and fault list —
 * so they are fully separate products on the App Store / Play Store,
 * even though 100% of the code is shared.
 */

export const APP_VARIANT = 'international'; // 'california' | 'international'
// NOTE: set to 'international' by default for this test build so friends
// see the full 20-fault global version. Change to 'california' to preview
// the CA-only variant instead — just edit this one line and reload.

const VARIANTS = {
  california: {
    appName:        'CA Fault Tracker',
    bundleIdIOS:    'com.shoehabit.cafaulttracker',
    bundleIdAndroid:'com.shoehabit.cafaulttracker',
    primaryColor:   '#f97316', // orange — CA drought/fire/quake palette
    accentColor:    '#7c3aed',
    revenueCatKeyIOS:     'appl_CA_REPLACE_ME',
    revenueCatKeyAndroid: 'goog_CA_REPLACE_ME',
    mapInitialRegion: {
      latitude: 36.5, longitude: -119.5,
      latitudeDelta: 7.5, longitudeDelta: 7.5,
    },
    faultFilterRegions: ['California'], // see constants/faults.js regionTag field
    includeCascadiaNorth: true, // CA users care about PNW "Big One" risk too
    tagline: 'Is the Big One coming?',
    description: 'California-focused earthquake probability tracker. Live USGS data on the San Andreas, Hayward, Puente Hills, San Jacinto and more.',
  },
  international: {
    appName:        'Fault Tracker Pro',
    bundleIdIOS:    'com.shoehabit.faulttrackerpro',
    bundleIdAndroid:'com.shoehabit.faulttrackerpro',
    primaryColor:   '#58a6ff', // blue — global/neutral palette
    accentColor:    '#7c3aed',
    revenueCatKeyIOS:     'appl_INTL_REPLACE_ME',
    revenueCatKeyAndroid: 'goog_INTL_REPLACE_ME',
    mapInitialRegion: {
      latitude: 10, longitude: 20,
      latitudeDelta: 140, longitudeDelta: 140,
    },
    faultFilterRegions: ['International', 'USA (Other)'], // everything except CA-only
    includeCascadiaNorth: true,
    tagline: 'Real-time seismic intelligence, worldwide.',
    description: 'Global earthquake probability tracker covering 15+ major fault systems across Turkey, Japan, Indonesia, New Zealand, and more.',
  },
};

export const CONFIG = VARIANTS[APP_VARIANT];
