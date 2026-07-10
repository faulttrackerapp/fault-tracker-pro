/**
 * screens/ProScreen.js
 * Paywall with live RevenueCat purchase flow
 */
import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  StyleSheet, ActivityIndicator, Alert, Linking,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  getOfferings, purchasePackage, restorePurchases,
  getPriceString, getIntroPrice,
} from '../utils/purchases';

const FEATURES = [
  { icon: '📡', title: 'Unlimited Live Events',   sub: 'Full USGS history, no cap',              pro: true  },
  { icon: '🔔', title: 'Proximity Push Alerts',   sub: 'Real-time alerts when EQ hits near you', pro: true  },
  { icon: '🗺️',  title: 'All 20 Fault Systems',   sub: 'Full historical-data probability breakdown', pro: true  },
  { icon: '📥', title: 'CSV / PDF Export',        sub: 'Download your data anytime',             pro: true  },
  { icon: '📈', title: 'Historical Trend Charts', sub: '30-day and 1-year activity graphs',       pro: true  },
  { icon: '🔕', title: 'Ad-Free Forever',         sub: 'Zero ads, ever',                         pro: true  },
  { icon: '⚡', title: 'Top 5 Live Events',       sub: 'Global M4.5+ feed',                      pro: false },
  { icon: '🏆', title: 'Top 5 Fault Rankings',    sub: 'Probability leaderboard',                pro: false },
  { icon: '🔍', title: '3 Nearby Events Preview', sub: 'Limited event history',                  pro: false },
];

