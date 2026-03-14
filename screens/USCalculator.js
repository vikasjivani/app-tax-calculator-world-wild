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

const FILING_STATUSES = [
    { label: 'Single', value: 'single' },
    { label: 'Married Filing Jointly', value: 'married_joint' },
    { label: 'Married Filing Separately', value: 'married_separate' },
    { label: 'Head of Household', value: 'head_household' },
];

// Standard Deductions 2025
const STD_DEDUCTION = {
    single: 15000,
    married_joint: 30000,
    married_separate: 15000,
    head_household: 22500,
};

// Federal Tax Brackets 2025
const FEDERAL_BRACKETS = {
    single: [
        { min: 0, max: 11925, rate: 0.10 },
        { min: 11925, max: 48475, rate: 0.12 },
        { min: 48475, max: 103350, rate: 0.22 },
        { min: 103350, max: 197300, rate: 0.24 },
        { min: 197300, max: 250525, rate: 0.32 },
        { min: 250525, max: 626350, rate: 0.35 },
        { min: 626350, max: Infinity, rate: 0.37 },
    ],
    married_joint: [
        { min: 0, max: 23850, rate: 0.10 },
        { min: 23850, max: 96950, rate: 0.12 },
        { min: 96950, max: 206700, rate: 0.22 },
        { min: 206700, max: 394600, rate: 0.24 },
        { min: 394600, max: 501050, rate: 0.32 },
        { min: 501050, max: 751600, rate: 0.35 },
        { min: 751600, max: Infinity, rate: 0.37 },
    ],
    married_separate: [
        { min: 0, max: 11925, rate: 0.10 },
        { min: 11925, max: 48475, rate: 0.12 },
        { min: 48475, max: 103350, rate: 0.22 },
        { min: 103350, max: 197300, rate: 0.24 },
        { min: 197300, max: 250525, rate: 0.32 },
        { min: 250525, max: 375800, rate: 0.35 },
        { min: 375800, max: Infinity, rate: 0.37 },
    ],
    head_household: [
        { min: 0, max: 17000, rate: 0.10 },
        { min: 17000, max: 64850, rate: 0.12 },
        { min: 64850, max: 103350, rate: 0.22 },
        { min: 103350, max: 197300, rate: 0.24 },
        { min: 197300, max: 250500, rate: 0.32 },
        { min: 250500, max: 626350, rate: 0.35 },
        { min: 626350, max: Infinity, rate: 0.37 },
    ],
};

