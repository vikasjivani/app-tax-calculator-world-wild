let InterstitialAd, AdEventType, RewardedAd, RewardedAdEventType;
let adsAvailable = false;

try {
    const ads = require('react-native-google-mobile-ads');
    InterstitialAd = ads.InterstitialAd;
    AdEventType = ads.AdEventType;
    RewardedAd = ads.RewardedAd;
    RewardedAdEventType = ads.RewardedAdEventType;
    adsAvailable = true;
} catch (e) {
    console.log('AdHelper: react-native-google-mobile-ads not available (Expo Go)');
}

import AD_CONFIG from './AdConfig';

// ─── INTERSTITIAL AD ───
let interstitialAd = null;
let isInterstitialLoaded = false;

export function loadInterstitial() {
    if (!adsAvailable) return;
    interstitialAd = InterstitialAd.createForAdRequest(AD_CONFIG.INTERSTITIAL_ID, {
        requestNonPersonalizedAdsOnly: true,
    });

    interstitialAd.addAdEventListener(AdEventType.LOADED, () => {
        isInterstitialLoaded = true;
    });

    interstitialAd.addAdEventListener(AdEventType.CLOSED, () => {
        isInterstitialLoaded = false;
        loadInterstitial();
    });

    interstitialAd.addAdEventListener(AdEventType.ERROR, () => {
        isInterstitialLoaded = false;
        setTimeout(loadInterstitial, 30000);
    });

    interstitialAd.load();
}

export function showInterstitial() {
    if (!adsAvailable) return false;
    if (isInterstitialLoaded && interstitialAd) {
        interstitialAd.show();
        return true;
    }
    return false;
}

// ─── REWARDED AD ───
let rewardedAd = null;
let isRewardedLoaded = false;

export function loadRewarded() {
    if (!adsAvailable) return;
    rewardedAd = RewardedAd.createForAdRequest(AD_CONFIG.REWARDED_ID, {
        requestNonPersonalizedAdsOnly: true,
    });

    rewardedAd.addAdEventListener(RewardedAdEventType.LOADED, () => {
        isRewardedLoaded = true;
    });

    rewardedAd.addAdEventListener(RewardedAdEventType.EARNED_REWARD, (reward) => {
        console.log('User earned reward:', reward);
    });

    rewardedAd.addAdEventListener(AdEventType.CLOSED, () => {
        isRewardedLoaded = false;
        loadRewarded();
    });

    rewardedAd.addAdEventListener(AdEventType.ERROR, () => {
        isRewardedLoaded = false;
        setTimeout(loadRewarded, 30000);
    });

    rewardedAd.load();
}

export function showRewarded(onReward) {
    if (!adsAvailable) {
        // In Expo Go, just call the reward directly
        if (onReward) onReward();
        return true;
    }
    if (isRewardedLoaded && rewardedAd) {
        const unsubscribe = rewardedAd.addAdEventListener(RewardedAdEventType.EARNED_REWARD, () => {
            if (onReward) onReward();
            unsubscribe();
        });
        rewardedAd.show();
        return true;
    }
    return false;
}

export function isRewardedReady() {
    if (!adsAvailable) return true; // Always "ready" in Expo Go (skips ad)
    return isRewardedLoaded;
}

// Initialize all ads
export function initializeAds() {
    if (!adsAvailable) {
        console.log('Ads not available in this environment (Expo Go)');
        return;
    }
    loadInterstitial();
    loadRewarded();
}
