#include "laws_tutor.hpp"

#include <algorithm>
#include <cmath>
#include <random>
#include <sstream>

namespace physics_lab {

namespace {
long long gcdLL(long long a, long long b) {
  long long x = std::abs(a);
  long long y = std::abs(b);
  while (y != 0) {
    long long t = y;
    y = x % y;
    x = t;
  }
  return x == 0 ? 1 : x;
}

long long lcmLL(long long a, long long b) {
  if (a == 0 || b == 0) return 1;
  return std::abs(a * b) / gcdLL(a, b);
}

template <typename T>
T pickRandom(const std::vector<T>& items) {
  static thread_local std::mt19937 rng(std::random_device{}());
  std::uniform_int_distribution<std::size_t> dist(0, items.size() - 1);
  return items[dist(rng)];
}

bool containsAny(const std::string& text, const std::vector<std::string>& needles) {
  for (const auto& n : needles) {
    if (text.find(n) != std::string::npos) return true;
  }
  return false;
}

std::string joinStrings(const std::vector<std::string>& items, const std::string& sep) {
  std::string out;
  for (std::size_t i = 0; i < items.size(); ++i) {
    if (i > 0) out += sep;
    out += items[i];
  }
  return out;
}
} // namespace

LawTutorBreakdown buildLawBreakdown(const LawInputContext& ctx) {
  LawTutorBreakdown b;

  switch (ctx.tab) {
    case LawCalcTab::Electrons: {
      double qAbs = std::abs(ctx.q);
      UnitMultiplier mult = unitMultiplierCharge(ctx.qUnit);
      double qC = qAbs * mult.factor;
      double n = qC / PhysicsConstants::ELECTRON_CHARGE;
      std::string unitStr = chargeUnitToString(ctx.qUnit);
      std::string expDiff = "0 - (-19) = +19";
      if (ctx.qUnit == ChargeUnit::mC) expDiff = "-3 - (-19) = +16";
      else if (ctx.qUnit == ChargeUnit::uC) expDiff = "-6 - (-19) = +13";
      else if (ctx.qUnit == ChargeUnit::nC) expDiff = "-9 - (-19) = +10";
      else if (ctx.qUnit == ChargeUnit::pC) expDiff = "-12 - (-19) = +7";

      b.physicalIdea =
          "الشحنة الكهربائية لا تأتي بشكل مستمر، بل هي عبارة عن حزم صغيرة هي الإلكترونات. إذا فقد الجسم أو اكتسب شحنة مقدارها (q)، فعدد الإلكترونات يساوي الشحنة الكلية مقسومة على شحنة إلكترون واحد.";
      b.mathTricks = {
          "عند القسمة على قوة للعشرة (10⁻¹⁹)، اصعدها للبسط فتتحول إشارتها إلى موجب (10⁺¹⁹).",
          "هنا نطرح/نجمع الأسس: " + expDiff + ".",
          "لتبسيط الفارزة العشرية: اقسم (" + fmtNumber(qAbs) + " ÷ 1.6) بضرب البسط والمقام في 10 فتصبح (" + fmtNumber(qAbs * 10.0, 2) + " ÷ 16 = " + fmtNumber(qAbs / 1.6) + ")."
      };
      b.unitWhy = {
          ctx.qUnit == ChargeUnit::C
              ? "الشحنة أصلاً بالكولوم (C)، فتتطابق مع وحدة شحنة الإلكترون (C) وتُختصران مباشرة."
              : "حوّلنا من (" + unitStr + ") إلى الكولوم (C) بضرب الرقم في (" + mult.label + ") لأن شحنة الإلكترون مقاسة بالكولوم (1.6 × 10⁻¹⁹ C)."
      };
      b.commonMistakes = {
          "نسيان تحويل المايكرو (µC = 10⁻⁶) أو النانو (nC = 10⁻⁹) إلى كولوم قبل القسمة.",
          "الخطأ في إشارة الأس عند رفعه من المقام: 10⁻¹⁹ في المقام تصبح 10⁺¹⁹ في البسط.",
          "وضع وحدة \"كولوم\" للناتج — عدد الإلكترونات هو عدد مجرد (إلكترون)."
      };
      b.selfCheck = {
          "لو تضاعفت شحنة الجسم من (" + fmtNumber(qAbs) + " " + unitStr + ") إلى (" + fmtNumber(qAbs * 2.0) + " " + unitStr + ")، فماذا يحدث لعدد الإلكترونات؟",
          "يتضاعف إلى (" + fmtNumber(n * 2.0) + " إلكترون)",
          "لأن العلاقة بين عدد الإلكترونات (n) والشحنة (q) علاقة طردية عند ثبوت (e)."
      };
      return b;
    }

    case LawCalcTab::Coulomb: {
      UnitMultiplier m1 = unitMultiplierCharge(ctx.q1Unit);
      UnitMultiplier m2 = unitMultiplierCharge(ctx.q2Unit);
      UnitMultiplier mr = unitMultiplierLength(ctx.rUnit);
      double rM = std::max(1e-6, std::abs(ctx.rDist) * mr.factor);
      double prodQ = std::abs(ctx.q1) * std::abs(ctx.q2);
      double q1C = std::abs(ctx.q1) * m1.factor;
      double q2C = std::abs(ctx.q2) * m2.factor;
      double F = (PhysicsConstants::COULOMB_K * q1C * q2C) / (rM * rM);
      std::string rUnitStr = lengthUnitToString(ctx.rUnit);

      b.physicalIdea =
          "قانون كولوم يقيس مقدار القوة (تجاذب أو تنافر) بين شحنتين نقطيتين. كلما كبرت الشحنتان زادت القوة، وكلما ابتعدتا تقل القوة بمعدل التربيع.";
      b.mathTricks = {
          "لا نعوّض الإشارة السالبة للشحنة داخل القانون! نأخذ المقدار فقط: |" + fmtNumber(ctx.q1) + "| × |" + fmtNumber(ctx.q2) + "| = " + fmtNumber(prodQ) + ".",
          "اضرب الأرقام وحدها أولاً: 9 × " + fmtNumber(std::abs(ctx.q1)) + " × " + fmtNumber(std::abs(ctx.q2)) + " = " + fmtNumber(9.0 * prodQ) + ".",
          "قبل تربيع البعد حوّله للمتر: r = " + fmtNumber(rM) + " m، ثم ربّع: r² = " + fmtNumber(rM * rM) + " m².",
          "عند رفع أس العشرة من المقام إلى البسط، اعكس إشارته دائماً."
      };
      b.unitWhy = {
          "ثابت كولوم k = 9 × 10⁹ مقاس بوحدة (N·m²/C²)، لذلك يجب أن تكون الشحنات بالكولوم (C) والبعد بالمتر (m).",
          ctx.rUnit == LengthUnit::cm
              ? "للتحويل من cm إلى m نضرب في 10⁻² (أو نقسم على 100): " + fmtNumber(ctx.rDist) + " ÷ 100 = " + fmtNumber(rM) + " m."
              : "العمل على وحدة (" + rUnitStr + ") يتطلب تحويلها إلى المتر (" + mr.label + ")."
      };
      b.commonMistakes = {
          "نسيان تربيع البعد (r²) — أكثر خطأ متكرر في الامتحان الوزاري!",
          "تربيع السنتيمتر قبل تحويله إلى متر، أو نسيان أن (10⁻²)² = 10⁻⁴.",
          "إدخال إشارة الشحنة السالبة في الضرب واستخراج قوة سالبة."
      };
      b.selfCheck = {
          "إذا قلّ البعد بين الشحنتين إلى النصف (من " + fmtNumber(ctx.rDist) + " " + rUnitStr + " إلى " + fmtNumber(ctx.rDist / 2.0) + " " + rUnitStr + ")، كم تصبح القوة الجديدة؟",
          fmtNumber(F * 4.0) + " N (تزداد 4 أضعاف)",
          "لأن القوة تتناسب عكسياً مع مربع البعد."
      };
      return b;
    }

    case LawCalcTab::Field: {
      UnitMultiplier mult = unitMultiplierCharge(ctx.qUnit);
      double qC = std::abs(ctx.q) * mult.factor;
      double E = qC > 0.0 ? ctx.forceN / qC : 0.0;
      std::string unitStr = chargeUnitToString(ctx.qUnit);

      b.physicalIdea =
          "المجال الكهربائي يخبرنا عن شدة تأثير القوة الكهربائية على كل كولوم واحد من الشحنة الاختبارية الموضوعة في تلك النقطة.";
      b.mathTricks = {
          "افصل الرقم عن الأس: احسب أولاً (" + fmtNumber(ctx.forceN) + " ÷ " + fmtNumber(std::abs(ctx.q)) + " = " + fmtNumber(std::abs(ctx.q) > 0.0 ? ctx.forceN / std::abs(ctx.q) : 0.0) + ").",
          ctx.qUnit != ChargeUnit::C
              ? "ثم ارفع أس المقام (" + mult.label + ") للبسط مع عكس الإشارة."
              : "الشحنة بالكولوم جاهزة بدون أسس، قسمة اعتيادية مباشرة.",
          "لو احتجت القوة (F) بدلاً من المجال: استعمل المثلث واضرب (F = E × q)."
      };
      b.unitWhy = {
          "وحدة المجال الكهربائي هي (N/C)، لذا يجب أن تكون القوة بالنيوتن والشحنة بالكولوم."
      };
      b.commonMistakes = {
          "عكس القانون وكتابة (q / F) بدلاً من (F / q).",
          "نسيان عكس إشارة أس الشحنة عند نقله من المقام إلى البسط."
      };
      b.selfCheck = {
          "إذا كانت E = " + fmtNumber(E) + " N/C، فما القوة المؤثرة في شحنة مقدارها (" + fmtNumber(std::abs(ctx.q) * 2.0) + " " + unitStr + ")؟",
          fmtNumber(ctx.forceN * 2.0) + " N",
          "لأن F = E × q، فمضاعفة الشحنة في نفس المجال تضاعف القوة."
      };
      return b;
    }

    case LawCalcTab::Current: {
      double tS = (ctx.timeUnit == TimeUnit::min) ? ctx.timeVal * 60.0
                  : (ctx.timeUnit == TimeUnit::h ? ctx.timeVal * 3600.0 : ctx.timeVal);
      double qC = ctx.q * unitMultiplierCharge(ctx.qUnit).factor;
      double I = tS > 0.0 ? qC / tS : 0.0;

      b.physicalIdea =
          "شدة التيار الكهربائي تشبه سرعة تدفق الماء في أنبوب: هي كمية الشحنة الكهربائية التي تعبر مقطعاً من السلك خلال ثانية واحدة فقط.";
      b.mathTricks = {
          "لو كان السؤال يطلب الشحنة (q) استخدم طريقة (طرفين في وسطين): q = I × t.",
          ctx.timeUnit != TimeUnit::s
              ? "أول خطوة قبل القسمة: حوّل الزمن للثواني (" + fmtNumber(tS) + " s)."
              : "الزمن جاهز بالثواني (" + fmtNumber(tS) + " s).",
          "لإزالة الفارزة في البسط اضرب البسط والمقام في 10 فتسهل القسمة الذهنية."
      };
      b.unitWhy = {
          "الأمبير (A) معرّف علمياً بأنه (كولوم واحد لكل ثانية: A = C/s)، لذلك لا يجوز إبقاء الزمن بالدقائق أو الساعات!"
      };
      b.commonMistakes = {
          "استخدام الزمن بالدقيقة (min) مباشرة دون الضرب في 60.",
          "الخلط بين ضرب (q = I × t) وقسمة (I = q / t)."
      };
      b.selfCheck = {
          "إذا استمر هذا التيار (" + fmtNumber(I) + " A) مدة دقيقتين (120 ثانية)، ما كمية الشحنة الكلية المارة؟",
          fmtNumber(I * 120.0) + " C",
          "نطبق q = I × t ونضرب التيار في 120 ثانية."
      };
      return b;
    }

    case LawCalcTab::Ohm: {
      std::string resText;
      if (ctx.ohmMode == OhmSolveMode::I) {
        resText = "I = " + fmtNumber(ctx.voltage) + " ÷ " + fmtNumber(ctx.resistance) + " = " + fmtNumber(ctx.resistance != 0.0 ? ctx.voltage / ctx.resistance : 0.0) + " A";
      } else if (ctx.ohmMode == OhmSolveMode::R) {
        resText = "R = " + fmtNumber(ctx.voltage) + " ÷ " + fmtNumber(ctx.current) + " = " + fmtNumber(ctx.current != 0.0 ? ctx.voltage / ctx.current : 0.0) + " Ω";
      } else {
        resText = "V = " + fmtNumber(ctx.current) + " × " + fmtNumber(ctx.resistance) + " = " + fmtNumber(ctx.current * ctx.resistance) + " V";
      }

      b.physicalIdea =
          "قانون أوم هو أهم علاقة بالكهرباء: البطارية تدفع الشحنات (فرق الجهد V)، والمقاومة تعيقها (R)، والتيار هو الناتج (I). كلما زادت المقاومة يقل التيار.";
      b.mathTricks = {
          "استخدم \"مثلث قانون أوم\": ضع (V) في القمة، و(I) و(R) في الأسفل.",
          "غطِّ المجهول بإصبعك: (V = I × R)، أو (I = V ÷ R)، أو (R = V ÷ I).",
          "التطبيق المباشر على أرقامك الآن: " + resText + ".",
          "القسمة على 0.5 تعني الضرب في 2!"
      };
      b.unitWhy = {
          "قانون أوم يعمل بالوحدات الأساسية فقط: الفولت (V)، الأمبير (A)، والأوم (Ω)."
      };
      b.commonMistakes = {
          "الخطأ في ترتيب القسمة وكتابة (R / V) بدلاً من (V / R).",
          "نسيان كتابة الوحدة النهائية (A أو V أو Ω)."
      };
      b.selfCheck = {
          "إذا ثبتنا الجهد (" + fmtNumber(ctx.voltage) + " V) وزدنا المقاومة إلى الضعف، ماذا يحدث للتيار؟",
          "يقل التيار إلى النصف",
          "لأن التيار يتناسب عكسياً مع المقاومة عند ثبوت فرق الجهد."
      };
      return b;
    }

    case LawCalcTab::Resistors: {
      std::vector<double> rVals;
      for (double v : ctx.rValues) {
        if (v > 0.0) rVals.push_back(v);
      }

      if (ctx.connection == ConnectionType::Series) {
        if (rVals.empty()) {
          b.physicalIdea = "في ربط التوالي، للتيار طريق واحد فقط يمر عبر جميع المقاومات. أدخل قيمة موجبة لمقاومة واحدة على الأقل.";
          b.mathTricks = {"أدخل قيماً موجبة للمقاومات لحساب المقاومة المكافئة بالجمع المباشر."};
          b.unitWhy = {"المقاومة تُقاس بالأوم (Ω)."};
          b.commonMistakes = {"استخدام قانون المقلوب (1/Req) بالخطأ في ربط التوالي."};
          b.selfCheck = {"في ربط التوالي لمقاومتين 4 Ω و 6 Ω، ما المقاومة المكافئة؟", "10 Ω", "في التوالي نجمع المقاومات مباشرة."};
          return b;
        }
        double req = 0.0;
        std::vector<std::string> rStrs;
        for (double rv : rVals) {
          req += rv;
          rStrs.push_back(fmtNumber(rv));
        }
        double iT = req > 0.0 ? ctx.voltage / req : 0.0;
        b.physicalIdea =
            "في ربط التوالي، للتيار طريق واحد فقط يمر عبر جميع المقاومات، لذلك التيار متساوٍ بكل مكان، بينما يتوزع فرق الجهد.";
        b.mathTricks = {
            "المقاومة المكافئة جمع عادي (" + joinStrings(rStrs, " + ") + " = " + fmtNumber(req) + " Ω).",
            "التيار الكلي من قانون أوم: I = V ÷ Req = " + fmtNumber(ctx.voltage) + " ÷ " + fmtNumber(req) + " = " + fmtNumber(iT) + " A.",
            "للتحقق: مجموع الجهود الفرعية يساوي الجهد الكلي."
        };
        b.unitWhy = {"تأكد أن جميع المقاومات بالأوم (Ω) والفولطية بالفولت (V)."};
        b.commonMistakes = {
            "استخدام قانون المقلوب (1/Req) بالخطأ في ربط التوالي.",
            "اعتقاد أن فرق الجهد متساوٍ في التوالي (المتساوي هو التيار)."
        };
        b.selfCheck = {
            "هل سيكون التيار المار في المقاومة الأولى مساوياً للتيار في المقاومة الثانية؟",
            "نعم، كلاهما يساوي " + fmtNumber(iT) + " A",
            "لأن هناك مساراً واحداً فقط للشحنات الكهربائية في ربط التوالي."
        };
        return b;
      }

      if (rVals.empty()) {
        b.physicalIdea = "في ربط التوازي، فرق الجهد متساوٍ للجميع. أدخل قيماً موجبة للمقاومات لبدء الحل.";
        b.mathTricks = {"أدخل قيماً موجبة للمقاومات (مثلاً 6 Ω و 12 Ω)."};
        b.unitWhy = {"المقاومة تُقاس بالأوم (Ω)."};
        b.commonMistakes = {"نسيان قلب الكسر في الخطوة الأخيرة."};
        b.selfCheck = {"ما المقاومة المكافئة لمقاومتين 6 Ω و 6 Ω على التوازي؟", "3 Ω", "Req = R / n = 6 / 2 = 3 Ω."};
        return b;
      }

      long long common = static_cast<long long>(std::llround(rVals[0]));
      for (std::size_t idx = 1; idx < rVals.size(); ++idx) {
        common = lcmLL(common, static_cast<long long>(std::llround(rVals[idx])));
      }
      if (common <= 0) common = 1;

      double numSum = 0.0;
      std::vector<std::string> fracs;
      double minR = rVals[0];
      for (double rv : rVals) {
        numSum += static_cast<double>(common) / rv;
        fracs.push_back(fmtNumber(static_cast<double>(common) / rv) + "/" + std::to_string(common));
        if (rv < minR) minR = rv;
      }
      double req = numSum > 0.0 ? static_cast<double>(common) / numSum : 0.0;

      b.physicalIdea =
          "في ربط التوازي، لكل مقاومة سلك خاص متصل مباشرة بالبطارية، لذلك فرق الجهد متساوٍ للجميع، والمقاومة المكافئة دائماً أصغر من أصغر مقاومة.";
      b.mathTricks = {
          "المضاعف المشترك الأصغر هو (" + std::to_string(common) + ").",
          "نحوّل الكسور: 1/Req = (" + joinStrings(fracs, " + ") + ") = " + fmtNumber(numSum) + "/" + std::to_string(common) + ".",
          "اقلب الكسر! Req = " + std::to_string(common) + " ÷ " + fmtNumber(numSum) + " = " + fmtNumber(req) + " Ω."
      };
      if (rVals.size() == 2) {
        b.mathTricks.push_back(
            "خدعة الضرب على الجمع: Req = (" + fmtNumber(rVals[0]) + " × " + fmtNumber(rVals[1]) + ") ÷ (" +
            fmtNumber(rVals[0]) + " + " + fmtNumber(rVals[1]) + ") = " + fmtNumber(req) + " Ω.");
      }
      b.unitWhy = {"بما أن الجهد (V) متساوٍ على جميع الفروع، نحسب تيار كل فرع بـ (I₁ = V ÷ R₁)."};
      b.commonMistakes = {
          "نسيان قلب الكسر في الخطوة الأخيرة (ترك الجواب بصيغة 1/Req بدل Req).",
          "إذا طلعت Req أكبر من أصغر مقاومة فالحل فيه خطأ."
      };
      b.selfCheck = {
          "هل المقاومة المكافئة " + fmtNumber(req) + " Ω أصغر من أصغر مقاومة (" + fmtNumber(minR) + " Ω)؟",
          "نعم، دائماً أصغر!",
          "إضافة مسارات متوازية تقلل المقاومة الكلية."
      };
      return b;
    }

    case LawCalcTab::Emf: {
      double emf = ctx.q > 0.0 ? ctx.workJ / ctx.q : 0.0;
      b.physicalIdea =
          "القوة الدافعة الكهربائية (emf) ليست قوة ميكانيكية بالنيوتن! بل هي مقدار الطاقة (الشغل) التي تمنحها البطارية لكل كولوم واحد من الشحنة.";
      b.mathTricks = {
          "المثلث البسيط: (W) الشغل فوق، و(emf) و(q) تحت.",
          "لإيجاد emf نقسم مباشرة: " + fmtNumber(ctx.workJ) + " ÷ " + fmtNumber(ctx.q) + " = " + fmtNumber(emf) + " V.",
          "إذا طلب الشغل (W): اضرب طرفين في وسطين → W = emf × q."
      };
      b.unitWhy = {"الفولت (V) يعادل جول على كولوم (J/C)."};
      b.commonMistakes = {
          "كتابة وحدة نيوتن (N) بالخطأ بسبب كلمة \"القوة\" في اسمها — وحدتها الفولت (V).",
          "عكس القسمة إلى (q ÷ W) بدلاً من (W ÷ q)."
      };
      b.selfCheck = {
          "إذا كانت emf = " + fmtNumber(emf) + " V وشحنة q = " + fmtNumber(ctx.q * 3.0) + " C، فما الشغل المكتسب؟",
          fmtNumber(emf * ctx.q * 3.0) + " J",
          "باستعمال W = emf × q."
      };
      return b;
    }

    case LawCalcTab::Power: {
      double pW = ctx.voltage * ctx.current;
      double pKw = pW / 1000.0;
      double eKwh = pKw * ctx.hours;
      b.physicalIdea =
          "القدرة (P) هي سرعة استهلاك الجهاز للكهرباء في الثانية الواحدة. أما الطاقة (E) فهي مجموع ما استهلكه الجهاز خلال زمن تشغيله.";
      b.mathTricks = {
          "القدرة بالواط: P = " + fmtNumber(ctx.current) + " × " + fmtNumber(ctx.voltage) + " = " + fmtNumber(pW) + " W.",
          "تحويل الواط إلى كيلوواط: " + fmtNumber(pW) + " ÷ 1000 = " + fmtNumber(pKw) + " kW.",
          "الكلفة: (" + fmtNumber(pKw) + " × " + fmtNumber(ctx.hours) + " × " + fmtNumber(ctx.priceDinar) + ") = " + fmtNumber(eKwh * ctx.priceDinar) + " دينار."
      };
      b.unitWhy = {
          "دائرة الكهرباء تحسب الطاقة بوحدة (kW·h) في مسائل الكلفة.",
          "أما إذا طلب الطاقة بالجول (J): أبقِ القدرة بالواط (W) وحوّل الزمن إلى ثوانٍ (s)."
      };
      b.commonMistakes = {
          "نسيان قسمة القدرة على 1000 عند حساب كلفة الكهرباء!",
          "الخلط بين الزمن بالساعات (kW·h) والزمن بالثواني (J)."
      };
      b.selfCheck = {
          "إذا شغّلنا نفس الجهاز لمدة (" + fmtNumber(ctx.hours * 2.0) + ") ساعة، كم تصبح الكلفة؟",
          fmtNumber(eKwh * 2.0 * ctx.priceDinar) + " دينار",
          "الكلفة تتناسب طردياً مع زمن التشغيل."
      };
      return b;
    }

    case LawCalcTab::Transformer: {
      double ratio = ctx.n1 > 0.0 ? ctx.n2 / ctx.n1 : 0.0;
      double v2 = ctx.voltage * ratio;
      bool isStepUp = ctx.n2 > ctx.n1;
      b.physicalIdea =
          "المحولة الكهربائية ترفع الفولطية أو تخفضها بالاعتماد على نسبة عدد اللفات بين الملف الثانوي (N₂) والابتدائي (N₁).";
      b.mathTricks = {
          "احذف الأصفار المتشابهة لتبسيط النسبة: N₂/N₁ = " + fmtNumber(ctx.n2) + "/" + fmtNumber(ctx.n1) + " = " + fmtNumber(ratio) + ".",
          "طرفين في وسطين: V₂ = V₁ × (N₂/N₁) = " + fmtNumber(ctx.voltage) + " × " + fmtNumber(ratio) + " = " + fmtNumber(v2) + " V.",
          "لكفاءة المحولة (" + fmtNumber(ctx.efficiencyPct) + "%): اقسم على 100 عند الضرب في P₁ لإيجاد P₂."
      };
      b.unitWhy = {
          "نسبة اللفات (N₂/N₁) ليس لها وحدة، وتأخذ V₂ نفس وحدة V₁.",
          "المحولة لا تعمل بالتيار المستمر (DC) لأن الفيض المغناطيسي يكون ثابتاً!"
      };
      b.commonMistakes = {
          "قلب النسبة ووضع (N₁/N₂) بدلاً من (N₂/N₁) عند حساب V₂.",
          "استخدام معادلة التيار مع اللفات بشكل طردي — التيار عكسي مع اللفات: (I₁/I₂ = N₂/N₁)."
      };
      b.selfCheck = {
          "بما أن N₂ = " + fmtNumber(ctx.n2) + " و N₁ = " + fmtNumber(ctx.n1) + "، هل هذه المحولة رافعة أم خافضة للفولطية؟",
          isStepUp ? "رافعة للفولطية (وخافضة للتيار)" : (ctx.n2 < ctx.n1 ? "خافضة للفولطية (ورافعة للتيار)" : "متكافئة (عزل)"),
          isStepUp ? "لأن N₂ > N₁." : "لأن N₂ < N₁."
      };
      return b;
    }
  }
  return b;
}

std::string buildPracticeProblem(const LawInputContext& ctx) {
  switch (ctx.tab) {
    case LawCalcTab::Electrons: {
      int nMul = pickRandom<int>({2, 3, 4, 5, 8});
      double q = nMul * 1.6;
      return "مسألة تدريبية (الفصل 1 — عدد الإلكترونات):\n"
             "عند فقدان جسم شحنة مقدارها (" + fmtNumber(q) + " × 10⁻⁹ C)، احسب عدد الإلكترونات المفقودة (e = 1.6 × 10⁻¹⁹ C).\n"
             "الحل للتحقق: " + std::to_string(nMul) + " × 10¹⁰ إلكترون.";
    }
    case LawCalcTab::Coulomb: {
      int q1 = pickRandom<int>({2, 4, 6});
      int q2 = pickRandom<int>({3, 5, 8});
      int rCm = pickRandom<int>({10, 30});
      double rM = rCm / 100.0;
      double ans = (9e9 * q1 * 1e-6 * q2 * 1e-6) / (rM * rM);
      return "مسألة تدريبية (الفصل 1 — قانون كولوم):\n"
             "شحنتان نقطيتان q₁ = +" + std::to_string(q1) + " µC و q₂ = -" + std::to_string(q2) +
             " µC على بعد r = " + std::to_string(rCm) + " cm. احسب القوة الكهربائية ونوعها.\n"
             "الحل للتحقق: القوة ≈ " + fmtNumber(ans) + " N ونوعها تجاذب.";
    }
    case LawCalcTab::Field: {
      int q = pickRandom<int>({2, 4, 5});
      int f = q * pickRandom<int>({3, 4, 6});
      return "مسألة تدريبية (الفصل 1 — المجال الكهربائي):\n"
             "شحنة اختبارية (+ " + std::to_string(q) + " µC) أثرت فيها قوة (" + std::to_string(f) + " N). احسب المجال الكهربائي.\n"
             "الحل للتحقق: E = " + std::to_string(f / q) + " × 10⁶ N/C.";
    }
    case LawCalcTab::Current: {
      int mins = pickRandom<int>({1, 2, 3});
      double q = mins * 60.0 * pickRandom<double>({0.5, 1.0, 2.0});
      return "مسألة تدريبية (الفصل 3 — شدة التيار):\n"
             "يمر خلال موصل شحنة (" + fmtNumber(q) + " C) خلال (" + std::to_string(mins) + " دقيقة). احسب شدة التيار.\n"
             "الحل للتحقق: I = " + fmtNumber(q / (mins * 60.0)) + " A.";
    }
    case LawCalcTab::Ohm: {
      int r = pickRandom<int>({3, 4, 6, 8});
      int i = pickRandom<int>({2, 3, 4});
      int v = r * i;
      return "مسألة تدريبية (الفصل 3 — قانون أوم):\n"
             "مصباح مقاومته (" + std::to_string(r) + " Ω) وفرق جهده (" + std::to_string(v) + " V). احسب التيار.\n"
             "الحل للتحقق: I = " + std::to_string(i) + " A.";
    }
    case LawCalcTab::Resistors: {
      if (ctx.connection == ConnectionType::Series) {
        int a = pickRandom<int>({2, 4, 5});
        int b = pickRandom<int>({4, 6, 7});
        int req = a + b;
        int v = req * pickRandom<int>({2, 3});
        return "مسألة تدريبية (الفصل 3 — ربط التوالي):\n"
               "مقاومتان R₁ = " + std::to_string(a) + " Ω و R₂ = " + std::to_string(b) +
               " Ω على التوالي مع مصدر (" + std::to_string(v) + " V). احسب Req و I.\n"
               "الحل للتحقق: Req = " + std::to_string(req) + " Ω و I = " + std::to_string(v / req) + " A.";
      }
      struct Pair { int a, b, req; };
      auto p = pickRandom<Pair>({{6, 12, 4}, {6, 3, 2}, {9, 18, 6}, {4, 12, 3}});
      int v = p.req * pickRandom<int>({2, 3, 4});
      return "مسألة تدريبية (الفصل 3 — ربط التوازي):\n"
             "مقاومتان R₁ = " + std::to_string(p.a) + " Ω و R₂ = " + std::to_string(p.b) +
             " Ω على التوازي عبر (" + std::to_string(v) + " V). احسب Req و I_total.\n"
             "الحل للتحقق: Req = " + std::to_string(p.req) + " Ω و I_total = " + std::to_string(v / p.req) + " A.";
    }
    case LawCalcTab::Emf: {
      int q = pickRandom<int>({5, 10, 15});
      double emf = pickRandom<double>({1.5, 6.0, 12.0});
      double w = q * emf;
      return "مسألة تدريبية (الفصل 4 — emf):\n"
             "انسابت شحنة (" + std::to_string(q) + " C) واكتسبت طاقة (" + fmtNumber(w) + " J). احسب emf.\n"
             "الحل للتحقق: emf = " + fmtNumber(emf) + " V.";
    }
    case LawCalcTab::Power: {
      int pW = pickRandom<int>({500, 1000, 1500, 2000});
      int h = pickRandom<int>({2, 3, 4});
      int price = 100;
      double cost = (pW / 1000.0) * h * price;
      return "مسألة تدريبية (الفصل 5 — القدرة وكلفة الطاقة):\n"
             "سخان قدرته (" + std::to_string(pW) + " W) عمل لمدة (" + std::to_string(h) + " ساعات) بسعر (" +
             std::to_string(price) + " دينار/kWh). احسب الكلفة.\n"
             "الحل للتحقق: الكلفة = " + fmtNumber(cost) + " دينار.";
    }
    case LawCalcTab::Transformer: {
      int n1 = pickRandom<int>({500, 1000, 2000});
      int n2 = n1 / 2;
      int v1 = 220;
      return "مسألة تدريبية (الفصل 7 — المحولة الكهربائية):\n"
             "محولة مثالية N₁ = " + std::to_string(n1) + " و N₂ = " + std::to_string(n2) +
             "، رُبطت بمصدر (" + std::to_string(v1) + " V). احسب V₂ ونوع المحولة.\n"
             "الحل للتحقق: V₂ = " + fmtNumber(v1 * 0.5) + " V (خافضة للفولطية).";
    }
  }
  return "";
}

std::string generateLocalLawTutorReply(const std::string& question, const LawInputContext& ctx) {
  LawTutorBreakdown b = buildLawBreakdown(ctx);

  if (containsAny(question, {"مسأل", "مسال", "سؤال", "تمرين", "اختبر", "مثال", "تدريب"})) {
    return buildPracticeProblem(ctx);
  }
  if (containsAny(question, {"تحويل", "وحد", "مايكرو", "نانو", "ملي", "سنتيمتر", "دقيق", "ساع", "كيلوواط"})) {
    return "تحويل الوحدات في «" + ctx.solution.lawName + "»:\n• " + joinStrings(b.unitWhy, "\n• ") +
           "\n\nتذكير سريع:\n• ملي (m) = × 10⁻³  |  مايكرو (µ) = × 10⁻⁶  |  نانو (n) = × 10⁻⁹  |  بيكو (p) = × 10⁻¹²\n"
           "• cm ← m: × 10⁻² (÷ 100)  |  min ← s: × 60";
  }
  if (containsAny(question, {"خطأ", "اخط", "أخط", "وزار", "فخ", "تنب", "انتب", "نسيان"})) {
    return "أكثر الأخطاء شيوعاً بالوزاري في «" + ctx.solution.lawName + "»:\n• " + joinStrings(b.commonMistakes, "\n• ");
  }
  if (containsAny(question, {"رياض", "حساب", "خطو", "ضرب", "قسم", "أس", "تربيع", "مقام", "كسر", "طرفين", "وسطين"})) {
    std::ostringstream oss;
    oss << "تبسيط الحساب الرياضياتي لـ «" << ctx.solution.lawName << "»:\n";
    for (std::size_t i = 0; i < b.mathTricks.size(); ++i) {
      oss << (i + 1) << ". " << b.mathTricks[i] << "\n";
    }
    oss << "\nالناتج من معطياتك الحالية: " << ctx.solution.resultValue << " " << ctx.solution.resultUnit;
    return oss.str();
  }
  if (containsAny(question, {"فيزي", "معن", "فكر", "ليش", "لماذا", "تعريف", "وضح", "اشرح"})) {
    std::ostringstream oss;
    oss << "الفكرة الفيزيائية ببساطة لـ «" << ctx.solution.lawName << "»:\n" << b.physicalIdea << "\n\nخطوات الحل:\n";
    for (std::size_t i = 0; i < ctx.solution.steps.size(); ++i) {
      oss << (i + 1) << ". " << ctx.solution.steps[i].label;
      if (!ctx.solution.steps[i].formula.empty()) oss << " (" << ctx.solution.steps[i].formula << ")";
      oss << "\n";
    }
    oss << "\nتحقق سريع: " << b.selfCheck.question;
    return oss.str();
  }

  std::string out = "ملخص مبسط لـ «" + ctx.solution.lawName + "»:\n\n1) الفكرة الفيزيائية:\n" + b.physicalIdea + "\n\n2) أسهل طريقة للحساب:\n";
  if (!b.mathTricks.empty()) out += "• " + b.mathTricks[0] + "\n";
  if (b.mathTricks.size() > 1) out += "• " + b.mathTricks[1] + "\n";
  out += "\n3) الناتج الحالي: " + ctx.solution.resultValue + " " + ctx.solution.resultUnit;
  return out;
}

} // namespace physics_lab
