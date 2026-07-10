/**
 * screens/ProScreenSimple.js
 *
 * Simplified paywall for FRIEND TESTING via Expo Go.
 * No RevenueCat dependency — that requires real App Store products to exist,
 * which breaks Expo Go testing entirely. This version just toggles isPro
 * locally so you and your friends can preview what Pro looks/feels like.
 *
 * When you're ready for a real store build, swap back to ProScreen.js
 * (the RevenueCat-integrated version) — instructions are in
 * REVENUECAT_AND_SCREENSHOTS_GUIDE.md
 */
import React from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Linking } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

const FEATURES = [
  { icon: '📡', title: 'Unlimited Live Events',   sub: 'Full USGS history, no cap',              pro: true  },
  { icon: '🔔', title: 'Proximity Push Alerts',   sub: 'Real-time alerts when EQ hits near you', pro: true  },
  { icon: '🗺️',  title: 'All Fault Systems',      sub: 'Full historical-data probability breakdown', pro: true  },
  { icon: '📥', title: 'CSV / PDF Export',        sub: 'Download your data anytime',             pro: true  },
  { icon: '🔕', title: 'Ad-Free Forever',         sub: 'Zero ads, ever',                         pro: true  },
  { icon: '⚡', title: 'Top 5 Live Events',       sub: 'Global M4.5+ feed',                      pro: false },
  { icon: '🏆', title: 'Top 5 Fault Rankings',    sub: 'Probability leaderboard',                pro: false },
  { icon: '🔍', title: '3 Nearby Events Preview', sub: 'Limited event history',                  pro: false },
];

