/**
 * utils/purchases.js
 * RevenueCat In-App Purchase Integration
 *
 * SETUP STEPS:
 * 1. npm install react-native-purchases
 * 2. Sign up at revenuecat.com → create project → get your API keys
 * 3. Replace REVENUECAT_API_KEY_IOS and REVENUECAT_API_KEY_ANDROID below
 * 4. In App Store Connect, create products:
 *      - fault_tracker_pro_monthly  ($4.99/month)
 *      - fault_tracker_pro_annual   ($29.99/year, 7-day free trial)
 * 5. In Google Play Console, create the same product IDs
 * 6. Add them to RevenueCat dashboard under your project
 */

import Purchases, { PurchasesPackageType, LOG_LEVEL } from 'react-native-purchases';
import { Platform } from 'react-native';

// ─── YOUR KEYS (replace these) ───────────────────────────────────────────────
const REVENUECAT_API_KEY_IOS     = 'appl_XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX';
const REVENUECAT_API_KEY_ANDROID = 'goog_XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX';

// Product IDs — must match exactly what you create in App Store Connect / Play Console
export const PRODUCT_IDS = {
  MONTHLY: 'fault_tracker_pro_monthly',
  ANNUAL:  'fault_tracker_pro_annual',
};

export const ENTITLEMENT_ID = 'pro'; // create this in RevenueCat dashboard

// ─── INITIALIZE (call once in App.js on mount) ────────────────────────────────
export async function initPurchases(userId = null) {
  if (__DEV__) {
    Purchases.setLogLevel(LOG_LEVEL.DEBUG);
  }

  const apiKey = Platform.OS === 'ios' ? REVENUECAT_API_KEY_IOS : REVENUECAT_API_KEY_ANDROID;
  await Purchases.configure({ apiKey, appUserID: userId });
}

// ─── CHECK PRO STATUS ─────────────────────────────────────────────────────────
export async function checkProStatus() {
  try {
    const customerInfo = await Purchases.getCustomerInfo();
    return customerInfo.entitlements.active[ENTITLEMENT_ID] !== undefined;
  } catch (e) {
    console.log('RevenueCat checkProStatus error:', e);
    return false;
  }
}

// ─── GET AVAILABLE PACKAGES ───────────────────────────────────────────────────
export async function getOfferings() {
  try {
    const offerings = await Purchases.getOfferings();
    if (!offerings.current) return null;

    const monthly = offerings.current.availablePackages.find(
      p => p.packageType === PurchasesPackageType.MONTHLY
    );
    const annual = offerings.current.availablePackages.find(
      p => p.packageType === PurchasesPackageType.ANNUAL
    );

    return { monthly, annual, all: offerings.current.availablePackages };
  } catch (e) {
    console.log('RevenueCat getOfferings error:', e);
    return null;
  }
}

// ─── PURCHASE A PACKAGE ───────────────────────────────────────────────────────
export async function purchasePackage(pkg) {
  try {
    const { customerInfo } = await Purchases.purchasePackage(pkg);
    const isActive = customerInfo.entitlements.active[ENTITLEMENT_ID] !== undefined;
    return { success: isActive, customerInfo };
  } catch (e) {
    if (!e.userCancelled) {
      console.log('Purchase error:', e);
    }
    return { success: false, cancelled: e.userCancelled, error: e.message };
  }
}

// ─── RESTORE PURCHASES ────────────────────────────────────────────────────────
export async function restorePurchases() {
  try {
    const customerInfo = await Purchases.restorePurchases();
    const isActive = customerInfo.entitlements.active[ENTITLEMENT_ID] !== undefined;
    return { success: isActive, customerInfo };
  } catch (e) {
    console.log('Restore error:', e);
    return { success: false, error: e.message };
  }
}

// ─── GET PRICE STRINGS FOR UI ─────────────────────────────────────────────────
export function getPriceString(pkg) {
  return pkg?.product?.priceString ?? '—';
}

export function getIntroPrice(pkg) {
  // Returns free trial info if available (e.g. "7-day free trial")
  const intro = pkg?.product?.introPrice;
  if (!intro) return null;
  if (intro.price === 0) {
    return `${intro.periodNumberOfUnits}-${intro.periodUnit.toLowerCase()} free trial`;
  }
  return `${intro.priceString} for ${intro.periodNumberOfUnits} ${intro.periodUnit.toLowerCase()}`;
}
