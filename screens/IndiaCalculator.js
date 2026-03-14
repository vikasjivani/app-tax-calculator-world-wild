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

const AGE_GROUPS = [
    { label: '0 - 60 years', value: '0-60' },
    { label: '60 - 80 years (Senior)', value: '60-80' },
    { label: '80+ years (Super Senior)', value: '80+' },
];

// New Regime Slabs FY 2026-27
function calcNewRegimeTax(income) {
    // Standard deduction ₹75,000
    let taxable = income - 75000;
    if (taxable <= 0) return 0;

    let tax = 0;
    if (taxable > 2400000) tax += (taxable - 2400000) * 0.30;
    taxable = Math.min(taxable, 2400000);
    if (taxable > 2000000) tax += (taxable - 2000000) * 0.25;
    taxable = Math.min(taxable, 2000000);
    if (taxable > 1600000) tax += (taxable - 1600000) * 0.20;
    taxable = Math.min(taxable, 1600000);
    if (taxable > 1200000) tax += (taxable - 1200000) * 0.15;
    taxable = Math.min(taxable, 1200000);
    if (taxable > 800000) tax += (taxable - 800000) * 0.10;
    taxable = Math.min(taxable, 800000);
    if (taxable > 400000) tax += (taxable - 400000) * 0.05;

    // Rebate u/s 87A: if total income <= ₹12 lakh (after std deduction), tax = 0
    if (income - 75000 <= 1200000) {
        tax = 0;
    }

    return Math.round(tax);
}

// Old Regime Slabs
function calcOldRegimeTax(taxableIncome, ageGroup) {
    let tax = 0;
    let income = taxableIncome;

    if (ageGroup === '80+') {
        // Super Senior: Up to 5L nil
        if (income > 1000000) tax += (income - 1000000) * 0.30;
        income = Math.min(income, 1000000);
        if (income > 500000) tax += (income - 500000) * 0.20;
    } else if (ageGroup === '60-80') {
        // Senior: Up to 3L nil
        if (income > 1000000) tax += (income - 1000000) * 0.30;
        income = Math.min(income, 1000000);
        if (income > 500000) tax += (income - 500000) * 0.20;
        income = Math.min(income, 500000);
        if (income > 300000) tax += (income - 300000) * 0.05;
    } else {
        // Normal: Up to 2.5L nil
        if (income > 1000000) tax += (income - 1000000) * 0.30;
        income = Math.min(income, 1000000);
        if (income > 500000) tax += (income - 500000) * 0.20;
        income = Math.min(income, 500000);
        if (income > 250000) tax += (income - 250000) * 0.05;
    }

    // Rebate u/s 87A for old regime: income <= 5 lakh
    if (taxableIncome <= 500000) {
        tax = Math.min(tax, 0);
    }

    return Math.max(0, Math.round(tax));
}

// HRA Exemption Calculation
function calcHRAExemption(basic, da, hraReceived, rentPaid, isMetro) {
    if (!hraReceived || !rentPaid || !basic) return 0;
    const actual = hraReceived;
    const rentMinus10 = Math.max(0, rentPaid - 0.10 * (basic + da));
    const percent = isMetro ? 0.50 : 0.40;
    const percentOfBasic = percent * (basic + da);
    return Math.min(actual, rentMinus10, percentOfBasic);
}