export default function ProScreen({ isPro, onProActivated }) {
  const [offerings,   setOfferings]   = useState(null);
  const [loading,     setLoading]     = useState(true);
  const [purchasing,  setPurchasing]  = useState(false);
  const [selected,    setSelected]    = useState('annual'); // default to best value

  useEffect(() => {
    const load = async () => {
      const o = await getOfferings();
      setOfferings(o);
      setLoading(false);
    };
    load();
  }, []);

  const handlePurchase = async () => {
    if (!offerings) return;
    const pkg = selected === 'annual' ? offerings.annual : offerings.monthly;
    if (!pkg) { Alert.alert('Error', 'Product not available. Try again later.'); return; }

    setPurchasing(true);
    const result = await purchasePackage(pkg);
    setPurchasing(false);

    if (result.success) {
      onProActivated?.();
    } else if (!result.cancelled) {
      Alert.alert('Purchase Failed', result.error || 'Something went wrong. Please try again.');
    }
  };

  const handleRestore = async () => {
    setPurchasing(true);
    const result = await restorePurchases();
    setPurchasing(false);
    if (result.success) {
      onProActivated?.();
      Alert.alert('✅ Restored', 'Your Pro subscription has been restored.');
    } else {
      Alert.alert('Nothing to Restore', 'No active Pro subscription found on this account.');
    }
  };

  const monthlyPrice = offerings ? getPriceString(offerings.monthly) : '$4.99';
  const annualPrice  = offerings ? getPriceString(offerings.annual)  : '$29.99';
  const trialText    = offerings ? getIntroPrice(offerings.annual)   : '7-day free trial';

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
              <Text style={s.activeSub}>Full access to all features is active.</Text>
            </View>
          ) : (
            <>
              {/* Plan selector */}
              {loading ? (
                <ActivityIndicator color="#a78bfa" style={{ marginVertical: 24 }} />
              ) : (
                <>
                  <View style={s.planRow}>
                    {/* Monthly */}
                    <TouchableOpacity
                      style={[s.planCard, selected === 'monthly' && s.planCardSelected]}
                      onPress={() => setSelected('monthly')}
                    >
                      <Text style={s.planLabel}>MONTHLY</Text>
                      <Text style={[s.planPrice, selected === 'monthly' && { color: '#58a6ff' }]}>
                        {monthlyPrice}
                      </Text>
                      <Text style={s.planPer}>/month</Text>
                    </TouchableOpacity>

                    {/* Annual */}
                    <TouchableOpacity
                      style={[s.planCard, s.planCardBest, selected === 'annual' && s.planCardSelected]}
                      onPress={() => setSelected('annual')}
                    >
                      <View style={s.bestBadge}><Text style={s.bestBadgeText}>BEST VALUE</Text></View>
                      <Text style={s.planLabel}>ANNUAL</Text>
                      <Text style={[s.planPrice, { color: '#a78bfa' }]}>{annualPrice}</Text>
                      <Text style={s.planPer}>/year · save 50%</Text>
                    </TouchableOpacity>
                  </View>

                  {/* CTA */}
                  <TouchableOpacity
                    style={[s.ctaBtn, purchasing && { opacity: 0.6 }]}
                    onPress={handlePurchase}
                    disabled={purchasing}
                  >
                    <LinearGradient colors={['#7c3aed', '#4f46e5']} style={s.ctaGrad}>
                      {purchasing
                        ? <ActivityIndicator color="#fff" />
                        : <Text style={s.ctaText}>
                            {trialText
                              ? `START ${trialText.toUpperCase()} →`
                              : `GET PRO ${selected === 'annual' ? '(ANNUAL)' : '(MONTHLY)'} →`
                            }
                          </Text>
                      }
                    </LinearGradient>
                  </TouchableOpacity>

                  <Text style={s.trialNote}>
                    {trialText ? `${trialText} — no charge until trial ends.` : 'Cancel anytime in your account settings.'}
                  </Text>
                </>
              )}
            </>
          )}
        </LinearGradient>

        {/* Features */}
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

        {/* Restore */}
        {!isPro && (
          <TouchableOpacity style={s.restoreBtn} onPress={handleRestore} disabled={purchasing}>
            <Text style={s.restoreText}>Restore Purchase</Text>
          </TouchableOpacity>
        )}

        {/* Legal */}
        <View style={s.legal}>
          <Text style={s.legalText}>
            Subscriptions auto-renew unless cancelled at least 24 hours before the renewal date.
            Manage or cancel anytime in your App Store / Google Play account settings.{'\n\n'}
            <Text style={s.legalLink} onPress={() => Linking.openURL('https://yourwebsite.com/privacy')}>
              Privacy Policy
            </Text>
            {'  ·  '}
            <Text style={s.legalLink} onPress={() => Linking.openURL('https://yourwebsite.com/terms')}>
              Terms of Service
            </Text>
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
  planRow:          { flexDirection: 'row', gap: 12, marginTop: 22, marginBottom: 18, width: '100%' },
  planCard:         { flex: 1, backgroundColor: '#161b22', borderRadius: 12, padding: 16, alignItems: 'center', borderWidth: 1, borderColor: '#30363d' },
  planCardBest:     { borderColor: '#7c3aed44', backgroundColor: '#1a1225', position: 'relative', paddingTop: 22 },
  planCardSelected: { borderColor: '#7c3aed', borderWidth: 2 },
  bestBadge:        { position: 'absolute', top: -10, backgroundColor: '#7c3aed', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2 },
  bestBadgeText:    { fontSize: 8, color: '#fff', fontWeight: '700', fontFamily: 'monospace' },
  planLabel:        { fontSize: 10, color: '#6e7681', letterSpacing: 1.2, fontFamily: 'monospace' },
  planPrice:        { fontSize: 26, fontWeight: '800', color: '#f0f6fc', fontFamily: 'monospace', marginTop: 5 },
  planPer:          { fontSize: 10, color: '#6e7681', fontFamily: 'monospace', marginTop: 2 },
  ctaBtn:           { width: '100%', borderRadius: 12, overflow: 'hidden' },
  ctaGrad:          { padding: 16, alignItems: 'center', minHeight: 52, justifyContent: 'center' },
  ctaText:          { fontSize: 13, fontWeight: '800', color: '#fff', letterSpacing: 1.2, fontFamily: 'monospace' },
  trialNote:        { fontSize: 10, color: '#6e7681', marginTop: 8, fontFamily: 'monospace', textAlign: 'center' },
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
  restoreBtn:       { margin: 14, padding: 12, alignItems: 'center' },
  restoreText:      { fontSize: 11, color: '#58a6ff', fontFamily: 'monospace' },
  legal:            { margin: 14, padding: 12, backgroundColor: '#0f1318', borderRadius: 8 },
  legalText:        { fontSize: 9, color: '#4a5568', fontFamily: 'monospace', lineHeight: 16 },
  legalLink:        { color: '#58a6ff' },
});