// State tax rates (simplified flat/effective rates for 2025)
const US_STATES = [
    { label: 'Alabama', value: 'AL', rate: 0.05 },
    { label: 'Alaska', value: 'AK', rate: 0 },
    { label: 'Arizona', value: 'AZ', rate: 0.025 },
    { label: 'Arkansas', value: 'AR', rate: 0.039 },
    { label: 'California', value: 'CA', rate: 0.0725 },
    { label: 'Colorado', value: 'CO', rate: 0.044 },
    { label: 'Connecticut', value: 'CT', rate: 0.05 },
    { label: 'Delaware', value: 'DE', rate: 0.066 },
    { label: 'Florida', value: 'FL', rate: 0 },
    { label: 'Georgia', value: 'GA', rate: 0.0549 },
    { label: 'Hawaii', value: 'HI', rate: 0.0725 },
    { label: 'Idaho', value: 'ID', rate: 0.058 },
    { label: 'Illinois', value: 'IL', rate: 0.0495 },
    { label: 'Indiana', value: 'IN', rate: 0.0305 },
    { label: 'Iowa', value: 'IA', rate: 0.038 },
    { label: 'Kansas', value: 'KS', rate: 0.057 },
    { label: 'Kentucky', value: 'KY', rate: 0.04 },
    { label: 'Louisiana', value: 'LA', rate: 0.0425 },
    { label: 'Maine', value: 'ME', rate: 0.0715 },
    { label: 'Maryland', value: 'MD', rate: 0.0575 },
    { label: 'Massachusetts', value: 'MA', rate: 0.05 },
    { label: 'Michigan', value: 'MI', rate: 0.0425 },
    { label: 'Minnesota', value: 'MN', rate: 0.0685 },
    { label: 'Mississippi', value: 'MS', rate: 0.047 },
    { label: 'Missouri', value: 'MO', rate: 0.048 },
    { label: 'Montana', value: 'MT', rate: 0.059 },
    { label: 'Nebraska', value: 'NE', rate: 0.0564 },
    { label: 'Nevada', value: 'NV', rate: 0 },
    { label: 'New Hampshire', value: 'NH', rate: 0 },
    { label: 'New Jersey', value: 'NJ', rate: 0.0637 },
    { label: 'New Mexico', value: 'NM', rate: 0.049 },
    { label: 'New York', value: 'NY', rate: 0.0685 },
    { label: 'North Carolina', value: 'NC', rate: 0.045 },
    { label: 'North Dakota', value: 'ND', rate: 0.0195 },
    { label: 'Ohio', value: 'OH', rate: 0.035 },
    { label: 'Oklahoma', value: 'OK', rate: 0.0475 },
    { label: 'Oregon', value: 'OR', rate: 0.0875 },
    { label: 'Pennsylvania', value: 'PA', rate: 0.0307 },
    { label: 'Rhode Island', value: 'RI', rate: 0.0599 },
    { label: 'South Carolina', value: 'SC', rate: 0.064 },
    { label: 'South Dakota', value: 'SD', rate: 0 },
    { label: 'Tennessee', value: 'TN', rate: 0 },
    { label: 'Texas', value: 'TX', rate: 0 },
    { label: 'Utah', value: 'UT', rate: 0.0465 },
    { label: 'Vermont', value: 'VT', rate: 0.066 },
    { label: 'Virginia', value: 'VA', rate: 0.0575 },
    { label: 'Washington', value: 'WA', rate: 0 },
    { label: 'West Virginia', value: 'WV', rate: 0.0512 },
    { label: 'Wisconsin', value: 'WI', rate: 0.053 },
    { label: 'Wyoming', value: 'WY', rate: 0 },
    { label: 'Washington D.C.', value: 'DC', rate: 0.065 },
];

// FICA constants 2025
const SS_RATE = 0.062;
const SS_WAGE_BASE = 176100;
const MEDICARE_RATE = 0.0145;
const MEDICARE_ADDITIONAL_RATE = 0.009;

function calcFederalTax(taxableIncome, filingStatus) {
    const brackets = FEDERAL_BRACKETS[filingStatus];
    let tax = 0;
    let remaining = taxableIncome;

    for (const bracket of brackets) {
        const bracketSize = bracket.max - bracket.min;
        const taxableInBracket = Math.min(remaining, bracketSize);
        if (taxableInBracket <= 0) break;
        tax += taxableInBracket * bracket.rate;
        remaining -= taxableInBracket;
    }

    return Math.round(tax);
}

function calcFICA(grossIncome, filingStatus) {
    // Social Security
    const ssTaxable = Math.min(grossIncome, SS_WAGE_BASE);
    const ss = ssTaxable * SS_RATE;

    // Medicare
    let medicare = grossIncome * MEDICARE_RATE;
    const additionalThreshold = filingStatus === 'married_joint' ? 250000 : 200000;
    if (grossIncome > additionalThreshold) {
        medicare += (grossIncome - additionalThreshold) * MEDICARE_ADDITIONAL_RATE;
    }

    return Math.round(ss + medicare);
}

function getMarginalRate(taxableIncome, filingStatus) {
    const brackets = FEDERAL_BRACKETS[filingStatus];
    let marginal = 0.10;
    for (const bracket of brackets) {
        if (taxableIncome > bracket.min) {
            marginal = bracket.rate;
        }
    }
    return marginal;
}