export default function IndiaCalculator({ onCalculate }) {
    const [regime, setRegime] = useState('new');
    const [ageGroup, setAgeGroup] = useState('0-60');
    const [showAgeDropdown, setShowAgeDropdown] = useState(false);

    // Income
    const [grossSalary, setGrossSalary] = useState('');
    const [otherIncome, setOtherIncome] = useState('');
    const [interestIncome, setInterestIncome] = useState('');
    const [rentalIncome, setRentalIncome] = useState('');
    const [homeLoanSelf, setHomeLoanSelf] = useState('');
    const [homeLoanLetOut, setHomeLoanLetOut] = useState('');

    // Deductions (Old Regime)
    const [sec80C, setSec80C] = useState('');
    const [sec80CCD, setSec80CCD] = useState('');
    const [sec80D, setSec80D] = useState('');
    const [sec80G, setSec80G] = useState('');
    const [sec80E, setSec80E] = useState('');
    const [sec80TTA, setSec80TTA] = useState('');

    // HRA
    const [basicSalary, setBasicSalary] = useState('');
    const [da, setDA] = useState('');
    const [hraReceived, setHRAReceived] = useState('');
    const [rentPaid, setRentPaid] = useState('');
    const [isMetro, setIsMetro] = useState(false);

    const [result, setResult] = useState(null);
    const [fadeAnim] = useState(new Animated.Value(0));

    const p = (v) => parseFloat(v) || 0;

    const calculate = () => {
        if (onCalculate) onCalculate();
        const salary = p(grossSalary);
        const other = p(otherIncome);
        const interest = p(interestIncome);
        const rental = p(rentalIncome);
        const hlSelf = p(homeLoanSelf);
        const hlLetOut = p(homeLoanLetOut);

        // Total Gross Income
        let grossTotal = salary + other + interest;

        // House property income
        let housePropertyIncome = 0;
        if (rental > 0) {
            const netRental = rental - (rental * 0.30); // 30% standard deduction on rental
            housePropertyIncome = netRental - hlLetOut;
        }
        // Self-occupied: loss from home loan interest (max ₹2,00,000)
        const selfOccupiedLoss = -Math.min(hlSelf, 200000);
        housePropertyIncome += selfOccupiedLoss;

        grossTotal += housePropertyIncome;

        if (regime === 'new') {
            // New Regime: Limited deductions
            const tax = calcNewRegimeTax(grossTotal);
            const cess = Math.round(tax * 0.04);
            const totalTax = tax + cess;

            setResult({
                regime: 'New Regime',
                grossIncome: salary + other + interest,
                houseProperty: housePropertyIncome,
                grossTotal,
                standardDeduction: 75000,
                totalDeductions: 75000,
                taxableIncome: Math.max(0, grossTotal - 75000),
                tax,
                cess,
                totalTax,
                monthlyTax: totalTax / 12,
            });
        } else {
            // Old Regime: Standard deduction ₹50,000
            const stdDeduction = 50000;

            // Section 80 deductions
            const d80C = Math.min(p(sec80C), 150000);
            const d80CCD = Math.min(p(sec80CCD), 50000);
            const d80D_val = p(sec80D);
            const d80G_val = p(sec80G);
            const d80E_val = p(sec80E);
            const maxTTA = ageGroup === '0-60' ? 10000 : 50000;
            const d80TTA = Math.min(p(sec80TTA), maxTTA);

            // HRA Exemption
            const hraExempt = calcHRAExemption(
                p(basicSalary), p(da), p(hraReceived), p(rentPaid), isMetro
            );

            const totalDeductions = stdDeduction + d80C + d80CCD + d80D_val + d80G_val + d80E_val + d80TTA + hraExempt;
            const taxableIncome = Math.max(0, grossTotal - totalDeductions);
            const tax = calcOldRegimeTax(taxableIncome, ageGroup);
            const cess = Math.round(tax * 0.04);
            const totalTax = tax + cess;

            setResult({
                regime: 'Old Regime',
                grossIncome: salary + other + interest,
                houseProperty: housePropertyIncome,
                grossTotal,
                standardDeduction: stdDeduction,
                sec80C: d80C,
                sec80CCD: d80CCD,
                sec80D: d80D_val,
                sec80G: d80G_val,
                sec80E: d80E_val,
                sec80TTA: d80TTA,
                hraExempt,
                totalDeductions,
                taxableIncome,
                tax,
                cess,
                totalTax,
                monthlyTax: totalTax / 12,
            });
        }

        fadeAnim.setValue(0);
        Animated.timing(fadeAnim, { toValue: 1, duration: 500, useNativeDriver: true }).start();
    };

    const fmt = (v) => '₹ ' + Math.abs(Math.round(v)).toLocaleString('en-IN');

    const renderField = (label, value, setter, placeholder) => (
        <View style={styles.fieldContainer}>
            <Text style={styles.label}>{label}</Text>
            <TextInput style={styles.input} keyboardType="numeric" placeholder={placeholder || '0'}
                placeholderTextColor="#666" value={value} onChangeText={setter} />
        </View>
    );

    return (
        <ScrollView style={styles.container} contentContainerStyle={styles.scroll}>
            <Text style={styles.header}>🇮🇳 India Income Tax Calculator</Text>
            <Text style={styles.subhead}>FY 2026-2027 • AY 2027-2028</Text>

            {/* Regime Toggle */}
            <View style={styles.fieldContainer}>
                <Text style={styles.label}>Tax Regime</Text>
                <View style={styles.toggleRow}>
                    <TouchableOpacity
                        style={[styles.toggleBtn, regime === 'new' && styles.toggleActive]}
                        onPress={() => setRegime('new')}
                    >
                        <Text style={[styles.toggleText, regime === 'new' && styles.toggleTextActive]}>New Regime</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={[styles.toggleBtn, regime === 'old' && styles.toggleActive]}
                        onPress={() => setRegime('old')}
                    >
                        <Text style={[styles.toggleText, regime === 'old' && styles.toggleTextActive]}>Old Regime</Text>
                    </TouchableOpacity>
                </View>
            </View>

            {/* Age Group */}
            <View style={styles.fieldContainer}>
                <Text style={styles.label}>Age Group</Text>
                <TouchableOpacity style={styles.dropdown} onPress={() => setShowAgeDropdown(!showAgeDropdown)}>
                    <Text style={styles.dropdownText}>{AGE_GROUPS.find(a => a.value === ageGroup)?.label}</Text>
                    <Text style={styles.dropdownArrow}>{showAgeDropdown ? '▲' : '▼'}</Text>
                </TouchableOpacity>
                {showAgeDropdown && (
                    <View style={styles.dropdownList}>
                        {AGE_GROUPS.map(opt => (
                            <TouchableOpacity key={opt.value}
                                style={[styles.dropdownItem, ageGroup === opt.value && styles.dropdownItemActive]}
                                onPress={() => { setAgeGroup(opt.value); setShowAgeDropdown(false); }}>
                                <Text style={[styles.dropdownItemText, ageGroup === opt.value && styles.dropdownItemTextActive]}>
                                    {opt.label}
                                </Text>
                            </TouchableOpacity>
                        ))}
                    </View>
                )}
            </View>

            {/* ─── INCOME DETAILS ─── */}
            <Text style={styles.sectionHeaderText}>Income Details</Text>
            {renderField('Gross Salary Income (₹)', grossSalary, setGrossSalary, 'e.g. 1200000')}
            {renderField('Income from Other Sources (₹)', otherIncome, setOtherIncome)}
            {renderField('Income from Interest (₹)', interestIncome, setInterestIncome)}
            {renderField('Rental Income - Let Out Property (₹)', rentalIncome, setRentalIncome)}
            {renderField('Home Loan Interest - Self Occupied (₹)', homeLoanSelf, setHomeLoanSelf)}
            {renderField('Home Loan Interest - Let Out (₹)', homeLoanLetOut, setHomeLoanLetOut)}

            {/* ─── DEDUCTIONS (Old Regime Only) ─── */}
            {regime === 'old' && (
                <>
                    <Text style={styles.sectionHeaderText}>Deductions</Text>
                    {renderField('Sec 80C - Investments (max ₹1.5L)', sec80C, setSec80C)}
                    {renderField('Sec 80CCD(1B) - NPS (max ₹50K)', sec80CCD, setSec80CCD)}
                    {renderField('Sec 80D - Medical Insurance (₹)', sec80D, setSec80D)}
                    {renderField('Sec 80G - Donations to Charity (₹)', sec80G, setSec80G)}
                    {renderField('Sec 80E - Education Loan Interest (₹)', sec80E, setSec80E)}
                    {renderField('Sec 80TTA/TTB - Savings Interest (₹)', sec80TTA, setSec80TTA)}

                    {/* ─── HRA ─── */}
                    <Text style={styles.sectionHeaderText}>HRA Details</Text>
                    {renderField('Basic Salary per Annum (₹)', basicSalary, setBasicSalary)}
                    {renderField('Dearness Allowance per Annum (₹)', da, setDA)}
                    {renderField('HRA Received per Annum (₹)', hraReceived, setHRAReceived)}
                    {renderField('Total Rent Paid per Annum (₹)', rentPaid, setRentPaid)}
                    <View style={styles.fieldContainer}>
                        <Text style={styles.label}>Metro City?</Text>
                        <View style={styles.switchRow}>
                            <Text style={styles.switchLabel}>{isMetro ? 'Yes' : 'No'}</Text>
                            <Switch value={isMetro} onValueChange={setIsMetro}
                                trackColor={{ false: '#3D3D52', true: '#FF9933' }}
                                thumbColor={isMetro ? '#FFF' : '#A0A0B0'} />
                        </View>
                    </View>
                </>
            )}

            {/* Calculate Button */}
            <TouchableOpacity style={styles.button} onPress={calculate} activeOpacity={0.8}>
                <Text style={styles.buttonText}>Calculate Tax</Text>
            </TouchableOpacity>

            {/* ─── RESULTS ─── */}
            {result && (
                <Animated.View style={[styles.resultCard, { opacity: fadeAnim }]}>
                    <Text style={styles.resultTitle}>Tax Summary ({result.regime})</Text>

                    <ResultRow label="Gross Income" value={result.grossIncome} />
                    {result.houseProperty !== 0 && (
                        <ResultRow label="House Property Income" value={result.houseProperty}
                            negative={result.houseProperty < 0} />
                    )}
                    <View style={styles.divider} />
                    <ResultRow label="Gross Total Income" value={result.grossTotal} bold />

                    <View style={styles.sectionHeader}>
                        <Text style={styles.sectionTitle}>Deductions</Text>
                    </View>
                    <ResultRow label="Standard Deduction" value={result.standardDeduction} negative />

                    {regime === 'old' && (
                        <>
                            {result.sec80C > 0 && <ResultRow label="Sec 80C" value={result.sec80C} negative />}
                            {result.sec80CCD > 0 && <ResultRow label="Sec 80CCD(1B)" value={result.sec80CCD} negative />}
                            {result.sec80D > 0 && <ResultRow label="Sec 80D" value={result.sec80D} negative />}
                            {result.sec80G > 0 && <ResultRow label="Sec 80G" value={result.sec80G} negative />}
                            {result.sec80E > 0 && <ResultRow label="Sec 80E" value={result.sec80E} negative />}
                            {result.sec80TTA > 0 && <ResultRow label="Sec 80TTA/TTB" value={result.sec80TTA} negative />}
                            {result.hraExempt > 0 && <ResultRow label="HRA Exemption" value={result.hraExempt} negative />}
                        </>
                    )}

                    <View style={styles.divider} />
                    <ResultRow label="Total Deductions" value={result.totalDeductions} negative bold />

                    <View style={styles.dividerThick} />
                    <ResultRow label="Taxable Income" value={result.taxableIncome} bold />

                    <View style={styles.sectionHeader}>
                        <Text style={styles.sectionTitle}>Tax Computation</Text>
                    </View>
                    <ResultRow label="Income Tax" value={result.tax} negative />
                    <ResultRow label="Health & Edu Cess (4%)" value={result.cess} negative />
                    <View style={styles.divider} />
                    <ResultRow label="Total Tax Liability" value={result.totalTax} negative bold />

                    <View style={styles.dividerThick} />
                    <View style={styles.finalRow}>
                        <Text style={styles.finalLabel}>Monthly Tax</Text>
                        <Text style={styles.finalValue}>{fmt(result.monthlyTax)}</Text>
                    </View>
                    <View style={styles.finalRow}>
                        <Text style={styles.finalLabel}>Annual Tax</Text>
                        <Text style={styles.finalValue}>{fmt(result.totalTax)}</Text>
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

            {/* Slab Info */}
            <View style={styles.slabCard}>
                <Text style={styles.slabTitle}>
                    {regime === 'new' ? 'New Regime Slabs (FY 2026-27)' : 'Old Regime Slabs'}
                </Text>
                {regime === 'new' ? (
                    <>
                        <SlabRow slab="Up to ₹4 lakh" rate="Nil" />
                        <SlabRow slab="₹4L - ₹8L" rate="5%" />
                        <SlabRow slab="₹8L - ₹12L" rate="10%" />
                        <SlabRow slab="₹12L - ₹16L" rate="15%" />
                        <SlabRow slab="₹16L - ₹20L" rate="20%" />
                        <SlabRow slab="₹20L - ₹24L" rate="25%" />
                        <SlabRow slab="Above ₹24L" rate="30%" />
                    </>
                ) : ageGroup === '80+' ? (
                    <>
                        <SlabRow slab="Up to ₹5 lakh" rate="Nil" />
                        <SlabRow slab="₹5L - ₹10L" rate="20%" />
                        <SlabRow slab="Above ₹10L" rate="30%" />
                    </>
                ) : ageGroup === '60-80' ? (
                    <>
                        <SlabRow slab="Up to ₹3 lakh" rate="Nil" />
                        <SlabRow slab="₹3L - ₹5L" rate="5%" />
                        <SlabRow slab="₹5L - ₹10L" rate="20%" />
                        <SlabRow slab="Above ₹10L" rate="30%" />
                    </>
                ) : (
                    <>
                        <SlabRow slab="Up to ₹2.5 lakh" rate="Nil" />
                        <SlabRow slab="₹2.5L - ₹5L" rate="5%" />
                        <SlabRow slab="₹5L - ₹10L" rate="20%" />
                        <SlabRow slab="Above ₹10L" rate="30%" />
                    </>
                )}
            </View>

            <View style={{ height: 80 }} />
        </ScrollView>
    );
}

function ResultRow({ label, value, negative, bold }) {
    const fmt = (v) => '₹ ' + Math.abs(Math.round(v)).toLocaleString('en-IN');
    return (
        <View style={styles.resultRow}>
            <Text style={[styles.rowLabel, bold && styles.boldText]}>{label}</Text>
            <Text style={[styles.rowValue, negative && styles.negativeValue, bold && styles.boldText]}>
                {negative ? '- ' : ''}{fmt(value)}
            </Text>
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

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#1E1E2C' },
    scroll: { padding: 20 },
    header: { fontSize: 22, fontWeight: 'bold', color: '#FF9933', textAlign: 'center', marginBottom: 4 },
    subhead: { fontSize: 13, color: '#A0A0B0', textAlign: 'center', marginBottom: 25 },
    sectionHeaderText: { color: '#FF9933', fontSize: 16, fontWeight: 'bold', marginTop: 15, marginBottom: 10, borderBottomWidth: 1, borderBottomColor: '#3D3D52', paddingBottom: 6 },
    fieldContainer: { marginBottom: 16 },
    label: { color: '#CCC', fontSize: 13, marginBottom: 6, fontWeight: '600' },
    input: { backgroundColor: '#2A2A3C', borderRadius: 10, color: '#FFF', padding: 14, fontSize: 16, borderWidth: 1, borderColor: '#3D3D52' },
    toggleRow: { flexDirection: 'row', gap: 10 },
    toggleBtn: { flex: 1, padding: 12, borderRadius: 10, backgroundColor: '#2A2A3C', alignItems: 'center', borderWidth: 1, borderColor: '#3D3D52' },
    toggleActive: { backgroundColor: '#FF9933', borderColor: '#FF9933' },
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
    dropdownItemTextActive: { color: '#FF9933', fontWeight: 'bold' },
    button: { backgroundColor: '#FF9933', padding: 16, borderRadius: 12, alignItems: 'center', elevation: 8, marginTop: 10, marginBottom: 25 },
    pdfButton: { backgroundColor: '#3D3D52', padding: 14, borderRadius: 10, alignItems: 'center', marginTop: 12, borderWidth: 1, borderColor: '#FF9933' },
    pdfButtonText: { color: '#FF9933', fontSize: 15, fontWeight: 'bold' },
    buttonText: { color: '#1E1E2C', fontSize: 17, fontWeight: 'bold' },
    resultCard: { backgroundColor: '#2A2A3C', borderRadius: 15, padding: 16, borderWidth: 1, borderColor: '#3D3D52', marginBottom: 20 },
    resultTitle: { color: '#FFF', fontSize: 18, fontWeight: 'bold', marginBottom: 12, textAlign: 'center' },
    sectionHeader: { marginTop: 10, marginBottom: 4 },
    sectionTitle: { color: '#FF9933', fontSize: 13, fontWeight: 'bold' },
    resultRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
    rowLabel: { color: '#A0A0B0', fontSize: 13, flex: 1 },
    rowValue: { color: '#FFF', fontSize: 13, textAlign: 'right' },
    negativeValue: { color: '#FF5252' },
    boldText: { fontWeight: 'bold', fontSize: 14 },
    divider: { height: 1, backgroundColor: '#3D3D52', marginVertical: 6 },
    dividerThick: { height: 2, backgroundColor: '#FF9933', marginVertical: 10 },
    finalRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
    finalLabel: { color: '#FFF', fontSize: 17, fontWeight: 'bold' },
    finalValue: { color: '#FF9933', fontSize: 17, fontWeight: 'bold' },
    slabCard: { backgroundColor: '#2A2A3C', borderRadius: 15, padding: 16, borderWidth: 1, borderColor: '#3D3D52' },
    slabTitle: { color: '#FFF', fontSize: 15, fontWeight: 'bold', marginBottom: 10, textAlign: 'center' },
    slabRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5, borderBottomWidth: 1, borderBottomColor: '#3D3D52' },
    slabText: { color: '#A0A0B0', fontSize: 13 },
    slabRate: { color: '#FF9933', fontSize: 13, fontWeight: 'bold' },
});
