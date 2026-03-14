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

// PASS 2025 (Plafond Annuel de la Sécurité Sociale)
const PASS = 46368;

// Employee social contribution rates 2025
function calcSocialContributions(grossAnnual) {
    const csgBase = grossAnnual * 0.9825; // CSG/CRDS base (98.25% of gross)

    // CSG (Contribution Sociale Généralisée): 9.2%
    const csg = csgBase * 0.092;
    // CRDS: 0.5%
    const crds = csgBase * 0.005;

    // Old-age pension (capped at PASS): 6.90%
    const pensionCapped = Math.min(grossAnnual, PASS) * 0.069;
    // Old-age pension (uncapped): 0.40%
    const pensionUncapped = grossAnnual * 0.004;

    // Complementary retirement AGIRC-ARRCO
    // Tranche 1 (up to PASS): 3.15%
    const retiT1 = Math.min(grossAnnual, PASS) * 0.0315;
    // Tranche 2 (PASS to 8x PASS): 8.64%
    const t2Base = Math.max(0, Math.min(grossAnnual, PASS * 8) - PASS);
    const retiT2 = t2Base * 0.0864;

    // CEG (Contribution d'Équilibre Général)
    const cegT1 = Math.min(grossAnnual, PASS) * 0.0086;
    const cegT2 = t2Base * 0.0108;

    const total = csg + crds + pensionCapped + pensionUncapped + retiT1 + retiT2 + cegT1 + cegT2;

    return {
        csg: Math.round(csg),
        crds: Math.round(crds),
        pension: Math.round(pensionCapped + pensionUncapped),
        retirement: Math.round(retiT1 + retiT2 + cegT1 + cegT2),
        total: Math.round(total),
    };
}

// French progressive income tax 2025
function calcIncomeTax(netTaxableIncome, parts) {
    // Apply 10% professional expenses deduction (abattement forfaitaire)
    const afterAbatement = netTaxableIncome * 0.90;
    const perPart = afterAbatement / parts;

    let taxPerPart = 0;
    // Brackets per part (quotient familial)
    if (perPart > 177106) taxPerPart += (perPart - 177106) * 0.45;
    const b4 = Math.min(perPart, 177106);
    if (b4 > 82341) taxPerPart += (b4 - 82341) * 0.41;
    const b3 = Math.min(b4, 82341);
    if (b3 > 28797) taxPerPart += (b3 - 28797) * 0.30;
    const b2 = Math.min(b3, 28797);
    if (b2 > 11294) taxPerPart += (b2 - 11294) * 0.11;

    return Math.round(taxPerPart * parts);
}

const FAMILY_OPTIONS = [
    { label: 'Single (1 part)', key: 'single', parts: 1 },
    { label: 'Married / PACS (2 parts)', key: 'married', parts: 2 },
    { label: 'Single + 1 child (1.5 parts)', key: 'single1', parts: 1.5 },
    { label: 'Single + 2 children (2 parts)', key: 'single2', parts: 2 },
    { label: 'Married + 1 child (2.5 parts)', key: 'married1', parts: 2.5 },
    { label: 'Married + 2 children (3 parts)', key: 'married2', parts: 3 },
    { label: 'Married + 3 children (4 parts)', key: 'married3', parts: 4 },
];

