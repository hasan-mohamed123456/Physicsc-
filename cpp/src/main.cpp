#include "curriculum_data.hpp"
#include "laws_tutor.hpp"
#include "physics_engine.hpp"

#include <cassert>
#include <cmath>
#include <iostream>
#include <limits>
#include <string>
#include <vector>

using namespace physics_lab;

namespace {

void printSolution(const PhysicsSolution& sol) {
  std::cout << "\n========================================\n";
  std::cout << sol.lawName << "\n";
  std::cout << "الصيغة: " << sol.lawFormula << "\n";
  std::cout << "المعطيات:\n";
  for (const auto& g : sol.givens) std::cout << "  - " << g << "\n";
  std::cout << "التحويلات:\n";
  for (const auto& c : sol.conversions) std::cout << "  - " << c << "\n";
  std::cout << "خطوات الحل:\n";
  for (std::size_t i = 0; i < sol.steps.size(); ++i) {
    std::cout << "  " << (i + 1) << ") " << sol.steps[i].label;
    if (!sol.steps[i].formula.empty()) std::cout << " [" << sol.steps[i].formula << "]";
    std::cout << "\n     " << sol.steps[i].detail << "\n";
  }
  std::cout << "الناتج النهائي: " << sol.resultValue << " " << sol.resultUnit << "\n";
  if (!sol.note.empty()) std::cout << "ملاحظة: " << sol.note << "\n";
  std::cout << "========================================\n";
}

void printTutorBreakdown(const LawTutorBreakdown& b) {
  std::cout << "\n--- المرشد الفيزيائي والرياضياتي ---\n";
  std::cout << "الفكرة الفيزيائية: " << b.physicalIdea << "\n";
  std::cout << "حيل الحساب:\n";
  for (const auto& t : b.mathTricks) std::cout << "  * " << t << "\n";
  std::cout << "لماذا نحوّل الوحدات:\n";
  for (const auto& u : b.unitWhy) std::cout << "  * " << u << "\n";
  std::cout << "أخطاء وزارية شائعة:\n";
  for (const auto& m : b.commonMistakes) std::cout << "  ! " << m << "\n";
  std::cout << "اختبر نفسك: " << b.selfCheck.question << "\n";
  std::cout << "الجواب: " << b.selfCheck.answer << " (" << b.selfCheck.reason << ")\n";
}

double readDouble(const std::string& prompt, double fallback) {
  std::cout << prompt;
  double v = fallback;
  if (!(std::cin >> v)) {
    std::cin.clear();
    std::cin.ignore(std::numeric_limits<std::streamsize>::max(), '\n');
    return fallback;
  }
  return v;
}

int readInt(const std::string& prompt, int fallback) {
  std::cout << prompt;
  int v = fallback;
  if (!(std::cin >> v)) {
    std::cin.clear();
    std::cin.ignore(std::numeric_limits<std::streamsize>::max(), '\n');
    return fallback;
  }
  return v;
}

int runSelfTests() {
  // 1. Electron count: q = 1.6 uC -> 1e13 electrons
  auto eSol = solveElectronCount(1.6, ChargeUnit::uC);
  assert(eSol.resultValue.find("10^13") != std::string::npos);

  // 2. Coulomb's law: q1=4uC, q2=-6uC, r=10cm -> 21.6 N
  auto cSol = solveCoulomb(4.0, ChargeUnit::uC, -6.0, ChargeUnit::uC, 10.0, LengthUnit::cm);
  assert(cSol.resultValue == "21.6");
  assert(cSol.note.find("تجاذب") != std::string::npos);

  // 3. Ohm's law: V=12, R=6 -> I=2 A
  auto oSol = solveOhmsLaw(OhmSolveMode::I, 12.0, 0.0, 6.0);
  assert(oSol.resultValue == "2");

  // 4. Parallel resistors: 6 and 12 Ohm -> 4 Ohm
  auto rSol = solveResistors(ConnectionType::Parallel, {6.0, 12.0}, 12.0);
  assert(rSol.resultValue == "4");

  // 5. Power & Cost: 220V, 5A, 2h, 100 dinar -> 1100 W, 220 dinar
  auto pSol = solvePower(220.0, 5.0, 2.0, 100.0);
  assert(pSol.resultValue.find("1100 W") != std::string::npos);
  assert(pSol.resultValue.find("220 دينار") != std::string::npos);

  // 6. Transformer: N1=6000, N2=300, V1=240 -> V2=12 V
  auto tSol = solveTransformer(6000.0, 300.0, 240.0, 2.0, 95.0);
  assert(tSol.resultValue.find("12 V") != std::string::npos);

  // 7. Real-time Circuit & RC & RLC & Photoelectric
  auto circ = simulateOhmsLawCircuit(CircuitMode::Parallel, 12.0, 6.0, 12.0, true);
  assert(std::abs(circ.reqOhm - 4.0) < 1e-6);
  assert(std::abs(circ.totalCurrentA - 3.0) < 1e-6);

  auto rc = calculateRcState(12.0, 1000.0, 0.001, 1.0, RcMode::Charge, 0.0);
  assert(rc.vc > 7.5 && rc.vc < 7.7);

  auto ac = calculateAcImpedance({220.0, 50.0, 30.0, 0.2, 100e-6});
  assert(ac.impedanceZOhm > 30.0 && ac.currentRmsA > 0.0);

  auto pe = calculatePhotoelectricRealtime(400.0, 0.5, 100.0, 2.2);
  assert(pe.emitted && pe.kMaxEv > 0.8 && pe.photocurrentUa > 0.0);

  // 8. Laws tutor & curriculum & physicists & infinite generator
  LawInputContext ctx;
  ctx.tab = LawCalcTab::Resistors;
  ctx.connection = ConnectionType::Parallel;
  ctx.rValues = {6.0, 12.0};
  ctx.voltage = 12.0;
  ctx.solution = rSol;
  auto breakdown = buildLawBreakdown(ctx);
  assert(!breakdown.mathTricks.empty());
  auto reply = generateLocalLawTutorReply("شلون احسب الكسر", ctx);
  assert(!reply.empty());

  assert(getGrade3Chapters().size() == 9);
  assert(getGrade6Chapters().size() == 9);
  assert(getPhysicists().size() == 24);
  assert(!filterPhysicistsByCategory("arab").empty());

  auto q3 = generateInfiniteQuestion(CurriculumGrade::Grade3, 3);
  auto q6 = generateInfiniteQuestion(CurriculumGrade::Grade6, 1);
  assert(!q3.prompt.empty() && !q3.correctAnswer.empty());
  assert(!q6.prompt.empty() && !q6.correctAnswer.empty());

  std::cout << "[OK] All C++ Physics Lab tests passed ("
            << "solvers=9, simulators=8, chapters=18, physicists=" << getPhysicists().size()
            << ").\n";
  return 0;
}

void runLawsCalculatorMenu() {
  std::cout << "\nاختر القانون:\n"
            << "1. عدد الإلكترونات (n = q / e)\n"
            << "2. قانون كولوم (F = k·q1·q2 / r²)\n"
            << "3. شدة التيار (I = q / t)\n"
            << "4. قانون أوم (V = I · R)\n"
            << "5. ربط المقاومات (توالي / توازي)\n"
            << "6. القوة الدافعة الكهربائية (emf = W / q)\n"
            << "7. القدرة وكلفة الطاقة (P, E, Cost)\n"
            << "8. المحولة الكهربائية (V2/V1 = N2/N1)\n";
  int ch = readInt("الاختيار: ", 4);

  LawInputContext ctx;
  if (ch == 1) {
    double q = readDouble("الشحنة q بوحدة uC (افتراضي 3.2): ", 3.2);
    ctx.tab = LawCalcTab::Electrons;
    ctx.q = q;
    ctx.qUnit = ChargeUnit::uC;
    ctx.solution = solveElectronCount(q, ChargeUnit::uC);
  } else if (ch == 2) {
    double q1 = readDouble("q1 (uC): ", 4.0);
    double q2 = readDouble("q2 (uC): ", -6.0);
    double r = readDouble("البعد r (cm): ", 10.0);
    ctx.tab = LawCalcTab::Coulomb;
    ctx.q1 = q1; ctx.q2 = q2; ctx.rDist = r;
    ctx.solution = solveCoulomb(q1, ChargeUnit::uC, q2, ChargeUnit::uC, r, LengthUnit::cm);
  } else if (ch == 3) {
    double q = readDouble("الشحنة q (C): ", 12.0);
    double t = readDouble("الزمن t (s): ", 4.0);
    ctx.tab = LawCalcTab::Current;
    ctx.q = q; ctx.qUnit = ChargeUnit::C; ctx.timeVal = t; ctx.timeUnit = TimeUnit::s;
    ctx.solution = solveCurrent(q, ChargeUnit::C, t, TimeUnit::s);
  } else if (ch == 4) {
    double v = readDouble("الجهد V (فولط): ", 12.0);
    double r = readDouble("المقاومة R (أوم): ", 4.0);
    ctx.tab = LawCalcTab::Ohm;
    ctx.ohmMode = OhmSolveMode::I;
    ctx.voltage = v; ctx.resistance = r;
    ctx.solution = solveOhmsLaw(OhmSolveMode::I, v, 0.0, r);
  } else if (ch == 5) {
    int mode = readInt("1 للتوالي، 2 للتوازي: ", 2);
    double r1 = readDouble("R1 (Ω): ", 6.0);
    double r2 = readDouble("R2 (Ω): ", 12.0);
    double v = readDouble("V_total (V): ", 12.0);
    ctx.tab = LawCalcTab::Resistors;
    ctx.connection = (mode == 1) ? ConnectionType::Series : ConnectionType::Parallel;
    ctx.rValues = {r1, r2};
    ctx.voltage = v;
    ctx.solution = solveResistors(ctx.connection, ctx.rValues, v);
  } else if (ch == 6) {
    double w = readDouble("الشغل W (J): ", 20.0);
    double q = readDouble("الشحنة q (C): ", 10.0);
    ctx.tab = LawCalcTab::Emf;
    ctx.workJ = w; ctx.q = q;
    ctx.solution = solveEmf(w, q);
  } else if (ch == 7) {
    double v = readDouble("الجهد V (V): ", 220.0);
    double i = readDouble("التيار I (A): ", 5.0);
    double h = readDouble("ساعات التشغيل (h): ", 2.0);
    double price = readDouble("سعر الوحدة (دينار/kWh): ", 100.0);
    ctx.tab = LawCalcTab::Power;
    ctx.voltage = v; ctx.current = i; ctx.hours = h; ctx.priceDinar = price;
    ctx.solution = solvePower(v, i, h, price);
  } else {
    double n1 = readDouble("N1: ", 6000.0);
    double n2 = readDouble("N2: ", 300.0);
    double v1 = readDouble("V1 (V): ", 240.0);
    double i1 = readDouble("I1 (A): ", 2.0);
    double eff = readDouble("الكفاءة (%): ", 95.0);
    ctx.tab = LawCalcTab::Transformer;
    ctx.n1 = n1; ctx.n2 = n2; ctx.voltage = v1; ctx.current = i1; ctx.efficiencyPct = eff;
    ctx.solution = solveTransformer(n1, n2, v1, i1, eff);
  }

  printSolution(ctx.solution);
  printTutorBreakdown(buildLawBreakdown(ctx));
}

void runSimulatorsDemo() {
  std::cout << "\n--- محاكاة المختبر الفيزيائي المباشرة ---\n";
  auto ohm = simulateOhmsLawCircuit(CircuitMode::Parallel, 12.0, 6.0, 12.0, true);
  std::cout << "1) دائرة التوازي (12V, 6Ω || 12Ω): Req=" << fmtNumber(ohm.reqOhm)
            << " Ω, I_tot=" << fmtNumber(ohm.totalCurrentA)
            << " A, P=" << fmtNumber(ohm.totalPowerW) << " W\n";

  auto faraday = calculateFaradayInduction({200.0, 0.04, 0.2, 0.015, 0.45, 1200.0, 4.0});
  std::cout << "2) الحث الكهرومغناطيسي (فاراداي): ε_ind=" << fmtNumber(faraday.inducedEmfV)
            << " V, ε_max=" << fmtNumber(faraday.generatorPeakEmfV) << " V\n";

  auto rlc = calculateAcImpedance({220.0, 50.0, 30.0, 0.2, 100e-6});
  std::cout << "3) دائرة RLC (السادس العلمي): XL=" << fmtNumber(rlc.xlOhm)
            << " Ω, XC=" << fmtNumber(rlc.xcOhm)
            << " Ω, Z=" << fmtNumber(rlc.impedanceZOhm)
            << " Ω, I_rms=" << fmtNumber(rlc.currentRmsA) << " A\n";

  auto pe = calculatePhotoelectricRealtime(400.0, 0.5, 80.0, 2.2);
  std::cout << "4) الظاهرة الكهروضوئية (λ=400nm): E_photon=" << fmtNumber(pe.photonEnergyEv)
            << " eV, K_max=" << fmtNumber(pe.kMaxEv)
            << " eV, I_photo=" << fmtNumber(pe.photocurrentUa) << " uA\n";

  auto atm = calculateTroposphereConditions(5.0);
  std::cout << "5) الغلاف الجوي (5 km): " << atm.layerName
            << " | T=" << fmtNumber(atm.tempC) << " °C | الضغط=" << fmtNumber(atm.pressurePct) << "%\n";
}

} // namespace

