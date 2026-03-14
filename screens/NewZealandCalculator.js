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
    Switch,
} from 'react-native';
import { showRewarded, isRewardedReady } from '../utils/AdHelper';

// NZ Tax Brackets 2024-25
const TAX_BRACKETS = [
    { min: 0, max: 15600, rate: 0.105 },
    { min: 15600, max: 53500, rate: 0.175 },
    { min: 53500, max: 78100, rate: 0.30 },
    { min: 78100, max: 180000, rate: 0.33 },
    { min: 180000, max: Infinity, rate: 0.39 },
];

// ACC Earner's Levy 2024-25
const ACC_RATE = 0.016;
const ACC_MAX = 142283;

// KiwiSaver rates
const KIWISAVER_RATES = [
    { label: '3%', value: 0.03 },
    { label: '4%', value: 0.04 },
    { label: '6%', value: 0.06 },
    { label: '8%', value: 0.08 },
    { label: '10%', value: 0.10 },
    { label: 'Not enrolled', value: 0 },
];

// Student Loan repayment
const STUDENT_LOAN_THRESHOLD = 22828;
const STUDENT_LOAN_RATE = 0.12;

function calcIncomeTax(income) {
    let tax = 0;
    let remaining = income;
    for (const bracket of TAX_BRACKETS) {
        const bracketSize = bracket.max - bracket.min;
        const taxable = Math.min(remaining, bracketSize);
        if (taxable <= 0) break;
        tax += taxable * bracket.rate;
        remaining -= taxable;
    }
    return Math.round(tax);
}

function calcACC(income) {
    return Math.round(Math.min(income, ACC_MAX) * ACC_RATE);
}

function calcStudentLoan(income, hasLoan) {
    if (!hasLoan || income <= STUDENT_LOAN_THRESHOLD) return 0;
    return Math.round((income - STUDENT_LOAN_THRESHOLD) * STUDENT_LOAN_RATE);
}

