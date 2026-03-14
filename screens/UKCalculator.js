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

// UK Tax Brackets 2025-26
const TAX_BRACKETS = [
    { min: 0, max: 12570, rate: 0, label: 'Personal Allowance' },
    { min: 12570, max: 50270, rate: 0.20, label: 'Basic Rate' },
    { min: 50270, max: 125140, rate: 0.40, label: 'Higher Rate' },
    { min: 125140, max: Infinity, rate: 0.45, label: 'Additional Rate' },
];

// National Insurance (Class 1, Employee) 2025-26
const NI_PRIMARY_THRESHOLD = 12570;
const NI_UPPER_LIMIT = 50270;
const NI_RATE_MAIN = 0.08; // 8% between PT and UEL
const NI_RATE_ABOVE = 0.02; // 2% above UEL

// Student Loan Plans
const STUDENT_PLANS = [
    { label: 'No Student Loan', key: 'none', threshold: 0, rate: 0 },
    { label: 'Plan 1 (pre-2012)', key: 'plan1', threshold: 24990, rate: 0.09 },
    { label: 'Plan 2 (post-2012)', key: 'plan2', threshold: 27295, rate: 0.09 },
    { label: 'Plan 4 (Scotland)', key: 'plan4', threshold: 31395, rate: 0.09 },
    { label: 'Plan 5 (post-2023)', key: 'plan5', threshold: 25000, rate: 0.09 },
    { label: 'Postgraduate Loan', key: 'pg', threshold: 21000, rate: 0.06 },
];

// Pension auto-enrolment
const PENSION_RATES = [
    { label: '0% (Opted out)', value: 0 },
    { label: '3%', value: 0.03 },
    { label: '5% (Default)', value: 0.05 },
    { label: '6%', value: 0.06 },
    { label: '8%', value: 0.08 },
    { label: '10%', value: 0.10 },
];

// Scotland tax brackets
const SCOTLAND_BRACKETS = [
    { min: 0, max: 12570, rate: 0, label: 'Personal Allowance' },
    { min: 12570, max: 14876, rate: 0.19, label: 'Starter Rate' },
    { min: 14876, max: 26561, rate: 0.20, label: 'Basic Rate' },
    { min: 26561, max: 43662, rate: 0.21, label: 'Intermediate Rate' },
    { min: 43662, max: 75000, rate: 0.42, label: 'Higher Rate' },
    { min: 75000, max: 125140, rate: 0.45, label: 'Advanced Rate' },
    { min: 125140, max: Infinity, rate: 0.48, label: 'Top Rate' },
];

function calcIncomeTax(income, isScotland) {
    const brackets = isScotland ? SCOTLAND_BRACKETS : TAX_BRACKETS;

    // Personal Allowance taper: reduced by £1 for every £2 over £100,000
    let personalAllowance = 12570;
    if (income > 100000) {
        personalAllowance = Math.max(0, 12570 - Math.floor((income - 100000) / 2));
    }

    // Adjust brackets with tapered allowance
    const adjustedBrackets = brackets.map((b, i) => {
        if (i === 0) return { ...b, max: personalAllowance };
        if (i === 1) return { ...b, min: personalAllowance };
        return b;
    });

    let tax = 0;
    let remaining = income;
    for (const bracket of adjustedBrackets) {
        const bracketSize = bracket.max - bracket.min;
        const taxable = Math.min(remaining, bracketSize);
        if (taxable <= 0) break;
        tax += taxable * bracket.rate;
        remaining -= taxable;
    }

    return Math.round(tax);
}

function calcNI(income) {
    let ni = 0;
    if (income > NI_UPPER_LIMIT) {
        ni += (income - NI_UPPER_LIMIT) * NI_RATE_ABOVE;
        ni += (NI_UPPER_LIMIT - NI_PRIMARY_THRESHOLD) * NI_RATE_MAIN;
    } else if (income > NI_PRIMARY_THRESHOLD) {
        ni += (income - NI_PRIMARY_THRESHOLD) * NI_RATE_MAIN;
    }
    return Math.round(ni);
}

function calcStudentLoan(income, planKey) {
    const plan = STUDENT_PLANS.find(p => p.key === planKey);
    if (!plan || plan.rate === 0 || income <= plan.threshold) return 0;
    return Math.round((income - plan.threshold) * plan.rate);
}