export default function ProScreenSimple({ isPro, onUpgrade }) {
  return (
    <View style={s.container}>
      <ScrollView>
        <LinearGradient colors={['#13092b', '#0d0720', '#07090f']} style={s.hero}>
          <Text style={s.heroEmoji}>⭐</Text>
          <Text style={s.heroTitle}>FAULT TRACKER PRO</Text>
          <Text style={s.heroSub}>Real-time seismic intelligence in your pocket</Text>

          {isPro ? (
            <View style={s.activeCard}>
              <Text style={s.activeIcon}>✅</Text>
              <Text style={s.activeText}>YOU ARE ON PRO</Text>
              <Text style={s.activeSub}>This is a test build — no real charge occurred.</Text>
              <TouchableOpacity style={s.demoBtn} onPress={onUpgrade}>
                <Text style={s.demoBtnText}>↺ Reset to Free (testing only)</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              <View style={s.planRow}>
                <View style={s.planCard}>
                  <Text style={s.planLabel}>MONTHLY</Text>
                  <Text style={s.planPrice}>$4.99</Text>
                  <Text style={s.planPer}>/month</Text>
                </View>
                <View style={[s.planCard, s.planCardBest]}>
                  <View style={s.bestBadge}><Text style={s.bestBadgeText}>BEST VALUE</Text></View>
                  <Text style={s.planLabel}>ANNUAL</Text>
                  <Text style={[s.planPrice, { color: '#a78bfa' }]}>$29.99</Text>
                  <Text style={s.planPer}>/year · save 50%</Text>
                </View>
              </View>

              <TouchableOpacity style={s.ctaBtn} onPress={onUpgrade}>
                <LinearGradient colors={['#7c3aed', '#4f46e5']} style={s.ctaGrad}>
                  <Text style={s.ctaText}>TRY PRO FREE (TEST MODE) →</Text>
                </LinearGradient>
              </TouchableOpacity>
              <Text style={s.trialNote}>
                ⚠️ Test build — tapping this just previews Pro features.{'\n'}
                No real payment will be set up until you build for the App Store.
              </Text>
            </>
          )}
        </LinearGradient>

        <Text style={s.sectionTitle}>WHAT YOU GET</Text>
        {FEATURES.map((f, i) => (
          <View key={i} style={[s.featureRow, !f.pro && s.featureRowFree]}>
            <Text style={s.featureIcon}>{f.icon}</Text>
            <View style={s.featureInfo}>
              <Text style={[s.featureTitle, !f.pro && s.featureTitleFree]}>{f.title}</Text>
              <Text style={s.featureSub}>{f.sub}</Text>
            </View>
            <View style={[s.badge, f.pro ? s.badgePro : s.badgeFree]}>
              <Text style={[s.badgeText, f.pro ? s.badgeTextPro : s.badgeTextFree]}>
                {f.pro ? 'PRO' : 'FREE'}
              </Text>
            </View>
          </View>
        ))}

        <View style={s.legal}>
          <Text style={s.legalText}>
            This is a development/testing build distributed via Expo Go.{'\n'}
            No real purchases, subscriptions, or charges are active.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  container:        { flex: 1, backgroundColor: '#07090f' },
  hero:             { padding: 26, paddingTop: 38, alignItems: 'center' },
  heroEmoji:        { fontSize: 48, marginBottom: 10 },
  heroTitle:        { fontSize: 20, fontWeight: '800', color: '#f0f6fc', letterSpacing: 2, fontFamily: 'monospace' },
  heroSub:          { fontSize: 12, color: '#8b949e', marginTop: 6, textAlign: 'center', fontFamily: 'monospace', lineHeight: 18 },
  activeCard:       { marginTop: 22, padding: 20, backgroundColor: '#081510', borderRadius: 12, borderWidth: 1, borderColor: '#22c55e55', alignItems: 'center', width: '100%' },
  activeIcon:       { fontSize: 32, marginBottom: 6 },
  activeText:       { fontSize: 15, color: '#4ade80', fontWeight: '800', fontFamily: 'monospace' },
  activeSub:        { fontSize: 11, color: '#6e7681', marginTop: 5, fontFamily: 'monospace', textAlign: 'center' },
  demoBtn:          { marginTop: 14, paddingVertical: 8, paddingHorizontal: 14, borderRadius: 6, borderWidth: 1, borderColor: '#30363d' },
  demoBtnText:      { fontSize: 10, color: '#6e7681', fontFamily: 'monospace' },
  planRow:          { flexDirection: 'row', gap: 12, marginTop: 22, marginBottom: 18, width: '100%' },
  planCard:         { flex: 1, backgroundColor: '#161b22', borderRadius: 12, padding: 16, alignItems: 'center', borderWidth: 1, borderColor: '#30363d' },
  planCardBest:     { borderColor: '#7c3aed44', backgroundColor: '#1a1225', position: 'relative', paddingTop: 22 },
  bestBadge:        { position: 'absolute', top: -10, backgroundColor: '#7c3aed', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2 },
  bestBadgeText:    { fontSize: 8, color: '#fff', fontWeight: '700', fontFamily: 'monospace' },
  planLabel:        { fontSize: 10, color: '#6e7681', letterSpacing: 1.2, fontFamily: 'monospace' },
  planPrice:        { fontSize: 26, fontWeight: '800', color: '#f0f6fc', fontFamily: 'monospace', marginTop: 5 },
  planPer:          { fontSize: 10, color: '#6e7681', fontFamily: 'monospace', marginTop: 2 },
  ctaBtn:           { width: '100%', borderRadius: 12, overflow: 'hidden' },
  ctaGrad:          { padding: 16, alignItems: 'center', minHeight: 52, justifyContent: 'center' },
  ctaText:          { fontSize: 13, fontWeight: '800', color: '#fff', letterSpacing: 1.2, fontFamily: 'monospace' },
  trialNote:        { fontSize: 10, color: '#6e7681', marginTop: 10, fontFamily: 'monospace', textAlign: 'center', lineHeight: 15 },
  sectionTitle:     { fontSize: 10, color: '#6e7681', letterSpacing: 1.2, marginHorizontal: 14, marginTop: 22, marginBottom: 8, fontFamily: 'monospace' },
  featureRow:       { flexDirection: 'row', alignItems: 'center', marginHorizontal: 14, marginBottom: 5, backgroundColor: '#0f1318', borderRadius: 8, padding: 12, gap: 10, borderWidth: 1, borderColor: '#1e2530' },
  featureRowFree:   { opacity: 0.5 },
  featureIcon:      { fontSize: 20, minWidth: 26 },
  featureInfo:      { flex: 1 },
  featureTitle:     { fontSize: 12, color: '#f0f6fc', fontWeight: '700', fontFamily: 'monospace' },
  featureTitleFree: { color: '#8b949e' },
  featureSub:       { fontSize: 10, color: '#6e7681', fontFamily: 'monospace', marginTop: 2 },
  badge:            { borderRadius: 8, paddingHorizontal: 7, paddingVertical: 2, borderWidth: 1 },
  badgePro:         { backgroundColor: '#1a1225', borderColor: '#7c3aed55' },
  badgeFree:        { backgroundColor: '#0f1318', borderColor: '#30363d' },
  badgeText:        { fontSize: 9, fontWeight: '700', fontFamily: 'monospace' },
  badgeTextPro:     { color: '#a78bfa' },
  badgeTextFree:    { color: '#6e7681' },
  legal:            { margin: 14, padding: 12, backgroundColor: '#0f1318', borderRadius: 8 },
  legalText:        { fontSize: 9, color: '#4a5568', fontFamily: 'monospace', lineHeight: 16, textAlign: 'center' },
});