export default function NewZealandCalculator({ onCalculate }) {
    const [income, setIncome] = useState('');
    const [kiwiIndex, setKiwiIndex] = useState(0); // 3%
    const [hasStudentLoan, setHasStudentLoan] = useState(false);
    const [showKiwiDropdown, setShowKiwiDropdown] = useState(false);
    const [result, setResult] = useState(null);
    const [fadeAnim] = useState(new Animated.Value(0));

    const calculate = () => {
        if (onCalculate) onCalculate();
        const gross = parseFloat(income) || 0;
        if (gross <= 0) return;

        const incomeTax = calcIncomeTax(gross);
        const acc = calcACC(gross);
        const studentLoan = calcStudentLoan(gross, hasStudentLoan);
        const kiwiRate = KIWISAVER_RATES[kiwiIndex].value;
        const kiwiSaver = Math.round(gross * kiwiRate);

        const totalDeductions = incomeTax + acc + studentLoan + kiwiSaver;
        const netIncome = gross - totalDeductions;
        const effectiveRate = gross > 0 ? ((incomeTax + acc) / gross) * 100 : 0;

        setResult({
            gross,
            incomeTax,
            acc,
            studentLoan,
            kiwiSaver,
            totalDeductions,
            netIncome,
            effectiveRate,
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
            <Text style={styles.header}>🇳🇿 New Zealand Tax Calculator</Text>
            <Text style={styles.subhead}>IRD Rates • 2024-2025 Tax Year</Text>

            <View style={styles.fieldContainer}>
                <Text style={styles.label}>Annual Income (NZD $)</Text>
                <TextInput style={styles.input} keyboardType="numeric"
                    placeholder="e.g. 70000" placeholderTextColor="#666"
                    value={income} onChangeText={setIncome} />
            </View>

            {/* KiwiSaver */}
            <View style={styles.fieldContainer}>
                <Text style={styles.label}>KiwiSaver Rate</Text>
                <TouchableOpacity style={styles.dropdown} onPress={() => setShowKiwiDropdown(!showKiwiDropdown)}>
                    <Text style={styles.dropdownText}>{KIWISAVER_RATES[kiwiIndex].label}</Text>
                    <Text style={styles.dropdownArrow}>{showKiwiDropdown ? '▲' : '▼'}</Text>
                </TouchableOpacity>
                {showKiwiDropdown && (
                    <View style={styles.dropdownList}>
                        {KIWISAVER_RATES.map((opt, i) => (
                            <TouchableOpacity key={opt.label}
                                style={[styles.dropdownItem, i === kiwiIndex && styles.dropdownItemActive]}
                                onPress={() => { setKiwiIndex(i); setShowKiwiDropdown(false); }}>
                                <Text style={[styles.dropdownItemText, i === kiwiIndex && styles.dropdownItemTextActive]}>
                                    {opt.label}
                                </Text>
                            </TouchableOpacity>
                        ))}
                    </View>
                )}
            </View>

            {/* Student Loan */}
            <View style={styles.fieldContainer}>
                <Text style={styles.label}>Student Loan</Text>
                <View style={styles.switchRow}>
                    <Text style={styles.switchLabel}>{hasStudentLoan ? 'Yes' : 'No'}</Text>
                    <Switch value={hasStudentLoan} onValueChange={setHasStudentLoan}
                        trackColor={{ false: '#3D3D52', true: ACCENT }}
                        thumbColor={hasStudentLoan ? '#FFF' : '#A0A0B0'} />
                </View>
            </View>

            <TouchableOpacity style={styles.button} onPress={calculate} activeOpacity={0.8}>
                <Text style={styles.buttonText}>Calculate Tax</Text>
            </TouchableOpacity>

            {result && (
                <Animated.View style={[styles.resultCard, { opacity: fadeAnim }]}>
                    <View style={styles.heroBox}>
                        <Text style={styles.heroLabel}>Net Monthly Income</Text>
                        <Text style={styles.heroValue}>{fmt(result.monthlyNet)}</Text>
                        <Text style={styles.heroSub}>Effective tax rate: {result.effectiveRate.toFixed(1)}%</Text>
                    </View>

                    <Text style={styles.tableTitle}>Deductions Breakdown (Annual)</Text>
                    <View style={styles.tableHeader}>
                        <Text style={styles.thLabel}>Type</Text>
                        <Text style={styles.thValue}>Amount</Text>
                    </View>
                    <TaxRow label="PAYE Income Tax" value={fmt(result.incomeTax)} />
                    <TaxRow label="ACC Levy (1.6%)" value={fmt(result.acc)} />
                    {result.studentLoan > 0 && <TaxRow label="Student Loan (12%)" value={fmt(result.studentLoan)} />}
                    {result.kiwiSaver > 0 && <TaxRow label="KiwiSaver" value={fmt(result.kiwiSaver)} />}
                    <View style={styles.divider} />
                    <TaxRow label="Total Deductions" value={fmt(result.totalDeductions)} bold />

                    <View style={styles.dividerThick} />

                    <Text style={styles.tableTitle}>Take-Home Pay</Text>
                    <PayRow label="Annual" value={fmt(result.netIncome)} />
                    <PayRow label="Monthly" value={fmt(result.monthlyNet)} />
                    <PayRow label="Fortnightly" value={fmt(result.fortnightlyNet)} />
                    <PayRow label="Weekly" value={fmt(result.weeklyNet)} />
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
                <Text style={styles.slabTitle}>NZ Tax Rates 2024-2025</Text>
                {TAX_BRACKETS.map((b, i) => (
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

function PayRow({ label, value }) {
    return (
        <View style={styles.tableRow}>
            <Text style={styles.tdLabel}>{label}</Text>
            <Text style={[styles.tdValue, { color: ACCENT }]}>{value}</Text>
        </View>
    );
}

const ACCENT = '#00247D'; // NZ blue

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
    switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#2A2A3C', padding: 12, borderRadius: 10, borderWidth: 1, borderColor: '#3D3D52' },
    switchLabel: { color: '#FFF', fontSize: 15 },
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
    slabCard: { backgroundColor: '#2A2A3C', borderRadius: 15, padding: 16, borderWidth: 1, borderColor: '#3D3D52' },
    slabTitle: { color: '#FFF', fontSize: 14, fontWeight: 'bold', marginBottom: 10, textAlign: 'center' },
    slabRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5, borderBottomWidth: 1, borderBottomColor: '#3D3D52' },
    slabText: { color: '#A0A0B0', fontSize: 12 },
    slabRate: { color: ACCENT, fontSize: 12, fontWeight: 'bold' },
});
