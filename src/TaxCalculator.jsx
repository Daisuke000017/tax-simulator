import { useState, useMemo, useCallback } from "react";
import { Wallet, Landmark, Calculator, FileText, Home, HeartPulse, Lightbulb, Target, CheckCircle, AlertTriangle, ClipboardList, BarChart3, Briefcase } from "lucide-react";

/* ═══ Constants ═══ */
const TAX_BRACKETS = [
  { min: 0, max: 1_949_000, rate: 0.05, deduction: 0 },
  { min: 1_950_000, max: 3_299_000, rate: 0.10, deduction: 97_500 },
  { min: 3_300_000, max: 6_949_000, rate: 0.20, deduction: 427_500 },
  { min: 6_950_000, max: 8_999_000, rate: 0.23, deduction: 636_000 },
  { min: 9_000_000, max: 17_999_000, rate: 0.33, deduction: 1_536_000 },
  { min: 18_000_000, max: 39_999_000, rate: 0.40, deduction: 2_796_000 },
  { min: 40_000_000, max: Infinity, rate: 0.45, deduction: 4_796_000 },
];

const BASIC_DEDUCTION_R7R8 = [
  { min: 0, max: 1_320_000, amount: 950_000, label: "132万円以下" },
  { min: 1_320_001, max: 3_360_000, amount: 880_000, label: "132万円超〜336万円以下" },
  { min: 3_360_001, max: 4_890_000, amount: 680_000, label: "336万円超〜489万円以下" },
  { min: 4_890_001, max: 6_550_000, amount: 630_000, label: "489万円超〜655万円以下" },
  { min: 6_550_001, max: 23_500_000, amount: 580_000, label: "655万円超〜2,350万円以下" },
  { min: 23_500_001, max: 24_000_000, amount: 480_000, label: "2,350万円超〜2,400万円以下" },
  { min: 24_000_001, max: 24_500_000, amount: 320_000, label: "2,400万円超〜2,450万円以下" },
  { min: 24_500_001, max: 25_000_000, amount: 160_000, label: "2,450万円超〜2,500万円以下" },
  { min: 25_000_001, max: Infinity, amount: 0, label: "2,500万円超" },
];

const BASIC_DEDUCTION_R9 = [
  { min: 0, max: 1_320_000, amount: 950_000, label: "132万円以下" },
  { min: 1_320_001, max: 23_500_000, amount: 580_000, label: "132万円超〜2,350万円以下" },
  { min: 23_500_001, max: 24_000_000, amount: 480_000, label: "2,350万円超〜2,400万円以下" },
  { min: 24_000_001, max: 24_500_000, amount: 320_000, label: "2,400万円超〜2,450万円以下" },
  { min: 24_500_001, max: 25_000_000, amount: 160_000, label: "2,450万円超〜2,500万円以下" },
  { min: 25_000_001, max: Infinity, amount: 0, label: "2,500万円超" },
];

const DEFAULT_NHI_RATES = {
  medical_income_rate: 7.5,
  medical_per_person: 35000,
  medical_cap: 650000,
  support_income_rate: 2.5,
  support_per_person: 12000,
  support_cap: 240000,
  care_income_rate: 2.2,
  care_per_person: 15000,
  care_cap: 170000,
};

/* ═══ Helpers ═══ */
const fmt = (n) => Math.floor(n).toLocaleString("ja-JP", { style: "currency", currency: "JPY", maximumFractionDigits: 0 });
const fmtSign = (n) => { const s = fmt(Math.abs(n)); return n < 0 ? `△ ${s}` : s; };
const pct = (n) => `${(n * 100).toFixed(1)}%`;
const parseYen = (s) => { const n = parseInt(s.replace(/[,、，\s円万]/g, ""), 10); return isNaN(n) || n < 0 ? 0 : n; };
const getBasicDeduction = (income, table) => table.find((t) => income >= t.min && income <= t.max) || { amount: 0, label: "対象外" };

/* ═══ Components ═══ */
const MoneyInput = ({ label, sublabel, value, onChange, placeholder, icon }) => (
  <div style={{ marginBottom: 4 }}>
    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
      <span style={{ fontSize: 15, fontWeight: 600, color: "#c0d8e8", display: "flex", alignItems: "center" }}>
        {icon && <span style={{ marginRight: 6, display: "inline-flex" }}>{icon}</span>}{label}
      </span>
      {sublabel && <span style={{ fontSize: 12, color: "#4a7a94" }}>{sublabel}</span>}
    </div>
    <div style={{ position: "relative" }}>
      <input type="text" inputMode="numeric" placeholder={placeholder || "0"} value={value}
        onChange={(e) => onChange(e.target.value)}
        style={{ width: "100%", boxSizing: "border-box", padding: "12px 50px 12px 16px", fontSize: 22,
          fontFamily: "'DM Mono', monospace", fontWeight: 500, background: "rgba(0,0,0,0.3)",
          border: "1px solid rgba(56,189,248,0.2)", borderRadius: 10, color: "#e0f2fe", outline: "none" }}
        onFocus={(e) => (e.target.style.borderColor = "rgba(56,189,248,0.5)")}
        onBlur={(e) => (e.target.style.borderColor = "rgba(56,189,248,0.2)")} />
      <span style={{ position: "absolute", right: 16, top: "50%", transform: "translateY(-50%)", color: "#4a7a94", fontSize: 16, fontWeight: 600 }}>円</span>
    </div>
  </div>
);

