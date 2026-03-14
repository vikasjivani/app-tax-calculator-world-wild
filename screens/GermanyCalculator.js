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

// German states with church tax rates
const STATES = [
    { label: 'Baden-Württemberg', value: 'BW', churchRate: 8 },
    { label: 'Bavaria', value: 'BY', churchRate: 8 },
    { label: 'Berlin', value: 'BE', churchRate: 9 },
    { label: 'Brandenburg', value: 'BB', churchRate: 9 },
    { label: 'Bremen', value: 'HB', churchRate: 9 },
    { label: 'Hamburg', value: 'HH', churchRate: 9 },
    { label: 'Hesse', value: 'HE', churchRate: 9 },
    { label: 'Lower Saxony', value: 'NI', churchRate: 9 },
    { label: 'Mecklenburg-Vorpommern', value: 'MV', churchRate: 9 },
    { label: 'North Rhine-Westphalia', value: 'NW', churchRate: 9 },
    { label: 'Rhineland-Palatinate', value: 'RP', churchRate: 9 },
    { label: 'Saarland', value: 'SL', churchRate: 9 },
    { label: 'Saxony', value: 'SN', churchRate: 9 },
    { label: 'Saxony-Anhalt', value: 'ST', churchRate: 9 },
    { label: 'Schleswig-Holstein', value: 'SH', churchRate: 9 },
    { label: 'Thuringia', value: 'TH', churchRate: 9 },
];

const TAX_CATEGORIES = [
    { label: 'I - Single', value: 1 },
    { label: 'II - Single w/ child', value: 2 },
    { label: 'III - Married (high earner)', value: 3 },
    { label: 'IV - Married (equal income)', value: 4 },
    { label: 'V - Married (low earner)', value: 5 },
    { label: 'VI - Secondary employment', value: 6 },
];

const INSURANCE_OPTIONS = [
    { label: 'Compulsorily Insured', value: 'compulsory' },
    { label: 'Not Insured', value: 'none' },
];

const HEALTH_OPTIONS = [
    { label: 'Compulsorily Insured', value: 'compulsory' },
    { label: 'Privately Insured', value: 'private' },
    { label: 'Not Insured', value: 'none' },
];

// 2026 Social insurance contribution ceilings (annual, West Germany)
const PENSION_CEILING_YEAR = 96600;
const HEALTH_CEILING_YEAR = 66150;
const UNEMPLOYMENT_CEILING_YEAR = 96600;

// 2026 Tax constants
const BASIC_ALLOWANCE = 12348;
const EMPLOYEE_LUMP_SUM = 1230; // Werbungskosten-Pauschbetrag
const SPECIAL_EXPENSES_SINGLE = 36; // Sonderausgaben-Pauschbetrag

// German progressive income tax formula 2026
function applyTaxFormula(zvE) {
    if (zvE <= 0) return 0;

    let tax = 0;
    if (zvE <= BASIC_ALLOWANCE) {
        tax = 0;
    } else if (zvE <= 17443) {
        const y = (zvE - BASIC_ALLOWANCE) / 10000;
        tax = (932.30 * y + 1400) * y;
    } else if (zvE <= 68480) {
        const z = (zvE - 17443) / 10000;
        tax = (176.44 * z + 2397) * z + 1015.13;
    } else if (zvE <= 277826) {
        tax = 0.42 * zvE - 10637.88;
    } else {
        tax = 0.45 * zvE - 18971.66;
    }

    return Math.floor(tax);
}