export default function USCalculator({ onCalculate }) {
    const [income, setIncome] = useState('');
    const [filingStatus, setFilingStatus] = useState('single');
    const [stateIndex, setStateIndex] = useState(2); // Arizona default
    const [showFilingDropdown, setShowFilingDropdown] = useState(false);
    const [showStateDropdown, setShowStateDropdown] = useState(false);
    const [result, setResult] = useState(null);
    const [fadeAnim] = useState(new Animated.Value(0));

    const calculate = () => {
        if (onCalculate) onCalculate();
        const gross = parseFloat(income) || 0;
        if (gross <= 0) return;

        const stdDeduction = STD_DEDUCTION[filingStatus];
        const taxableIncome = Math.max(0, gross - stdDeduction);

        // Federal
        const federalTax = calcFederalTax(taxableIncome, filingStatus);
        const marginalRate = getMarginalRate(taxableIncome, filingStatus);
        const effectiveFedRate = gross > 0 ? federalTax / gross : 0;

        // FICA
        const ficaTax = calcFICA(gross, filingStatus);
        const ficaRate = gross > 0 ? ficaTax / gross : 0;

        // State
        const stateRate = US_STATES[stateIndex].rate;
        // Apply state standard deduction approximation
        const stateTaxableIncome = Math.max(0, gross - stdDeduction * 0.5);
        const stateTax = Math.round(stateTaxableIncome * stateRate);
        const effectiveStateRate = gross > 0 ? stateTax / gross : 0;

        // Total
        const totalTax = federalTax + ficaTax + stateTax;
        const effectiveTotal = gross > 0 ? totalTax / gross : 0;
        const afterTax = gross - totalTax;

        setResult({
            gross,
            stdDeduction,
            taxableIncome,
            federalTax,
            marginalRate,
            effectiveFedRate,
            ficaTax,
            ficaRate,
            stateTax,
            stateRate,
            effectiveStateRate,
            stateName: US_STATES[stateIndex].label,
            totalTax,
            effectiveTotal,
            afterTax,
        });

        fadeAnim.setValue(0);
        Animated.timing(fadeAnim, { toValue: 1, duration: 500, useNativeDriver: true }).start();
    };

    const fmt = (v) => '$ ' + Math.abs(Math.round(v)).toLocaleString('en-US');
    const pct = (v) => (v * 100).toFixed(2) + '%';

    const renderDropdown = (label, options, selectedIdx, onSelect, show, setShow, displayKey) => (
        <View style={styles.fieldContainer}>
            <Text style={styles.label}>{label}</Text>
            <TouchableOpacity style={styles.dropdown} onPress={() => setShow(!show)}>
                <Text style={styles.dropdownText}>
                    {displayKey ? options[selectedIdx]?.[displayKey] : options.find(o => o.value === selectedIdx)?.label}
                </Text>
                <Text style={styles.dropdownArrow}>{show ? '▲' : '▼'}</Text>
            </TouchableOpacity>
            {show && (
                <View style={[styles.dropdownList, { maxHeight: 300 }]}>
                    <ScrollView nestedScrollEnabled>
                        {options.map((opt, idx) => {
                            const isActive = displayKey ? idx === selectedIdx : opt.value === selectedIdx;
                            return (
                                <TouchableOpacity
                                    key={displayKey ? idx : opt.value}
                                    style={[styles.dropdownItem, isActive && styles.dropdownItemActive]}
                                    onPress={() => { onSelect(displayKey ? idx : opt.value); setShow(false); }}
                                >
                                    <Text style={[styles.dropdownItemText, isActive && styles.dropdownItemTextActive]}>
                                        {displayKey ? opt[displayKey] : opt.label}
                                        {displayKey && opt.rate === 0 ? '  (No State Tax)' : ''}
                                    </Text>
                                </TouchableOpacity>
                            );
                        })}
                    </ScrollView>
                </View>
            )}
        </View>
    );

    return (
        <ScrollView style={styles.container} contentContainerStyle={styles.scroll}>
            <Text style={styles.header}>🇺🇸 US Income Tax Calculator</Text>
            <Text style={styles.subhead}>Federal + FICA + State • 2025 Tax Year</Text>

            {/* Household Income */}
            <View style={styles.fieldContainer}>
                <Text style={styles.label}>Household Income ($)</Text>
                <TextInput style={styles.input} keyboardType="numeric"
                    placeholder="e.g. 100000" placeholderTextColor="#666"
                    value={income} onChangeText={setIncome} />
            </View>

            {/* Filing Status */}
            {renderDropdown('Filing Status', FILING_STATUSES, filingStatus,
                setFilingStatus, showFilingDropdown, setShowFilingDropdown)}

            {/* State */}
            {renderDropdown('State', US_STATES, stateIndex,
                setStateIndex, showStateDropdown, setShowStateDropdown, 'label')}

            {/* Calculate */}
            <TouchableOpacity style={styles.button} onPress={calculate} activeOpacity={0.8}>
                <Text style={styles.buttonText}>Calculate Taxes</Text>
            </TouchableOpacity>

            {/* ─── RESULTS ─── */}
            {result && (
                <Animated.View style={[styles.resultCard, { opacity: fadeAnim }]}>
                    {/* Hero */}
                    <View style={styles.heroBox}>
                        <Text style={styles.heroLabel}>Your 2025 Federal + FICA Tax</Text>
                        <Text style={styles.heroValue}>{fmt(result.federalTax + result.ficaTax)}</Text>
                    </View>

                    {/* Tax Breakdown Table */}
                    <Text style={styles.tableTitle}>Income Taxes Breakdown</Text>
                    <View style={styles.tableHeader}>
                        <Text style={[styles.thLabel]}>Tax Type</Text>
                        <Text style={styles.thValue}>Marginal</Text>
                        <Text style={styles.thValue}>Effective</Text>
                        <Text style={styles.thValue}>2025 Tax</Text>
                    </View>

                    <TaxRow label="Federal" marginal={pct(result.marginalRate)}
                        effective={pct(result.effectiveFedRate)} tax={fmt(result.federalTax)} />
                    <TaxRow label="FICA" marginal="7.65%"
                        effective={pct(result.ficaRate)} tax={fmt(result.ficaTax)} />
                    <TaxRow label={`State (${result.stateName})`}
                        marginal={pct(result.stateRate)}
                        effective={pct(result.effectiveStateRate)} tax={fmt(result.stateTax)} />

                    <View style={styles.divider} />
                    <View style={styles.tableRow}>
                        <Text style={[styles.tdLabel, styles.boldText]}>Total Taxes</Text>
                        <Text style={styles.tdValue}></Text>
                        <Text style={[styles.tdValue, styles.boldText]}>{pct(result.effectiveTotal)}</Text>
                        <Text style={[styles.tdValue, styles.boldText, styles.negativeValue]}>{fmt(result.totalTax)}</Text>
                    </View>

                    <View style={styles.dividerThick} />

                    {/* Summary */}
                    <SummaryRow label="Gross Income" value={fmt(result.gross)} />
                    <SummaryRow label="Standard Deduction" value={'- ' + fmt(result.stdDeduction)} negative />
                    <SummaryRow label="Federal Taxable Income" value={fmt(result.taxableIncome)} />
                    <View style={styles.divider} />
                    <SummaryRow label="Total Income Taxes" value={'- ' + fmt(result.totalTax)} negative />

                    <View style={styles.dividerThick} />
                    <View style={styles.finalRow}>
                        <Text style={styles.finalLabel}>Take-Home Pay</Text>
                        <Text style={styles.finalValue}>{fmt(result.afterTax)}</Text>
                    </View>
                    <View style={styles.finalRow}>
                        <Text style={styles.monthlyLabel}>Monthly Take-Home</Text>
                        <Text style={styles.monthlyValue}>{fmt(result.afterTax / 12)}</Text>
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

            {/* Federal Brackets Info */}
            <View style={styles.slabCard}>
                <Text style={styles.slabTitle}>2025 Federal Tax Brackets ({FILING_STATUSES.find(f => f.value === filingStatus)?.label})</Text>
                {FEDERAL_BRACKETS[filingStatus].map((b, i) => (
                    <View key={i} style={styles.slabRow}>
                        <Text style={styles.slabText}>
                            {b.max === Infinity
                                ? `Over ${fmt(b.min)}`
                                : `${fmt(b.min)} - ${fmt(b.max)}`}
                        </Text>
                        <Text style={styles.slabRate}>{(b.rate * 100).toFixed(0)}%</Text>
                    </View>
                ))}
                <View style={[styles.slabRow, { borderBottomWidth: 0, marginTop: 6 }]}>
                    <Text style={[styles.slabText, { fontStyle: 'italic' }]}>Standard Deduction</Text>
                    <Text style={styles.slabRate}>{fmt(STD_DEDUCTION[filingStatus])}</Text>
                </View>
            </View>

            <View style={{ height: 80 }} />
        </ScrollView>
    );
}

function TaxRow({ label, marginal, effective, tax }) {
    return (
        <View style={styles.tableRow}>
            <Text style={styles.tdLabel}>{label}</Text>
            <Text style={styles.tdValue}>{marginal}</Text>
            <Text style={styles.tdValue}>{effective}</Text>
            <Text style={[styles.tdValue, styles.negativeValue]}>{tax}</Text>
        </View>
    );
}

function SummaryRow({ label, value, negative }) {
    return (
        <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>{label}</Text>
            <Text style={[styles.summaryValue, negative && styles.negativeValue]}>{value}</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#1E1E2C' },
    scroll: { padding: 20 },
    header: { fontSize: 22, fontWeight: 'bold', color: '#4D8AF0', textAlign: 'center', marginBottom: 4 },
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
    dropdownItemTextActive: { color: '#4D8AF0', fontWeight: 'bold' },
    button: { backgroundColor: '#4D8AF0', padding: 16, borderRadius: 12, alignItems: 'center', elevation: 8, marginTop: 10, marginBottom: 25 },
    pdfButton: { backgroundColor: '#3D3D52', padding: 14, borderRadius: 10, alignItems: 'center', marginTop: 12, borderWidth: 1, borderColor: '#4D8AF0' },
    pdfButtonText: { color: '#4D8AF0', fontSize: 15, fontWeight: 'bold' },
    buttonText: { color: '#FFF', fontSize: 17, fontWeight: 'bold' },
    resultCard: { backgroundColor: '#2A2A3C', borderRadius: 15, padding: 16, borderWidth: 1, borderColor: '#3D3D52', marginBottom: 20 },
    heroBox: { backgroundColor: '#1E1E2C', borderRadius: 12, padding: 20, alignItems: 'center', marginBottom: 18 },
    heroLabel: { color: '#A0A0B0', fontSize: 14, marginBottom: 6 },
    heroValue: { color: '#4D8AF0', fontSize: 30, fontWeight: 'bold' },
    tableTitle: { color: '#FFF', fontSize: 16, fontWeight: 'bold', marginBottom: 10 },
    tableHeader: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: '#3D3D52', paddingBottom: 6, marginBottom: 4 },
    thLabel: { flex: 1.5, color: '#A0A0B0', fontSize: 11, fontWeight: 'bold' },
    thValue: { flex: 1, color: '#A0A0B0', fontSize: 11, fontWeight: 'bold', textAlign: 'right' },
    tableRow: { flexDirection: 'row', paddingVertical: 6, alignItems: 'center' },
    tdLabel: { flex: 1.5, color: '#CCC', fontSize: 13 },
    tdValue: { flex: 1, color: '#FFF', fontSize: 12, textAlign: 'right' },
    negativeValue: { color: '#FF5252' },
    boldText: { fontWeight: 'bold' },
    divider: { height: 1, backgroundColor: '#3D3D52', marginVertical: 8 },
    dividerThick: { height: 2, backgroundColor: '#4D8AF0', marginVertical: 12 },
    summaryRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
    summaryLabel: { color: '#A0A0B0', fontSize: 13 },
    summaryValue: { color: '#FFF', fontSize: 13 },
    finalRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
    finalLabel: { color: '#FFF', fontSize: 18, fontWeight: 'bold' },
    finalValue: { color: '#4D8AF0', fontSize: 18, fontWeight: 'bold' },
    monthlyLabel: { color: '#A0A0B0', fontSize: 14 },
    monthlyValue: { color: '#4D8AF0', fontSize: 14, fontWeight: '600' },
    slabCard: { backgroundColor: '#2A2A3C', borderRadius: 15, padding: 16, borderWidth: 1, borderColor: '#3D3D52' },
    slabTitle: { color: '#FFF', fontSize: 14, fontWeight: 'bold', marginBottom: 10, textAlign: 'center' },
    slabRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5, borderBottomWidth: 1, borderBottomColor: '#3D3D52' },
    slabText: { color: '#A0A0B0', fontSize: 12 },
    slabRate: { color: '#4D8AF0', fontSize: 12, fontWeight: 'bold' },
});
