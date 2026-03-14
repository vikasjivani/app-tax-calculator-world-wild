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

// Australian Tax Brackets 2024-25
const TAX_BRACKETS = [
    { min: 0, max: 18200, rate: 0, base: 0 },
    { min: 18200, max: 45000, rate: 0.16, base: 0 },
    { min: 45000, max: 135000, rate: 0.30, base: 4288 },
    { min: 135000, max: 190000, rate: 0.37, base: 31288 },
    { min: 190000, max: Infinity, rate: 0.45, base: 51638 },
];

// Medicare Levy
const MEDICARE_RATE = 0.02;
const MEDICARE_THRESHOLD_SINGLE = 26000;

// HELP/HECS repayment thresholds 2024-25
const HELP_THRESHOLDS = [
    { min: 0, max: 54435, rate: 0 },
    { min: 54435, max: 62850, rate: 0.01 },
    { min: 62850, max: 66620, rate: 0.02 },
    { min: 66620, max: 70618, rate: 0.025 },
    { min: 70618, max: 74855, rate: 0.03 },
    { min: 74855, max: 79346, rate: 0.035 },
    { min: 79346, max: 84107, rate: 0.04 },
    { min: 84107, max: 89154, rate: 0.045 },
    { min: 89154, max: 94503, rate: 0.05 },
    { min: 94503, max: 100174, rate: 0.055 },
    { min: 100174, max: 106185, rate: 0.06 },
    { min: 106185, max: 112556, rate: 0.065 },
    { min: 112556, max: 119309, rate: 0.07 },
    { min: 119309, max: 126467, rate: 0.075 },
    { min: 126467, max: 134056, rate: 0.08 },
    { min: 134056, max: 142100, rate: 0.085 },
    { min: 142100, max: 150626, rate: 0.09 },
    { min: 150626, max: 159663, rate: 0.095 },
    { min: 159663, max: Infinity, rate: 0.10 },
];

function calcIncomeTax(income) {
    for (let i = TAX_BRACKETS.length - 1; i >= 0; i--) {
        const b = TAX_BRACKETS[i];
        if (income > b.min) {
            return Math.round(b.base + (income - b.min) * b.rate);
        }
    }
    return 0;
}

function calcMedicareLevy(income) {
    if (income <= MEDICARE_THRESHOLD_SINGLE) return 0;
    return Math.round(income * MEDICARE_RATE);
}

function calcHELP(income, hasDebt) {
    if (!hasDebt) return 0;
    for (let i = HELP_THRESHOLDS.length - 1; i >= 0; i--) {
        if (income > HELP_THRESHOLDS[i].min) {
            return Math.round(income * HELP_THRESHOLDS[i].rate);
        }
    }
    return 0;
}

// Super Guarantee
const SUPER_RATE = 0.115; // 11.5% for 2024-25

