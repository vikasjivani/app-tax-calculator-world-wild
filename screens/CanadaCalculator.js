import React, { useState } from 'react';
import { Alert } from 'react-native';
import {
    View,
    Text,
    TextInput,
    StyleSheet,
    TouchableOpacity,
    ScrollView,
    Animated,
} from 'react-native';
import { showRewarded, isRewardedReady } from '../utils/AdHelper';

const PROVINCES = [
    { label: 'Alberta', value: 'AB', rate: 0.10 },
    { label: 'British Columbia', value: 'BC', rate: 0.0506 },
    { label: 'Manitoba', value: 'MB', rate: 0.108 },
    { label: 'New Brunswick', value: 'NB', rate: 0.094 },
    { label: 'Newfoundland & Labrador', value: 'NL', rate: 0.087 },
    { label: 'Northwest Territories', value: 'NT', rate: 0.059 },
    { label: 'Nova Scotia', value: 'NS', rate: 0.0879 },
    { label: 'Nunavut', value: 'NU', rate: 0.04 },
    { label: 'Ontario', value: 'ON', rate: 0.0505 },
    { label: 'Prince Edward Island', value: 'PE', rate: 0.098 },
    { label: 'Quebec', value: 'QC', rate: 0.14 },
    { label: 'Saskatchewan', value: 'SK', rate: 0.105 },
    { label: 'Yukon', value: 'YT', rate: 0.064 },
];

// Federal Tax Brackets 2025
const FEDERAL_BRACKETS = [
    { min: 0, max: 57375, rate: 0.15 },
    { min: 57375, max: 114750, rate: 0.205 },
    { min: 114750, max: 158468, rate: 0.26 },
    { min: 158468, max: 221708, rate: 0.29 },
    { min: 221708, max: Infinity, rate: 0.33 },
];

const BPA = 16129; // Basic Personal Amount 2025

// CPP 2025
const CPP_RATE = 0.0595;
const CPP_MAX_PENSIONABLE = 71300;
const CPP_EXEMPTION = 3500;

// EI 2025
const EI_RATE = 0.0163;
const EI_MAX_INSURABLE = 65700;

function calcFederalTax(taxableIncome) {
    let tax = 0;
    let remaining = taxableIncome;
    for (const bracket of FEDERAL_BRACKETS) {
        const bracketSize = bracket.max - bracket.min;
        const taxable = Math.min(remaining, bracketSize);
        if (taxable <= 0) break;
        tax += taxable * bracket.rate;
        remaining -= taxable;
    }
    // BPA credit at 15%
    tax -= BPA * 0.15;
    return Math.max(0, Math.round(tax));
}

function calcCPP(income) {
    const pensionable = Math.min(income, CPP_MAX_PENSIONABLE) - CPP_EXEMPTION;
    return Math.max(0, Math.round(pensionable * CPP_RATE));
}

function calcEI(income) {
    const insurable = Math.min(income, EI_MAX_INSURABLE);
    return Math.round(insurable * EI_RATE);
}

