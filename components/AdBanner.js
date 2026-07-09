/**
 * components/AdBanner.js
 * Drop this anywhere you want a banner ad — it auto-hides for Pro users.
 * Usage: <AdBanner isPro={isPro} />
 */
import React from 'react';
import { View, StyleSheet } from 'react-native';
import { BannerAd, BannerAdSize } from 'react-native-google-mobile-ads';
import { BANNER_AD_UNIT_ID } from '../utils/ads';

export default function AdBanner({ isPro }) {
  if (isPro) return null; // Pro users never see ads — this is the entire point of paying

  return (
    <View style={s.container}>
      <BannerAd
        unitId={BANNER_AD_UNIT_ID}
        size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER}
        onAdFailedToLoad={(e) => console.log('Banner ad failed:', e)}
      />
    </View>
  );
}

const s = StyleSheet.create({
  container: {
    backgroundColor: '#0d1117',
    borderTopWidth: 1,
    borderTopColor: '#21262d',
    alignItems: 'center',
    paddingVertical: 2,
  },
});