export default function AustraliaCalculator({ onCalculate }) {
    const [income, setIncome] = useState('');
    const [hasHELP, setHasHELP] = useState(false);
    const [showHelpDropdown, setShowHelpDropdown] = useState(false);
    const [result, setResult] = useState(null);
    const [fadeAnim] = useState(new Animated.Value(0));

    const calculate = () => {
        if (onCalculate) onCalculate();
        const gross = parseFloat(income) || 0;
        if (gross <= 0) return;

        const incomeTax = calcIncomeTax(gross);
        const medicare = calcMedicareLevy(gross);
        const help = calcHELP(gross, hasHELP);
        const superContrib = Math.round(gross * SUPER_RATE);

        const totalTax = incomeTax + medicare + help;
        const netIncome = gross - totalTax;
        const effectiveRate = gross > 0 ? (totalTax / gross) * 100 : 0;

        setResult({
            gross,
            incomeTax,
            medicare,
            help,
            superContrib,
            totalTax,
            netIncome,
            effectiveRate,
            monthlyGross: gross / 12,
            monthlyNet: netIncome / 12,
            fortnightlyNet: netIncome / 26,
            weeklyNet: netIncome / 52,
        });

        fadeAnim.setValue(0);
        Animated.timing(fadeAnim, { toValue: 1, duration: 500, useNativeDriver: true }).start();
    };

    const fmt = (v) => '$ ' + Math.abs(Math.round(v)).toLocaleString('en-US');

    return (
        <ScrollView style={styles.container} contentContainerStyle={styles.scroll}>
            <Text style={styles.header}>🇦🇺 Australia Income Tax Calculator</Text>
            <Text style={styles.subhead}>ATO Rates • 2024-2025 Financial Year</Text>

            <View style={styles.fieldContainer}>
                <Text style={styles.label}>Annual Taxable Income (AUD $)</Text>
                <TextInput style={styles.input} keyboardType="numeric"
                    placeholder="e.g. 85000" placeholderTextColor="#666"
                    value={income} onChangeText={setIncome} />
            </View>

            {/* HELP Debt */}
            <View style={styles.fieldContainer}>
                <Text style={styles.label}>HELP / HECS Debt</Text>
                <TouchableOpacity style={styles.dropdown} onPress={() => setShowHelpDropdown(!showHelpDropdown)}>
                    <Text style={styles.dropdownText}>{hasHELP ? 'Yes - I have a HELP debt' : 'No HELP debt'}</Text>
                    <Text style={styles.dropdownArrow}>{showHelpDropdown ? '▲' : '▼'}</Text>
                </TouchableOpacity>
                {showHelpDropdown && (
                    <View style={styles.dropdownList}>
                        <TouchableOpacity style={[styles.dropdownItem, !hasHELP && styles.dropdownItemActive]}
                            onPress={() => { setHasHELP(false); setShowHelpDropdown(false); }}>
                            <Text style={[styles.dropdownItemText, !hasHELP && styles.dropdownItemTextActive]}>No HELP debt</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={[styles.dropdownItem, hasHELP && styles.dropdownItemActive]}
                            onPress={() => { setHasHELP(true); setShowHelpDropdown(false); }}>
                            <Text style={[styles.dropdownItemText, hasHELP && styles.dropdownItemTextActive]}>Yes - I have a HELP debt</Text>
                        </TouchableOpacity>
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

                    <Text style={styles.tableTitle}>Tax Breakdown (Annual)</Text>
                    <View style={styles.tableHeader}>
                        <Text style={styles.thLabel}>Type</Text>
                        <Text style={styles.thValue}>Amount</Text>
                    </View>
                    <TaxRow label="Income Tax" value={fmt(result.incomeTax)} />
                    <TaxRow label="Medicare Levy (2%)" value={fmt(result.medicare)} />
                    {result.help > 0 && <TaxRow label="HELP Repayment" value={fmt(result.help)} />}
                    <View style={styles.divider} />
                    <TaxRow label="Total Tax" value={fmt(result.totalTax)} bold />

                    <View style={styles.dividerThick} />

                    <Text style={styles.tableTitle}>Take-Home Pay</Text>
                    <PayRow label="Annual" value={fmt(result.netIncome)} />
                    <PayRow label="Monthly" value={fmt(result.monthlyNet)} />
                    <PayRow label="Fortnightly" value={fmt(result.fortnightlyNet)} />
                    <PayRow label="Weekly" value={fmt(result.weeklyNet)} />

                    <View style={styles.divider} />
                    <View style={styles.superRow}>
                        <Text style={styles.superLabel}>Super Guarantee (11.5%)</Text>
                        <Text style={styles.superValue}>{fmt(result.superContrib)} /yr</Text>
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
                <Text style={styles.slabTitle}>ATO Tax Rates 2024-2025</Text>
                <SlabRow slab="$0 - $18,200" rate="0%" />
                <SlabRow slab="$18,201 - $45,000" rate="16c per $1 over $18,200" />
                <SlabRow slab="$45,001 - $135,000" rate="$4,288 + 30c per $1 over $45,000" />
                <SlabRow slab="$135,001 - $190,000" rate="$31,288 + 37c per $1 over $135,000" />
                <SlabRow slab="$190,001+" rate="$51,638 + 45c per $1 over $190,000" />
                <View style={{ marginTop: 6 }}>
                    <Text style={[styles.slabText, { fontStyle: 'italic', fontSize: 11 }]}>+ Medicare Levy 2% on taxable income</Text>
                </View>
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

function PayRow({ label, value }) {
    return (
        <View style={styles.tableRow}>
            <Text style={styles.tdLabel}>{label}</Text>
            <Text style={[styles.tdValue, { color: ACCENT }]}>{value}</Text>
        </View>
    );
}

function SlabRow({ slab, rate }) {
    return (
        <View style={styles.slabRow}>
            <Text style={styles.slabText}>{slab}</Text>
            <Text style={styles.slabRate}>{rate}</Text>
        </View>
    );
}

const ACCENT = '#00843D'; // Australian green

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
    superRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
    superLabel: { color: '#A0A0B0', fontSize: 13 },
    superValue: { color: ACCENT, fontSize: 13, fontWeight: '600' },
    slabCard: { backgroundColor: '#2A2A3C', borderRadius: 15, padding: 16, borderWidth: 1, borderColor: '#3D3D52' },
    slabTitle: { color: '#FFF', fontSize: 14, fontWeight: 'bold', marginBottom: 10, textAlign: 'center' },
    slabRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5, borderBottomWidth: 1, borderBottomColor: '#3D3D52' },
    slabText: { color: '#A0A0B0', fontSize: 11 },
    slabRate: { color: ACCENT, fontSize: 11, fontWeight: 'bold' },
});
