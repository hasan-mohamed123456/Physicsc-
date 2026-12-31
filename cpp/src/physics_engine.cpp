#include "physics_engine.hpp"

#include <algorithm>
#include <cmath>
#include <iomanip>
#include <limits>
#include <sstream>

namespace physics_lab {

namespace {
constexpr double kPi = 3.14159265358979323846;
constexpr double kSqrt2 = 1.41421356237309504880;

std::string trimTrailingZeros(std::string s) {
  if (s.find('.') == std::string::npos) return s;
  while (!s.empty() && s.back() == '0') {
    s.pop_back();
  }
  if (!s.empty() && s.back() == '.') {
    s.pop_back();
  }
  return s;
}

double roundTo(double val, int decimals) {
  double p = std::pow(10.0, decimals);
  return std::round(val * p) / p;
}
} // namespace

std::string fmtNumber(double val, int maxDecimals) {
  if (!std::isfinite(val)) return "غير معرّف";
  if (val == 0.0) return "0";
  double absVal = std::abs(val);
  if (absVal >= 1e5 || absVal < 1e-3) {
    int exp = static_cast<int>(std::floor(std::log10(absVal)));
    double mantissa = val / std::pow(10.0, exp);
    std::ostringstream oss;
    oss << std::fixed << std::setprecision(2) << mantissa;
    std::string m = trimTrailingZeros(oss.str());
    return m + " × 10^" + std::to_string(exp);
  }
  std::ostringstream oss;
  oss << std::fixed << std::setprecision(maxDecimals) << val;
  return trimTrailingZeros(oss.str());
}

std::string chargeUnitToString(ChargeUnit unit) {
  switch (unit) {
    case ChargeUnit::mC: return "mC";
    case ChargeUnit::uC: return "uC";
    case ChargeUnit::nC: return "nC";
    case ChargeUnit::pC: return "pC";
    default: return "C";
  }
}

std::string lengthUnitToString(LengthUnit unit) {
  switch (unit) {
    case LengthUnit::cm: return "cm";
    case LengthUnit::mm: return "mm";
    default: return "m";
  }
}

std::string timeUnitToString(TimeUnit unit) {
  switch (unit) {
    case TimeUnit::min: return "min";
    case TimeUnit::h: return "h";
    default: return "s";
  }
}

UnitMultiplier unitMultiplierCharge(ChargeUnit unit) {
  switch (unit) {
    case ChargeUnit::mC: return {1e-3, "× 10⁻³"};
    case ChargeUnit::uC: return {1e-6, "× 10⁻⁶"};
    case ChargeUnit::nC: return {1e-9, "× 10⁻⁹"};
    case ChargeUnit::pC: return {1e-12, "× 10⁻¹²"};
    default: return {1.0, "بدون تحويل"};
  }
}

UnitMultiplier unitMultiplierLength(LengthUnit unit) {
  switch (unit) {
    case LengthUnit::cm: return {1e-2, "× 10⁻²"};
    case LengthUnit::mm: return {1e-3, "× 10⁻³"};
    default: return {1.0, "بدون تحويل"};
  }
}

PhysicsSolution solveElectronCount(double q, ChargeUnit unit) {
  UnitMultiplier m = unitMultiplierCharge(unit);
  double qC = std::abs(q) * m.factor;
  double n = qC / PhysicsConstants::ELECTRON_CHARGE;
  std::string unitStr = chargeUnitToString(unit);

  PhysicsSolution sol;
  sol.lawName = "قانون عدد الإلكترونات (تكمية الشحنة)";
  sol.lawFormula = "n = q / e";
  sol.givens = {"q = " + fmtNumber(q) + " " + unitStr, "e = 1.6 × 10⁻¹⁹ C"};
  if (unit == ChargeUnit::C) {
    sol.conversions = {"الشحنة بوحدة الكولوم جاهزة للحل."};
  } else {
    sol.conversions = {"q = " + fmtNumber(q) + " " + m.label + " = " + fmtNumber(qC) + " C"};
  }
  sol.steps = {
      {"كتابة القانون", "n = q_body / q_electron", "عدد الإلكترونات يساوي مقدار شحنة الجسم مقسوماً على شحنة الإلكترون."},
      {"التعويض والحساب", "n = " + fmtNumber(qC) + " / (1.6 × 10⁻¹⁹)", "الناتج = " + fmtNumber(n) + " إلكترون."}
  };
  sol.resultValue = fmtNumber(n);
  sol.resultUnit = "إلكترون (electron)";
  sol.note = "أي جسم مشحون شحنته تساوي مضاعفات صحيحة لمقدار شحنة الإلكترون.";
  return sol;
}

PhysicsSolution solveCoulomb(double q1, ChargeUnit q1Unit, double q2, ChargeUnit q2Unit, double r, LengthUnit rUnit) {
  UnitMultiplier m1 = unitMultiplierCharge(q1Unit);
  UnitMultiplier m2 = unitMultiplierCharge(q2Unit);
  UnitMultiplier mr = unitMultiplierLength(rUnit);

  double q1C = q1 * m1.factor;
  double q2C = q2 * m2.factor;
  double rM = std::max(1e-6, std::abs(r) * mr.factor);
  double F = (PhysicsConstants::COULOMB_K * std::abs(q1C) * std::abs(q2C)) / (rM * rM);
  bool isRepel = (q1 * q2) > 0.0;
  std::string forceType = (q1 == 0.0 || q2 == 0.0)
                              ? "معدومة"
                              : (isRepel ? "تنافر (الشحنتان متشابهتان)" : "تجاذب (الشحنتان مختلفتان)");

  std::vector<std::string> conversions;
  if (q1Unit != ChargeUnit::C) {
    conversions.push_back("q₁ = " + fmtNumber(q1) + " " + m1.label + " = " + fmtNumber(q1C) + " C");
  }
  if (q2Unit != ChargeUnit::C) {
    conversions.push_back("q₂ = " + fmtNumber(q2) + " " + m2.label + " = " + fmtNumber(q2C) + " C");
  }
  if (rUnit != LengthUnit::m) {
    conversions.push_back("r = " + fmtNumber(r) + " " + mr.label + " = " + fmtNumber(rM) + " m");
  }
  if (conversions.empty()) {
    conversions.push_back("جميع الوحدات بالنظام الدولي (C, m) ولا تحتاج تحويلاً.");
  }

  PhysicsSolution sol;
  sol.lawName = "قانون كولوم للقوة الكهربائية";
  sol.lawFormula = "F = k · (q₁ · q₂) / r²";
  sol.givens = {
      "q₁ = " + fmtNumber(q1) + " " + chargeUnitToString(q1Unit),
      "q₂ = " + fmtNumber(q2) + " " + chargeUnitToString(q2Unit),
      "r = " + fmtNumber(r) + " " + lengthUnitToString(rUnit),
      "k = 9 × 10⁹ N·m²/C²"
  };
  sol.conversions = conversions;
  sol.steps = {
      {"كتابة القانون", "F = k × (|q₁| × |q₂|) / r²", "تُحسب مقدار القوة بين شحنتين نقطيتين ساكنتين."},
      {"تربيع البعد", "r² = (" + fmtNumber(rM) + ")² = " + fmtNumber(rM * rM) + " m²", "يجب أن يكون البعد بوحدة المتر قبل التربيع."},
      {"التعويض النهائي", "F = (9 × 10⁹) × (" + fmtNumber(std::abs(q1C)) + " × " + fmtNumber(std::abs(q2C)) + ") / " + fmtNumber(rM * rM), "نوع القوة: " + forceType}
  };
  sol.resultValue = fmtNumber(F);
  sol.resultUnit = "N (نيوتن)";
  sol.note = "نوع القوة الكهربائية المتبادلة: " + forceType;
  return sol;
}

PhysicsSolution solveElectricField(double F, double q, ChargeUnit qUnit) {
  UnitMultiplier m = unitMultiplierCharge(qUnit);
  double qC = std::abs(q) * m.factor;
  double E = (qC == 0.0) ? std::numeric_limits<double>::quiet_NaN() : (F / qC);

  PhysicsSolution sol;
  sol.lawName = "مقدار المجال الكهربائي";
  sol.lawFormula = "E = F / q";
  sol.givens = {"F = " + fmtNumber(F) + " N", "q = " + fmtNumber(q) + " " + chargeUnitToString(qUnit)};
  if (qUnit == ChargeUnit::C) {
    sol.conversions = {"الوحدات جاهزة للحل (N, C)."};
  } else {
    sol.conversions = {"q = " + fmtNumber(q) + " " + m.label + " = " + fmtNumber(qC) + " C"};
  }
  sol.steps = {
      {"كتابة القانون", "E = F / q", "المجال الكهربائي يساوي القوة المؤثرة في وحدة الشحنة الاختبارية."},
      {"التعويض", "E = " + fmtNumber(F) + " / " + fmtNumber(qC), "القسمة المباشرة بعد توحيد وحدة الشحنة إلى الكولوم."}
  };
  sol.resultValue = fmtNumber(E);
  sol.resultUnit = "N/C";
  return sol;
}

PhysicsSolution solveCurrent(double q, ChargeUnit qUnit, double t, TimeUnit tUnit) {
  UnitMultiplier m = unitMultiplierCharge(qUnit);
  double qC = q * m.factor;
  double tS = (tUnit == TimeUnit::min) ? t * 60.0 : (tUnit == TimeUnit::h ? t * 3600.0 : t);
  double I = (tS == 0.0) ? std::numeric_limits<double>::quiet_NaN() : (qC / tS);

  std::vector<std::string> conversions;
  if (qUnit != ChargeUnit::C) {
    conversions.push_back("q = " + fmtNumber(q) + " " + m.label + " = " + fmtNumber(qC) + " C");
  }
  if (tUnit != TimeUnit::s) {
    conversions.push_back("t = " + fmtNumber(t) + " " + (tUnit == TimeUnit::min ? "× 60" : "× 3600") + " = " + fmtNumber(tS) + " s");
  }
  if (conversions.empty()) {
    conversions.push_back("الوحدات جاهزة (C, s).");
  }

  PhysicsSolution sol;
  sol.lawName = "قانون شدة التيار الكهربائي";
  sol.lawFormula = "I = q / t";
  sol.givens = {"q = " + fmtNumber(q) + " " + chargeUnitToString(qUnit), "t = " + fmtNumber(t) + " " + timeUnitToString(tUnit)};
  sol.conversions = conversions;
  sol.steps = {
      {"كتابة القانون", "I = q / t", "الأمبير يساوي تدفق كولوم واحد من الشحنات في ثانية واحدة."},
      {"التعويض", "I = " + fmtNumber(qC) + " / " + fmtNumber(tS), "الناتج = " + fmtNumber(I) + " أمبير (و يعادل " + fmtNumber(I * 1000.0) + " mA)."}
  };
  sol.resultValue = fmtNumber(I);
  sol.resultUnit = "A (أمبير)";
  return sol;
}

PhysicsSolution solveOhmsLaw(OhmSolveMode mode, double v, double i, double r) {
  PhysicsSolution sol;
  if (mode == OhmSolveMode::R) {
    double res = (i == 0.0) ? std::numeric_limits<double>::quiet_NaN() : (v / i);
    sol.lawName = "قانون أوم (حساب المقاومة)";
    sol.lawFormula = "R = V / I";
    sol.givens = {"V = " + fmtNumber(v) + " V", "I = " + fmtNumber(i) + " A"};
    sol.conversions = {"الوحدات الأساسية (فولت، أمبير) جاهزة للحل."};
    sol.steps = {
        {"كتابة الصيغة الرياضية لقانون أوم", "R = V / I", "المقاومة تساوي حاصل قسمة فرق الجهد على التيار."},
        {"التعويض", "R = " + fmtNumber(v) + " / " + fmtNumber(i), "المقاومة المكافئة = " + fmtNumber(res) + " أوم."}
    };
    sol.resultValue = fmtNumber(res);
    sol.resultUnit = "Ω (أوم)";
    return sol;
  }
  if (mode == OhmSolveMode::I) {
    double res = (r == 0.0) ? std::numeric_limits<double>::quiet_NaN() : (v / r);
    sol.lawName = "قانون أوم (حساب التيار)";
    sol.lawFormula = "I = V / R";
    sol.givens = {"V = " + fmtNumber(v) + " V", "R = " + fmtNumber(r) + " Ω"};
    sol.conversions = {"الوحدات الأساسية (فولت، أوم) جاهزة للحل."};
    sol.steps = {
        {"اشتقاق التيار من قانون أوم", "I = V / R", "التيار يتناسب طردياً مع الجهد وعكسياً مع المقاومة."},
        {"التعويض", "I = " + fmtNumber(v) + " / " + fmtNumber(r), "التيار المنساب = " + fmtNumber(res) + " أمبير."}
    };
    sol.resultValue = fmtNumber(res);
    sol.resultUnit = "A (أمبير)";
    return sol;
  }
  double res = i * r;
  sol.lawName = "قانون أوم (حساب فرق الجهد)";
  sol.lawFormula = "V = I × R";
  sol.givens = {"I = " + fmtNumber(i) + " A", "R = " + fmtNumber(r) + " Ω"};
  sol.conversions = {"الوحدات الأساسية (أمبير، أوم) جاهزة للحل."};
  sol.steps = {
      {"اشتقاق فرق الجهد من قانون أوم", "V = I × R", "فرق الجهد يساوي حاصل ضرب التيار في المقاومة."},
      {"التعويض", "V = " + fmtNumber(i) + " × " + fmtNumber(r), "فرق الجهد = " + fmtNumber(res) + " فولت."}
  };
  sol.resultValue = fmtNumber(res);
  sol.resultUnit = "V (فولت)";
  return sol;
}

PhysicsSolution solveResistors(ConnectionType connection, const std::vector<double>& rValues, double vTotal) {
  std::vector<double> valid;
  for (double val : rValues) {
    if (val > 0.0) valid.push_back(val);
  }
  if (valid.empty()) {
    PhysicsSolution emptySol;
    emptySol.lawName = (connection == ConnectionType::Series) ? "ربط التوالي" : "ربط التوازي";
    emptySol.resultValue = "0";
    emptySol.resultUnit = "Ω";
    return emptySol;
  }

  PhysicsSolution sol;
  for (std::size_t idx = 0; idx < valid.size(); ++idx) {
    sol.givens.push_back("R" + std::to_string(idx + 1) + " = " + fmtNumber(valid[idx]) + " Ω");
  }
  sol.givens.push_back("V_total = " + fmtNumber(vTotal) + " V");
  sol.conversions = {"جميع المقاومات بوحدة الأوم (Ω) والجهد بالفولت (V)."};

  if (connection == ConnectionType::Series) {
    double req = 0.0;
    std::string sumExpr;
    for (std::size_t idx = 0; idx < valid.size(); ++idx) {
      req += valid[idx];
      if (idx > 0) sumExpr += " + ";
      sumExpr += fmtNumber(valid[idx]);
    }
    double iTotal = vTotal / req;
    std::string vDrops;
    for (std::size_t idx = 0; idx < valid.size(); ++idx) {
      if (idx > 0) vDrops += " | ";
      vDrops += "V" + std::to_string(idx + 1) + " = I × R" + std::to_string(idx + 1) +
                " = " + fmtNumber(iTotal) + " × " + fmtNumber(valid[idx]) +
                " = " + fmtNumber(iTotal * valid[idx]) + " V";
    }
    sol.lawName = "ربط المقاومات على التوالي";
    sol.lawFormula = "Req = R₁ + R₂ + ... | I_total = I₁ = I₂ | V_total = V₁ + V₂";
    sol.steps = {
        {"المقاومة المكافئة", "Req = " + sumExpr + " = " + fmtNumber(req) + " Ω", "تزداد المقاومة المكافئة في ربط التوالي."},
        {"التيار الكلي (متساوٍ في جميع الأجزاء)", "I_total = V / Req = " + fmtNumber(vTotal) + " / " + fmtNumber(req) + " = " + fmtNumber(iTotal) + " A", "مسار واحد لانسياب التيار."},
        {"فرق الجهد عبر كل مقاومة", "", vDrops}
    };
    sol.resultValue = fmtNumber(req);
    sol.resultUnit = "Ω  (I = " + fmtNumber(iTotal) + " A)";
    return sol;
  }

  double invSum = 0.0;
  std::string invExpr;
  for (std::size_t idx = 0; idx < valid.size(); ++idx) {
    invSum += 1.0 / valid[idx];
    if (idx > 0) invExpr += " + ";
    invExpr += "1/" + fmtNumber(valid[idx]);
  }
  double req = 1.0 / invSum;
  double iTotal = vTotal / req;
  std::string iBranches;
  for (std::size_t idx = 0; idx < valid.size(); ++idx) {
    if (idx > 0) iBranches += " | ";
    iBranches += "I" + std::to_string(idx + 1) + " = V / R" + std::to_string(idx + 1) +
                 " = " + fmtNumber(vTotal) + " / " + fmtNumber(valid[idx]) +
                 " = " + fmtNumber(vTotal / valid[idx]) + " A";
  }

  sol.lawName = "ربط المقاومات على التوازي";
  sol.lawFormula = "1/Req = 1/R₁ + 1/R₂ + ... | V_total = V₁ = V₂ | I_total = I₁ + I₂";
  sol.steps = {
      {"مقلوب المقاومة المكافئة", "1/Req = " + invExpr + " = " + fmtNumber(invSum), "إذن Req = " + fmtNumber(req) + " Ω (أصغر من أصغر مقاومة)."},
      {"التيار في كل فرع (الجهد متساوٍ)", "", iBranches},
      {"التيار الكلي", "I_total = V / Req = " + fmtNumber(vTotal) + " / " + fmtNumber(req) + " = " + fmtNumber(iTotal) + " A", "يساوي مجموع تيارات الفروع."}
  };
  sol.resultValue = fmtNumber(req);
  sol.resultUnit = "Ω  (I_total = " + fmtNumber(iTotal) + " A)";
  return sol;
}

PhysicsSolution solveEmf(double w, double q) {
  double emf = (q == 0.0) ? std::numeric_limits<double>::quiet_NaN() : (w / q);
  PhysicsSolution sol;
  sol.lawName = "القوة الدافعة الكهربائية للبطارية (emf)";
  sol.lawFormula = "emf = W / q";
  sol.givens = {"W = " + fmtNumber(w) + " J (الشغل أو الطاقة المكتسبة)", "q = " + fmtNumber(q) + " C (كمية الشحنة)"};
  sol.conversions = {"الوحدات الأساسية (J, C) تعطي الفولت (V = J/C)."};
  sol.steps = {
      {"كتابة القانون", "emf = W / q", "مقدار الطاقة التي تزودها البطارية لوحدة الشحنة."},
      {"التعويض", "emf = " + fmtNumber(w) + " / " + fmtNumber(q), "وحدة الفولت تكافئ جول/كولوم (J/C)."}
  };
  sol.resultValue = fmtNumber(emf);
  sol.resultUnit = "V (فولت)";
  return sol;
}

PhysicsSolution solvePower(double v, double i, double hours, double unitPriceDinar) {
  double pW = v * i;
  double pKw = pW / 1000.0;
  double eKwh = pKw * hours;
  double eJ = pW * hours * 3600.0;
  double cost = eKwh * unitPriceDinar;
  double r = (i > 0.0) ? (v / i) : 0.0;

  PhysicsSolution sol;
  sol.lawName = "القدرة الكهربائية وكلفة الطاقة المستهلكة";
  sol.lawFormula = "P = I · V  |  E = P(kW) · t(h)  |  Cost = E × Unit Price";
  sol.givens = {
      "V = " + fmtNumber(v) + " V",
      "I = " + fmtNumber(i) + " A",
      "t = " + fmtNumber(hours) + " h",
      "سعر الوحدة = " + fmtNumber(unitPriceDinar) + " دينار/kWh"
  };
  sol.conversions = {"تحويل القدرة إلى كيلوواط: P = " + fmtNumber(pW) + " / 1000 = " + fmtNumber(pKw) + " kW"};
  sol.steps = {
      {"حساب القدرة", "P = I × V = " + fmtNumber(i) + " × " + fmtNumber(v) + " = " + fmtNumber(pW) + " W", "المقاومة الضمنية R = " + fmtNumber(r) + " Ω."},
      {"الطاقة بالكيلوواط-ساعة", "E = " + fmtNumber(pKw) + " × " + fmtNumber(hours) + " = " + fmtNumber(eKwh) + " kW·h", "وتعادل بالجول: " + fmtNumber(eJ) + " J."},
      {"الكلفة الإجمالية", "Cost = " + fmtNumber(eKwh) + " × " + fmtNumber(unitPriceDinar) + " = " + fmtNumber(cost) + " دينار", "حسب قانون كلفة الطاقة في الفصل الخامس (ص 123)."}
  };
  sol.resultValue = fmtNumber(pW) + " W  |  " + fmtNumber(cost) + " دينار";
  sol.resultUnit = "(" + fmtNumber(eKwh) + " kW·h)";
  return sol;
}

PhysicsSolution solveTransformer(double n1, double n2, double v1, double i1, double efficiencyPct) {
  double ratio = (n1 > 0.0) ? (n2 / n1) : 0.0;
  double v2 = v1 * ratio;
  double p1 = v1 * i1;
  double eta = std::min(100.0, std::max(0.0, efficiencyPct)) / 100.0;
  double p2 = p1 * eta;
  double pLost = p1 - p2;
  double i2 = (v2 > 0.0) ? (p2 / v2) : 0.0;
  std::string kind = (n2 > n1) ? "رافعة للفولطية وخافضة للتيار (N₂/N₁ > 1)"
                   : (n2 < n1) ? "خافضة للفولطية ورافعة للتيار (N₂/N₁ < 1)"
                               : "محولة عزل متكافئة (N₂ = N₁)";
  std::string shortKind = (n2 > n1) ? "رافعة للفولطية وخافضة للتيار"
                        : (n2 < n1) ? "خافضة للفولطية ورافعة للتيار"
                                    : "محولة عزل متكافئة";

  PhysicsSolution sol;
  sol.lawName = "معادلات المحولة الكهربائية وكفاءتها";
  sol.lawFormula = "V₂/V₁ = N₂/N₁  |  η = (P₂/P₁) × 100%";
  sol.givens = {
      "N₁ = " + fmtNumber(n1) + " لفة",
      "N₂ = " + fmtNumber(n2) + " لفة",
      "V₁ = " + fmtNumber(v1) + " V (AC)",
      "I₁ = " + fmtNumber(i1) + " A",
      "η = " + fmtNumber(efficiencyPct) + "%"
  };
  sol.conversions = {"لا تعمل المحولة إلا بالتيار المتناوب (AC) لتوليد تغير في الفيض المغناطيسي."};
  sol.steps = {
      {"نسبة التحويل", "N₂/N₁ = " + fmtNumber(n2) + "/" + fmtNumber(n1) + " = " + fmtNumber(ratio), "نوع المحولة: " + kind},
      {"الفولطية الخارجة", "V₂ = V₁ × (N₂/N₁) = " + fmtNumber(v1) + " × " + fmtNumber(ratio) + " = " + fmtNumber(v2) + " V", "تناسب طردي بين عدد اللفات والفولطية."},
      {"القدرة الداخلة والخارجة والخسائر", "P₁ = " + fmtNumber(p1) + " W,  P₂ = " + fmtNumber(p2) + " W,  P_lost = " + fmtNumber(pLost) + " W", "تيار الملف الثانوي: I₂ = P₂ / V₂ = " + fmtNumber(i2) + " A."}
  };
  sol.resultValue = fmtNumber(v2) + " V  |  I₂ = " + fmtNumber(i2) + " A";
  sol.resultUnit = "(" + shortKind + ")";
  sol.note = "إذا كانت المحولة مثالية (η = 100%) فإن P₁ = P₂ و I₁/I₂ = N₂/N₁.";
  return sol;
}

RcState calculateRcState(double vs, double rOhm, double cFarad, double tSec, RcMode mode, double vStart) {
  double tau = std::max(0.01, rOhm * cFarad);
  if (mode == RcMode::Off) {
    return {vStart, 0.0, tau, cFarad * vStart};
  }
  double factor = std::exp(-std::max(0.0, tSec) / tau);
  if (mode == RcMode::Charge) {
    double vc = vs + (vStart - vs) * factor;
    double currentA = (vs - vc) / std::max(1.0, rOhm);
    return {vc, currentA, tau, cFarad * vc};
  }
  double vc = vStart * factor;
  double currentA = -vc / std::max(1.0, rOhm);
  return {vc, currentA, tau, cFarad * vc};
}

WireResistanceResult calculateWireResistance(WireMaterial material, double lengthM, double areaMm2, double tempC) {
  double rho20 = 1.68e-8;
  double alpha = 0.0039;
  std::string name = "النحاس";
  switch (material) {
    case WireMaterial::Silver:
      rho20 = 1.59e-8; alpha = 0.0038; name = "الفضة"; break;
    case WireMaterial::Copper:
      rho20 = 1.68e-8; alpha = 0.0039; name = "النحاس"; break;
    case WireMaterial::Iron:
      rho20 = 9.71e-8; alpha = 0.005; name = "الحديد"; break;
    case WireMaterial::Nichrome:
      rho20 = 1.1e-6; alpha = 0.0004; name = "النيكروم"; break;
  }
  double rho = rho20 * (1.0 + alpha * (tempC - 20.0));
  double areaM2 = std::max(0.01, areaMm2) * 1e-6;
  double resistanceOhm = (rho * std::max(0.1, lengthM)) / areaM2;
  return {
      resistanceOhm,
      rho,
      "مقاومة سلك " + name + " تزداد طردياً مع الطول ودرجة الحرارة، وعكسياً مع مساحة المقطع العرضي."
  };
}

AtmosphereCondition calculateTroposphereConditions(double altitudeKm) {
  double h = std::max(0.0, std::min(600.0, altitudeKm));
  if (h <= 14.0) {
    return {
        "التروبوسفير (Troposphere)",
        roundTo(15.0 - 6.5 * h, 1),
        std::max(15.0, roundTo(100.0 * std::exp(-h / 7.5), 1)),
        "تحدث فيها جميع الظواهر المناخية وتشكل 80% من الغلاف الجوي. تنخفض الحرارة بمعدل 6.5°C لكل كيلومتر (ثابت التناقص)."
    };
  }
  if (h <= 50.0) {
    double t = -60.0 + ((h - 14.0) / 36.0) * 111.0;
    return {
        "الستراتوسفير (Stratosphere)",
        roundTo(t, 1),
        std::max(0.1, roundTo(15.0 * std::exp(-(h - 14.0) / 8.0), 2)),
        "تحتوي على طبقة الأوزون (O₃) وأكبر تركيز لها عند ارتفاع 25 km، وتحمينا من الأشعة فوق البنفسجية الضارة نوع UV-C."
    };
  }
  if (h <= 90.0) {
    return {
        "الميزوسفير (Mesosphere)",
        roundTo(-2.0 - ((h - 50.0) / 40.0) * 118.0, 1),
        0.05,
        "تقع في منتصف الغلاف الجوي (50–90 km)، مكوناتها الغازية الهيليوم والهيدروجين وتنخفض حرارتها لأدنى مستوى."
    };
  }
  if (h <= 500.0) {
    return {
        "الثرموسفير / الأيونوسفير (Thermosphere)",
        roundTo(-100.0 + ((h - 90.0) / 410.0) * 1100.0, 0),
        0.001,
        "تحتوي على إلكترونات حرة وأيونات تعكس الموجات الراديوية عالية التردد (الموجات السماوية) لمديات بعيدة."
    };
  }
  return {
      "الإكسوسفير (Exosphere)",
      1000.0,
      0.0001,
      "أعلى طبقات الغلاف الجوي (>500 km)، تتحرك فيها جزيئات الغاز بسرعة عالية تمكّنها من الإفلات للفضاء الخارجي."
  };
}

OhmsCircuitResult simulateOhmsLawCircuit(
    CircuitMode mode, double voltageV, double r1Ohm, double r2Ohm, bool switchClosed, bool wrongAmmeterParallel) {
  double safeV = std::max(0.0, voltageV);
  double r1 = std::max(0.2, r1Ohm);
  double r2 = std::max(0.2, r2Ohm);

  double reqOhm = r1;
  if (wrongAmmeterParallel) {
    reqOhm = 0.15;
  } else if (mode == CircuitMode::Series) {
    reqOhm = r1 + r2;
  } else if (mode == CircuitMode::Parallel) {
    reqOhm = 1.0 / (1.0 / r1 + 1.0 / r2);
  } else if (mode == CircuitMode::Short) {
    reqOhm = 0.2;
  }

  if (!switchClosed || safeV <= 0.0) {
    return {reqOhm, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0};
  }

  double totalCurrentA = safeV / std::max(0.05, reqOhm);
  double branch1CurrentA = totalCurrentA;
  double branch2CurrentA = 0.0;
  double vDrop1V = safeV;
  double vDrop2V = 0.0;

  if (mode == CircuitMode::Series && !wrongAmmeterParallel) {
    branch1CurrentA = totalCurrentA;
    branch2CurrentA = totalCurrentA;
    vDrop1V = totalCurrentA * r1;
    vDrop2V = totalCurrentA * r2;
  } else if (mode == CircuitMode::Parallel && !wrongAmmeterParallel) {
    branch1CurrentA = safeV / r1;
    branch2CurrentA = safeV / r2;
    vDrop1V = safeV;
    vDrop2V = safeV;
  } else if (mode == CircuitMode::Short && !wrongAmmeterParallel) {
    branch1CurrentA = 0.0;
    branch2CurrentA = totalCurrentA;
    vDrop1V = 0.0;
    vDrop2V = safeV;
  }

  return {reqOhm, totalCurrentA, branch1CurrentA, branch2CurrentA, vDrop1V, vDrop2V, safeV * totalCurrentA};
}

CoulombForceResult calculateCoulombForce(double q1MicroC, double q2MicroC, double distanceCm) {
  double distanceM = std::max(0.01, std::abs(distanceCm) / 100.0);
  double q1C = q1MicroC * 1e-6;
  double q2C = q2MicroC * 1e-6;
  double forceN = (PhysicsConstants::COULOMB_K * std::abs(q1C) * std::abs(q2C)) / (distanceM * distanceM);
  double eFieldAtQ2NC = (PhysicsConstants::COULOMB_K * std::abs(q1C)) / (distanceM * distanceM);
  return {forceN, (q1MicroC * q2MicroC) >= 0.0, eFieldAtQ2NC, distanceM};
}

FaradayResult calculateFaradayInduction(const FaradayParams& params) {
  double N = std::max(1.0, params.turnsN);
  double dt = std::max(0.016, params.deltaTSec);
  double inducedEmfV = -N * (params.deltaFluxWb / dt);
  double rCoil = std::max(0.5, params.coilResistanceOhm);
  double inducedCurrentA = inducedEmfV / rCoil;

  double rpm = std::max(0.0, params.rpm);
  double omegaRadS = (2.0 * kPi * rpm) / 60.0;
  double freqHz = rpm / 60.0;
  double generatorPeakEmfV = N * params.magneticFieldT * params.coilAreaM2 * omegaRadS;
  double generatorRmsEmfV = generatorPeakEmfV / kSqrt2;

  return {inducedEmfV, inducedCurrentA, generatorPeakEmfV, generatorRmsEmfV, omegaRadS, freqHz};
}

AcImpedanceResult calculateAcImpedance(const AcImpedanceParams& params) {
  double f = std::max(1.0, params.freqHz);
  double R = std::max(0.0, params.resistanceOhm);
  double L = std::max(0.0, params.inductanceH);
  double C = std::max(0.0, params.capacitanceF);

  double xlOhm = (L > 0.0) ? (2.0 * kPi * f * L) : 0.0;
  double xcOhm = (C > 0.0) ? (1.0 / (2.0 * kPi * f * C)) : 0.0;
  double netReactanceOhm = xlOhm - xcOhm;
  double impedanceZOhm = std::max(0.5, std::hypot(R, netReactanceOhm));
  double currentRmsA = std::max(0.0, params.voltageRms) / impedanceZOhm;
  double powerFactor = R / impedanceZOhm;
  double realPowerW = currentRmsA * currentRmsA * R;

  return {xlOhm, xcOhm, netReactanceOhm, impedanceZOhm, currentRmsA, powerFactor, realPowerW};
}

TransformerRealtimeResult calculateTransformerRealtime(
    double v1, double n1, double n2, double efficiencyPct, bool isAc, double loadOhm) {
  double ratio = std::max(1.0, n2) / std::max(1.0, n1);
  if (!isAc || v1 <= 0.0) {
    return {ratio, 0.0, 0.0, 0.0, 0.0, 0.0};
  }
  double v2 = v1 * ratio;
  double i2 = v2 / std::max(1.0, loadOhm);
  double p2W = v2 * i2;
  double eta = std::min(1.0, std::max(0.1, efficiencyPct / 100.0));
  double p1W = p2W / eta;
  double i1 = p1W / std::max(0.1, v1);
  return {ratio, v2, i2, i1, p2W, p1W};
}

PhotoelectricResult calculatePhotoelectricRealtime(
    double wavelengthNm, double stoppingVoltageV, double intensityPct, double workFunctionEv) {
  double photonEnergyEv = 1240.0 / std::max(150.0, wavelengthNm);
  double kMaxEv = std::max(0.0, photonEnergyEv - workFunctionEv);
  bool emitted = photonEnergyEv > workFunctionEv;
  double photocurrentUa = (emitted && stoppingVoltageV < kMaxEv)
                              ? (kMaxEv - stoppingVoltageV) * (std::max(0.0, intensityPct) / 100.0) * 42.0
                              : 0.0;
  return {photonEnergyEv, kMaxEv, emitted, photocurrentUa};
}

} // namespace physics_lab