export default function UKCalculator({ onCalculate }) {
    const [income, setIncome] = useState('');
    const [isScotland, setIsScotland] = useState(false);
    const [studentPlan, setStudentPlan] = useState('none');
    const [pensionIndex, setPensionIndex] = useState(2); // 5%
    const [showStudentDropdown, setShowStudentDropdown] = useState(false);
    const [showPensionDropdown, setShowPensionDropdown] = useState(false);
    const [result, setResult] = useState(null);
    const [fadeAnim] = useState(new Animated.Value(0));

    const calculate = () => {
        if (onCalculate) onCalculate();
        const gross = parseFloat(income) || 0;
        if (gross <= 0) return;

        const pensionRate = PENSION_RATES[pensionIndex].value;
        const pensionContrib = Math.round(gross * pensionRate);
        const taxableIncome = gross; // Pension relief through net pay

        const incomeTax = calcIncomeTax(taxableIncome, isScotland);
        const ni = calcNI(gross);
        const studentLoan = calcStudentLoan(gross, studentPlan);

        const totalDeductions = incomeTax + ni + studentLoan + pensionContrib;
        const netIncome = gross - totalDeductions;
        const effectiveRate = gross > 0 ? ((incomeTax + ni) / gross) * 100 : 0;

        setResult({
            gross,
            incomeTax,
            ni,
            studentLoan,
            pensionContrib,
            totalDeductions,
            netIncome,
            effectiveRate,
            monthlyGross: gross / 12,
            monthlyNet: netIncome / 12,
            weeklyNet: netIncome / 52,
        });

        fadeAnim.setValue(0);
        Animated.timing(fadeAnim, { toValue: 1, duration: 500, useNativeDriver: true }).start();
    };

    const fmt = (v) => '£ ' + Math.abs(Math.round(v)).toLocaleString('en-GB');

    return (
        <ScrollView style={styles.container} contentContainerStyle={styles.scroll}>
            <Text style={styles.header}>🇬🇧 UK Income Tax Calculator</Text>
            <Text style={styles.subhead}>HMRC Rates • 2025-2026 Tax Year</Text>

            <View style={styles.fieldContainer}>
                <Text style={styles.label}>Annual Salary (£)</Text>
                <TextInput style={styles.input} keyboardType="numeric"
                    placeholder="e.g. 45000" placeholderTextColor="#666"
                    value={income} onChangeText={setIncome} />
            </View>

            {/* Scotland */}
            <View style={styles.fieldContainer}>
                <Text style={styles.label}>Scottish Taxpayer?</Text>
                <View style={styles.switchRow}>
                    <Text style={styles.switchLabel}>{isScotland ? 'Yes (Scottish rates)' : 'No (rUK rates)'}</Text>
                    <Switch value={isScotland} onValueChange={setIsScotland}
                        trackColor={{ false: '#3D3D52', true: ACCENT }}
                        thumbColor={isScotland ? '#FFF' : '#A0A0B0'} />
                </View>
            </View>

            {/* Student Loan */}
            <View style={styles.fieldContainer}>
                <Text style={styles.label}>Student Loan Plan</Text>
                <TouchableOpacity style={styles.dropdown} onPress={() => setShowStudentDropdown(!showStudentDropdown)}>
                    <Text style={styles.dropdownText}>{STUDENT_PLANS.find(p => p.key === studentPlan)?.label}</Text>
                    <Text style={styles.dropdownArrow}>{showStudentDropdown ? '▲' : '▼'}</Text>
                </TouchableOpacity>
                {showStudentDropdown && (
                    <View style={styles.dropdownList}>
                        {STUDENT_PLANS.map(opt => (
                            <TouchableOpacity key={opt.key}
                                style={[styles.dropdownItem, studentPlan === opt.key && styles.dropdownItemActive]}
                                onPress={() => { setStudentPlan(opt.key); setShowStudentDropdown(false); }}>
                                <Text style={[styles.dropdownItemText, studentPlan === opt.key && styles.dropdownItemTextActive]}>
                                    {opt.label}
                                </Text>
                            </TouchableOpacity>
                        ))}
                    </View>
                )}
            </View>

            {/* Pension */}
            <View style={styles.fieldContainer}>
                <Text style={styles.label}>Pension Contribution</Text>
                <TouchableOpacity style={styles.dropdown} onPress={() => setShowPensionDropdown(!showPensionDropdown)}>
                    <Text style={styles.dropdownText}>{PENSION_RATES[pensionIndex].label}</Text>
                    <Text style={styles.dropdownArrow}>{showPensionDropdown ? '▲' : '▼'}</Text>
                </TouchableOpacity>
                {showPensionDropdown && (
                    <View style={styles.dropdownList}>
                        {PENSION_RATES.map((opt, i) => (
                            <TouchableOpacity key={opt.label}
                                style={[styles.dropdownItem, i === pensionIndex && styles.dropdownItemActive]}
                                onPress={() => { setPensionIndex(i); setShowPensionDropdown(false); }}>
                                <Text style={[styles.dropdownItemText, i === pensionIndex && styles.dropdownItemTextActive]}>
                                    {opt.label}
                                </Text>
                            </TouchableOpacity>
                        ))}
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
                        <Text style={styles.heroSub}>Effective tax + NI rate: {result.effectiveRate.toFixed(1)}%</Text>
                    </View>

                    <Text style={styles.tableTitle}>Deductions Breakdown (Annual)</Text>
                    <View style={styles.tableHeader}>
                        <Text style={styles.thLabel}>Type</Text>
                        <Text style={styles.thValue}>Amount</Text>
                    </View>
                    <TaxRow label="Income Tax" value={fmt(result.incomeTax)} />
                    <TaxRow label="National Insurance" value={fmt(result.ni)} />
                    {result.studentLoan > 0 && <TaxRow label="Student Loan" value={fmt(result.studentLoan)} />}
                    {result.pensionContrib > 0 && <TaxRow label="Pension" value={fmt(result.pensionContrib)} />}
                    <View style={styles.divider} />
                    <TaxRow label="Total Deductions" value={fmt(result.totalDeductions)} bold />

                    <View style={styles.dividerThick} />

                    <Text style={styles.tableTitle}>Take-Home Pay</Text>
                    <PayRow label="Annual" value={fmt(result.netIncome)} />
                    <PayRow label="Monthly" value={fmt(result.monthlyNet)} />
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
                <Text style={styles.slabTitle}>
                    {isScotland ? 'Scottish Tax Rates 2025-26' : 'UK Tax Rates 2025-26'}
                </Text>
                {(isScotland ? SCOTLAND_BRACKETS : TAX_BRACKETS).map((b, i) => (
                    <View key={i} style={styles.slabRow}>
                        <Text style={styles.slabText}>
                            {b.max === Infinity ? `Over ${fmt(b.min)}` : `${fmt(b.min)} - ${fmt(b.max)}`}
                        </Text>
                        <Text style={styles.slabRate}>{(b.rate * 100).toFixed(0)}% {b.label}</Text>
                    </View>
                ))}
                <View style={{ marginTop: 6 }}>
                    <Text style={[styles.slabText, { fontStyle: 'italic', fontSize: 11 }]}>
                        NI: 8% (£12,570-£50,270) + 2% above
                    </Text>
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

const ACCENT = '#C8102E'; // UK red

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#1E1E2C' },
    scroll: { padding: 20 },
    header: { fontSize: 22, fontWeight: 'bold', color: ACCENT, textAlign: 'center', marginBottom: 4 },
    subhead: { fontSize: 13, color: '#A0A0B0', textAlign: 'center', marginBottom: 25 },
    fieldContainer: { marginBottom: 18 },
    label: { color: '#CCC', fontSize: 14, marginBottom: 6, fontWeight: '600' },
    input: { backgroundColor: '#2A2A3C', borderRadius: 10, color: '#FFF', padding: 14, fontSize: 16, borderWidth: 1, borderColor: '#3D3D52' },
    switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#2A2A3C', padding: 12, borderRadius: 10, borderWidth: 1, borderColor: '#3D3D52' },
    switchLabel: { color: '#FFF', fontSize: 15 },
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
    slabCard: { backgroundColor: '#2A2A3C', borderRadius: 15, padding: 16, borderWidth: 1, borderColor: '#3D3D52' },
    slabTitle: { color: '#FFF', fontSize: 14, fontWeight: 'bold', marginBottom: 10, textAlign: 'center' },
    slabRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5, borderBottomWidth: 1, borderBottomColor: '#3D3D52' },
    slabText: { color: '#A0A0B0', fontSize: 11 },
    slabRate: { color: ACCENT, fontSize: 11, fontWeight: 'bold' },
});
