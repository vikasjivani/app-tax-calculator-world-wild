import React from 'react';
import { View, StyleSheet } from 'react-native';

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

import AD_CONFIG from '../utils/AdConfig';

export default function BannerAdComponent({ style }) {
    if (!adsAvailable) return null;

    return (
        <View style={[styles.container, style]}>
            <BannerAd
                unitId={AD_CONFIG.BANNER_ID}
                size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER}
                requestOptions={{ requestNonPersonalizedAdsOnly: true }}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        alignItems: 'center',
        width: '100%',
    },
});