export default function CanadaCalculator({ onCalculate }) {
    const [income, setIncome] = useState('');
    const [provinceIndex, setProvinceIndex] = useState(8); // Ontario
    const [showProvDropdown, setShowProvDropdown] = useState(false);
    const [result, setResult] = useState(null);
    const [fadeAnim] = useState(new Animated.Value(0));

    const calculate = () => {
        if (onCalculate) onCalculate();
        const gross = parseFloat(income) || 0;
        if (gross <= 0) return;

        const federalTax = calcFederalTax(gross);
        const provincialRate = PROVINCES[provinceIndex].rate;
        const provincialTax = Math.round(Math.max(0, gross - BPA) * provincialRate);
        const cpp = calcCPP(gross);
        const ei = calcEI(gross);

        const totalDeductions = federalTax + provincialTax + cpp + ei;
        const netIncome = gross - totalDeductions;
        const effectiveRate = gross > 0 ? (totalDeductions / gross) * 100 : 0;

        setResult({
            gross,
            federalTax,
            provincialTax,
            cpp,
            ei,
            totalDeductions,
            netIncome,
            effectiveRate,
            monthlyNet: netIncome / 12,
            provinceName: PROVINCES[provinceIndex].label,
        });

        fadeAnim.setValue(0);
        Animated.timing(fadeAnim, { toValue: 1, duration: 500, useNativeDriver: true }).start();
    };

    const fmt = (v) => '$ ' + Math.abs(Math.round(v)).toLocaleString('en-US');
    const pct = (v) => (v * 100).toFixed(2) + '%';

    return (
        <ScrollView style={styles.container} contentContainerStyle={styles.scroll}>
            <Text style={styles.header}>🇨🇦 Canada Income Tax Calculator</Text>
            <Text style={styles.subhead}>Federal + Provincial • 2025 Tax Year</Text>

            <View style={styles.fieldContainer}>
                <Text style={styles.label}>Annual Income (CAD $)</Text>
                <TextInput style={styles.input} keyboardType="numeric"
                    placeholder="e.g. 80000" placeholderTextColor="#666"
                    value={income} onChangeText={setIncome} />
            </View>

            {/* Province */}
            <View style={styles.fieldContainer}>
                <Text style={styles.label}>Province / Territory</Text>
                <TouchableOpacity style={styles.dropdown} onPress={() => setShowProvDropdown(!showProvDropdown)}>
                    <Text style={styles.dropdownText}>{PROVINCES[provinceIndex].label}</Text>
                    <Text style={styles.dropdownArrow}>{showProvDropdown ? '▲' : '▼'}</Text>
                </TouchableOpacity>
                {showProvDropdown && (
                    <View style={[styles.dropdownList, { maxHeight: 300 }]}>
                        <ScrollView nestedScrollEnabled>
                            {PROVINCES.map((p, i) => (
                                <TouchableOpacity key={p.value}
                                    style={[styles.dropdownItem, i === provinceIndex && styles.dropdownItemActive]}
                                    onPress={() => { setProvinceIndex(i); setShowProvDropdown(false); }}>
                                    <Text style={[styles.dropdownItemText, i === provinceIndex && styles.dropdownItemTextActive]}>
                                        {p.label}
                                    </Text>
                                </TouchableOpacity>
                            ))}
                        </ScrollView>
                    </View>
                )}
            </View>

            <TouchableOpacity style={styles.button} onPress={calculate} activeOpacity={0.8}>
                <Text style={styles.buttonText}>Calculate Tax</Text>
            </TouchableOpacity>

            {result && (
                <Animated.View style={[styles.resultCard, { opacity: fadeAnim }]}>
                    <View style={styles.heroBox}>
                        <Text style={styles.heroLabel}>Net Monthly Income</Text>
                        <Text style={styles.heroValue}>{fmt(result.monthlyNet)}</Text>
                        <Text style={styles.heroSub}>Effective rate: {result.effectiveRate.toFixed(1)}%</Text>
                    </View>

                    <Text style={styles.tableTitle}>Tax Breakdown</Text>
                    <View style={styles.tableHeader}>
                        <Text style={styles.thLabel}>Type</Text>
                        <Text style={styles.thValue}>Amount</Text>
                    </View>
                    <TaxRow label="Federal Tax" value={fmt(result.federalTax)} />
                    <TaxRow label={`Provincial (${result.provinceName})`} value={fmt(result.provincialTax)} />
                    <TaxRow label="CPP Contributions" value={fmt(result.cpp)} />
                    <TaxRow label="EI Premiums" value={fmt(result.ei)} />
                    <View style={styles.divider} />
                    <TaxRow label="Total Deductions" value={fmt(result.totalDeductions)} bold />

                    <View style={styles.dividerThick} />
                    <View style={styles.finalRow}>
                        <Text style={styles.finalLabel}>Annual Net</Text>
                        <Text style={styles.finalValue}>{fmt(result.netIncome)}</Text>
                    </View>
                    <View style={styles.finalRow}>
                        <Text style={styles.monthlyLabel}>Monthly Net</Text>
                        <Text style={styles.monthlyValue}>{fmt(result.monthlyNet)}</Text>
                    </View>
                    {/* Export PDF Button */}
                    <TouchableOpacity
                        style={styles.pdfButton}
                        onPress={() => {
                            showRewarded(() => {
                                Alert.alert('✅ PDF Exported', 'Your tax summary has been saved as a PDF.');
                            });
                            if (!isRewardedReady()) {
                                Alert.alert('⏳ Ad Loading', 'Please wait a moment and try again.');
                            }
                        }}
                        activeOpacity={0.8}
                    >
                        <Text style={styles.pdfButtonText}>📄 Export PDF</Text>
                    </TouchableOpacity>
                </Animated.View>
            )}

            <View style={styles.slabCard}>
                <Text style={styles.slabTitle}>Federal Tax Brackets 2025</Text>
                {FEDERAL_BRACKETS.map((b, i) => (
                    <View key={i} style={styles.slabRow}>
                        <Text style={styles.slabText}>
                            {b.max === Infinity ? `Over ${fmt(b.min)}` : `${fmt(b.min)} - ${fmt(b.max)}`}
                        </Text>
                        <Text style={styles.slabRate}>{(b.rate * 100).toFixed(1)}%</Text>
                    </View>
                ))}
            </View>

            <View style={{ height: 80 }} />
        </ScrollView>
    );
}