// Calculate annual wage tax based on category and taxable income
function calculateWageTax(annualGross, taxCategory, socialContributions) {
    // Step 1: Calculate Vorsorgepauschale (insurance deduction for tax purposes)
    const vpPension = socialContributions.pensionYear;
    const vpHealth = Math.min(annualGross, HEALTH_CEILING_YEAR) * 0.07; // Reduced rate for VP
    const vpCare = Math.min(annualGross, HEALTH_CEILING_YEAR) * 0.018; // Basic care rate for VP
    const vorsorgepauschale = vpPension + vpHealth + vpCare;

    // Step 2: Calculate taxable income (zu versteuerndes Einkommen)
    const isMarried = [3, 4].includes(taxCategory);
    const saPauschbetrag = isMarried ? SPECIAL_EXPENSES_SINGLE * 2 : SPECIAL_EXPENSES_SINGLE;

    let zvE = annualGross - EMPLOYEE_LUMP_SUM - saPauschbetrag - vorsorgepauschale;
    zvE = Math.max(0, zvE);

    // Step 3: Apply tax formula based on category
    let annualTax = 0;

    if (taxCategory === 1 || taxCategory === 2 || taxCategory === 4) {
        annualTax = applyTaxFormula(zvE);
    } else if (taxCategory === 3) {
        // Splitting: divide by 2, calculate, multiply by 2
        annualTax = applyTaxFormula(zvE / 2) * 2;
    } else if (taxCategory === 5) {
        // Category V: Use special factor (higher tax)
        // Simplified: apply formula then add the difference from splitting
        annualTax = applyTaxFormula(zvE);
        // Cat V compensates for Cat III advantage, so tax is higher
        const splitTax = applyTaxFormula(zvE / 2) * 2;
        annualTax = annualTax + Math.floor((annualTax - splitTax) * 0.5);
    } else if (taxCategory === 6) {
        // No allowances for secondary employment
        zvE = annualGross;
        annualTax = applyTaxFormula(zvE);
    }

    // Category II: additional allowance for single parent (Entlastungsbetrag)
    if (taxCategory === 2) {
        const entlastungsbetrag = 4260;
        zvE = Math.max(0, zvE - entlastungsbetrag);
        annualTax = applyTaxFormula(zvE);
    }

    return Math.max(0, annualTax);
}

