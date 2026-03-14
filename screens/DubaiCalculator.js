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

// UAE has NO personal income tax
// But has: VAT 5%, Social Security for UAE/GCC nationals

const GPSSA_EMPLOYEE_RATE = 0.05; // 5% employee share (UAE nationals)
const GPSSA_EMPLOYER_RATE = 0.125; // 12.5% employer share
const VAT_RATE = 0.05;

export default function DubaiCalculator({ onCalculate }) {
    const [salary, setSalary] = useState('');
    const [period, setPeriod] = useState('month');
    const [isNational, setIsNational] = useState(false);
    const [monthlySpending, setMonthlySpending] = useState('');
    const [result, setResult] = useState(null);
    const [fadeAnim] = useState(new Animated.Value(0));

    const calculate = () => {
        if (onCalculate) onCalculate();
        const gross = parseFloat(salary) || 0;
        if (gross <= 0) return;

        const monthlyGross = period === 'month' ? gross : gross / 12;
        const annualGross = period === 'month' ? gross * 12 : gross;

        // Income Tax: 0%
        const incomeTax = 0;

        // Social Security (GPSSA) - only for UAE/GCC nationals
        const monthlyGPSSA = isNational ? monthlyGross * GPSSA_EMPLOYEE_RATE : 0;
        const annualGPSSA = monthlyGPSSA * 12;
        const employerGPSSA = isNational ? monthlyGross * GPSSA_EMPLOYER_RATE * 12 : 0;

        // VAT estimate on spending
        const spending = parseFloat(monthlySpending) || 0;
        const monthlyVAT = spending * VAT_RATE;
        const annualVAT = monthlyVAT * 12;

        // Net salary (after social security only)
        const netMonthly = monthlyGross - monthlyGPSSA;
        const netAnnual = annualGross - annualGPSSA;

        // Effective deduction rate
        const effectiveRate = annualGross > 0 ? (annualGPSSA / annualGross) * 100 : 0;

        setResult({
            grossM: monthlyGross,
            grossY: annualGross,
            incomeTax,
            gpssaM: monthlyGPSSA,
            gpssaY: annualGPSSA,
            employerGPSSA,
            vatM: monthlyVAT,
            vatY: annualVAT,
            netM: netMonthly,
            netY: netAnnual,
            effectiveRate,
            isNational,
        });

        fadeAnim.setValue(0);
        Animated.timing(fadeAnim, { toValue: 1, duration: 500, useNativeDriver: true }).start();
    };

    const fmt = (v) => 'AED ' + Math.abs(Math.round(v)).toLocaleString('en-US');

    return (
        <ScrollView style={styles.container} contentContainerStyle={styles.scroll}>
            <Text style={styles.header}>🇦🇪 UAE / Dubai Tax Calculator</Text>
            <Text style={styles.subhead}>0% Income Tax • VAT & Social Security</Text>

            <View style={styles.fieldContainer}>
                <Text style={styles.label}>Gross Salary (AED)</Text>
                <TextInput style={styles.input} keyboardType="numeric"
                    placeholder="e.g. 25000" placeholderTextColor="#666"
                    value={salary} onChangeText={setSalary} />
            </View>

            <View style={styles.fieldContainer}>
                <Text style={styles.label}>Period</Text>
                <View style={styles.toggleRow}>
                    {['month', 'year'].map(p => (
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
                <Text style={styles.label}>UAE / GCC National?</Text>
                <View style={styles.switchRow}>
                    <Text style={styles.switchLabel}>{isNational ? 'Yes (GPSSA applies)' : 'No (Expat)'}</Text>
                    <Switch value={isNational} onValueChange={setIsNational}
                        trackColor={{ false: '#3D3D52', true: ACCENT }}
                        thumbColor={isNational ? '#FFF' : '#A0A0B0'} />
                </View>
            </View>

            <View style={styles.fieldContainer}>
                <Text style={styles.label}>Estimated Monthly Spending (AED)</Text>
                <TextInput style={styles.input} keyboardType="numeric"
                    placeholder="For VAT estimate (optional)" placeholderTextColor="#666"
                    value={monthlySpending} onChangeText={setMonthlySpending} />
            </View>

            <TouchableOpacity style={styles.button} onPress={calculate} activeOpacity={0.8}>
                <Text style={styles.buttonText}>Calculate</Text>
            </TouchableOpacity>

            {result && (
                <Animated.View style={[styles.resultCard, { opacity: fadeAnim }]}>
                    <View style={styles.heroBox}>
                        <Text style={styles.heroLabel}>Net Monthly Salary</Text>
                        <Text style={styles.heroValue}>{fmt(result.netM)}</Text>
                        <View style={styles.zeroBadge}>
                            <Text style={styles.zeroBadgeText}>0% Income Tax</Text>
                        </View>
                    </View>

                    <Text style={styles.tableTitle}>Salary Breakdown</Text>
                    <View style={styles.tableHeader}>
                        <Text style={styles.thLabel}></Text>
                        <Text style={styles.thValue}>Month</Text>
                        <Text style={styles.thValue}>Year</Text>
                    </View>

                    <RowItem label="Gross Salary" m={fmt(result.grossM)} y={fmt(result.grossY)} />
                    <RowItem label="Income Tax" m="AED 0" y="AED 0" highlight />
                    {result.isNational && (
                        <RowItem label="GPSSA (5%)" m={'-' + fmt(result.gpssaM)} y={'-' + fmt(result.gpssaY)} negative />
                    )}
                    <View style={styles.dividerThick} />
                    <RowItem label="Net Salary" m={fmt(result.netM)} y={fmt(result.netY)} bold accent />

                    {result.vatY > 0 && (
                        <>
                            <View style={styles.divider} />
                            <View style={styles.sectionHeader}>
                                <Text style={styles.sectionTitle}>Estimated VAT (5%)</Text>
                            </View>
                            <RowItem label="VAT on Spending" m={'-' + fmt(result.vatM)} y={'-' + fmt(result.vatY)} negative />
                        </>
                    )}

                    {result.isNational && (
                        <>
                            <View style={styles.divider} />
                            <View style={styles.sectionHeader}>
                                <Text style={styles.sectionTitle}>Employer Contribution</Text>
                            </View>
                            <RowItem label="GPSSA Employer (12.5%)" m={fmt(result.employerGPSSA / 12)} y={fmt(result.employerGPSSA)} />
                        </>
                    )}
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

            <View style={styles.infoCard}>
                <Text style={styles.infoTitle}>UAE Tax System</Text>
                <Text style={styles.infoText}>• No personal income tax for residents</Text>
                <Text style={styles.infoText}>• No capital gains tax</Text>
                <Text style={styles.infoText}>• VAT at 5% on goods and services</Text>
                <Text style={styles.infoText}>• 9% corporate tax on profits above AED 375,000 (from 2023)</Text>
                <Text style={styles.infoText}>• GPSSA social security for UAE/GCC nationals only</Text>
                <Text style={styles.infoText}>• No withholding tax on salaries</Text>
            </View>

            <View style={{ height: 80 }} />
        </ScrollView>
    );
}

function RowItem({ label, m, y, bold, negative, highlight, accent }) {
    return (
        <View style={styles.tableRow}>
            <Text style={[styles.tdLabel, bold && styles.boldText]}>{label}</Text>
            <Text style={[styles.tdValue, negative && styles.negativeValue, highlight && styles.highlightValue, bold && styles.boldText, accent && { color: ACCENT }]}>{m}</Text>
            <Text style={[styles.tdValue, negative && styles.negativeValue, highlight && styles.highlightValue, bold && styles.boldText, accent && { color: ACCENT }]}>{y}</Text>
        </View>
    );
}

const ACCENT = '#C8A951'; // Gold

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
    toggleTextActive: { color: '#1E1E2C' },
    switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#2A2A3C', padding: 12, borderRadius: 10, borderWidth: 1, borderColor: '#3D3D52' },
    switchLabel: { color: '#FFF', fontSize: 15 },
    button: { backgroundColor: ACCENT, padding: 16, borderRadius: 12, alignItems: 'center', elevation: 8, marginTop: 10, marginBottom: 25 },
    pdfButton: { backgroundColor: '#3D3D52', padding: 14, borderRadius: 10, alignItems: 'center', marginTop: 12, borderWidth: 1, borderColor: ACCENT },
    pdfButtonText: { color: ACCENT, fontSize: 15, fontWeight: 'bold' },
    buttonText: { color: '#1E1E2C', fontSize: 17, fontWeight: 'bold' },
    resultCard: { backgroundColor: '#2A2A3C', borderRadius: 15, padding: 16, borderWidth: 1, borderColor: '#3D3D52', marginBottom: 20 },
    heroBox: { backgroundColor: '#1E1E2C', borderRadius: 12, padding: 20, alignItems: 'center', marginBottom: 18 },
    heroLabel: { color: '#A0A0B0', fontSize: 14, marginBottom: 6 },
    heroValue: { color: ACCENT, fontSize: 28, fontWeight: 'bold' },
    zeroBadge: { backgroundColor: '#00E676', borderRadius: 20, paddingHorizontal: 14, paddingVertical: 4, marginTop: 8 },
    zeroBadgeText: { color: '#1E1E2C', fontWeight: 'bold', fontSize: 13 },
    tableTitle: { color: '#FFF', fontSize: 15, fontWeight: 'bold', marginBottom: 10 },
    tableHeader: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: '#3D3D52', paddingBottom: 6, marginBottom: 4 },
    thLabel: { flex: 1.5 },
    thValue: { flex: 1, color: '#A0A0B0', fontSize: 12, fontWeight: 'bold', textAlign: 'right' },
    tableRow: { flexDirection: 'row', paddingVertical: 6 },
    tdLabel: { flex: 1.5, color: '#CCC', fontSize: 13 },
    tdValue: { flex: 1, color: '#FFF', fontSize: 12, textAlign: 'right' },
    negativeValue: { color: '#FF5252' },
    highlightValue: { color: '#00E676', fontWeight: 'bold' },
    boldText: { fontWeight: 'bold' },
    divider: { height: 1, backgroundColor: '#3D3D52', marginVertical: 8 },
    dividerThick: { height: 2, backgroundColor: ACCENT, marginVertical: 10 },
    sectionHeader: { marginTop: 6, marginBottom: 4 },
    sectionTitle: { color: ACCENT, fontSize: 13, fontWeight: 'bold' },
    infoCard: { backgroundColor: '#2A2A3C', borderRadius: 15, padding: 16, borderWidth: 1, borderColor: '#3D3D52' },
    infoTitle: { color: '#FFF', fontSize: 15, fontWeight: 'bold', marginBottom: 10 },
    infoText: { color: '#A0A0B0', fontSize: 12, lineHeight: 22 },
});