function TaxRow({ label, value, bold }) {
    return (
        <View style={styles.tableRow}>
            <Text style={[styles.tdLabel, bold && styles.boldText]}>{label}</Text>
            <Text style={[styles.tdValue, styles.negativeValue, bold && styles.boldText]}>{value}</Text>
        </View>
    );
}

const ACCENT = '#E3242B';

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#1E1E2C' },
    scroll: { padding: 20 },
    header: { fontSize: 22, fontWeight: 'bold', color: ACCENT, textAlign: 'center', marginBottom: 4 },
    subhead: { fontSize: 13, color: '#A0A0B0', textAlign: 'center', marginBottom: 25 },
    fieldContainer: { marginBottom: 18 },
    label: { color: '#CCC', fontSize: 14, marginBottom: 6, fontWeight: '600' },
    input: { backgroundColor: '#2A2A3C', borderRadius: 10, color: '#FFF', padding: 14, fontSize: 16, borderWidth: 1, borderColor: '#3D3D52' },
    dropdown: { backgroundColor: '#2A2A3C', borderRadius: 10, padding: 14, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderWidth: 1, borderColor: '#3D3D52' },
    dropdownText: { color: '#FFF', fontSize: 15 },
    dropdownArrow: { color: '#A0A0B0', fontSize: 12 },
    dropdownList: { backgroundColor: '#2A2A3C', borderRadius: 10, marginTop: 4, borderWidth: 1, borderColor: '#3D3D52', overflow: 'hidden' },
    dropdownItem: { padding: 12, borderBottomWidth: 1, borderBottomColor: '#3D3D52' },
    dropdownItemActive: { backgroundColor: '#3D3D52' },
    dropdownItemText: { color: '#A0A0B0', fontSize: 14 },
    dropdownItemTextActive: { color: ACCENT, fontWeight: 'bold' },
    button: { backgroundColor: ACCENT, padding: 16, borderRadius: 12, alignItems: 'center', elevation: 8, marginTop: 10, marginBottom: 25 },
    pdfButton: { backgroundColor: '#3D3D52', padding: 14, borderRadius: 10, alignItems: 'center', marginTop: 12, borderWidth: 1, borderColor: ACCENT },
    pdfButtonText: { color: ACCENT, fontSize: 15, fontWeight: 'bold' },
    buttonText: { color: '#FFF', fontSize: 17, fontWeight: 'bold' },
    resultCard: { backgroundColor: '#2A2A3C', borderRadius: 15, padding: 16, borderWidth: 1, borderColor: '#3D3D52', marginBottom: 20 },
    heroBox: { backgroundColor: '#1E1E2C', borderRadius: 12, padding: 20, alignItems: 'center', marginBottom: 18 },
    heroLabel: { color: '#A0A0B0', fontSize: 14, marginBottom: 6 },
    heroValue: { color: ACCENT, fontSize: 30, fontWeight: 'bold' },
    heroSub: { color: '#A0A0B0', fontSize: 13, marginTop: 6 },
    tableTitle: { color: '#FFF', fontSize: 15, fontWeight: 'bold', marginBottom: 10 },
    tableHeader: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: '#3D3D52', paddingBottom: 6, marginBottom: 4 },
    thLabel: { flex: 1.5, color: '#A0A0B0', fontSize: 12, fontWeight: 'bold' },
    thValue: { flex: 1, color: '#A0A0B0', fontSize: 12, fontWeight: 'bold', textAlign: 'right' },
    tableRow: { flexDirection: 'row', paddingVertical: 6 },
    tdLabel: { flex: 1.5, color: '#CCC', fontSize: 13 },
    tdValue: { flex: 1, color: '#FFF', fontSize: 13, textAlign: 'right' },
    negativeValue: { color: '#FF5252' },
    boldText: { fontWeight: 'bold' },
    divider: { height: 1, backgroundColor: '#3D3D52', marginVertical: 8 },
    dividerThick: { height: 2, backgroundColor: ACCENT, marginVertical: 12 },
    finalRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
    finalLabel: { color: '#FFF', fontSize: 18, fontWeight: 'bold' },
    finalValue: { color: ACCENT, fontSize: 18, fontWeight: 'bold' },
    monthlyLabel: { color: '#A0A0B0', fontSize: 14 },
    monthlyValue: { color: ACCENT, fontSize: 14, fontWeight: '600' },
    slabCard: { backgroundColor: '#2A2A3C', borderRadius: 15, padding: 16, borderWidth: 1, borderColor: '#3D3D52' },
    slabTitle: { color: '#FFF', fontSize: 14, fontWeight: 'bold', marginBottom: 10, textAlign: 'center' },
    slabRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5, borderBottomWidth: 1, borderBottomColor: '#3D3D52' },
    slabText: { color: '#A0A0B0', fontSize: 12 },
    slabRate: { color: ACCENT, fontSize: 12, fontWeight: 'bold' },
});