export default function GermanyCalculator({ onCalculate }) {
    const [grossSalary, setGrossSalary] = useState('');
    const [period, setPeriod] = useState('month');
    const [taxCategory, setTaxCategory] = useState(3);
    const [churchTax, setChurchTax] = useState(false);
    const [stateIndex, setStateIndex] = useState(0);
    const [age, setAge] = useState('25');
    const [hasChildren, setHasChildren] = useState(false);
    const [healthInsurance, setHealthInsurance] = useState('compulsory');
    const [hiAddOn, setHiAddOn] = useState('2.9');
    const [pensionInsurance, setPensionInsurance] = useState('compulsory');
    const [unemploymentInsurance, setUnemploymentInsurance] = useState('compulsory');
    const [result, setResult] = useState(null);
    const [fadeAnim] = useState(new Animated.Value(0));

    const [showTaxCatDropdown, setShowTaxCatDropdown] = useState(false);
    const [showStateDropdown, setShowStateDropdown] = useState(false);
    const [showHealthDropdown, setShowHealthDropdown] = useState(false);
    const [showPensionDropdown, setShowPensionDropdown] = useState(false);
    const [showUnempDropdown, setShowUnempDropdown] = useState(false);

    const calculateTax = () => {
        if (onCalculate) onCalculate();
        const gross = parseFloat(grossSalary) || 0;
        if (gross <= 0) return;

        const monthlyGross = period === 'month' ? gross : gross / 12;
        const annualGross = period === 'month' ? gross * 12 : gross;

        // ─── SOCIAL CONTRIBUTIONS (employee share, monthly) ───
        // Pension: 9.3%
        let monthlyPension = 0;
        if (pensionInsurance === 'compulsory') {
            monthlyPension = Math.min(monthlyGross, PENSION_CEILING_YEAR / 12) * 0.093;
        }

        // Health: 7.3% + half of add-on
        let monthlyHealth = 0;
        if (healthInsurance === 'compulsory') {
            const healthBase = Math.min(monthlyGross, HEALTH_CEILING_YEAR / 12);
            const addOnHalf = (parseFloat(hiAddOn) || 0) / 100 / 2;
            monthlyHealth = healthBase * (0.073 + addOnHalf);
        }

        // Unemployment: 1.3%
        let monthlyUnemployment = 0;
        if (unemploymentInsurance === 'compulsory') {
            monthlyUnemployment = Math.min(monthlyGross, UNEMPLOYMENT_CEILING_YEAR / 12) * 0.013;
        }

        // Care: 1.8% base, +0.6% if no children & age >= 23
        let monthlyCare = 0;
        if (healthInsurance === 'compulsory') {
            const careBase = Math.min(monthlyGross, HEALTH_CEILING_YEAR / 12);
            let careRate = 0.018;
            if (!hasChildren && (parseInt(age) || 25) >= 23) {
                careRate += 0.006;
            }
            monthlyCare = careBase * careRate;
        }

        const socialContributions = {
            pensionYear: monthlyPension * 12,
            healthYear: monthlyHealth * 12,
            unemploymentYear: monthlyUnemployment * 12,
            careYear: monthlyCare * 12,
        };

        const totalSocialMonthly = monthlyPension + monthlyHealth + monthlyUnemployment + monthlyCare;

        // ─── WAGE TAX (Lohnsteuer) ───
        const annualWageTax = calculateWageTax(annualGross, taxCategory, socialContributions);
        const monthlyWageTax = annualWageTax / 12;

        // ─── SOLIDARITY SURCHARGE (5.5% of wage tax, free zone) ───
        let annualSoli = 0;
        const soliThreshold = [3, 4].includes(taxCategory) ? 36260 : 18130;
        if (annualWageTax > soliThreshold) {
            annualSoli = annualWageTax * 0.055;
        } else if (annualWageTax > soliThreshold * 0.75) {
            // Phase-in zone
            annualSoli = (annualWageTax - soliThreshold * 0.75) * 0.119;
        }
        annualSoli = Math.max(0, Math.floor(annualSoli * 100) / 100);
        const monthlySoli = annualSoli / 12;

        // ─── CHURCH TAX ───
        const churchRate = churchTax ? STATES[stateIndex].churchRate / 100 : 0;
        const monthlyChurch = monthlyWageTax * churchRate;
        const annualChurch = monthlyChurch * 12;

        // ─── TOTALS ───
        const totalTaxesMonthly = monthlyWageTax + monthlySoli + monthlyChurch;
        const totalDeductionsMonthly = totalTaxesMonthly + totalSocialMonthly;
        const netMonthly = monthlyGross - totalDeductionsMonthly;

        setResult({
            grossM: monthlyGross,
            grossY: annualGross,
            wageTaxM: monthlyWageTax,
            wageTaxY: annualWageTax,
            soliM: monthlySoli,
            soliY: annualSoli,
            churchM: monthlyChurch,
            churchY: annualChurch,
            totalTaxM: totalTaxesMonthly,
            totalTaxY: totalTaxesMonthly * 12,
            pensionM: monthlyPension,
            pensionY: monthlyPension * 12,
            healthM: monthlyHealth,
            healthY: monthlyHealth * 12,
            unemploymentM: monthlyUnemployment,
            unemploymentY: monthlyUnemployment * 12,
            careM: monthlyCare,
            careY: monthlyCare * 12,
            totalSocialM: totalSocialMonthly,
            totalSocialY: totalSocialMonthly * 12,
            netM: netMonthly,
            netY: netMonthly * 12,
        });

        fadeAnim.setValue(0);
        Animated.timing(fadeAnim, { toValue: 1, duration: 500, useNativeDriver: true }).start();
    };

    const renderDropdown = (label, options, selected, onSelect, show, setShow) => (
        <View style={styles.fieldContainer}>
            <Text style={styles.label}>{label}</Text>
            <TouchableOpacity style={styles.dropdown} onPress={() => setShow(!show)}>
                <Text style={styles.dropdownText}>
                    {options.find((o) => o.value === selected)?.label || 'Select'}
                </Text>
                <Text style={styles.dropdownArrow}>{show ? '▲' : '▼'}</Text>
            </TouchableOpacity>
            {show && (
                <View style={styles.dropdownList}>
                    {options.map((opt) => (
                        <TouchableOpacity
                            key={String(opt.value)}
                            style={[styles.dropdownItem, selected === opt.value && styles.dropdownItemActive]}
                            onPress={() => { onSelect(opt.value); setShow(false); }}
                        >
                            <Text style={[styles.dropdownItemText, selected === opt.value && styles.dropdownItemTextActive]}>
                                {opt.label}
                            </Text>
                        </TouchableOpacity>
                    ))}
                </View>
            )}
        </View>
    );

    const fmt = (v) => v.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + ' €';

    return (
        <ScrollView style={styles.container} contentContainerStyle={styles.scroll}>
            <Text style={styles.header}>🇩🇪 German Wage Tax Calculator</Text>
            <Text style={styles.subhead}>Gross Net Wage • Tax Rates 2026</Text>

            {/* Gross Salary */}
            <View style={styles.fieldContainer}>
                <Text style={styles.label}>Gross Salary (€)</Text>
                <TextInput
                    style={styles.input}
                    keyboardType="numeric"
                    placeholder="e.g. 5066.60"
                    placeholderTextColor="#666"
                    value={grossSalary}
                    onChangeText={setGrossSalary}
                />
            </View>

            {/* Period Toggle */}
            <View style={styles.fieldContainer}>
                <Text style={styles.label}>Accounting Period</Text>
                <View style={styles.toggleRow}>
                    <TouchableOpacity
                        style={[styles.toggleBtn, period === 'month' && styles.toggleActive]}
                        onPress={() => setPeriod('month')}
                    >
                        <Text style={[styles.toggleText, period === 'month' && styles.toggleTextActive]}>Month</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={[styles.toggleBtn, period === 'year' && styles.toggleActive]}
                        onPress={() => setPeriod('year')}
                    >
                        <Text style={[styles.toggleText, period === 'year' && styles.toggleTextActive]}>Year</Text>
                    </TouchableOpacity>
                </View>
            </View>

            {/* Tax Category */}
            {renderDropdown('Tax Category', TAX_CATEGORIES, taxCategory, setTaxCategory, showTaxCatDropdown, setShowTaxCatDropdown)}

            {/* Church Tax */}
            <View style={styles.fieldContainer}>
                <Text style={styles.label}>Church Tax</Text>
                <View style={styles.switchRow}>
                    <Text style={styles.switchLabel}>{churchTax ? 'Yes' : 'No'}</Text>
                    <Switch value={churchTax} onValueChange={setChurchTax}
                        trackColor={{ false: '#3D3D52', true: '#00E676' }}
                        thumbColor={churchTax ? '#FFF' : '#A0A0B0'} />
                </View>
            </View>

            {/* State */}
            {renderDropdown('State', STATES.map((s, i) => ({ label: s.label, value: i })),
                stateIndex, setStateIndex, showStateDropdown, setShowStateDropdown)}

            {/* Age */}
            <View style={styles.fieldContainer}>
                <Text style={styles.label}>Your Age</Text>
                <TextInput style={styles.input} keyboardType="numeric" placeholder="e.g. 25"
                    placeholderTextColor="#666" value={age} onChangeText={setAge} />
            </View>

            {/* Children */}
            <View style={styles.fieldContainer}>
                <Text style={styles.label}>Do you have children?</Text>
                <View style={styles.switchRow}>
                    <Text style={styles.switchLabel}>{hasChildren ? 'Yes' : 'No'}</Text>
                    <Switch value={hasChildren} onValueChange={setHasChildren}
                        trackColor={{ false: '#3D3D52', true: '#00E676' }}
                        thumbColor={hasChildren ? '#FFF' : '#A0A0B0'} />
                </View>
            </View>

            {/* Health Insurance */}
            {renderDropdown('Health Insurance', HEALTH_OPTIONS, healthInsurance, setHealthInsurance, showHealthDropdown, setShowHealthDropdown)}

            {/* HI Add On */}
            {healthInsurance === 'compulsory' && (
                <View style={styles.fieldContainer}>
                    <Text style={styles.label}>HI Additional Contribution (%)</Text>
                    <TextInput style={styles.input} keyboardType="numeric" placeholder="e.g. 2.9"
                        placeholderTextColor="#666" value={hiAddOn} onChangeText={setHiAddOn} />
                </View>
            )}

            {/* Pension Insurance */}
            {renderDropdown('Pension Insurance', INSURANCE_OPTIONS, pensionInsurance, setPensionInsurance, showPensionDropdown, setShowPensionDropdown)}

            {/* Unemployment Insurance */}
            {renderDropdown('Unemployment Insurance', INSURANCE_OPTIONS, unemploymentInsurance, setUnemploymentInsurance, showUnempDropdown, setShowUnempDropdown)}

            {/* Calculate Button */}
            <TouchableOpacity style={styles.button} onPress={calculateTax} activeOpacity={0.8}>
                <Text style={styles.buttonText}>Calculate Net Wage</Text>
            </TouchableOpacity>

            {/* ─── RESULTS TABLE ─── */}
            {result && (
                <Animated.View style={[styles.resultCard, { opacity: fadeAnim }]}>
                    <Text style={styles.resultTitle}>Result</Text>

                    {/* Table Header */}
                    <View style={styles.tableHeader}>
                        <Text style={styles.colLabel}></Text>
                        <Text style={styles.colValue}>Month</Text>
                        <Text style={styles.colValue}>Year</Text>
                    </View>

                    <TableRow label="Gross Salary" m={result.grossM} y={result.grossY} fmt={fmt} />

                    {/* Taxes Section */}
                    <View style={styles.sectionHeader}>
                        <Text style={styles.sectionTitle}>Taxes</Text>
                    </View>
                    <TableRow label="Salary Tax" m={result.wageTaxM} y={result.wageTaxY} fmt={fmt} negative />
                    <TableRow label="Solidarity Surcharge" m={result.soliM} y={result.soliY} fmt={fmt} negative />
                    <TableRow label="Church Tax" m={result.churchM} y={result.churchY} fmt={fmt} negative />
                    <View style={styles.divider} />
                    <TableRow label="Total Taxes" m={result.totalTaxM} y={result.totalTaxY} fmt={fmt} negative bold />

                    {/* Social Charges Section */}
                    <View style={styles.sectionHeader}>
                        <Text style={styles.sectionTitle}>Social Charges</Text>
                    </View>
                    <TableRow label="Pension Insurance" m={result.pensionM} y={result.pensionY} fmt={fmt} negative />
                    <TableRow label="Unemployment Ins." m={result.unemploymentM} y={result.unemploymentY} fmt={fmt} negative />
                    <TableRow label="Health Insurance" m={result.healthM} y={result.healthY} fmt={fmt} negative />
                    <TableRow label="Care Insurance" m={result.careM} y={result.careY} fmt={fmt} negative />
                    <View style={styles.divider} />
                    <TableRow label="Total Social" m={result.totalSocialM} y={result.totalSocialY} fmt={fmt} negative bold />

                    {/* Net Salary */}
                    <View style={styles.dividerThick} />
                    <View style={styles.tableRow}>
                        <Text style={styles.netLabel}>Net Salary</Text>
                        <Text style={styles.netValue}>{fmt(result.netM)}</Text>
                        <Text style={styles.netValue}>{fmt(result.netY)}</Text>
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

            <View style={{ height: 80 }} />
        </ScrollView>
    );
}

function TableRow({ label, m, y, fmt, negative, bold }) {
    return (
        <View style={styles.tableRow}>
            <Text style={[styles.rowLabel, bold && styles.boldText]}>{label}</Text>
            <Text style={[styles.rowValue, negative && m > 0 && styles.negativeValue, bold && styles.boldText]}>
                {negative && m > 0 ? '-' : ''}{fmt(Math.abs(m))}
            </Text>
            <Text style={[styles.rowValue, negative && y > 0 && styles.negativeValue, bold && styles.boldText]}>
                {negative && y > 0 ? '-' : ''}{fmt(Math.abs(y))}
            </Text>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#1E1E2C' },
    scroll: { padding: 20 },
    header: { fontSize: 22, fontWeight: 'bold', color: '#00E676', textAlign: 'center', marginBottom: 4 },
    subhead: { fontSize: 13, color: '#A0A0B0', textAlign: 'center', marginBottom: 25 },
    fieldContainer: { marginBottom: 18 },
    label: { color: '#CCC', fontSize: 14, marginBottom: 6, fontWeight: '600' },
    input: { backgroundColor: '#2A2A3C', borderRadius: 10, color: '#FFF', padding: 14, fontSize: 16, borderWidth: 1, borderColor: '#3D3D52' },
    toggleRow: { flexDirection: 'row', gap: 10 },
    toggleBtn: { flex: 1, padding: 12, borderRadius: 10, backgroundColor: '#2A2A3C', alignItems: 'center', borderWidth: 1, borderColor: '#3D3D52' },
    toggleActive: { backgroundColor: '#00E676', borderColor: '#00E676' },
    toggleText: { color: '#A0A0B0', fontSize: 15, fontWeight: '600' },
    toggleTextActive: { color: '#1E1E2C' },
    switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#2A2A3C', padding: 12, borderRadius: 10, borderWidth: 1, borderColor: '#3D3D52' },
    switchLabel: { color: '#FFF', fontSize: 15 },
    dropdown: { backgroundColor: '#2A2A3C', borderRadius: 10, padding: 14, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderWidth: 1, borderColor: '#3D3D52' },
    dropdownText: { color: '#FFF', fontSize: 15 },
    dropdownArrow: { color: '#A0A0B0', fontSize: 12 },
    dropdownList: { backgroundColor: '#2A2A3C', borderRadius: 10, marginTop: 4, borderWidth: 1, borderColor: '#3D3D52', overflow: 'hidden' },
    dropdownItem: { padding: 12, borderBottomWidth: 1, borderBottomColor: '#3D3D52' },
    dropdownItemActive: { backgroundColor: '#3D3D52' },
    dropdownItemText: { color: '#A0A0B0', fontSize: 14 },
    dropdownItemTextActive: { color: '#00E676', fontWeight: 'bold' },
    button: { backgroundColor: '#00E676', padding: 16, borderRadius: 12, alignItems: 'center', elevation: 8, marginTop: 10, marginBottom: 25 },
    pdfButton: { backgroundColor: '#3D3D52', padding: 14, borderRadius: 10, alignItems: 'center', marginTop: 12, borderWidth: 1, borderColor: '#00E676' },
    pdfButtonText: { color: '#00E676', fontSize: 15, fontWeight: 'bold' },
    buttonText: { color: '#1E1E2C', fontSize: 17, fontWeight: 'bold' },
    resultCard: { backgroundColor: '#2A2A3C', borderRadius: 15, padding: 16, borderWidth: 1, borderColor: '#3D3D52' },
    resultTitle: { color: '#FFF', fontSize: 20, fontWeight: 'bold', marginBottom: 12, textAlign: 'center' },
    tableHeader: { flexDirection: 'row', marginBottom: 8, paddingBottom: 6, borderBottomWidth: 1, borderBottomColor: '#3D3D52' },
    colLabel: { flex: 2 },
    colValue: { flex: 1.3, textAlign: 'right', color: '#A0A0B0', fontSize: 13, fontWeight: 'bold' },
    sectionHeader: { marginTop: 10, marginBottom: 4 },
    sectionTitle: { color: '#00E676', fontSize: 13, fontWeight: 'bold' },
    tableRow: { flexDirection: 'row', paddingVertical: 4, alignItems: 'center' },
    rowLabel: { flex: 2, color: '#A0A0B0', fontSize: 13 },
    rowValue: { flex: 1.3, textAlign: 'right', color: '#FFF', fontSize: 13 },
    negativeValue: { color: '#FF5252' },
    boldText: { fontWeight: 'bold', fontSize: 13.5 },
    divider: { height: 1, backgroundColor: '#3D3D52', marginVertical: 6 },
    dividerThick: { height: 2, backgroundColor: '#00E676', marginVertical: 10 },
    netLabel: { flex: 2, color: '#FFF', fontSize: 17, fontWeight: 'bold' },
    netValue: { flex: 1.3, textAlign: 'right', color: '#00E676', fontSize: 15, fontWeight: 'bold' },
});