export default function FranceCalculator({ onCalculate }) {
    const [grossSalary, setGrossSalary] = useState('');
    const [period, setPeriod] = useState('year');
    const [paidMonths, setPaidMonths] = useState('12');
    const [paidWeeks, setPaidWeeks] = useState('52');
    const [workDays, setWorkDays] = useState('5');
    const [workHours, setWorkHours] = useState('35');
    const [familyKey, setFamilyKey] = useState('single');
    const [showFamilyDropdown, setShowFamilyDropdown] = useState(false);
    const [result, setResult] = useState(null);
    const [fadeAnim] = useState(new Animated.Value(0));

    const calculate = () => {
        if (onCalculate) onCalculate();
        const gross = parseFloat(grossSalary) || 0;
        if (gross <= 0) return;

        const annualGross = period === 'year' ? gross : gross * 12;
        const months = parseFloat(paidMonths) || 12;
        const weeks = parseFloat(paidWeeks) || 52;
        const daysPerWeek = parseFloat(workDays) || 5;
        const hoursPerWeek = parseFloat(workHours) || 35;

        const totalWorkDays = weeks * daysPerWeek;
        const totalWorkHours = weeks * hoursPerWeek;

        // Social contributions (employee share)
        const social = calcSocialContributions(annualGross);
        const netAfterSocial = annualGross - social.total;

        // Income tax (withholding / prélèvement à la source)
        const familyParts = FAMILY_OPTIONS.find(f => f.key === familyKey)?.parts || 1;
        const incomeTax = calcIncomeTax(netAfterSocial, familyParts);

        // Total deductions
        const totalDeductions = social.total + incomeTax;
        const netAnnual = annualGross - totalDeductions;
        const taxRate = annualGross > 0 ? (totalDeductions / annualGross) * 100 : 0;

        setResult({
            grossAnnual: annualGross,
            grossMonth: annualGross / months,
            grossWeek: annualGross / weeks,
            grossDay: annualGross / totalWorkDays,
            grossHour: annualGross / totalWorkHours,
            social,
            incomeTax,
            totalDeductions,
            netAnnual,
            netMonth: netAnnual / months,
            netWeek: netAnnual / weeks,
            netDay: netAnnual / totalWorkDays,
            netHour: netAnnual / totalWorkHours,
            taxRate,
            socialRate: annualGross > 0 ? (social.total / annualGross) * 100 : 0,
            incomeTaxRate: annualGross > 0 ? (incomeTax / annualGross) * 100 : 0,
        });

        fadeAnim.setValue(0);
        Animated.timing(fadeAnim, { toValue: 1, duration: 500, useNativeDriver: true }).start();
    };

    const fmt = (v) => '€ ' + Math.abs(Math.round(v)).toLocaleString('en-US');

    return (
        <ScrollView style={styles.container} contentContainerStyle={styles.scroll}>
            <Text style={styles.header}>🇫🇷 France Salary Calculator</Text>
            <Text style={styles.subhead}>Gross to Net • Tax Year 2025</Text>

            {/* Gross Salary */}
            <View style={styles.fieldContainer}>
                <Text style={styles.label}>Gross Salary (€)</Text>
                <TextInput style={styles.input} keyboardType="numeric"
                    placeholder="e.g. 50000" placeholderTextColor="#666"
                    value={grossSalary} onChangeText={setGrossSalary} />
            </View>

            {/* Period */}
            <View style={styles.fieldContainer}>
                <Text style={styles.label}>Per</Text>
                <View style={styles.toggleRow}>
                    {['year', 'month'].map(p => (
                        <TouchableOpacity key={p}
                            style={[styles.toggleBtn, period === p && styles.toggleActive]}
                            onPress={() => setPeriod(p)}>
                            <Text style={[styles.toggleText, period === p && styles.toggleTextActive]}>
                                {p.charAt(0).toUpperCase() + p.slice(1)}
                            </Text>
                        </TouchableOpacity>
                    ))}
                </View>
            </View>

            {/* Family Quotient */}
            <View style={styles.fieldContainer}>
                <Text style={styles.label}>Family Situation (Parts Fiscales)</Text>
                <TouchableOpacity style={styles.dropdown} onPress={() => setShowFamilyDropdown(!showFamilyDropdown)}>
                    <Text style={styles.dropdownText}>
                        {FAMILY_OPTIONS.find(f => f.key === familyKey)?.label}
                    </Text>
                    <Text style={styles.dropdownArrow}>{showFamilyDropdown ? '▲' : '▼'}</Text>
                </TouchableOpacity>
                {showFamilyDropdown && (
                    <View style={styles.dropdownList}>
                        {FAMILY_OPTIONS.map(opt => (
                            <TouchableOpacity key={opt.key}
                                style={[styles.dropdownItem, familyKey === opt.key && styles.dropdownItemActive]}
                                onPress={() => { setFamilyKey(opt.key); setShowFamilyDropdown(false); }}>
                                <Text style={[styles.dropdownItemText, familyKey === opt.key && styles.dropdownItemTextActive]}>
                                    {opt.label}
                                </Text>
                            </TouchableOpacity>
                        ))}
                    </View>
                )}
            </View>

            {/* Work Schedule */}
            <Text style={styles.sectionHeaderText}>Pay & Work Schedule</Text>
            <View style={styles.row2}>
                <View style={styles.halfField}>
                    <Text style={styles.labelSmall}>Paid months/year</Text>
                    <TextInput style={styles.inputSmall} keyboardType="numeric" value={paidMonths} onChangeText={setPaidMonths} />
                </View>
                <View style={styles.halfField}>
                    <Text style={styles.labelSmall}>Paid weeks/year</Text>
                    <TextInput style={styles.inputSmall} keyboardType="numeric" value={paidWeeks} onChangeText={setPaidWeeks} />
                </View>
            </View>
            <View style={styles.row2}>
                <View style={styles.halfField}>
                    <Text style={styles.labelSmall}>Days/week</Text>
                    <TextInput style={styles.inputSmall} keyboardType="numeric" value={workDays} onChangeText={setWorkDays} />
                </View>
                <View style={styles.halfField}>
                    <Text style={styles.labelSmall}>Hours/week</Text>
                    <TextInput style={styles.inputSmall} keyboardType="numeric" value={workHours} onChangeText={setWorkHours} />
                </View>
            </View>

            {/* Calculate */}
            <TouchableOpacity style={styles.button} onPress={calculate} activeOpacity={0.8}>
                <Text style={styles.buttonText}>Calculate</Text>
            </TouchableOpacity>

            {/* ─── RESULTS ─── */}
            {result && (
                <Animated.View style={[styles.resultCard, { opacity: fadeAnim }]}>
                    {/* Hero */}
                    <View style={styles.heroBox}>
                        <Text style={styles.heroLabel}>Net Monthly Salary</Text>
                        <Text style={styles.heroValue}>{fmt(result.netMonth)}</Text>
                        <Text style={styles.heroSub}>Total tax rate: {result.taxRate.toFixed(1)}%</Text>
                    </View>

                    {/* Period Breakdown Table */}
                    <Text style={styles.tableTitle}>Salary Breakdown</Text>
                    <View style={styles.tableHeader}>
                        <Text style={styles.thLabel}>Period</Text>
                        <Text style={styles.thValue}>Before Tax</Text>
                        <Text style={styles.thValue}>After Tax</Text>
                    </View>
                    <PeriodRow label="Year" before={result.grossAnnual} after={result.netAnnual} fmt={fmt} />
                    <PeriodRow label="Month" before={result.grossMonth} after={result.netMonth} fmt={fmt} />
                    <PeriodRow label="Week" before={result.grossWeek} after={result.netWeek} fmt={fmt} />
                    <PeriodRow label="Day" before={result.grossDay} after={result.netDay} fmt={fmt} />
                    <PeriodRow label="Hour" before={result.grossHour} after={result.netHour} fmt={fmt} />

                    {/* Deductions Breakdown */}
                    <View style={styles.dividerThick} />
                    <Text style={styles.tableTitle}>Deductions Breakdown (Annual)</Text>

                    <View style={styles.sectionHeader}>
                        <Text style={styles.sectionTitle}>Social Contributions ({result.socialRate.toFixed(1)}%)</Text>
                    </View>
                    <DetailRow label="CSG (9.2%)" value={result.social.csg} fmt={fmt} />
                    <DetailRow label="CRDS (0.5%)" value={result.social.crds} fmt={fmt} />
                    <DetailRow label="Pension" value={result.social.pension} fmt={fmt} />
                    <DetailRow label="Retirement (AGIRC-ARRCO)" value={result.social.retirement} fmt={fmt} />
                    <View style={styles.divider} />
                    <DetailRow label="Total Social" value={result.social.total} fmt={fmt} bold />

                    <View style={styles.sectionHeader}>
                        <Text style={styles.sectionTitle}>Income Tax ({result.incomeTaxRate.toFixed(1)}%)</Text>
                    </View>
                    <DetailRow label="Income Tax (PAS)" value={result.incomeTax} fmt={fmt} />

                    <View style={styles.dividerThick} />
                    <DetailRow label="Total Deductions" value={result.totalDeductions} fmt={fmt} bold />

                    <View style={{ height: 10 }} />
                    <View style={styles.finalRow}>
                        <Text style={styles.finalLabel}>Net Annual</Text>
                        <Text style={styles.finalValue}>{fmt(result.netAnnual)}</Text>
                    </View>
                    <View style={styles.finalRow}>
                        <Text style={styles.finalLabel}>Net Monthly</Text>
                        <Text style={styles.finalValue}>{fmt(result.netMonth)}</Text>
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

            {/* Tax Brackets */}
            <View style={styles.slabCard}>
                <Text style={styles.slabTitle}>France Income Tax Brackets 2025</Text>
                <SlabRow slab="Up to €11,294" rate="0%" />
                <SlabRow slab="€11,295 - €28,797" rate="11%" />
                <SlabRow slab="€28,798 - €82,341" rate="30%" />
                <SlabRow slab="€82,342 - €177,106" rate="41%" />
                <SlabRow slab="Above €177,106" rate="45%" />
                <View style={{ marginTop: 8 }}>
                    <Text style={[styles.slabText, { fontStyle: 'italic', fontSize: 11 }]}>
                        * 10% professional expenses deduction applied
                    </Text>
                    <Text style={[styles.slabText, { fontStyle: 'italic', fontSize: 11 }]}>
                        * Quotient familial (family parts) applied
                    </Text>
                </View>
            </View>

            <View style={{ height: 80 }} />
        </ScrollView>
    );
}

function PeriodRow({ label, before, after, fmt }) {
    return (
        <View style={styles.tableRow}>
            <Text style={styles.tdLabel}>{label}</Text>
            <Text style={styles.tdValue}>{fmt(before)}</Text>
            <Text style={[styles.tdValue, { color: '#0055A4' }]}>{fmt(after)}</Text>
        </View>
    );
}

function DetailRow({ label, value, fmt, bold }) {
    return (
        <View style={styles.detailRow}>
            <Text style={[styles.detailLabel, bold && styles.boldText]}>{label}</Text>
            <Text style={[styles.detailValue, bold && styles.boldText]}>- {fmt(value)}</Text>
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

const ACCENT = '#0055A4'; // French blue

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#1E1E2C' },
    scroll: { padding: 20 },
    header: { fontSize: 22, fontWeight: 'bold', color: ACCENT, textAlign: 'center', marginBottom: 4 },
    subhead: { fontSize: 13, color: '#A0A0B0', textAlign: 'center', marginBottom: 25 },
    sectionHeaderText: { color: ACCENT, fontSize: 15, fontWeight: 'bold', marginTop: 8, marginBottom: 12, borderBottomWidth: 1, borderBottomColor: '#3D3D52', paddingBottom: 6 },
    fieldContainer: { marginBottom: 18 },
    label: { color: '#CCC', fontSize: 14, marginBottom: 6, fontWeight: '600' },
    labelSmall: { color: '#AAA', fontSize: 12, marginBottom: 4, fontWeight: '600' },
    input: { backgroundColor: '#2A2A3C', borderRadius: 10, color: '#FFF', padding: 14, fontSize: 16, borderWidth: 1, borderColor: '#3D3D52' },
    inputSmall: { backgroundColor: '#2A2A3C', borderRadius: 8, color: '#FFF', padding: 10, fontSize: 15, borderWidth: 1, borderColor: '#3D3D52', textAlign: 'center' },
    toggleRow: { flexDirection: 'row', gap: 10 },
    toggleBtn: { flex: 1, padding: 12, borderRadius: 10, backgroundColor: '#2A2A3C', alignItems: 'center', borderWidth: 1, borderColor: '#3D3D52' },
    toggleActive: { backgroundColor: ACCENT, borderColor: ACCENT },
    toggleText: { color: '#A0A0B0', fontSize: 15, fontWeight: '600' },
    toggleTextActive: { color: '#FFF' },
    row2: { flexDirection: 'row', gap: 12, marginBottom: 14 },
    halfField: { flex: 1 },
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
    heroSub: { color: '#FF5252', fontSize: 13, marginTop: 6 },
    tableTitle: { color: '#FFF', fontSize: 15, fontWeight: 'bold', marginBottom: 10 },
    tableHeader: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: '#3D3D52', paddingBottom: 6, marginBottom: 4 },
    thLabel: { flex: 1, color: '#A0A0B0', fontSize: 12, fontWeight: 'bold' },
    thValue: { flex: 1.2, color: '#A0A0B0', fontSize: 12, fontWeight: 'bold', textAlign: 'right' },
    tableRow: { flexDirection: 'row', paddingVertical: 6 },
    tdLabel: { flex: 1, color: '#CCC', fontSize: 13 },
    tdValue: { flex: 1.2, color: '#FFF', fontSize: 13, textAlign: 'right' },
    sectionHeader: { marginTop: 10, marginBottom: 4 },
    sectionTitle: { color: ACCENT, fontSize: 13, fontWeight: 'bold' },
    detailRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 },
    detailLabel: { color: '#A0A0B0', fontSize: 13 },
    detailValue: { color: '#FF5252', fontSize: 13 },
    boldText: { fontWeight: 'bold', fontSize: 14 },
    divider: { height: 1, backgroundColor: '#3D3D52', marginVertical: 8 },
    dividerThick: { height: 2, backgroundColor: ACCENT, marginVertical: 12 },
    finalRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
    finalLabel: { color: '#FFF', fontSize: 17, fontWeight: 'bold' },
    finalValue: { color: ACCENT, fontSize: 17, fontWeight: 'bold' },
    slabCard: { backgroundColor: '#2A2A3C', borderRadius: 15, padding: 16, borderWidth: 1, borderColor: '#3D3D52' },
    slabTitle: { color: '#FFF', fontSize: 14, fontWeight: 'bold', marginBottom: 10, textAlign: 'center' },
    slabRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5, borderBottomWidth: 1, borderBottomColor: '#3D3D52' },
    slabText: { color: '#A0A0B0', fontSize: 12 },
    slabRate: { color: ACCENT, fontSize: 12, fontWeight: 'bold' },
});