const DeductionRow = ({ item, onAmountChange, onRemove, autoValue }) => (
  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
    <span style={{ flex: "0 0 auto", minWidth: 80, fontSize: 14, color: "#7da0b8", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{item.label}</span>
    <div style={{ flex: 1, position: "relative" }}>
      {autoValue !== undefined ? (
        <div style={{ width: "100%", boxSizing: "border-box", padding: "8px 40px 8px 12px", fontSize: 18,
          fontFamily: "'DM Mono', monospace", fontWeight: 500, background: "rgba(56,189,248,0.06)",
          border: "1px solid rgba(56,189,248,0.2)", borderRadius: 8, color: "#38bdf8" }}>
          {autoValue.toLocaleString()}
          <span style={{ position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)", color: "#4a7a94", fontSize: 13 }}>円</span>
        </div>
      ) : (
        <>
          <input type="text" inputMode="numeric" placeholder="0" value={item.value}
            onChange={(e) => onAmountChange(e.target.value)}
            style={{ width: "100%", boxSizing: "border-box", padding: "8px 40px 8px 12px", fontSize: 18,
              fontFamily: "'DM Mono', monospace", fontWeight: 500, background: "rgba(0,0,0,0.25)",
              border: "1px solid rgba(56,189,248,0.15)", borderRadius: 8, color: "#e0f2fe", outline: "none" }}
            onFocus={(e) => (e.target.style.borderColor = "rgba(56,189,248,0.4)")}
            onBlur={(e) => (e.target.style.borderColor = "rgba(56,189,248,0.15)")} />
          <span style={{ position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)", color: "#4a7a94", fontSize: 13 }}>円</span>
        </>
      )}
    </div>
    {onRemove && (
      <button onClick={onRemove} style={{ flex: "0 0 28px", height: 28, borderRadius: 6,
        border: "1px solid rgba(239,68,68,0.3)", background: "rgba(239,68,68,0.08)",
        color: "#ef4444", fontSize: 15, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>×</button>
    )}
  </div>
);

const Card = ({ children, style }) => (
  <div style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)",
    borderRadius: 16, padding: "20px 20px 16px", marginBottom: 16, ...style }}>{children}</div>
);

const StepHeader = ({ step, title, subtitle }) => (
  <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
    <div style={{ width: 26, height: 26, borderRadius: 8, background: "rgba(56,189,248,0.15)",
      border: "1px solid rgba(56,189,248,0.3)", display: "flex", alignItems: "center", justifyContent: "center",
      fontSize: 14, fontWeight: 700, color: "#38bdf8" }}>{step}</div>
    <div>
      <div style={{ fontSize: 16, fontWeight: 700, color: "#c0d8e8" }}>{title}</div>
      {subtitle && <div style={{ fontSize: 12, color: "#4a7a94", marginTop: 1 }}>{subtitle}</div>}
    </div>
  </div>
);

const ResultRow = ({ label, value, highlight, sub }) => (
  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center",
    padding: highlight ? "10px 12px" : "2px 0", borderRadius: highlight ? 8 : 0,
    background: highlight ? "rgba(56,189,248,0.08)" : "transparent",
    borderTop: highlight ? "1px solid rgba(56,189,248,0.15)" : "none",
    borderBottom: highlight ? "1px solid rgba(56,189,248,0.15)" : "none" }}>
    <span style={{ fontSize: 14, color: "#7da0b8" }}>{label}
      {sub && <span style={{ fontSize: 11, color: "#4a6a7e", marginLeft: 4 }}>{sub}</span>}
    </span>
    <span style={{ fontFamily: "'DM Mono', monospace", fontSize: highlight ? 16 : 14,
      fontWeight: highlight ? 600 : 400, color: highlight ? "#38bdf8" : "#c0d8e8" }}>{value}</span>
  </div>
);

const NumberStepper = ({ label, value, onChange, min = 0, max = 10 }) => (
  <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
    <span style={{ fontSize: 14, color: "#7da0b8", minWidth: 100, flex: "0 0 auto" }}>{label}</span>
    <div style={{ display: "flex", alignItems: "center", gap: 0 }}>
      <button onClick={() => onChange(Math.max(min, value - 1))} style={{
        width: 32, height: 32, borderRadius: "8px 0 0 8px", border: "1px solid rgba(56,189,248,0.2)",
        background: "rgba(0,0,0,0.3)", color: "#38bdf8", fontSize: 18, cursor: "pointer" }}>−</button>
      <div style={{ width: 40, height: 32, display: "flex", alignItems: "center", justifyContent: "center",
        background: "rgba(0,0,0,0.2)", borderTop: "1px solid rgba(56,189,248,0.2)",
        borderBottom: "1px solid rgba(56,189,248,0.2)", fontFamily: "'DM Mono', monospace",
        fontSize: 18, fontWeight: 600, color: "#e0f2fe" }}>{value}</div>
      <button onClick={() => onChange(Math.min(max, value + 1))} style={{
        width: 32, height: 32, borderRadius: "0 8px 8px 0", border: "1px solid rgba(56,189,248,0.2)",
        background: "rgba(0,0,0,0.3)", color: "#38bdf8", fontSize: 18, cursor: "pointer" }}>＋</button>
      <span style={{ fontSize: 13, color: "#4a7a94", marginLeft: 6 }}>人</span>
    </div>
  </div>
);

/* ═══ Presets ═══ */
const PRESET_DEDUCTIONS = [
  { key: "social", label: "社会保険料（会社員の方）", defaultVal: "" },
  { key: "kokuho", label: "国民健康保険", defaultVal: "" },
  { key: "furusato", label: "ふるさと納税", defaultVal: "" },
  { key: "medical", label: "医療費控除", defaultVal: "" },
];

const OTHER_OPTIONS = [
  "小規模企業共済", "iDeCo", "寡婦控除",
  "ひとり親控除", "勤労学生控除", "寄附金控除", "雑損控除", "その他",
];

/* ═══ Main ═══ */
export default function TaxCalculator() {
  const [revenue, setRevenue] = useState("");
  const [salaryRevenue, setSalaryRevenue] = useState(""); // 給与収入（年収）
  const [taxYear, setTaxYear] = useState("r7r8");
  const [deductions, setDeductions] = useState(() => PRESET_DEDUCTIONS.map((d) => ({ ...d, value: d.defaultVal })));
  const [withholding, setWithholding] = useState("");
  const [showAddMenu, setShowAddMenu] = useState(false);
  const [spouseDeduction, setSpouseDeduction] = useState("none"); // none | general | elderly
  const [blueReturn, setBlueReturn] = useState("none"); // none | e65 | paper55 | simple10
  const [dep16to18, setDep16to18] = useState(0); // 一般扶養 16〜18歳
  const [dep19to22, setDep19to22] = useState(0); // 特定扶養 19〜22歳
  const [dep23to69, setDep23to69] = useState(0); // 一般扶養 23〜69歳
  const [dep70live, setDep70live] = useState(0); // 老人扶養(同居) 70歳以上
  const [dep70other, setDep70other] = useState(0); // 老人扶養(別居) 70歳以上
  const [nenkinMembers, setNenkinMembers] = useState(0); // 国民年金の加入人数
  const [lifeInsGeneral, setLifeInsGeneral] = useState(""); // 一般生命保険料の支払額
  const [lifeInsMedical, setLifeInsMedical] = useState(""); // 介護医療保険料の支払額
  const [lifeInsPension, setLifeInsPension] = useState(""); // 個人年金保険料の支払額
  const [earthquakeIns, setEarthquakeIns] = useState(""); // 地震保険料の支払額
  const [nhiMembers, setNhiMembers] = useState(1);
  const [nhiCareMembers, setNhiCareMembers] = useState(0);
  const [showNhiRates, setShowNhiRates] = useState(false);
  const [nhiRates, setNhiRates] = useState(DEFAULT_NHI_RATES);
  const [activeTab, setActiveTab] = useState("income"); // income | resident | nhi | summary

  const addDeduction = useCallback((label) => {
    setDeductions((prev) => [...prev, { key: `c_${Date.now()}`, label, value: "", fixed: false }]);
    setShowAddMenu(false);
  }, []);
  const updateDeduction = useCallback((i, v) => setDeductions((p) => p.map((d, j) => (j === i ? { ...d, value: v } : d))), []);
  const removeDeduction = useCallback((i) => setDeductions((p) => p.filter((_, j) => j !== i)), []);

  const revenueNum = useMemo(() => parseYen(revenue), [revenue]);
  const salaryRevenueNum = useMemo(() => parseYen(salaryRevenue), [salaryRevenue]);
  const withholdingNum = useMemo(() => parseYen(withholding), [withholding]);

  // 給与所得控除の自動計算（令和7年分〜）
  const salaryDeduction = useMemo(() => {
    const s = salaryRevenueNum;
    if (s <= 0) return 0;
    if (s <= 1_625_000) return 650_000;
    if (s <= 1_800_000) return Math.floor(s * 0.40) - 100_000;
    if (s <= 3_600_000) return Math.floor(s * 0.30) + 80_000;
    if (s <= 6_600_000) return Math.floor(s * 0.20) + 440_000;
    if (s <= 8_500_000) return Math.floor(s * 0.10) + 1_100_000;
    return 1_950_000;
  }, [salaryRevenueNum]);

  const salaryIncome = Math.max(0, salaryRevenueNum - salaryDeduction);

  // 合計所得金額（事業所得 + 給与所得）
  const effectiveIncome = revenueNum + salaryIncome;
  const hasBusiness = revenueNum > 0;
  const hasSalary = salaryRevenueNum > 0;

  // ── Income Tax ──
  const basicDeductionInfo = useMemo(() => {
    const table = taxYear === "r7r8" ? BASIC_DEDUCTION_R7R8 : BASIC_DEDUCTION_R9;
    return getBasicDeduction(effectiveIncome, table);
  }, [effectiveIncome, taxYear]);

  // ふるさと納税は特別処理（所得税は寄附金控除、住民税は税額控除）
  const furusatoAmount = useMemo(() => {
    const item = deductions.find((d) => d.key === "furusato");
    return item ? parseYen(item.value) : 0;
  }, [deductions]);

  // 配偶者控除の自動計算
  const spouseDeductionAmount = useMemo(() => {
    if (spouseDeduction === "general") return 380_000;
    if (spouseDeduction === "elderly") return 480_000;
    return 0;
  }, [spouseDeduction]);

  // 青色申告特別控除の自動計算
  const blueReturnAmount = useMemo(() => {
    if (blueReturn === "e65") return 650_000;
    if (blueReturn === "paper55") return 550_000;
    if (blueReturn === "simple10") return 100_000;
    return 0;
  }, [blueReturn]);

  // 扶養控除の自動計算
  const dependentDeduction = useMemo(() => {
    return dep16to18 * 380_000 + dep19to22 * 630_000 + dep23to69 * 380_000 + dep70live * 580_000 + dep70other * 480_000;
  }, [dep16to18, dep19to22, dep23to69, dep70live, dep70other]);
  const dependentCount = dep16to18 + dep19to22 + dep23to69 + dep70live + dep70other;

  // 国民年金の自動計算（令和7年度 月17,510円）
  const nenkinAmount = nenkinMembers * 17510 * 12;

  // 生命保険料控除の自動計算（新契約方式）
  const calcLifeInsCredit = (paid) => {
    if (paid <= 0) return 0;
    if (paid <= 20000) return paid;
    if (paid <= 40000) return paid * 0.5 + 10000;
    if (paid <= 80000) return paid * 0.25 + 20000;
    return 40000;
  };
  const lifeInsGeneralNum = parseYen(lifeInsGeneral);
  const lifeInsMedicalNum = parseYen(lifeInsMedical);
  const lifeInsPensionNum = parseYen(lifeInsPension);
  const lifeInsCredit = Math.min(120_000,
    Math.floor(calcLifeInsCredit(lifeInsGeneralNum)) +
    Math.floor(calcLifeInsCredit(lifeInsMedicalNum)) +
    Math.floor(calcLifeInsCredit(lifeInsPensionNum))
  );

  // 地震保険料控除（支払額そのまま、上限5万円）
  const earthquakeInsNum = parseYen(earthquakeIns);
  const earthquakeCredit = Math.min(50_000, earthquakeInsNum);

  const smartDeductions = spouseDeductionAmount + blueReturnAmount + dependentDeduction + nenkinAmount + lifeInsCredit + earthquakeCredit;

  // ── 住民税用の控除額（所得税と金額が異なるもの） ──
  const resSpouseDeduction = useMemo(() => {
    if (spouseDeduction === "general") return 330_000;
    if (spouseDeduction === "elderly") return 380_000;
    return 0;
  }, [spouseDeduction]);

  const resDependentDeduction = useMemo(() => {
    return dep16to18 * 330_000 + dep19to22 * 450_000 + dep23to69 * 330_000 + dep70live * 450_000 + dep70other * 380_000;
  }, [dep16to18, dep19to22, dep23to69, dep70live, dep70other]);

  const calcLifeInsCreditRes = (paid) => {
    if (paid <= 0) return 0;
    if (paid <= 12000) return paid;
    if (paid <= 32000) return Math.floor(paid * 0.5) + 6000;
    if (paid <= 56000) return Math.floor(paid * 0.25) + 14000;
    return 28000;
  };
  const resLifeInsCredit = Math.min(70_000,
    Math.floor(calcLifeInsCreditRes(lifeInsGeneralNum)) +
    Math.floor(calcLifeInsCreditRes(lifeInsMedicalNum)) +
    Math.floor(calcLifeInsCreditRes(lifeInsPensionNum))
  );

  const resEarthquakeCredit = Math.min(25_000, earthquakeInsNum);

  // 住民税用スマート控除合計（青色・年金は同額）
  const resSmartDeductions = resSpouseDeduction + blueReturnAmount + resDependentDeduction + nenkinAmount + resLifeInsCredit + resEarthquakeCredit;

  const manualDeductions = useMemo(() => deductions.reduce((s, d) => s + parseYen(d.value), 0), [deductions]);
  // 所得税用：ふるさと納税は（寄附金 - 2000円）が所得控除
  const furusatoIncomeDeduction = Math.max(0, furusatoAmount - 2000);
  const manualDeductionsExFurusato = manualDeductions - furusatoAmount;
  const totalDeductions = basicDeductionInfo.amount + manualDeductionsExFurusato + furusatoIncomeDeduction + smartDeductions;
  const taxableIncome = Math.max(0, Math.floor((effectiveIncome - totalDeductions) / 1000) * 1000);

  const incomeTax = useMemo(() => {
    if (taxableIncome <= 0 && effectiveIncome <= 0) return null;
    const br = TAX_BRACKETS.find((b) => taxableIncome >= b.min && taxableIncome <= b.max) || TAX_BRACKETS[0];
    const base = Math.max(0, taxableIncome * br.rate - br.deduction);
    const recon = Math.floor(base * 0.021);
    const total = Math.floor(base) + recon;
    const payment = total - withholdingNum;
    return { taxableIncome, rate: br.rate, deduction: br.deduction, base: Math.floor(base), recon, total, payment, isRefund: payment < 0 };
  }, [taxableIncome, effectiveIncome, withholdingNum]);

  // ── Resident Tax (住民税) ──
  const residentTax = useMemo(() => {
    if (effectiveIncome <= 0) return null;
    const resBasic = 430_000; // 住民税の基礎控除は43万円（据え置き）
    // 住民税の所得控除にはふるさと納税を含めない（税額控除で処理）
    const resTotalDeductions = resBasic + manualDeductionsExFurusato + resSmartDeductions;
    const resTaxable = Math.max(0, Math.floor((effectiveIncome - resTotalDeductions) / 1000) * 1000);
    const incomeRate = Math.floor(resTaxable * 0.10); // 所得割10%
    const adjustDeduction = resTaxable > 0 ? 2500 : 0; // 調整控除（概算）

    // ふるさと納税の税額控除
    let furusatoBasic = 0;
    let furusatoSpecial = 0;
    if (furusatoAmount > 2000) {
      const donationBase = furusatoAmount - 2000;
      // 基本控除：（寄附金 - 2000）× 10%
      furusatoBasic = Math.floor(donationBase * 0.10);
      // 特例控除：（寄附金 - 2000）×（100% - 10% - 所得税率 × 1.021）
      const itRate = incomeTax ? incomeTax.rate : 0.05;
      const specialRate = Math.max(0, 1 - 0.10 - itRate * 1.021);
      const specialRaw = Math.floor(donationBase * specialRate);
      // 特例控除の上限 = 住民税所得割の20%
      const specialCap = Math.floor(incomeRate * 0.20);
      furusatoSpecial = Math.min(specialRaw, specialCap);
    }
    const furusatoCredit = furusatoBasic + furusatoSpecial;

    const incomePortion = Math.max(0, incomeRate - adjustDeduction - furusatoCredit);
    const perCapita = 5000; // 均等割
    const forest = 1000; // 森林環境税
    const total = incomePortion + perCapita + forest;
    return { basic: resBasic, totalDeductions: resTotalDeductions, taxable: resTaxable, incomeRate,
      adjustDeduction, furusatoBasic, furusatoSpecial, furusatoCredit, incomePortion, perCapita, forest, total };
  }, [effectiveIncome, manualDeductionsExFurusato, resSmartDeductions, furusatoAmount, incomeTax]);

  // ── National Health Insurance (国保) ──
  const nhiResult = useMemo(() => {
    if (effectiveIncome <= 0) return null;
    const base = Math.max(0, effectiveIncome - 430_000); // 算定基礎額 = 所得 - 基礎控除43万円
    const r = nhiRates;

    const medIncome = Math.floor(base * r.medical_income_rate / 100);
    const medPerson = r.medical_per_person * nhiMembers;
    const medTotal = Math.min(r.medical_cap, medIncome + medPerson);

    const supIncome = Math.floor(base * r.support_income_rate / 100);
    const supPerson = r.support_per_person * nhiMembers;
    const supTotal = Math.min(r.support_cap, supIncome + supPerson);

    const careIncome = nhiCareMembers > 0 ? Math.floor(base * r.care_income_rate / 100) : 0;
    const carePerson = r.care_per_person * nhiCareMembers;
    const careTotal = nhiCareMembers > 0 ? Math.min(r.care_cap, careIncome + carePerson) : 0;

    const total = medTotal + supTotal + careTotal;
    return { base, medIncome, medPerson, medTotal, supIncome, supPerson, supTotal, careIncome, carePerson, careTotal, total };
  }, [effectiveIncome, nhiRates, nhiMembers, nhiCareMembers]);

  const barData = useMemo(() => {
    if (!incomeTax || incomeTax.taxableIncome <= 0) return [];
    return TAX_BRACKETS.map((b) => {
      if (incomeTax.taxableIncome < b.min) return null;
      const hi = Math.min(b.max, incomeTax.taxableIncome);
      return { ...b, amount: Math.floor(Math.max(0, hi - b.min) * b.rate) };
    }).filter(Boolean);
  }, [incomeTax]);
  const maxBar = useMemo(() => Math.max(...barData.map((d) => d.amount), 1), [barData]);

  const availableOptions = useMemo(() => {
    const ex = new Set(deductions.map((d) => d.label));
    return OTHER_OPTIONS.filter((o) => !ex.has(o));
  }, [deductions]);

  const hasResult = effectiveIncome > 0 && incomeTax;

  // ── 個人事業税 ──
  const businessTax = useMemo(() => {
    if (!hasBusiness || revenueNum <= 0) return 0;
    // 事業税では青色申告特別控除が適用されない → 事業所得に青色控除を加算して計算
    const baseForBizTax = revenueNum + blueReturnAmount;
    const bizTaxable = Math.max(0, baseForBizTax - 2_900_000); // 事業主控除290万円
    return Math.floor(bizTaxable * 0.05); // 税率5%
  }, [hasBusiness, revenueNum, blueReturnAmount]);

  const totalBurden = (incomeTax?.total || 0) + (residentTax?.total || 0) + (nhiResult?.total || 0) + businessTax;

  // ── ふるさと納税 控除上限額の目安 ──
  const furusatoLimit = useMemo(() => {
    if (!residentTax || !incomeTax || residentTax.incomeRate <= 0) return 0;
    // 住民税所得割（ふるさと納税控除前）を使う
    const resIncomeRate = residentTax.incomeRate;
    const itRate = incomeTax.rate;
    // 特例控除の上限 = 所得割の20%
    // 上限寄附額 = 所得割×20% ÷ (1 - 10% - 所得税率×1.021) + 2000
    const denominator = 1 - 0.10 - itRate * 1.021;
    if (denominator <= 0) return 0;
    const limit = Math.floor(resIncomeRate * 0.20 / denominator) + 2000;
    return limit;
  }, [residentTax, incomeTax]);

  const updateNhiRate = (key, val) => {
    const n = parseFloat(val);
    if (!isNaN(n)) setNhiRates((prev) => ({ ...prev, [key]: n }));
  };

  return (
    <div style={{ minHeight: "100vh", background: "linear-gradient(160deg, #0f1923 0%, #1a2a3a 40%, #0d2137 100%)",
      fontFamily: "'Noto Sans JP', 'Hiragino Kaku Gothic ProN', sans-serif", color: "#e0e8f0", padding: "28px 16px 40px", boxSizing: "border-box" }}>
      <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@300;400;600;700&family=DM+Mono:wght@400;500&display=swap" rel="stylesheet" />

      <div style={{ maxWidth: 600, margin: "0 auto" }}>
        {/* Header */}
        <div style={{ textAlign: "center", marginBottom: 28 }}>
          <div style={{ display: "inline-block", padding: "4px 14px", borderRadius: 20,
            background: "rgba(56,189,248,0.12)", border: "1px solid rgba(56,189,248,0.25)",
            fontSize: 12, fontWeight: 600, color: "#38bdf8", letterSpacing: 1.5, marginBottom: 10 }}>概算シミュレーター</div>
          <h1 style={{ fontSize: 27, fontWeight: 700, margin: 0,
            background: "linear-gradient(135deg, #e0f2fe, #7dd3fc, #38bdf8)",
            WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>税金かんたん計算</h1>
          <p style={{ color: "#64879e", fontSize: 13, marginTop: 6 }}>所得税・住民税・事業税・国保の概算額をまとめて計算</p>
        </div>

        {/* Year toggle */}
        <div style={{ display: "flex", gap: 8, marginBottom: 16, background: "rgba(0,0,0,0.2)", padding: 4, borderRadius: 10 }}>
          {[{ key: "r7r8", label: "令和7・8年分", sub: "特例加算あり" }, { key: "r9", label: "令和9年分以後", sub: "特例加算なし" }].map((o) => (
            <button key={o.key} onClick={() => setTaxYear(o.key)} style={{
              flex: 1, padding: "10px 8px", borderRadius: 8, border: "none",
              background: taxYear === o.key ? "rgba(56,189,248,0.15)" : "transparent",
              color: taxYear === o.key ? "#7dd3fc" : "#4a7a94", cursor: "pointer", fontSize: 13, fontWeight: 600, lineHeight: 1.4 }}>
              {o.label}<br /><span style={{ fontSize: 11, fontWeight: 400, opacity: 0.7 }}>{o.sub}</span>
            </button>
          ))}
        </div>

        {/* STEP 1 */}
        <Card>
          <StepHeader step="1" title="所得の入力" subtitle="該当する所得を入力してください（両方ある場合は両方入力）" />

          {/* 事業所得 */}
          <div style={{ marginBottom: 14 }}>
            <MoneyInput label="事業所得" sublabel="（売上 − 経費の利益）" value={revenue} onChange={setRevenue} placeholder="事業をしている場合に入力" icon={<Wallet size={14} />} />
            {hasBusiness && (
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
                {[300, 500, 700, 1000, 1500, 2000].map((v) => (
                  <button key={v} onClick={() => setRevenue(String(v * 10000))} style={{
                    padding: "5px 12px", fontSize: 12, fontWeight: 600, borderRadius: 7,
                    border: "1px solid rgba(56,189,248,0.2)",
                    background: revenueNum === v * 10000 ? "rgba(56,189,248,0.2)" : "rgba(255,255,255,0.03)",
                    color: revenueNum === v * 10000 ? "#7dd3fc" : "#5a8ea8", cursor: "pointer" }}>{v}万</button>
                ))}
              </div>
            )}
          </div>

          {/* 給与所得 */}
          <div style={{ marginBottom: 4 }}>
            <MoneyInput label="給与収入（年収）" sublabel="（額面の年収を入力）" value={salaryRevenue} onChange={setSalaryRevenue} placeholder="会社員・パートの場合に入力" icon={<Landmark size={14} />} />
            {hasSalary && (
              <>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
                  {[200, 300, 400, 500, 600, 800].map((v) => (
                    <button key={v} onClick={() => setSalaryRevenue(String(v * 10000))} style={{
                      padding: "5px 12px", fontSize: 12, fontWeight: 600, borderRadius: 7,
                      border: "1px solid rgba(56,189,248,0.2)",
                      background: salaryRevenueNum === v * 10000 ? "rgba(56,189,248,0.2)" : "rgba(255,255,255,0.03)",
                      color: salaryRevenueNum === v * 10000 ? "#7dd3fc" : "#5a8ea8", cursor: "pointer" }}>{v}万</button>
                  ))}
                </div>
                <div style={{ marginTop: 8, padding: "8px 12px", borderRadius: 8,
                  background: "rgba(56,189,248,0.06)", border: "1px solid rgba(56,189,248,0.1)" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 4 }}>
                    <span style={{ color: "#7da0b8" }}>給与所得控除</span>
                    <span style={{ fontFamily: "'DM Mono', monospace", color: "#fbbf24" }}>− {fmt(salaryDeduction)}</span>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14, fontWeight: 600 }}>
                    <span style={{ color: "#a0c4d8" }}>給与所得</span>
                    <span style={{ fontFamily: "'DM Mono', monospace", color: "#38bdf8" }}>{fmt(salaryIncome)}</span>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* 合計所得サマリー */}
          {hasBusiness && hasSalary && (
            <div style={{ marginTop: 10, padding: "10px 14px", borderRadius: 10,
              background: "linear-gradient(135deg, rgba(56,189,248,0.08), rgba(56,189,248,0.04))",
              border: "1px solid rgba(56,189,248,0.15)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontSize: 14, fontWeight: 600, color: "#a0c4d8" }}>合計所得金額</span>
                <span style={{ fontFamily: "'DM Mono', monospace", fontSize: 18, fontWeight: 600, color: "#38bdf8" }}>{fmt(effectiveIncome)}</span>
              </div>
              <div style={{ fontSize: 11, color: "#4a7a94", marginTop: 4 }}>
                事業所得 {fmt(revenueNum)} ＋ 給与所得 {fmt(salaryIncome)}
              </div>
            </div>
          )}
        </Card>

        {/* STEP 2 */}
        <Card>
          <StepHeader step="2" title="所得控除" subtitle="基礎控除は所得に応じて自動計算されます" />
          <DeductionRow item={{ label: "基礎控除" }} onAmountChange={() => {}} autoValue={basicDeductionInfo.amount} />
          {effectiveIncome > 0 && (
            <div style={{ marginBottom: 12, marginTop: -4, marginLeft: 0, paddingLeft: 8, padding: "4px 10px",
              borderRadius: 6, background: "rgba(52,211,153,0.08)", border: "1px solid rgba(52,211,153,0.15)",
              fontSize: 12, color: "#34d399", display: "inline-block" }}>
              {basicDeductionInfo.label}
              {taxYear === "r7r8" && basicDeductionInfo.amount > 580_000 && (
                <span style={{ color: "#5a8ea8", marginLeft: 6 }}>（特例加算 +{((basicDeductionInfo.amount - 580_000) / 10_000).toFixed(0)}万円）</span>
              )}
            </div>
          )}

          {/* 配偶者控除 */}
          <div style={{ marginBottom: 10 }}>
            <div style={{ fontSize: 14, color: "#7da0b8", marginBottom: 6 }}>配偶者控除</div>
            <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
              {[
                { key: "none", label: "なし" },
                { key: "general", label: "一般（38万円）" },
                { key: "elderly", label: "老人（48万円）" },
              ].map((opt) => (
                <button key={opt.key} onClick={() => setSpouseDeduction(opt.key)} style={{
                  flex: 1, minWidth: 80, padding: "7px 4px", fontSize: 12, fontWeight: 600, borderRadius: 7,
                  border: `1px solid ${spouseDeduction === opt.key ? "rgba(56,189,248,0.4)" : "rgba(56,189,248,0.15)"}`,
                  background: spouseDeduction === opt.key ? "rgba(56,189,248,0.15)" : "rgba(0,0,0,0.2)",
                  color: spouseDeduction === opt.key ? "#7dd3fc" : "#5a8ea8",
                  cursor: "pointer", transition: "all 0.15s" }}>{opt.label}</button>
              ))}
            </div>
          </div>
          {spouseDeductionAmount > 0 && (
            <DeductionRow item={{ label: "配偶者控除" }} onAmountChange={() => {}} autoValue={spouseDeductionAmount} />
          )}

          {/* 青色申告特別控除 */}
          <div style={{ marginBottom: 10 }}>
            <div style={{ fontSize: 14, color: "#7da0b8", marginBottom: 6 }}>申告区分</div>
            <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
              {[
                { key: "none", label: "白色 / なし" },
                { key: "e65", label: "青色（電子）65万" },
                { key: "paper55", label: "青色（紙）55万" },
                { key: "simple10", label: "青色（簡易）10万" },
              ].map((opt) => (
                <button key={opt.key} onClick={() => setBlueReturn(opt.key)} style={{
                  flex: "1 1 auto", minWidth: 70, padding: "7px 6px", fontSize: 12, fontWeight: 600, borderRadius: 7,
                  border: `1px solid ${blueReturn === opt.key ? "rgba(56,189,248,0.4)" : "rgba(56,189,248,0.15)"}`,
                  background: blueReturn === opt.key ? "rgba(56,189,248,0.15)" : "rgba(0,0,0,0.2)",
                  color: blueReturn === opt.key ? "#7dd3fc" : "#5a8ea8",
                  cursor: "pointer", transition: "all 0.15s" }}>{opt.label}</button>
              ))}
            </div>
          </div>
          {blueReturnAmount > 0 && (
            <DeductionRow item={{ label: "青色申告特別控除" }} onAmountChange={() => {}} autoValue={blueReturnAmount} />
          )}

          {/* 扶養控除 */}
          <div style={{ marginBottom: 10 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
              <span style={{ flex: "0 0 auto", minWidth: 80, fontSize: 14, color: "#7da0b8" }}>扶養控除</span>
              <span style={{ fontSize: 11, color: "#4a7a94" }}>16歳未満は対象外（児童手当）</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6, marginLeft: 0, paddingLeft: 8 }}>
              {[
                { label: "16〜18歳（38万）", val: dep16to18, set: setDep16to18 },
                { label: "19〜22歳（63万）", val: dep19to22, set: setDep19to22 },
                { label: "23〜69歳（38万）", val: dep23to69, set: setDep23to69 },
                { label: "70歳以上 同居（58万）", val: dep70live, set: setDep70live },
                { label: "70歳以上 別居（48万）", val: dep70other, set: setDep70other },
              ].map((d) => (
                <div key={d.label} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{ fontSize: 12, color: "#5a8ea8", minWidth: 110, flex: "0 0 auto" }}>{d.label}</span>
                  <div style={{ display: "flex", alignItems: "center" }}>
                    <button onClick={() => d.set(Math.max(0, d.val - 1))} style={{
                      width: 28, height: 26, borderRadius: "6px 0 0 6px", border: "1px solid rgba(56,189,248,0.2)",
                      background: "rgba(0,0,0,0.3)", color: "#38bdf8", fontSize: 15, cursor: "pointer" }}>−</button>
                    <div style={{ width: 32, height: 26, display: "flex", alignItems: "center", justifyContent: "center",
                      background: "rgba(0,0,0,0.2)", borderTop: "1px solid rgba(56,189,248,0.2)",
                      borderBottom: "1px solid rgba(56,189,248,0.2)", fontFamily: "'DM Mono', monospace",
                      fontSize: 15, fontWeight: 600, color: "#e0f2fe" }}>{d.val}</div>
                    <button onClick={() => d.set(Math.min(10, d.val + 1))} style={{
                      width: 28, height: 26, borderRadius: "0 6px 6px 0", border: "1px solid rgba(56,189,248,0.2)",
                      background: "rgba(0,0,0,0.3)", color: "#38bdf8", fontSize: 15, cursor: "pointer" }}>＋</button>
                    <span style={{ fontSize: 12, color: "#4a7a94", marginLeft: 4 }}>人</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
          {dependentDeduction > 0 && (
            <DeductionRow item={{ label: `扶養控除（${dependentCount}人）` }} onAmountChange={() => {}} autoValue={dependentDeduction} />
          )}

          {/* 国民年金 */}
          <div style={{ marginBottom: 8 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
              <span style={{ flex: "0 0 auto", minWidth: 80, fontSize: 14, color: "#7da0b8" }}>国民年金</span>
              <span style={{ fontSize: 11, color: "#4a7a94" }}>自分＋保険料を払っている家族分（20歳以上が対象）</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, paddingLeft: 8, flexWrap: "wrap" }}>
              <div style={{ display: "flex", alignItems: "center" }}>
                <button onClick={() => setNenkinMembers(Math.max(0, nenkinMembers - 1))} style={{
                  width: 28, height: 26, borderRadius: "6px 0 0 6px", border: "1px solid rgba(56,189,248,0.2)",
                  background: "rgba(0,0,0,0.3)", color: "#38bdf8", fontSize: 15, cursor: "pointer" }}>−</button>
                <div style={{ width: 32, height: 26, display: "flex", alignItems: "center", justifyContent: "center",
                  background: "rgba(0,0,0,0.2)", borderTop: "1px solid rgba(56,189,248,0.2)",
                  borderBottom: "1px solid rgba(56,189,248,0.2)", fontFamily: "'DM Mono', monospace",
                  fontSize: 15, fontWeight: 600, color: "#e0f2fe" }}>{nenkinMembers}</div>
                <button onClick={() => setNenkinMembers(Math.min(5, nenkinMembers + 1))} style={{
                  width: 28, height: 26, borderRadius: "0 6px 6px 0", border: "1px solid rgba(56,189,248,0.2)",
                  background: "rgba(0,0,0,0.3)", color: "#38bdf8", fontSize: 15, cursor: "pointer" }}>＋</button>
                <span style={{ fontSize: 12, color: "#4a7a94", marginLeft: 4 }}>人分</span>
              </div>
              <span style={{ fontSize: 11, color: "#4a7a94" }}>（R7年度: 月17,510円 × 12ヶ月）</span>
            </div>
          </div>
          {nenkinAmount > 0 && (
            <DeductionRow item={{ label: `国民年金（${nenkinMembers}人分）` }} onAmountChange={() => {}} autoValue={nenkinAmount} />
          )}

          {/* 生命保険料控除 */}
          <div style={{ marginBottom: 8 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
              <span style={{ flex: "0 0 auto", minWidth: 80, fontSize: 14, color: "#7da0b8" }}>生命保険料控除</span>
              <span style={{ fontSize: 11, color: "#4a7a94" }}>年間の支払保険料を入力（各上限4万円、合計上限12万円）</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6, marginLeft: 0, paddingLeft: 8 }}>
              {[
                { label: "一般生命保険", val: lifeInsGeneral, set: setLifeInsGeneral, credit: calcLifeInsCredit(lifeInsGeneralNum) },
                { label: "介護医療保険", val: lifeInsMedical, set: setLifeInsMedical, credit: calcLifeInsCredit(lifeInsMedicalNum) },
                { label: "個人年金保険", val: lifeInsPension, set: setLifeInsPension, credit: calcLifeInsCredit(lifeInsPensionNum) },
              ].map((d) => (
                <div key={d.label} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{ fontSize: 12, color: "#5a8ea8", minWidth: 90 }}>{d.label}</span>
                  <div style={{ flex: 1, position: "relative" }}>
                    <input type="text" inputMode="numeric" placeholder="0" value={d.val}
                      onChange={(e) => d.set(e.target.value)}
                      style={{ width: "100%", boxSizing: "border-box", padding: "6px 36px 6px 10px", fontSize: 14,
                        fontFamily: "'DM Mono', monospace", background: "rgba(0,0,0,0.25)",
                        border: "1px solid rgba(56,189,248,0.15)", borderRadius: 6, color: "#e0f2fe", outline: "none" }}
                      onFocus={(e) => (e.target.style.borderColor = "rgba(56,189,248,0.4)")}
                      onBlur={(e) => (e.target.style.borderColor = "rgba(56,189,248,0.15)")} />
                    <span style={{ position: "absolute", right: 10, top: "50%", transform: "translateY(-50%)", color: "#4a7a94", fontSize: 11 }}>円</span>
                  </div>
                  {parseYen(d.val) > 0 && (
                    <span style={{ fontSize: 11, color: "#34d399", whiteSpace: "nowrap" }}>→ {fmt(Math.floor(d.credit))}</span>
                  )}
                </div>
              ))}
            </div>
          </div>
          {lifeInsCredit > 0 && (
            <DeductionRow item={{ label: "生命保険料控除" }} onAmountChange={() => {}} autoValue={lifeInsCredit} />
          )}

          {/* 地震保険料控除 */}
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
            <span style={{ flex: "0 0 auto", minWidth: 80, fontSize: 14, color: "#7da0b8" }}>地震保険料控除</span>
            <div style={{ flex: 1, position: "relative" }}>
              <input type="text" inputMode="numeric" placeholder="0" value={earthquakeIns}
                onChange={(e) => setEarthquakeIns(e.target.value)}
                style={{ width: "100%", boxSizing: "border-box", padding: "8px 40px 8px 12px", fontSize: 15,
                  fontFamily: "'DM Mono', monospace", background: "rgba(0,0,0,0.25)",
                  border: "1px solid rgba(56,189,248,0.15)", borderRadius: 8, color: "#e0f2fe", outline: "none" }}
                onFocus={(e) => (e.target.style.borderColor = "rgba(56,189,248,0.4)")}
                onBlur={(e) => (e.target.style.borderColor = "rgba(56,189,248,0.15)")} />
              <span style={{ position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)", color: "#4a7a94", fontSize: 13 }}>円</span>
            </div>
            <span style={{ fontSize: 11, color: "#4a7a94", whiteSpace: "nowrap" }}>上限5万円</span>
          </div>
          {earthquakeCredit > 0 && (
            <DeductionRow item={{ label: "地震保険料控除" }} onAmountChange={() => {}} autoValue={earthquakeCredit} />
          )}

          {/* Manual deductions */}
          {deductions.map((item, i) => (
            <div key={item.key}>
              <DeductionRow item={item} onAmountChange={(v) => updateDeduction(i, v)} onRemove={() => removeDeduction(i)} />
              {item.key === "furusato" && furusatoLimit > 0 && (
                <div style={{ marginTop: -4, marginBottom: 8, marginLeft: 0, paddingLeft: 8, fontSize: 12, color: "#9a6a3a",
                  display: "flex", alignItems: "center", gap: 4 }}>
                  <Target size={11} style={{ flexShrink: 0 }} />
                  <span>自己負担2,000円の目安上限: <span style={{ fontFamily: "'DM Mono', monospace", fontWeight: 600, color: "#fb923c" }}>{fmt(furusatoLimit)}</span></span>
                </div>
              )}
            </div>
          ))}
          <div style={{ position: "relative", marginTop: 8 }}>
            <button onClick={() => setShowAddMenu(!showAddMenu)} style={{
              width: "100%", padding: "8px 0", fontSize: 14, fontWeight: 600, borderRadius: 8,
              border: "1px dashed rgba(56,189,248,0.25)", background: "rgba(56,189,248,0.04)",
              color: "#38bdf8", cursor: "pointer" }}>＋ 控除項目を追加</button>
            {showAddMenu && (
              <div style={{ position: "absolute", top: "100%", left: 0, right: 0, zIndex: 10, marginTop: 4,
                padding: 8, borderRadius: 10, background: "#1a2e40", border: "1px solid rgba(56,189,248,0.2)",
                boxShadow: "0 8px 32px rgba(0,0,0,0.4)", display: "flex", flexWrap: "wrap", gap: 6 }}>
                {availableOptions.map((opt) => (
                  <button key={opt} onClick={() => addDeduction(opt)} style={{
                    padding: "5px 10px", fontSize: 13, borderRadius: 6, border: "1px solid rgba(56,189,248,0.2)",
                    background: "rgba(56,189,248,0.08)", color: "#7dd3fc", cursor: "pointer" }}>{opt}</button>
                ))}
                <button onClick={() => { const n = prompt("控除名を入力"); if (n) addDeduction(n); }} style={{
                  padding: "5px 10px", fontSize: 13, borderRadius: 6, border: "1px dashed rgba(255,255,255,0.15)",
                  background: "rgba(255,255,255,0.03)", color: "#5a8ea8", cursor: "pointer" }}>カスタム…</button>
              </div>
            )}
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center",
            marginTop: 14, padding: "10px 12px", borderRadius: 8,
            background: "rgba(56,189,248,0.06)", borderTop: "1px solid rgba(56,189,248,0.12)" }}>
            <span style={{ fontSize: 14, fontWeight: 600, color: "#7da0b8" }}>控除合計（所得税用）</span>
            <div style={{ textAlign: "right" }}>
              <span style={{ fontFamily: "'DM Mono', monospace", fontSize: 18, fontWeight: 600, color: "#38bdf8" }}>{fmt(totalDeductions)}</span>
              <div style={{ fontSize: 11, color: "#4a7a94", marginTop: 1 }}>住民税用: {fmt(430000 + manualDeductionsExFurusato + resSmartDeductions)}（基礎控除43万円）</div>
              {furusatoAmount > 0 && (
                <div style={{ fontSize: 11, color: "#a78bfa", marginTop: 1 }}>ふるさと納税 {fmt(furusatoAmount)} → 寄附金控除 {fmt(furusatoIncomeDeduction)} + 住民税税額控除</div>
              )}
            </div>
          </div>
        </Card>

        {/* STEP 3 */}
        <Card>
          <StepHeader step="3" title="源泉徴収税額" subtitle="報酬から天引き済みの所得税（任意）" />
          <MoneyInput label="源泉徴収済み税額" sublabel="（ない場合は空欄でOK）" value={withholding} onChange={setWithholding} placeholder="0" icon={<Landmark size={14} />} />
        </Card>

        {/* STEP 4: NHI config */}
        <Card>
          <StepHeader step="4" title="国保の世帯情報" subtitle="国保に加入している場合のみ" />
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <NumberStepper label="加入者数（自分含む）" value={nhiMembers} onChange={setNhiMembers} min={1} max={10} />
            <NumberStepper label="うち40〜64歳の人数" value={nhiCareMembers} onChange={(v) => setNhiCareMembers(Math.min(v, nhiMembers))} min={0} max={nhiMembers} />
          </div>
          <div style={{ marginTop: 12 }}>
            <button onClick={() => setShowNhiRates(!showNhiRates)} style={{
              fontSize: 13, color: "#5a8ea8", background: "none", border: "none", cursor: "pointer", padding: "4px 0" }}>
              {showNhiRates ? "▾" : "▸"} 国保料率を調整（自治体ごとに異なります）
            </button>
            {showNhiRates && (
              <div style={{ marginTop: 8, padding: 12, borderRadius: 10, background: "rgba(0,0,0,0.15)", border: "1px solid rgba(255,255,255,0.06)" }}>
                {[
                  { group: "医療分", keys: ["medical_income_rate", "medical_per_person", "medical_cap"], labels: ["所得割率(%)", "均等割(円/人)", "上限額(円)"] },
                  { group: "支援分", keys: ["support_income_rate", "support_per_person", "support_cap"], labels: ["所得割率(%)", "均等割(円/人)", "上限額(円)"] },
                  { group: "介護分", keys: ["care_income_rate", "care_per_person", "care_cap"], labels: ["所得割率(%)", "均等割(円/人)", "上限額(円)"] },
                ].map(({ group, keys, labels }) => (
                  <div key={group} style={{ marginBottom: 10 }}>
                    <div style={{ fontSize: 13, fontWeight: 600, color: "#7da0b8", marginBottom: 6 }}>{group}</div>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      {keys.map((k, i) => (
                        <div key={k} style={{ flex: 1, minWidth: 100 }}>
                          <div style={{ fontSize: 11, color: "#4a7a94", marginBottom: 3 }}>{labels[i]}</div>
                          <input type="text" value={nhiRates[k]} onChange={(e) => updateNhiRate(k, e.target.value)}
                            style={{ width: "100%", boxSizing: "border-box", padding: "6px 8px", fontSize: 14,
                              fontFamily: "'DM Mono', monospace", background: "rgba(0,0,0,0.3)",
                              border: "1px solid rgba(56,189,248,0.15)", borderRadius: 6, color: "#e0f2fe", outline: "none" }} />
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
                <button onClick={() => setNhiRates(DEFAULT_NHI_RATES)} style={{
                  fontSize: 12, color: "#5a8ea8", background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)",
                  borderRadius: 6, padding: "4px 10px", cursor: "pointer", marginTop: 4 }}>デフォルトに戻す</button>
              </div>
            )}
          </div>
        </Card>

        {/* ═══ RESULTS ═══ */}
        {hasResult && (
          <>
            {/* Taxable income breakdown */}
            <Card style={{ background: "rgba(56,189,248,0.04)", border: "1px solid rgba(56,189,248,0.15)" }}>
              <div style={{ fontSize: 15, fontWeight: 700, color: "#a0c4d8", marginBottom: 14, display: "flex", alignItems: "center", gap: 6 }}><Calculator size={16} /> 課税所得額の計算</div>
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {hasBusiness && (
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ fontSize: 14, color: "#7da0b8" }}>事業所得</span>
                    <span style={{ fontFamily: "'DM Mono', monospace", fontSize: 15, color: "#e0f2fe" }}>{fmt(revenueNum)}</span>
                  </div>
                )}
                {hasSalary && (
                  <>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span style={{ fontSize: 14, color: "#7da0b8" }}>給与収入</span>
                      <span style={{ fontFamily: "'DM Mono', monospace", fontSize: 15, color: "#8a9ab0" }}>{fmt(salaryRevenueNum)}</span>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span style={{ fontSize: 14, color: "#7da0b8" }}>給与所得控除</span>
                      <span style={{ fontFamily: "'DM Mono', monospace", fontSize: 15, color: "#8a9ab0" }}>− {fmt(salaryDeduction)}</span>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span style={{ fontSize: 14, color: "#7da0b8" }}>給与所得</span>
                      <span style={{ fontFamily: "'DM Mono', monospace", fontSize: 15, color: "#e0f2fe" }}>{fmt(salaryIncome)}</span>
                    </div>
                  </>
                )}
                {hasBusiness && hasSalary && (
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "4px 0", borderTop: "1px dashed rgba(56,189,248,0.15)" }}>
                    <span style={{ fontSize: 14, color: "#a0c4d8", fontWeight: 600 }}>合計所得金額</span>
                    <span style={{ fontFamily: "'DM Mono', monospace", fontSize: 16, fontWeight: 600, color: "#e0f2fe" }}>{fmt(effectiveIncome)}</span>
                  </div>
                )}
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: 14, color: "#7da0b8" }}>基礎控除</span>
                  <span style={{ fontFamily: "'DM Mono', monospace", fontSize: 15, color: "#fbbf24" }}>− {fmt(basicDeductionInfo.amount)}</span>
                </div>
                {manualDeductionsExFurusato > 0 && (
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ fontSize: 14, color: "#7da0b8" }}>その他控除</span>
                    <span style={{ fontFamily: "'DM Mono', monospace", fontSize: 15, color: "#fbbf24" }}>− {fmt(manualDeductionsExFurusato)}</span>
                  </div>
                )}
                {spouseDeductionAmount > 0 && (
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ fontSize: 14, color: "#7da0b8" }}>配偶者控除</span>
                    <span style={{ fontFamily: "'DM Mono', monospace", fontSize: 15, color: "#fbbf24" }}>− {fmt(spouseDeductionAmount)}</span>
                  </div>
                )}
                {blueReturnAmount > 0 && (
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ fontSize: 14, color: "#7da0b8" }}>青色申告特別控除</span>
                    <span style={{ fontFamily: "'DM Mono', monospace", fontSize: 15, color: "#fbbf24" }}>− {fmt(blueReturnAmount)}</span>
                  </div>
                )}
                {dependentDeduction > 0 && (
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ fontSize: 14, color: "#7da0b8" }}>扶養控除（{dependentCount}人）</span>
                    <span style={{ fontFamily: "'DM Mono', monospace", fontSize: 15, color: "#fbbf24" }}>− {fmt(dependentDeduction)}</span>
                  </div>
                )}
                {nenkinAmount > 0 && (
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ fontSize: 14, color: "#7da0b8" }}>国民年金</span>
                    <span style={{ fontFamily: "'DM Mono', monospace", fontSize: 15, color: "#fbbf24" }}>− {fmt(nenkinAmount)}</span>
                  </div>
                )}
                {lifeInsCredit > 0 && (
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ fontSize: 14, color: "#7da0b8" }}>生命保険料控除</span>
                    <span style={{ fontFamily: "'DM Mono', monospace", fontSize: 15, color: "#fbbf24" }}>− {fmt(lifeInsCredit)}</span>
                  </div>
                )}
                {earthquakeCredit > 0 && (
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ fontSize: 14, color: "#7da0b8" }}>地震保険料控除</span>
                    <span style={{ fontFamily: "'DM Mono', monospace", fontSize: 15, color: "#fbbf24" }}>− {fmt(earthquakeCredit)}</span>
                  </div>
                )}
                {furusatoIncomeDeduction > 0 && (
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ fontSize: 14, color: "#7da0b8" }}>寄附金控除 <span style={{ fontSize: 11, color: "#4a7a94" }}>（ふるさと納税）</span></span>
                    <span style={{ fontFamily: "'DM Mono', monospace", fontSize: 15, color: "#fbbf24" }}>− {fmt(furusatoIncomeDeduction)}</span>
                  </div>
                )}
                <div style={{ borderTop: "1px solid rgba(56,189,248,0.2)", margin: "6px 0" }} />
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center",
                  padding: "10px 14px", borderRadius: 10,
                  background: "linear-gradient(135deg, rgba(56,189,248,0.1), rgba(56,189,248,0.05))",
                  border: "1px solid rgba(56,189,248,0.2)" }}>
                  <span style={{ fontSize: 16, fontWeight: 700, color: "#c0d8e8" }}>課税所得額</span>
                  <span style={{ fontFamily: "'DM Mono', monospace", fontSize: 24, fontWeight: 600, color: "#38bdf8" }}>{fmt(taxableIncome)}</span>
                </div>
                <div style={{ fontSize: 12, color: "#4a7a94", textAlign: "right", marginTop: 2 }}>
                  （千円未満切捨て）
                </div>
              </div>
            </Card>

            {/* Summary banner */}
            <div style={{ background: "linear-gradient(135deg, rgba(56,189,248,0.12), rgba(139,92,246,0.08))",
              border: "1px solid rgba(56,189,248,0.2)", borderRadius: 16, padding: "20px 20px 16px", marginBottom: 16, textAlign: "center" }}>
              <div style={{ fontSize: 13, color: "#7da0b8", fontWeight: 600, marginBottom: 8 }}>
                年間の税金・社会保険料の合計（概算）
              </div>
              <div style={{ fontSize: 38, fontFamily: "'DM Mono', monospace", fontWeight: 500, color: "#38bdf8", letterSpacing: -1 }}>
                {fmt(totalBurden)}
              </div>
              {effectiveIncome > 0 && (
                <div style={{ fontSize: 13, color: "#5a8ea8", marginTop: 8 }}>
                  所得に対する負担率 <span style={{ fontFamily: "'DM Mono', monospace", color: "#7dd3fc", fontWeight: 600 }}>{pct(totalBurden / effectiveIncome)}</span>
                </div>
              )}

              {/* Tax breakdown */}
              <div style={{ display: "flex", gap: 6, marginTop: 16, flexWrap: "wrap" }}>
                {[
                  { label: "所得税", amount: incomeTax.total, color: "#38bdf8" },
                  { label: "住民税", amount: residentTax?.total || 0, color: "#a78bfa" },
                  ...(businessTax > 0 ? [{ label: "事業税", amount: businessTax, color: "#fb923c" }] : []),
                  { label: "国保", amount: nhiResult?.total || 0, color: "#34d399" },
                ].map((p) => (
                  <div key={p.label} style={{ flex: 1, padding: "10px 8px", borderRadius: 10,
                    background: "rgba(0,0,0,0.2)", border: "1px solid rgba(255,255,255,0.06)" }}>
                    <div style={{ fontSize: 12, color: "#5a8ea8", marginBottom: 4 }}>{p.label}</div>
                    <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 15, fontWeight: 600, color: p.color }}>
                      {fmt(p.amount)}
                    </div>
                  </div>
                ))}
              </div>

              {/* Net income estimate */}
              {effectiveIncome > 0 && (
                <div style={{ marginTop: 12, padding: "8px 12px", borderRadius: 8,
                  background: "rgba(250,204,21,0.06)", border: "1px solid rgba(250,204,21,0.1)" }}>
                  <span style={{ fontSize: 13, color: "#8a7a4a" }}>手取り概算 </span>
                  <span style={{ fontFamily: "'DM Mono', monospace", fontSize: 18, fontWeight: 600, color: "#fbbf24" }}>
                    {fmt(effectiveIncome - totalBurden)}
                  </span>
                  <span style={{ fontSize: 12, color: "#6a6a4a", marginLeft: 6 }}>（所得 − 税・国保）</span>
                </div>
              )}

              {/* Furusato limit */}
              {furusatoLimit > 0 && (
                <div style={{ marginTop: 8, padding: "8px 12px", borderRadius: 8,
                  background: "rgba(251,146,60,0.06)", border: "1px solid rgba(251,146,60,0.15)" }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}>
                    <Target size={13} style={{ color: "#fb923c" }} />
                    <span style={{ fontSize: 13, color: "#9a6a3a" }}>ふるさと納税の目安上限額 </span>
                    <span style={{ fontFamily: "'DM Mono', monospace", fontSize: 18, fontWeight: 600, color: "#fb923c" }}>
                      {fmt(furusatoLimit)}
                    </span>
                  </div>
                  <div style={{ fontSize: 11, color: "#7a5a3a", textAlign: "center", marginTop: 3 }}>
                    この金額以内なら自己負担2,000円で寄附可能（目安）
                  </div>
                </div>
              )}
            </div>

            {/* Tabs */}
            <div style={{ display: "flex", gap: 4, marginBottom: 16, background: "rgba(0,0,0,0.2)", padding: 3, borderRadius: 10 }}>
              {[
                { key: "income", label: "所得税", icon: <FileText size={13} /> },
                { key: "resident", label: "住民税", icon: <Home size={13} /> },
                ...(businessTax > 0 ? [{ key: "biztax", label: "事業税", icon: <Briefcase size={13} /> }] : []),
                { key: "nhi", label: "国保", icon: <HeartPulse size={13} /> },
              ].map((t) => (
                <button key={t.key} onClick={() => setActiveTab(t.key)} style={{
                  flex: 1, padding: "8px 4px", borderRadius: 8, border: "none",
                  background: activeTab === t.key ? "rgba(56,189,248,0.15)" : "transparent",
                  color: activeTab === t.key ? "#7dd3fc" : "#4a7a94", cursor: "pointer",
                  fontSize: 13, fontWeight: 600, display: "flex", alignItems: "center", justifyContent: "center", gap: 4 }}>{t.icon} {t.label}</button>
              ))}
            </div>

            {/* ── Income Tax Tab ── */}
            {activeTab === "income" && incomeTax && (
              <>
                {/* Result card */}
                <div style={{ background: incomeTax.isRefund
                    ? "linear-gradient(135deg, rgba(52,211,153,0.12), rgba(16,185,129,0.06))"
                    : "linear-gradient(135deg, rgba(56,189,248,0.12), rgba(14,165,233,0.06))",
                  border: `1px solid ${incomeTax.isRefund ? "rgba(52,211,153,0.25)" : "rgba(56,189,248,0.2)"}`,
                  borderRadius: 16, padding: 20, marginBottom: 16, textAlign: "center" }}>
                  {withholdingNum > 0 ? (
                    <>
                      <div style={{ fontSize: 14, color: "#7da0b8", fontWeight: 600, marginBottom: 4 }}>
                        {incomeTax.isRefund ? <><CheckCircle size={14} style={{ display: "inline", verticalAlign: "middle", marginRight: 4 }} />還付金額</> : "追加納付額"}
                      </div>
                      <div style={{ fontSize: 36, fontFamily: "'DM Mono', monospace", fontWeight: 500,
                        color: incomeTax.isRefund ? "#34d399" : "#38bdf8" }}>{fmtSign(incomeTax.payment)}</div>
                      <div style={{ fontSize: 13, color: "#5a8ea8", marginTop: 6 }}>
                        所得税 {fmt(incomeTax.total)} − 源泉 {fmt(withholdingNum)}
                      </div>
                    </>
                  ) : (
                    <>
                      <div style={{ fontSize: 14, color: "#7da0b8", fontWeight: 600, marginBottom: 4 }}>所得税額（復興税込）</div>
                      <div style={{ fontSize: 36, fontFamily: "'DM Mono', monospace", fontWeight: 500, color: "#38bdf8" }}>{fmt(incomeTax.total)}</div>
                    </>
                  )}
                </div>

                <Card>
                  <div style={{ fontSize: 15, fontWeight: 600, marginBottom: 12, color: "#a0c4d8" }}>計算の内訳</div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    <ResultRow label="課税所得" value={fmt(incomeTax.taxableIncome)} />
                    <ResultRow label="税率" value={`${(incomeTax.rate * 100).toFixed(0)}%`} />
                    <ResultRow label="速算控除額" value={`− ${fmt(incomeTax.deduction)}`} />
                    <ResultRow label="所得税額" value={fmt(incomeTax.base)} highlight />
                    <ResultRow label="復興特別所得税" value={`+ ${fmt(incomeTax.recon)}`} sub="2.1%" />
                    {withholdingNum > 0 && <ResultRow label="源泉徴収済み" value={`− ${fmt(withholdingNum)}`} />}
                  </div>
                </Card>

                {barData.length > 0 && (
                  <Card>
                    <div style={{ fontSize: 15, fontWeight: 600, marginBottom: 12, color: "#a0c4d8" }}>累進課税の内訳</div>
                    {barData.map((d, i) => (
                      <div key={i} style={{ marginBottom: 8 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 3 }}>
                          <span style={{ color: "#7da0b8" }}>{(d.rate * 100).toFixed(0)}% <span style={{ color: "#4a6a7e" }}>({fmt(d.min)}〜)</span></span>
                          <span style={{ fontFamily: "'DM Mono', monospace", color: "#a0c4d8" }}>{fmt(d.amount)}</span>
                        </div>
                        <div style={{ height: 8, borderRadius: 4, background: "rgba(255,255,255,0.05)", overflow: "hidden" }}>
                          <div style={{ height: "100%", borderRadius: 4, width: `${Math.max((d.amount / maxBar) * 100, 2)}%`,
                            background: `linear-gradient(90deg, hsl(${200 - i * 12}, 80%, ${55 - i * 4}%), hsl(${195 - i * 12}, 85%, ${45 - i * 4}%))`,
                            transition: "width 0.5s ease" }} />
                        </div>
                      </div>
                    ))}
                  </Card>
                )}
              </>
            )}

            {/* ── Resident Tax Tab ── */}
            {activeTab === "resident" && residentTax && (
              <>
                <div style={{ background: "linear-gradient(135deg, rgba(139,92,246,0.12), rgba(109,72,216,0.06))",
                  border: "1px solid rgba(139,92,246,0.25)", borderRadius: 16, padding: 20, marginBottom: 16, textAlign: "center" }}>
                  <div style={{ fontSize: 14, color: "#7da0b8", fontWeight: 600, marginBottom: 4 }}>住民税額（年額概算）</div>
                  <div style={{ fontSize: 36, fontFamily: "'DM Mono', monospace", fontWeight: 500, color: "#a78bfa" }}>{fmt(residentTax.total)}</div>
                  <div style={{ fontSize: 13, color: "#5a8ea8", marginTop: 6 }}>月額約 {fmt(Math.ceil(residentTax.total / 12))}</div>
                </div>

                <Card>
                  <div style={{ fontSize: 15, fontWeight: 600, marginBottom: 12, color: "#a0c4d8" }}>計算の内訳</div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    <ResultRow label={hasBusiness && hasSalary ? "合計所得金額" : hasSalary ? "給与所得" : "事業所得"} value={fmt(effectiveIncome)} />
                    <ResultRow label="基礎控除" value={`− ${fmt(430_000)}`} sub="住民税は43万円" />
                    {manualDeductionsExFurusato > 0 && <ResultRow label="その他控除" value={`− ${fmt(manualDeductionsExFurusato)}`} />}
                    {resSpouseDeduction > 0 && <ResultRow label="配偶者控除" value={`− ${fmt(resSpouseDeduction)}`} sub="住民税" />}
                    {blueReturnAmount > 0 && <ResultRow label="青色申告特別控除" value={`− ${fmt(blueReturnAmount)}`} />}
                    {resDependentDeduction > 0 && <ResultRow label={`扶養控除（${dependentCount}人）`} value={`− ${fmt(resDependentDeduction)}`} sub="住民税" />}
                    {nenkinAmount > 0 && <ResultRow label="国民年金" value={`− ${fmt(nenkinAmount)}`} />}
                    {resLifeInsCredit > 0 && <ResultRow label="生命保険料控除" value={`− ${fmt(resLifeInsCredit)}`} sub="住民税" />}
                    {resEarthquakeCredit > 0 && <ResultRow label="地震保険料控除" value={`− ${fmt(resEarthquakeCredit)}`} sub="住民税" />}
                    <ResultRow label="課税所得" value={fmt(residentTax.taxable)} highlight />
                    <ResultRow label="所得割" value={fmt(residentTax.incomeRate)} sub="10%" />
                    <ResultRow label="調整控除" value={`− ${fmt(residentTax.adjustDeduction)}`} sub="概算" />
                    {residentTax.furusatoCredit > 0 && (
                      <>
                        <div style={{ borderTop: "1px dashed rgba(139,92,246,0.2)", margin: "4px 0" }} />
                        <ResultRow label="ふるさと納税 基本控除" value={`− ${fmt(residentTax.furusatoBasic)}`} sub={`(${fmt(furusatoAmount)}−2千)×10%`} />
                        <ResultRow label="ふるさと納税 特例控除" value={`− ${fmt(residentTax.furusatoSpecial)}`} sub="上限:所得割の20%" />
                      </>
                    )}
                    <ResultRow label="均等割" value={`+ ${fmt(residentTax.perCapita)}`} sub="市区町村+都道府県" />
                    <ResultRow label="森林環境税" value={`+ ${fmt(residentTax.forest)}`} />
                  </div>
                </Card>

                {residentTax.furusatoCredit > 0 && (
                  <div style={{ padding: "12px 16px", borderRadius: 10, background: "rgba(250,204,21,0.06)",
                    border: "1px solid rgba(250,204,21,0.12)", fontSize: 13, color: "#8a7a4a", lineHeight: 1.7, marginBottom: 12 }}>
                    <Target size={13} style={{ display: "inline", verticalAlign: "middle", marginRight: 4 }} />ふるさと納税 {fmt(furusatoAmount)} の控除内訳：所得税の寄附金控除で約 {fmt(Math.floor(furusatoIncomeDeduction * (incomeTax?.rate || 0.05) * 1.021))}、
                    住民税の税額控除で {fmt(residentTax.furusatoCredit)}、合計約 {fmt(Math.floor(furusatoIncomeDeduction * (incomeTax?.rate || 0.05) * 1.021) + residentTax.furusatoCredit)} の軽減
                    （自己負担 ¥2,000）
                  </div>
                )}

                {furusatoLimit > 0 && (
                  <div style={{ padding: "14px 16px", borderRadius: 10, background: "rgba(251,146,60,0.06)",
                    border: "1px solid rgba(251,146,60,0.15)", marginBottom: 12 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 6 }}>
                      <Target size={14} style={{ color: "#fb923c" }} />
                      <span style={{ fontSize: 14, fontWeight: 600, color: "#9a6a3a" }}>ふるさと納税の目安上限額</span>
                    </div>
                    <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 24, fontWeight: 600, color: "#fb923c", marginBottom: 6 }}>
                      {fmt(furusatoLimit)}
                    </div>
                    <div style={{ fontSize: 12, color: "#7a5a3a", lineHeight: 1.6 }}>
                      この金額以内であれば自己負担2,000円で寄附可能です（目安）。
                      住民税の所得割 {fmt(residentTax.incomeRate)} × 20% ÷ (100% − 10% − 所得税率{(incomeTax.rate * 100).toFixed(0)}% × 1.021) + 2,000円 で算出しています。
                    </div>
                  </div>
                )}

                <div style={{ padding: "12px 16px", borderRadius: 10, background: "rgba(139,92,246,0.06)",
                  border: "1px solid rgba(139,92,246,0.12)", fontSize: 13, color: "#7a6a9a", lineHeight: 1.7 }}>
                  <Lightbulb size={13} style={{ display: "inline", verticalAlign: "middle", marginRight: 4 }} />住民税の基礎控除は所得税と異なり43万円（据え置き）です。税率は一律10%（市民税6%＋県民税4%）で、別途均等割がかかります。ふるさと納税は住民税では「税額控除」として差し引かれます。
                </div>
              </>
            )}

            {/* ── Business Tax Tab ── */}
            {activeTab === "biztax" && businessTax > 0 && (
              <>
                <div style={{ background: "linear-gradient(135deg, rgba(251,146,60,0.12), rgba(234,88,12,0.06))",
                  border: "1px solid rgba(251,146,60,0.25)", borderRadius: 16, padding: 20, marginBottom: 16, textAlign: "center" }}>
                  <div style={{ fontSize: 14, color: "#7da0b8", fontWeight: 600, marginBottom: 4 }}>個人事業税（年額概算）</div>
                  <div style={{ fontSize: 36, fontFamily: "'DM Mono', monospace", fontWeight: 500, color: "#fb923c" }}>{fmt(businessTax)}</div>
                  <div style={{ fontSize: 13, color: "#5a8ea8", marginTop: 6 }}>8月・11月の年2回で納付</div>
                </div>

                <Card>
                  <div style={{ fontSize: 15, fontWeight: 600, marginBottom: 12, color: "#a0c4d8" }}>計算の内訳</div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    <ResultRow label="事業所得" value={fmt(revenueNum)} />
                    {blueReturnAmount > 0 && <ResultRow label="青色申告特別控除を加算" value={`+ ${fmt(blueReturnAmount)}`} sub="事業税では適用外" />}
                    <ResultRow label="事業主控除" value={`− ${fmt(2_900_000)}`} sub="290万円" />
                    <ResultRow label="課税標準額" value={fmt(Math.max(0, revenueNum + blueReturnAmount - 2_900_000))} highlight />
                    <ResultRow label="税率" value="5%" />
                  </div>
                </Card>

                <div style={{ padding: "12px 16px", borderRadius: 10, background: "rgba(251,146,60,0.06)",
                  border: "1px solid rgba(251,146,60,0.12)", fontSize: 13, color: "#8a6a3a", lineHeight: 1.7 }}>
                  <Lightbulb size={13} style={{ display: "inline", verticalAlign: "middle", marginRight: 4 }} />
                  個人事業税は所得が290万円を超える場合にかかります。青色申告特別控除は事業税の計算では差し引けないため、所得に加算してから計算します。なお事業税は翌年の経費（租税公課）として計上できます。税率は業種により3〜5%ですが、ほとんどの業種は5%です。
                </div>
              </>
            )}

            {/* ── NHI Tab ── */}
            {activeTab === "nhi" && nhiResult && (
              <>
                <div style={{ background: "linear-gradient(135deg, rgba(52,211,153,0.12), rgba(16,185,129,0.06))",
                  border: "1px solid rgba(52,211,153,0.25)", borderRadius: 16, padding: 20, marginBottom: 16, textAlign: "center" }}>
                  <div style={{ fontSize: 14, color: "#7da0b8", fontWeight: 600, marginBottom: 4 }}>国民健康保険料（年額概算）</div>
                  <div style={{ fontSize: 36, fontFamily: "'DM Mono', monospace", fontWeight: 500, color: "#34d399" }}>{fmt(nhiResult.total)}</div>
                  <div style={{ fontSize: 13, color: "#5a8ea8", marginTop: 6 }}>月額約 {fmt(Math.ceil(nhiResult.total / 12))}</div>
                </div>

                <Card>
                  <div style={{ fontSize: 15, fontWeight: 600, marginBottom: 12, color: "#a0c4d8" }}>算定基礎額</div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 16 }}>
                    <ResultRow label={hasBusiness && hasSalary ? "合計所得金額" : hasSalary ? "給与所得" : "事業所得"} value={fmt(effectiveIncome)} />
                    <ResultRow label="基礎控除" value={`− ${fmt(430_000)}`} sub="43万円" />
                    <ResultRow label="算定基礎額" value={fmt(nhiResult.base)} highlight />
                  </div>

                  {/* Three components */}
                  {[
                    { title: "医療分", income: nhiResult.medIncome, person: nhiResult.medPerson, total: nhiResult.medTotal, cap: nhiRates.medical_cap, rate: nhiRates.medical_income_rate, perPerson: nhiRates.medical_per_person, color: "#34d399" },
                    { title: "後期高齢者支援分", income: nhiResult.supIncome, person: nhiResult.supPerson, total: nhiResult.supTotal, cap: nhiRates.support_cap, rate: nhiRates.support_income_rate, perPerson: nhiRates.support_per_person, color: "#38bdf8" },
                    ...(nhiCareMembers > 0 ? [{ title: "介護分（40〜64歳）", income: nhiResult.careIncome, person: nhiResult.carePerson, total: nhiResult.careTotal, cap: nhiRates.care_cap, rate: nhiRates.care_income_rate, perPerson: nhiRates.care_per_person, color: "#a78bfa" }] : []),
                  ].map((c) => (
                    <div key={c.title} style={{ marginBottom: 14, padding: "10px 12px", borderRadius: 10, background: "rgba(0,0,0,0.15)" }}>
                      <div style={{ fontSize: 14, fontWeight: 600, color: c.color, marginBottom: 8 }}>{c.title}</div>
                      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                        <ResultRow label="所得割" value={fmt(c.income)} sub={`${c.rate}%`} />
                        <ResultRow label="均等割" value={fmt(c.person)} sub={`${c.perPerson.toLocaleString()}円×${c.title.includes("介護") ? nhiCareMembers : nhiMembers}人`} />
                        {(c.income + c.person) > c.cap && (
                          <ResultRow label="上限適用" value={fmt(c.cap)} sub={`上限${fmt(c.cap)}`} />
                        )}
                        <ResultRow label="小計" value={fmt(c.total)} highlight />
                      </div>
                    </div>
                  ))}
                </Card>

                <div style={{ padding: "12px 16px", borderRadius: 10, background: "rgba(52,211,153,0.06)",
                  border: "1px solid rgba(52,211,153,0.12)", fontSize: 13, color: "#4a8a6a", lineHeight: 1.7 }}>
                  <Lightbulb size={13} style={{ display: "inline", verticalAlign: "middle", marginRight: 4 }} />国保の料率は自治体ごとに大きく異なります。上記はデフォルトの参考値です。お住まいの自治体の料率は「国保料率を調整」から変更できます。また、世帯の所得が一定以下の場合の軽減措置（7割・5割・2割軽減）は反映していません。
                </div>
              </>
            )}

            {/* Disclaimer */}
            <div style={{ marginTop: 16, padding: "14px 16px", borderRadius: 10,
              background: "rgba(250,204,21,0.06)", border: "1px solid rgba(250,204,21,0.12)",
              fontSize: 13, color: "#8a7a4a", lineHeight: 1.7 }}>
              <AlertTriangle size={13} style={{ display: "inline", verticalAlign: "middle", marginRight: 4 }} />すべての金額は概算です。住宅ローン控除等の税額控除、国保の軽減措置・減免は含まれていません。個人事業税の税率は業種により異なる場合があります（デフォルト5%）。正確な金額は税務署・税理士・各自治体にご確認ください。
            </div>
          </>
        )}

        {/* Reference tables */}
        <details style={{ marginTop: 20 }}>
          <summary style={{ cursor: "pointer", fontSize: 14, color: "#5a8ea8", fontWeight: 600, padding: "8px 0" }}>
            <ClipboardList size={13} style={{ display: "inline", verticalAlign: "middle", marginRight: 4 }} /> 基礎控除額の一覧（{taxYear === "r7r8" ? "令和7・8年" : "令和9年以後"}）
          </summary>
          <div style={{ marginTop: 8, background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 12, overflow: "hidden" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead>
                <tr style={{ background: "rgba(56,189,248,0.08)" }}>
                  {["合計所得金額", "所得税", "住民税"].map((h) => (
                    <th key={h} style={{ padding: "10px 12px", textAlign: "left", color: "#7da0b8", fontWeight: 600, borderBottom: "1px solid rgba(255,255,255,0.06)" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(taxYear === "r7r8" ? BASIC_DEDUCTION_R7R8 : BASIC_DEDUCTION_R9).map((t, i) => {
                  const isActive = effectiveIncome > 0 && effectiveIncome >= t.min && effectiveIncome <= t.max;
                  return (
                    <tr key={i} style={{ background: isActive ? "rgba(56,189,248,0.1)" : "transparent" }}>
                      <td style={{ padding: "8px 12px", color: isActive ? "#38bdf8" : "#7da0b8", borderBottom: "1px solid rgba(255,255,255,0.04)", fontSize: 13 }}>{t.label}</td>
                      <td style={{ padding: "8px 12px", fontFamily: "'DM Mono', monospace", fontWeight: isActive ? 700 : 400, color: isActive ? "#38bdf8" : "#a0c4d8", borderBottom: "1px solid rgba(255,255,255,0.04)" }}>{fmt(t.amount)}</td>
                      <td style={{ padding: "8px 12px", fontFamily: "'DM Mono', monospace", color: isActive ? "#a78bfa" : "#7da0b8", borderBottom: "1px solid rgba(255,255,255,0.04)", fontSize: 12 }}>
                        {t.max <= 24_000_000 ? "¥430,000" : t.max <= 24_500_000 ? "¥290,000" : t.max <= 25_000_000 ? "¥150,000" : "¥0"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </details>

        <details style={{ marginTop: 12 }}>
          <summary style={{ cursor: "pointer", fontSize: 14, color: "#5a8ea8", fontWeight: 600, padding: "8px 0" }}><BarChart3 size={13} style={{ display: "inline", verticalAlign: "middle", marginRight: 4 }} /> 所得税の速算表</summary>
          <div style={{ marginTop: 8, background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 12, overflow: "hidden" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead>
                <tr style={{ background: "rgba(56,189,248,0.08)" }}>
                  {["課税所得金額", "税率", "控除額"].map((h) => (
                    <th key={h} style={{ padding: "10px 12px", textAlign: "left", color: "#7da0b8", fontWeight: 600, borderBottom: "1px solid rgba(255,255,255,0.06)" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {TAX_BRACKETS.map((b, i) => {
                  const isActive = incomeTax && taxableIncome >= b.min && taxableIncome <= b.max;
                  return (
                    <tr key={i} style={{ background: isActive ? "rgba(56,189,248,0.1)" : "transparent" }}>
                      <td style={{ padding: "8px 12px", color: isActive ? "#38bdf8" : "#7da0b8", fontFamily: "'DM Mono', monospace", borderBottom: "1px solid rgba(255,255,255,0.04)", fontSize: 12 }}>
                        {b.max === Infinity ? `${(b.min / 10000).toLocaleString()}万〜` : `${(b.min / 10000).toLocaleString()}万〜${(b.max / 10000).toLocaleString()}万`}
                      </td>
                      <td style={{ padding: "8px 12px", fontWeight: isActive ? 700 : 400, color: isActive ? "#38bdf8" : "#a0c4d8", borderBottom: "1px solid rgba(255,255,255,0.04)" }}>{(b.rate * 100).toFixed(0)}%</td>
                      <td style={{ padding: "8px 12px", fontFamily: "'DM Mono', monospace", color: isActive ? "#38bdf8" : "#7da0b8", borderBottom: "1px solid rgba(255,255,255,0.04)", fontSize: 12 }}>{fmt(b.deduction)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </details>
      </div>
    </div>
  );
}