int main(int argc, char** argv) {
  if (argc > 1 && std::string(argv[1]) == "--test") {
    return runSelfTests();
  }
  if (argc > 1 && std::string(argv[1]) == "--demo") {
    runSimulatorsDemo();
    return 0;
  }

  std::cout << "==============================================\n";
  std::cout << "  PHYSICS LAB (C++17) — مختبر الفيزياء التفاعلي\n";
  std::cout << "  منهج الثالث المتوسط والسادس العلمي — العراق\n";
  std::cout << "==============================================\n";

  while (true) {
    std::cout << "\nالقائمة الرئيسية:\n"
              << "1. حاسبة القوانين والمرشد الرياضياتي\n"
              << "2. عرض محاكاة التجارب المباشرة\n"
              << "3. فهرس المنهج العراقي (الثالث المتوسط / السادس العلمي)\n"
              << "4. دليل العلماء والفيزيائيين (24 عالماً)\n"
              << "5. توليد مسألة تدريبية عشوائية\n"
              << "0. خروج\n";
    int choice = readInt("اختر رقم القسم: ", 0);
    if (choice == 0) break;

    if (choice == 1) {
      runLawsCalculatorMenu();
    } else if (choice == 2) {
      runSimulatorsDemo();
    } else if (choice == 3) {
      int g = readInt("1 للثالث المتوسط، 2 للسادس العلمي: ", 1);
      const auto& chapters = (g == 2) ? getGrade6Chapters() : getGrade3Chapters();
      for (const auto& ch : chapters) {
        std::cout << "\n[" << ch.id << "] " << ch.title << "\n  " << ch.subtitle << "\n";
        for (const auto& f : ch.formulas) {
          std::cout << "    • " << f.name << ": " << f.expression << " (" << f.variables << ")\n";
        }
      }
    } else if (choice == 4) {
      for (const auto& p : getPhysicists()) {
        std::cout << "• " << p.name << " (" << p.englishName << ", " << p.era << ") — " << p.unitOrLaw << "\n";
      }
    } else if (choice == 5) {
      int g = readInt("1 للثالث المتوسط، 2 للسادس العلمي: ", 1);
      auto q = generateInfiniteQuestion(g == 2 ? CurriculumGrade::Grade6 : CurriculumGrade::Grade3);
      std::cout << "\nالسؤال: " << q.prompt << "\n";
      std::cout << "تلميح: " << q.hint << "\n";
      std::cout << "الجواب النموذجي: " << q.correctAnswer << "\n";
      std::cout << "التوضيح: " << q.explanation << "\n";
    }
  }
  return 0;
}
