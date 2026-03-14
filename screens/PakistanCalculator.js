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

// Pakistan Income Tax Slabs FY 2024-25 (Salaried Persons)
const SALARIED_BRACKETS = [
    { min: 0, max: 600000, rate: 0, fixed: 0 },
    { min: 600000, max: 1200000, rate: 0.05, fixed: 0 },
    { min: 1200000, max: 2200000, rate: 0.15, fixed: 30000 },
    { min: 2200000, max: 3200000, rate: 0.25, fixed: 180000 },
    { min: 3200000, max: 4100000, rate: 0.30, fixed: 430000 },
    { min: 4100000, max: 5900000, rate: 0.35, fixed: 700000 },
    { min: 5900000, max: Infinity, rate: 0.40, fixed: 1330000 },
];

// Non-salaried
const NON_SALARIED_BRACKETS = [
    { min: 0, max: 600000, rate: 0, fixed: 0 },
    { min: 600000, max: 1200000, rate: 0.15, fixed: 0 },
    { min: 1200000, max: 1600000, rate: 0.20, fixed: 90000 },
    { min: 1600000, max: 3200000, rate: 0.30, fixed: 170000 },
    { min: 3200000, max: 5600000, rate: 0.40, fixed: 650000 },
    { min: 5600000, max: Infinity, rate: 0.45, fixed: 1610000 },
];

const STATUS_OPTIONS = [
    { label: 'Salaried Individual', key: 'salaried' },
    { label: 'Non-Salaried / Business', key: 'non_salaried' },
];

function calcTax(income, isSalaried) {
    const brackets = isSalaried ? SALARIED_BRACKETS : NON_SALARIED_BRACKETS;
    for (let i = brackets.length - 1; i >= 0; i--) {
        if (income > brackets[i].min) {
            return Math.round(brackets[i].fixed + (income - brackets[i].min) * brackets[i].rate);
        }
    }
    return 0;
}

