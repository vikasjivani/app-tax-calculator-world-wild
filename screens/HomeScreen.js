import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import AD_CONFIG from '../utils/AdConfig';

let BannerAd, BannerAdSize;
let adsAvailable = false;
try {
    const ads = require('react-native-google-mobile-ads');
    BannerAd = ads.BannerAd;
    BannerAdSize = ads.BannerAdSize;
    adsAvailable = true;
} catch (e) {
    // Not available in Expo Go
}

const COUNTRIES = [
    { key: 'Germany', flag: '🇩🇪', name: 'Germany', color: '#00E676' },
    { key: 'India', flag: '🇮🇳', name: 'India', color: '#FF9933' },
    { key: 'US', flag: '🇺🇸', name: 'United States', color: '#4D8AF0' },
    { key: 'France', flag: '🇫🇷', name: 'France', color: '#0055A4' },
    { key: 'Canada', flag: '🇨🇦', name: 'Canada', color: '#E3242B' },
    { key: 'Australia', flag: '🇦🇺', name: 'Australia', color: '#00843D' },
    { key: 'NewZealand', flag: '🇳🇿', name: 'New Zealand', color: '#00247D' },
    { key: 'UK', flag: '🇬🇧', name: 'United Kingdom', color: '#C8102E' },
    { key: 'Dubai', flag: '🇦🇪', name: 'UAE / Dubai', color: '#C8A951' },
    { key: 'Pakistan', flag: '🇵🇰', name: 'Pakistan', color: '#01411C' },
];

export default function HomeScreen({ navigation }) {
    return (
        <ScrollView style={styles.container} contentContainerStyle={styles.scroll}>
            <Text style={styles.title}>🌍 Tax Calculator</Text>
            <Text style={styles.titleBold}>Worldwide</Text>
            <Text style={styles.subtitle}>Select a country to calculate taxes</Text>

            <View style={styles.grid}>
                {COUNTRIES.map((c) => (
                    <TouchableOpacity
                        key={c.key}
                        style={[styles.card, { borderColor: c.color + '40' }]}
                        onPress={() => navigation.navigate(c.key)}
                        activeOpacity={0.7}
                    >
                        <Text style={styles.flag}>{c.flag}</Text>
                        <Text style={[styles.cardName, { color: c.color }]}>{c.name}</Text>
                    </TouchableOpacity>
                ))}
            </View>

            {/* Native-style Ad blended into the grid */}
            {adsAvailable && (
                <View style={styles.nativeAdCard}>
                    <Text style={styles.nativeAdLabel}>Sponsored</Text>
                    <BannerAd
                        unitId={AD_CONFIG.BANNER_ID}
                        size={BannerAdSize.MEDIUM_RECTANGLE}
                        requestOptions={{ requestNonPersonalizedAdsOnly: true }}
                    />
                </View>
            )}

            <View style={styles.infoCard}>
                <Text style={styles.infoTitle}>About</Text>
                <Text style={styles.infoText}>
                    Calculate income tax for multiple countries with up-to-date tax brackets, social contributions, and deductions.
                </Text>
            </View>
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#1E1E2C' },
    scroll: { padding: 20, alignItems: 'center', paddingTop: 30 },
    title: { fontSize: 18, color: '#A0A0B0', marginBottom: 2 },
    titleBold: { fontSize: 30, fontWeight: 'bold', color: '#00E676', marginBottom: 6 },
    subtitle: { fontSize: 14, color: '#A0A0B0', marginBottom: 30 },
    grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 14, width: '100%' },
    nativeAdCard: {
        backgroundColor: '#2A2A3C',
        borderRadius: 16,
        padding: 12,
        marginTop: 14,
        width: '100%',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: '#3D3D5240',
        overflow: 'hidden',
    },
    nativeAdLabel: {
        color: '#666',
        fontSize: 10,
        fontWeight: '600',
        letterSpacing: 1,
        marginBottom: 8,
        textTransform: 'uppercase',
    },
    card: {
        backgroundColor: '#2A2A3C',
        width: '45%',
        paddingVertical: 24,
        borderRadius: 16,
        alignItems: 'center',
        borderWidth: 1,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 5,
        elevation: 6,
    },
    flag: { fontSize: 40, marginBottom: 8 },
    cardName: { fontSize: 15, fontWeight: '700' },
    infoCard: {
        backgroundColor: '#2A2A3C',
        borderRadius: 15,
        padding: 20,
        marginTop: 24,
        width: '100%',
        borderWidth: 1,
        borderColor: '#3D3D52',
    },
    infoTitle: { color: '#FFF', fontSize: 16, fontWeight: 'bold', marginBottom: 8 },
    infoText: { color: '#A0A0B0', fontSize: 13, lineHeight: 20 },
});