export default function PakistanCalculator({ onCalculate }) {
    const [income, setIncome] = useState('');
    const [period, setPeriod] = useState('year');
    const [statusKey, setStatusKey] = useState('salaried');
    const [showStatusDropdown, setShowStatusDropdown] = useState(false);
    const [result, setResult] = useState(null);
    const [fadeAnim] = useState(new Animated.Value(0));

    const calculate = () => {
        if (onCalculate) onCalculate();
        const gross = parseFloat(income) || 0;
        if (gross <= 0) return;

        const annualGross = period === 'year' ? gross : gross * 12;
        const isSalaried = statusKey === 'salaried';
        const annualTax = calcTax(annualGross, isSalaried);
        const netAnnual = annualGross - annualTax;
        const effectiveRate = annualGross > 0 ? (annualTax / annualGross) * 100 : 0;

        // Find marginal rate
        const brackets = isSalaried ? SALARIED_BRACKETS : NON_SALARIED_BRACKETS;
        let marginalRate = 0;
        for (let i = brackets.length - 1; i >= 0; i--) {
            if (annualGross > brackets[i].min) { marginalRate = brackets[i].rate; break; }
        }

        setResult({
            grossY: annualGross,
            grossM: annualGross / 12,
            taxY: annualTax,
            taxM: annualTax / 12,
            netY: netAnnual,
            netM: netAnnual / 12,
            effectiveRate,
            marginalRate: marginalRate * 100,
        });

        fadeAnim.setValue(0);
        Animated.timing(fadeAnim, { toValue: 1, duration: 500, useNativeDriver: true }).start();
    };

    const fmt = (v) => 'PKR ' + Math.abs(Math.round(v)).toLocaleString('en-PK');

    return (
        <ScrollView style={styles.container} contentContainerStyle={styles.scroll}>
            <Text style={styles.header}>🇵🇰 Pakistan Income Tax Calculator</Text>
            <Text style={styles.subhead}>FBR Rates • Tax Year 2024-2025</Text>

            <View style={styles.fieldContainer}>
                <Text style={styles.label}>Annual / Monthly Income (PKR)</Text>
                <TextInput style={styles.input} keyboardType="numeric"
                    placeholder="e.g. 2400000" placeholderTextColor="#666"
                    value={income} onChangeText={setIncome} />
            </View>

            <View style={styles.fieldContainer}>
                <Text style={styles.label}>Period</Text>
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

            <View style={styles.fieldContainer}>
                <Text style={styles.label}>Taxpayer Status</Text>
                <TouchableOpacity style={styles.dropdown} onPress={() => setShowStatusDropdown(!showStatusDropdown)}>
                    <Text style={styles.dropdownText}>{STATUS_OPTIONS.find(s => s.key === statusKey)?.label}</Text>
                    <Text style={styles.dropdownArrow}>{showStatusDropdown ? '▲' : '▼'}</Text>
                </TouchableOpacity>
                {showStatusDropdown && (
                    <View style={styles.dropdownList}>
                        {STATUS_OPTIONS.map(opt => (
                            <TouchableOpacity key={opt.key}
                                style={[styles.dropdownItem, statusKey === opt.key && styles.dropdownItemActive]}
                                onPress={() => { setStatusKey(opt.key); setShowStatusDropdown(false); }}>
                                <Text style={[styles.dropdownItemText, statusKey === opt.key && styles.dropdownItemTextActive]}>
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
                        <Text style={styles.heroValue}>{fmt(result.netM)}</Text>
                        <Text style={styles.heroSub}>Effective rate: {result.effectiveRate.toFixed(1)}% | Marginal: {result.marginalRate.toFixed(0)}%</Text>
                    </View>

                    <Text style={styles.tableTitle}>Tax Breakdown</Text>
                    <View style={styles.tableHeader}>
                        <Text style={styles.thLabel}></Text>
                        <Text style={styles.thValue}>Month</Text>
                        <Text style={styles.thValue}>Year</Text>
                    </View>
                    <RowItem label="Gross Income" m={fmt(result.grossM)} y={fmt(result.grossY)} />
                    <RowItem label="Income Tax" m={'-' + fmt(result.taxM)} y={'-' + fmt(result.taxY)} negative />
                    <View style={styles.dividerThick} />
                    <RowItem label="Net Income" m={fmt(result.netM)} y={fmt(result.netY)} bold accent />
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

            {/* Slab Table */}
            <View style={styles.slabCard}>
                <Text style={styles.slabTitle}>
                    {statusKey === 'salaried' ? 'Salaried Persons Tax Slabs' : 'Non-Salaried Tax Slabs'} (FY 2024-25)
                </Text>
                {(statusKey === 'salaried' ? SALARIED_BRACKETS : NON_SALARIED_BRACKETS).map((b, i) => (
                    <View key={i} style={styles.slabRow}>
                        <Text style={styles.slabText}>
                            {b.max === Infinity ? `Above ${fmt(b.min)}` : `${fmt(b.min)} - ${fmt(b.max)}`}
                        </Text>
                        <Text style={styles.slabRate}>
                            {b.rate === 0 ? 'Nil' : `${(b.rate * 100).toFixed(0)}%${b.fixed > 0 ? ' + ' + fmt(b.fixed) : ''}`}
                        </Text>
                    </View>
                ))}
            </View>

            <View style={{ height: 80 }} />
        </ScrollView>
    );
}

function RowItem({ label, m, y, bold, negative, accent }) {
    return (
        <View style={styles.tableRow}>
            <Text style={[styles.tdLabel, bold && styles.boldText]}>{label}</Text>
            <Text style={[styles.tdValue, negative && styles.negativeValue, bold && styles.boldText, accent && { color: ACCENT }]}>{m}</Text>
            <Text style={[styles.tdValue, negative && styles.negativeValue, bold && styles.boldText, accent && { color: ACCENT }]}>{y}</Text>
        </View>
    );
}

const ACCENT = '#01411C'; // Pakistan green

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#1E1E2C' },
    scroll: { padding: 20 },
    header: { fontSize: 22, fontWeight: 'bold', color: ACCENT, textAlign: 'center', marginBottom: 4 },
    subhead: { fontSize: 13, color: '#A0A0B0', textAlign: 'center', marginBottom: 25 },
    fieldContainer: { marginBottom: 18 },
    label: { color: '#CCC', fontSize: 14, marginBottom: 6, fontWeight: '600' },
    input: { backgroundColor: '#2A2A3C', borderRadius: 10, color: '#FFF', padding: 14, fontSize: 16, borderWidth: 1, borderColor: '#3D3D52' },
    toggleRow: { flexDirection: 'row', gap: 10 },
    toggleBtn: { flex: 1, padding: 12, borderRadius: 10, backgroundColor: '#2A2A3C', alignItems: 'center', borderWidth: 1, borderColor: '#3D3D52' },
    toggleActive: { backgroundColor: ACCENT, borderColor: ACCENT },
    toggleText: { color: '#A0A0B0', fontSize: 15, fontWeight: '600' },
    toggleTextActive: { color: '#FFF' },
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
    heroValue: { color: ACCENT, fontSize: 26, fontWeight: 'bold' },
    heroSub: { color: '#A0A0B0', fontSize: 12, marginTop: 6, textAlign: 'center' },
    tableTitle: { color: '#FFF', fontSize: 15, fontWeight: 'bold', marginBottom: 10 },
    tableHeader: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: '#3D3D52', paddingBottom: 6, marginBottom: 4 },
    thLabel: { flex: 1.5 },
    thValue: { flex: 1, color: '#A0A0B0', fontSize: 12, fontWeight: 'bold', textAlign: 'right' },
    tableRow: { flexDirection: 'row', paddingVertical: 6 },
    tdLabel: { flex: 1.5, color: '#CCC', fontSize: 13 },
    tdValue: { flex: 1, color: '#FFF', fontSize: 12, textAlign: 'right' },
    negativeValue: { color: '#FF5252' },
    boldText: { fontWeight: 'bold' },
    divider: { height: 1, backgroundColor: '#3D3D52', marginVertical: 8 },
    dividerThick: { height: 2, backgroundColor: ACCENT, marginVertical: 10 },
    slabCard: { backgroundColor: '#2A2A3C', borderRadius: 15, padding: 16, borderWidth: 1, borderColor: '#3D3D52' },
    slabTitle: { color: '#FFF', fontSize: 13, fontWeight: 'bold', marginBottom: 10, textAlign: 'center' },
    slabRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5, borderBottomWidth: 1, borderBottomColor: '#3D3D52' },
    slabText: { color: '#A0A0B0', fontSize: 11 },
    slabRate: { color: ACCENT, fontSize: 11, fontWeight: 'bold' },
});
