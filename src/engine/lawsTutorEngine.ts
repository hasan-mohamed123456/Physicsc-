/**
 * Smart Local Physics & Math Step-by-Step Tutor Engine
 * Tailored for Grade 3 Intermediate — Iraqi Curriculum («فيزياء الثالث المتوسط»).
 * Generates accurate, simplified physical meanings, arithmetic breakdowns
 * (powers of ten, decimals, fractions, cross-multiplication), unit conversions,
 * common ministerial mistakes, and fresh practice problems using live inputs.
 */

import { PHYSICS_CONSTANTS, PhysicsSolution, unitMultiplierCharge, unitMultiplierLength } from './physicsEngine';

export type LawCalcTab =
  | 'electrons'
  | 'coulomb'
  | 'field'
  | 'current'
  | 'ohm'
  | 'resistors'
  | 'emf'
  | 'power'
  | 'transformer';

export interface LawInputContext {
  tab: LawCalcTab;
  solution: PhysicsSolution;
  inputs: Record<string, string | number | boolean | number[]>;
}

export interface LawTutorBreakdown {
  physicalIdea: string;
  mathTricks: string[];
  unitWhy: string[];
  commonMistakes: string[];
  selfCheck: {
    question: string;
    answer: string;
    reason: string;
  };
}

function fmtNum(val: number, d = 4): string {
  if (!Number.isFinite(val)) return 'غير معرّف';
  if (val === 0) return '0';
  const abs = Math.abs(val);
  if (abs >= 1e6 || abs < 1e-3) {
    const exp = Math.floor(Math.log10(abs));
    const m = (val / Math.pow(10, exp)).toFixed(2).replace(/\.?0+$/, '');
    return `${m} × 10^${exp}`;
  }
  return Number(val.toFixed(d)).toString();
}

function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

function lcm(a: number, b: number): number {
  if (!a || !b) return 1;
  return Math.abs(Math.round(a * b)) / gcd(a, b);
}

export function buildLawBreakdown(ctx: LawInputContext): LawTutorBreakdown {
  const { tab, inputs } = ctx;

  switch (tab) {
    case 'electrons': {
      const q = Number(inputs.q ?? 1.6);
      const unit = String(inputs.unit ?? 'uC') as 'C' | 'mC' | 'uC' | 'nC' | 'pC';
      const mult = unitMultiplierCharge(unit);
      const qAbs = Math.abs(q);
      const qC = qAbs * mult.factor;
      const n = qC / PHYSICS_CONSTANTS.ELECTRON_CHARGE;
      const expDiff =
        unit === 'mC' ? '-3 - (-19) = +16'
          : unit === 'uC' ? '-6 - (-19) = +13'
            : unit === 'nC' ? '-9 - (-19) = +10'
              : unit === 'pC' ? '-12 - (-19) = +7'
                : '0 - (-19) = +19';

      return {
        physicalIdea:
          'الشحنة الكهربائية لا تأتي بشكل مستمر، بل هي عبارة عن حزم صغيرة هي الإلكترونات. يعني إذا فقد الجسم أو اكتسب شحنة مقدارها (q)، فعدد الإلكترونات يساوي الشحنة الكلية مقسومة على شحنة إلكترون واحد.',
        mathTricks: [
          'عند القسمة على قوة للعشرة (10⁻¹⁹)، اصعدها للبسط فتتحول إشارتها إلى موجب (10⁺¹⁹).',
          `هنا نطرح/نجمع الأسس: ${expDiff}.`,
          `لتبسيط الفارزة العشرية: اقسم (${qAbs} ÷ 1.6) بضرب البسط والمقام في 10 فتصبح (${Number((qAbs * 10).toFixed(2))} ÷ 16 = ${fmtNum(qAbs / 1.6)}).`,
        ],
        unitWhy: [
          unit === 'C'
            ? 'الشحنة أصلاً بالكولوم (C)، فتتطابق مع وحدة شحنة الإلكترون (C) وتُختصران مباشرة.'
            : `حوّلنا من (${unit}) إلى الكولوم (C) بضرب الرقم في (${mult.label}) لأن شحنة الإلكترون مقاسة بالكولوم (1.6 × 10⁻¹⁹ C) ولا يجوز قسمة وحدات مختلفة.`,
        ],
        commonMistakes: [
          'نسيان تحويل المايكرو (µC = 10⁻⁶) أو النانو (nC = 10⁻⁹) إلى كولوم قبل القسمة.',
          'الخطأ في إشارة الأس عند رفعه من المقام: 10⁻¹⁹ في المقام تصبح 10⁺¹⁹ في البسط وليس سالبة!',
          'وضع وحدة "كولوم" للناتج — انتبه! عدد الإلكترونات هو عدد مجرد (إلكترون).',
        ],
        selfCheck: {
          question: `لو تضاعفت شحنة الجسم من (${qAbs} ${unit}) إلى (${qAbs * 2} ${unit})، فماذا يحدث لعدد الإلكترونات؟`,
          answer: `يتضاعف إلى (${fmtNum(n * 2)} إلكترون)`,
          reason: 'لأن العلاقة بين عدد الإلكترونات (n) والشحنة (q) علاقة طردية عند ثبوت (e).',
        },
      };
    }

    case 'coulomb': {
      const q1 = Number(inputs.q1 ?? 4);
      const q2 = Number(inputs.q2 ?? -6);
      const u1 = String(inputs.u1 ?? 'uC') as 'C' | 'mC' | 'uC' | 'nC' | 'pC';
      const u2 = String(inputs.u2 ?? 'uC') as 'C' | 'mC' | 'uC' | 'nC' | 'pC';
      const r = Number(inputs.r ?? 10);
      const rUnit = String(inputs.rUnit ?? 'cm') as 'm' | 'cm' | 'mm';
      const m1 = unitMultiplierCharge(u1);
      const m2 = unitMultiplierCharge(u2);
      const mr = unitMultiplierLength(rUnit);
      const rM = Math.max(1e-6, Math.abs(r) * mr.factor);
      const prodQ = Math.abs(q1) * Math.abs(q2);
      const q1C = Math.abs(q1) * m1.factor;
      const q2C = Math.abs(q2) * m2.factor;
      const F = (PHYSICS_CONSTANTS.COULOMB_K * q1C * q2C) / (rM * rM);

      return {
        physicalIdea:
          'قانون كولوم يقيس مقدار القوة (تجاذب أو تنافر) بين شحنتين نقطيتين. كلما كبرت الشحنتان زادت القوة، وكلما ابتعدتا عن بعضهما تقل القوة بمعدل التربيع (يعني البعد يتضاعف → القوة تقل للربع!).',
        mathTricks: [
          `لا نعوّض الإشارة السالبة للشحنة داخل القانون! نأخذ المقدار فقط: |${q1}| × |${q2}| = ${prodQ}، ثم نحدد النوع (متشابهة = تنافر، مختلفة = تجاذب).`,
          `اضرب الأرقام وحدها أولاً: 9 × ${Math.abs(q1)} × ${Math.abs(q2)} = ${fmtNum(9 * prodQ)}، ثم اجمع أسس العشرة في البسط.`,
          `قبل تربيع البعد حوّله للمتر: r = ${fmtNum(rM)} m، ثم ربّع القيمة: r² = (${fmtNum(rM)})² = ${fmtNum(rM * rM)} m².`,
          'عند رفع أس العشرة من المقام إلى البسط، اعكس إشارته دائماً (مثلاً 10⁻² تصبح 10⁺²).',
        ],
        unitWhy: [
          `ثابت كولوم k = 9 × 10⁹ مقاس بوحدة (N·m²/C²)، لذلك لازم الشحنات تكون بالكولوم (C) والبعد يكون بالمتر (m) حتى تختصر الوحدات ويبقى النيوتن (N) فقط.`,
          rUnit === 'cm' ? `للتحويل من cm إلى m نضرب في 10⁻² (أو نقسم على 100): ${r} ÷ 100 = ${fmtNum(rM)} m.` : `العمل على وحدة (${rUnit}) يتطلب تحويلها إلى المتر (${mr.label}).`,
        ],
        commonMistakes: [
          'نسيان تربيع البعد (r²) — هذا أكثر خطأ متكرر في الامتحان الوزاري!',
          'تربيع السنتيمتر قبل تحويله إلى متر، أو نسيان أن (10⁻²)² = 10⁻⁴ وليس 10⁻².',
          'إدخال إشارة الشحنة السالبة في الضرب واستخراج قوة سالبة (القوة مقدار موجب ونذكر نوعها تجاذب/تنافر).',
        ],
        selfCheck: {
          question: `إذا قلّ البعد بين الشحنتين إلى النصف (من ${r} ${rUnit} إلى ${r / 2} ${rUnit})، كم تصبح القوة الجديدة؟`,
          answer: `${fmtNum(F * 4)} N (تزداد 4 أضعاف)`,
          reason: 'لأن القوة تتناسب عكسياً مع مربع البعد (1 / (1/2)² = 4).',
        },
      };
    }

    case 'field': {
      const F = Number(inputs.F ?? 12);
      const q = Number(inputs.q ?? 3);
      const unit = String(inputs.unit ?? 'uC') as 'C' | 'mC' | 'uC' | 'nC' | 'pC';
      const mult = unitMultiplierCharge(unit);
      const qC = Math.abs(q) * mult.factor;
      const E = qC > 0 ? F / qC : 0;

      return {
        physicalIdea:
          'المجال الكهربائي يخبرنا عن شدة تأثير القوة الكهربائية على كل كولوم واحد من الشحنة الاختبارية الموضوعة في تلك النقطة.',
        mathTricks: [
          `افصل الرقم عن الأس: احسب أولاً (${F} ÷ ${Math.abs(q)} = ${fmtNum(Math.abs(q) > 0 ? F / Math.abs(q) : 0)}).`,
          unit !== 'C'
            ? `ثم ارفع أس المقام (${mult.label}) للبسط مع عكس الإشارة (مثلاً 10⁻⁶ تصبح 10⁺⁶).`
            : 'الشحنة بالكولوم جاهزة بدون أسس، قسمة اعتيادية مباشرة.',
          'لو احتجت القوة (F) بدلاً من المجال: استعمل المثلث واضرب (F = E × q).',
        ],
        unitWhy: [
          `وحدة المجال الكهربائي هي (N/C)، لذا يجب أن تكون القوة بالنيوتن والشحنة بالكولوم. حوّلنا ${q} ${unit} إلى ${fmtNum(qC)} C.`,
        ],
        commonMistakes: [
          'عكس القانون وكتابة (q / F) بدلاً من (F / q) — تذكر أن النيوتن (N) دائماً فوق والكولوم (C) تحت!',
          'نسيان عكس إشارة أس الشحنة عند نقله من المقام إلى البسط.',
        ],
        selfCheck: {
          question: `إذا كانت E = ${fmtNum(E)} N/C، فما القوة المؤثرة في شحنة مقدارها (${Math.abs(q) * 2} ${unit})؟`,
          answer: `${fmtNum(F * 2)} N`,
          reason: 'لأن F = E × q، فمضاعفة الشحنة في نفس المجال تضاعف القوة.',
        },
      };
    }

    case 'current': {
      const q = Number(inputs.q ?? 1.2);
      const qUnit = String(inputs.qUnit ?? 'C') as 'C' | 'mC' | 'uC' | 'nC' | 'pC';
      const t = Number(inputs.t ?? 4);
      const tUnit = String(inputs.tUnit ?? 's') as 's' | 'min' | 'h';
      const tS = tUnit === 'min' ? t * 60 : tUnit === 'h' ? t * 3600 : t;
      const qC = q * unitMultiplierCharge(qUnit).factor;
      const I = tS > 0 ? qC / tS : 0;

      return {
        physicalIdea:
          'شدة التيار الكهربائي تشبه سرعة تدفق الماء في أنبوب: هي كمية الشحنة الكهربائية التي تعبر مقطعاً من السلك خلال ثانية واحدة فقط.',
        mathTricks: [
          `لو كان السؤال يطلب الشحنة (q) استخدم طريقة (طرفين في وسطين): q = I × t.`,
          tUnit !== 's'
            ? `أول خطوة قبل القسمة: حوّل الزمن للثواني (${t} × ${tUnit === 'min' ? '60' : '3600'} = ${tS} s).`
            : `الزمن جاهز بالثواني (${tS} s).`,
          `لإزالة الفارزة في البسط (${q}): اضرب البسط والمقام في 10 فتسهل القسمة الذهنية.`,
        ],
        unitWhy: [
          'الأمبير (A) معرّف علمياً بأنه (كولوم واحد لكل ثانية: A = C/s)، لذلك لا يجوز أبداً إبقاء الزمن بالدقائق أو الساعات!',
        ],
        commonMistakes: [
          'استخدام الزمن بالدقيقة (min) مباشرة دون الضرب في 60 — فخ وزاري شهير جداً!',
          'الخلط بين ضرب (q = I × t) وقسمة (I = q / t). تذكر أن الشحنة (q) هي الأكبر وتكون في أعلى المثلث.',
        ],
        selfCheck: {
          question: `إذا استمر هذا التيار (${fmtNum(I)} A) مدة دقيقتين (120 ثانية)، ما كمية الشحنة الكلية المارة؟`,
          answer: `${fmtNum(I * 120)} C`,
          reason: 'نطبق q = I × t ونضرب التيار في 120 ثانية.',
        },
      };
    }

    case 'ohm': {
      const mode = String(inputs.mode ?? 'I') as 'I' | 'V' | 'R';
      const v = Number(inputs.v ?? 12);
      const i = Number(inputs.i ?? 2);
      const r = Number(inputs.r ?? 6);
      const resText = mode === 'I' ? `I = ${v} ÷ ${r} = ${fmtNum(r ? v / r : 0)} A`
        : mode === 'R' ? `R = ${v} ÷ ${i} = ${fmtNum(i ? v / i : 0)} Ω`
          : `V = ${i} × ${r} = ${fmtNum(i * r)} V`;

      return {
        physicalIdea:
          'قانون أوم هو أهم علاقة بالكهرباء: البطارية تدفع الشحنات (فرق الجهد V)، والمقاومة تعيقها (R)، والتيار هو الناتج (I). كلما زادت المقاومة يقل التيار.',
        mathTricks: [
          'استخدم "مثلث قانون أوم": ضع (V) في القمة، و(I) و(R) في الأسفل.',
          'غطِّ المجهول بإصبعك: إذا أردت (V) اضرب (I × R)، وإذا أردت (I) اقسم (V ÷ R)، وإذا أردت (R) اقسم (V ÷ I).',
          `التطبيق المباشر على أرقامك الآن: ${resText}.`,
          'عند القسمة على عدد عشري مثل (0.5)، اضرب البسط والمقام في 10 أو تذكر أن القسمة على 0.5 تعني الضرب في 2!',
        ],
        unitWhy: [
          'قانون أوم يعمل بالوحدات الأساسية فقط: الفولت (V)، الأمبير (A)، والأوم (Ω). إذا أعطاك السؤال ملي أمبير (mA) اضرب في 10⁻³ أولاً.',
        ],
        commonMistakes: [
          'الخطأ في ترتيب القسمة وكتابة (R / V) بدلاً من (V / R). دائماً الفولت (V) في البسط!',
          'نسيان كتابة الوحدة النهائية (A للتيار، V للفولت، Ω للمقاومة) — يُخصم عليها درجات في الوزاري.',
        ],
        selfCheck: {
          question: `إذا ثبتنا الجهد (${v} V) وزدنا المقاومة إلى الضعف، ماذا يحدث للتيار؟`,
          answer: 'يقل التيار إلى النصف',
          reason: 'لأن التيار يتناسب عكسياً مع المقاومة عند ثبوت فرق الجهد.',
        },
      };
    }

    case 'resistors': {
      const conn = String(inputs.connection ?? 'parallel') as 'series' | 'parallel';
      const rVals = Array.isArray(inputs.rValues) ? (inputs.rValues as number[]).filter((x) => x > 0) : [6, 12];
      const vTotal = Number(inputs.vTotal ?? 12);

      if (conn === 'series') {
        if (rVals.length === 0) {
          return {
            physicalIdea:
              'في ربط التوالي، للتيار طريق واحد فقط يمر عبر جميع المقاومات، لذلك التيار متساوٍ بكل مكان. أدخل قيمة موجبة لمقاومة واحدة على الأقل لبدء الشرح.',
            mathTricks: ['أدخل قيماً موجبة للمقاومات (مثلاً 4 Ω و 8 Ω) لحساب المقاومة المكافئة بالجمع المباشر.'],
            unitWhy: ['المقاومة تُقاس بالأوم (Ω) ويجب أن تكون قيمة موجبة أكبر من الصفر.'],
            commonMistakes: ['استخدام قانون المقلوب (1/Req) بالخطأ في ربط التوالي.'],
            selfCheck: {
              question: 'في ربط التوالي لمقاومتين 4 Ω و 6 Ω، ما المقاومة المكافئة؟',
              answer: '10 Ω',
              reason: 'في التوالي نجمع المقاومات مباشرة: Req = 4 + 6 = 10 Ω.',
            },
          };
        }
        const req = rVals.reduce((a, b) => a + b, 0);
        const iT = req > 0 ? vTotal / req : 0;
        return {
          physicalIdea:
            'في ربط التوالي، للتيار طريق واحد فقط يمر عبر جميع المقاومات، لذلك التيار متساوٍ بكل مكان، بينما يتوزع فرق الجهد (كل مقاومة تأخذ حصة حسب كبرها).',
          mathTricks: [
            `أسهل حساب: المقاومة المكافئة مجرد جمع عادي (${rVals.join(' + ')} = ${fmtNum(req)} Ω).`,
            `الخطوة الثانية: احسب التيار الكلي من قانون أوم: I = V ÷ Req = ${vTotal} ÷ ${fmtNum(req)} = ${fmtNum(iT)} A.`,
            'للتأكد من صحة حلك في الامتحان: اجمع الجهود الفرعية (V₁ + V₂ + ...)، يجب أن يساوي الجهد الكلي بالضبط!',
          ],
          unitWhy: [
            'تأكد أن جميع المقاومات بالأوم (Ω) قبل جمعها، والفولتية بالفولت (V) ليخرج التيار بالأمبير (A).',
          ],
          commonMistakes: [
            'استخدام قانون المقلوب (1/Req) بالخطأ في ربط التوالي.',
            'اعتقاد أن فرق الجهد متساوٍ في التوالي (المتساوي هو التيار، والجهد هو الذي يُجمع!).',
          ],
          selfCheck: {
            question: `في هذا الربط (توالي)، هل سيكون التيار المار في المقاومة الأولى مساوياً للتيار في المقاومة الثانية؟`,
            answer: `نعم، كلاهما يساوي ${fmtNum(iT)} A`,
            reason: 'لأن هناك مساراً واحداً فقط للشحنات الكهربائية في ربط التوالي.',
          },
        };
      }

      // Parallel
      if (rVals.length === 0) {
        return {
          physicalIdea:
            'في ربط التوازي، لكل مقاومة سلك خاص متصل مباشرة بالبطارية، لذلك فرق الجهد متساوٍ للجميع. أدخل قيمة موجبة لمقاومة واحدة على الأقل لبدء الشرح الحسابي.',
          mathTricks: ['أدخل قيماً موجبة للمقاومات (مثلاً 6 Ω و 12 Ω) لتظهر لك خطوات توحيد المقامات وقلب الكسر.'],
          unitWhy: ['المقاومة تُقاس بالأوم (Ω) ويجب أن تكون قيمة موجبة أكبر من الصفر.'],
          commonMistakes: ['نسيان قلب الكسر في الخطوة الأخيرة (ترك الناتج 1/Req بدل Req).'],
          selfCheck: {
            question: 'ماذا يحدث للمقاومة المكافئة عند ربط مقاومتين متساويتين (مثل 6 Ω و 6 Ω) على التوازي؟',
            answer: 'تصبح نصف إحداهما (3 Ω)',
            reason: 'في التوازي لمقاومتين متساويتين: Req = R / n = 6 / 2 = 3 Ω.',
          },
        };
      }
      const common = rVals.length >= 2 ? rVals.reduce((acc, val) => lcm(acc, val), 1) : rVals[0] || 1;
      const numSum = rVals.reduce((acc, val) => acc + common / val, 0);
      const req = numSum > 0 ? common / numSum : 0;
      const iT = req > 0 ? vTotal / req : 0;

      return {
        physicalIdea:
          'في ربط التوازي، لكل مقاومة سلك خاص متصل مباشرة بالبطارية، لذلك فرق الجهد متساوٍ للجميع! وبسبب كثرة المسارات يصبح مرور التيار أسهل، لذا تكون المقاومة المكافئة دائماً أصغر من أصغر مقاومة.',
        mathTricks: [
          `طريقة توحيد المقامات السهلة: المضاعف المشترك الأصغر بين (${rVals.join(' و ')}) هو (${Math.round(common)}).`,
          `نحوّل الكسور: 1/Req = (${rVals.map((x) => `${fmtNum(common / x)}/${Math.round(common)}`).join(' + ')}) = ${fmtNum(numSum)}/${Math.round(common)}.`,
          `أهم خطوة رياضياتية (اقلب الكسر!): لا تترك الناتج 1/Req! اقلبه فتصبح Req = ${Math.round(common)} ÷ ${fmtNum(numSum)} = ${fmtNum(req)} Ω.`,
          ...(rVals.length === 2
            ? [`خدعة سريعة لمقاومتين فقط (الضرب على الجمع): Req = (${rVals[0]} × ${rVals[1]}) ÷ (${rVals[0]} + ${rVals[1]}) = ${rVals[0] * rVals[1]} ÷ ${rVals[0] + rVals[1]} = ${fmtNum(req)} Ω!`]
            : []),
        ],
        unitWhy: [
          'بما أن الجهد (V) متساوٍ على جميع الفروع، نحسب تيار كل فرع بـ (I₁ = V ÷ R₁) ثم نجمع التيارات لنتحقق من التيار الكلي.',
        ],
        commonMistakes: [
          'نسيان قلب الكسر في الخطوة الأخيرة (ترك الجواب بصيغة 1/Req بدل Req) — هذا يضيع نصف درجة السؤال!',
          'التحقق السريع: إذا طلعت Req أكبر من أصغر مقاومة فحلك فيه خطأ بالتأكيد.',
        ],
        selfCheck: {
          question: `في ربط التوازي لمقاوماتك (${rVals.join('Ω, ')}Ω)، إذا كانت الإجابة الصحيحة ${fmtNum(req)} Ω، هل هي أصغر من أصغر مقاومة (${Math.min(...rVals)} Ω)؟`,
          answer: 'نعم، دائماً أصغر!',
          reason: 'إضافة مسارات متوازية تزيد من سهولة مرور التيار وتقلل المقاومة الكلية.',
        },
      };
    }

    case 'emf': {
      const w = Number(inputs.w ?? 20);
      const q = Number(inputs.q ?? 10);
      const emf = q > 0 ? w / q : 0;
      return {
        physicalIdea:
          'القوة الدافعة الكهربائية (emf) ليست قوة ميكانيكية بالنيوتن! بل هي مقدار الطاقة (الشغل) التي تمنحها البطارية لكل كولوم واحد من الشحنة لتدور في الدائرة.',
        mathTricks: [
          'المثلث البسيط: (W) الشغل فوق، و(emf) و(q) تحت.',
          `لإيجاد emf نقسم مباشرة: ${w} ÷ ${q} = ${fmtNum(emf)} V.`,
          'إذا طلب الشغل (W): اضرب طرفين في وسطين → W = emf × q.',
        ],
        unitWhy: [
          'الفولت (V) يعادل علمياً جول على كولوم (J/C)، لذا يجب أن يكون الشغل بالجول (J) والشحنة بالكولوم (C).',
        ],
        commonMistakes: [
          'كتابة وحدة نيوتن (N) بالخطأ بسبب كلمة "القوة" في اسمها — انتبه! وحدتها الفولت (V).',
          'عكس القسمة إلى (q ÷ W) بدلاً من (W ÷ q).',
        ],
        selfCheck: {
          question: `إذا أعطتك المسألة emf = ${fmtNum(emf)} V وشحنة q = ${q * 3} C، كيف تحسب الشغل المكتسب؟`,
          answer: `${fmtNum(emf * q * 3)} J`,
          reason: 'باستعمال ضرب الطرفين في الوسطين: W = emf × q.',
        },
      };
    }

    case 'power': {
      const v = Number(inputs.v ?? 220);
      const i = Number(inputs.i ?? 5);
      const hours = Number(inputs.hours ?? 2);
      const price = Number(inputs.price ?? 100);
      const pW = v * i;
      const pKw = pW / 1000;
      const eKwh = pKw * hours;

      return {
        physicalIdea:
          'القدرة (P) هي سرعة استهلاك الجهاز للكهرباء في الثانية الواحدة. أما الطاقة (E) فهي مجموع ما استهلكه الجهاز خلال زمن تشغيله، وهي التي ندفع ثمنها في قائمة الكهرباء!',
        mathTricks: [
          `أولاً نجد القدرة بالواط: P = ${i} × ${v} = ${fmtNum(pW)} W.`,
          `ثانياً نحول الواط إلى كيلوواط بقسمته على 1000 (نحرك الفارزة 3 مراتب لليسار): ${fmtNum(pW)} ÷ 1000 = ${fmtNum(pKw)} kW.`,
          `ثالثاً نحسب الكلفة: اضرب (${fmtNum(pKw)} × ${hours} ساعة × ${price} دينار) = ${fmtNum(eKwh * price)} دينار.`,
          'نصيحة حسابية: في مسائل الكلفة اختصر الأصفار من البسط والمقام (القسمة على 1000) قبل الضرب حتى يسهل الحساب!',
        ],
        unitWhy: [
          'دائرة الكهرباء تحسب الطاقة بوحدة (kW·h) وليس (W·s أو J). لذلك يجب تحويل القدرة إلى (kW) والزمن إلى ساعات (h) في مسائل الكلفة فقط.',
          'أما إذا طلب الطاقة بالجول (J): أبقِ القدرة بالواط (W) وحوّل الزمن إلى ثوانٍ (s).',
        ],
        commonMistakes: [
          'نسيان قسمة القدرة على 1000 عند حساب كلفة الكهرباء — هذا يضخم الناتج 1000 مرة!',
          'الخلط بين الزمن بالساعات (لمسائل الكلفة kW·h) والزمن بالثواني (لمسائل الطاقة بالجول J).',
        ],
        selfCheck: {
          question: `إذا شغّلنا نفس الجهاز (${fmtNum(pW)} W) لمدة (${hours * 2}) ساعة بدلاً من (${hours}) ساعة، كم تصبح الكلفة؟`,
          answer: `${fmtNum(eKwh * 2 * price)} دينار`,
          reason: 'الكلفة تتناسب طردياً مع زمن التشغيل.',
        },
      };
    }

    case 'transformer': {
      const n1 = Number(inputs.n1 ?? 6000);
      const n2 = Number(inputs.n2 ?? 300);
      const v1 = Number(inputs.v1 ?? 240);
      const eff = Number(inputs.eff ?? 95);
      const ratio = n1 > 0 ? n2 / n1 : 0;
      const v2 = v1 * ratio;
      const isStepUp = n2 > n1;

      return {
        physicalIdea:
          'المحولة الكهربائية ترفع الفولطية أو تخفضها بالاعتماد على نسبة عدد اللفات بين الملف الثانوي (N₂) والابتدائي (N₁). إذا زادت اللفات تزداد الفولطية (لكن يقل التيار حفاظاً على الطاقة!).',
        mathTricks: [
          `احذف الأصفار المتشابهة في البسط والمقام أولاً لتبسيط النسبة: N₂/N₁ = ${n2}/${n1} = ${fmtNum(ratio)}.`,
          `بقاعدة (طرفين في وسطين): V₂ = V₁ × (N₂/N₁) = ${v1} × ${fmtNum(ratio)} = ${fmtNum(v2)} V.`,
          `لكفاءة المحولة (${eff}%): لا تنسَ قسمة النسبة المئوية على 100 فتصبح (${eff / 100}) عند ضربها في P₁ لإيجاد P₂.`,
        ],
        unitWhy: [
          'نسبة اللفات (N₂/N₁) ليس لها وحدة (لفة تُختصر مع لفة). لذلك تأخذ V₂ نفس وحدة V₁ تلقائياً.',
          'انتبه: المحولة لا تعمل بالتيار المستمر (DC) إطلاقاً لأن الفيض المغناطيسي يكون ثابتاً!',
        ],
        commonMistakes: [
          'قلب النسبة ووضع (N₁/N₂) بدلاً من (N₂/N₁) عند حساب V₂.',
          'استخدام معادلة التيار مع اللفات بشكل طردي — انتبه! التيار عكسي مع اللفات: (I₁/I₂ = N₂/N₁) في المحولة المثالية.',
          'نسيان تحويل الكفاءة (η) إلى كسر عشري أو نسيان ضرب الكسر في 100 عند إيجاد η%.',
        ],
        selfCheck: {
          question: `بما أن N₂ = ${n2} و N₁ = ${n1}، هل هذه المحولة رافعة أم خافضة للفولطية؟`,
          answer: isStepUp ? 'رافعة للفولطية (وخافضة للتيار)' : n2 < n1 ? 'خافضة للفولطية (ورافعة للتيار)' : 'متكافئة (عزل)',
          reason: isStepUp ? 'لأن عدد لفات الملف الثانوي أكبر من الابتدائي (N₂ > N₁).' : 'لأن عدد لفات الملف الثانوي أقل من الابتدائي (N₂ < N₁).',
        },
      };
    }
  }
}

export function generateLocalLawTutorReply(question: string, ctx: LawInputContext): string {
  const b = buildLawBreakdown(ctx);
  const q = question.toLowerCase();

  // Practice problem request
  if (/مسأل|مسال|سؤال|تمرين|اختبر|مثال|تدريب/.test(q)) {
    return buildPracticeProblem(ctx);
  }

  // Unit conversion explanation
  if (/تحويل|وحد|مايكرو|نانو|ملي|سنتيمتر|دقيق|ساع|كيلوواط|ليش حول|ليش نضرب|ليش نقسم/.test(q)) {
    return `تحويل الوحدات في «${ctx.solution.lawName}»:\n• ${b.unitWhy.join('\n• ')}\n\nتذكير سريع للثالث المتوسط:\n• ملي (m) = × 10⁻³  |  مايكرو (µ) = × 10⁻⁶  |  نانو (n) = × 10⁻⁹  |  بيكو (p) = × 10⁻¹²\n• سنتيمتر (cm) ← متر (m): × 10⁻² (نقسم على 100)\n• دقيقة (min) ← ثانية (s): × 60`;
  }

  // Common ministerial mistakes
  if (/خطأ|اخط|أخط|وزار|فخ|تنب|انتب|نسيان/.test(q)) {
    return `أكثر الأخطاء شيوعاً بالوزاري في «${ctx.solution.lawName}»:\n• ${b.commonMistakes.join('\n• ')}`;
  }

  // Pure math / arithmetic / fractions / exponents / cross-multiplication
  if (/رياض|حساب|خطو|ضرب|قسم|اس |أس|تربيع|مقام|كسر|طرفين|وسطين|شلون|كيف احسب|بسط|فارز|اختص|صفر|10/.test(q)) {
    return `تبسيط الحساب الرياضياتي لـ «${ctx.solution.lawName}»:\n${b.mathTricks.map((t, i) => `${i + 1}. ${t}`).join('\n')}\n\nالناتج من معطياتك الحالية: ${ctx.solution.resultValue} ${ctx.solution.resultUnit}`;
  }

  // Physical meaning / conceptual
  if (/فيزي|معن|فكر|ليش|لماذا|تعريف|فائد|استنت|وضح|اشرح|شنو/.test(q)) {
    return `الفكرة الفيزيائية ببساطة لـ «${ctx.solution.lawName}»:\n${b.physicalIdea}\n\nخطوات الحل السريعة:\n${ctx.solution.steps.map((s, i) => `${i + 1}. ${s.label}${s.formula ? ` (${s.formula})` : ''}`).join('\n')}\n\nتحقق سريع: ${b.selfCheck.question}`;
  }

  // Default comprehensive mini-lesson
  return `ملخص مبسط لـ «${ctx.solution.lawName}»:\n\n1) الفكرة الفيزيائية:\n${b.physicalIdea}\n\n2) أسهل طريقة للحساب:\n• ${b.mathTricks[0]}\n${b.mathTricks[1] ? `• ${b.mathTricks[1]}` : ''}\n\n3) الناتج الحالي: ${ctx.solution.resultValue} ${ctx.solution.resultUnit}\n\nتگدر تسألني مثلاً: «شلون أوحّد المقامات؟» أو «ليش حوّلنا الوحدات؟» أو «اعطني مسألة مشابهة».`;
}

function buildPracticeProblem(ctx: LawInputContext): string {
  const rand = (arr: number[]) => arr[Math.floor(Math.random() * arr.length)];
  switch (ctx.tab) {
    case 'electrons': {
      const nMul = rand([2, 3, 4, 5, 8]);
      const q = nMul * 1.6;
      return `مسألة تدريبية (الفصل 1 — عدد الإلكترونات):\nعند فقدان جسم شحنة مقدارها (${q} × 10⁻⁹ C)، احسب عدد الإلكترونات التي فقدها الجسم (علماً أن e = 1.6 × 10⁻¹⁹ C).\n\nخطة الحل:\n1. اكتب القانون: n = q / e\n2. اقسم الرقم (${q} ÷ 1.6 = ${nMul}) واطرح الأسس (-9 - (-19) = +10).\n\nجرب بنفسك واكتب لي الناتج! (الحل النهائي للتحقق لاحقاً: ${nMul} × 10¹⁰ إلكترون).`;
    }
    case 'coulomb': {
      const q1 = rand([2, 4, 6]);
      const q2 = rand([3, 5, 8]);
      const rCm = rand([10, 30]);
      const rM = rCm / 100;
      const ans = (9e9 * q1 * 1e-6 * q2 * 1e-6) / (rM * rM);
      return `مسألة تدريبية (الفصل 1 — قانون كولوم):\nوضعت شحنتان نقطيتان q₁ = +${q1} µC و q₂ = -${q2} µC على بعد r = ${rCm} cm في الهواء. احسب مقدار القوة الكهربائية ونوعها.\n\nخطة الحل:\n1. حوّل الشحنات للكولوم (× 10⁻⁶) والبعد للمتر (r = ${rM} m).\n2. ربّع البعد أولاً: r² = ${fmtNum(rM * rM)} m².\n3. طبّق: F = k · |q₁|·|q₂| / r².\n\n(تحقق من حلك: القوة ≈ ${fmtNum(ans)} N ونوعها تجاذب).`;
    }
    case 'field': {
      const q = rand([2, 4, 5]);
      const f = q * rand([3, 4, 6]);
      return `مسألة تدريبية (الفصل 1 — المجال الكهربائي):\nشحنة كهربائية اختبارية مقدارها (+${q} µC) أثرت فيها قوة كهربائية مقدارها (${f} N). احسب مقدار المجال الكهربائي.\n\nخطة الحل:\n1. حوّل الشحنة: ${q} × 10⁻⁶ C.\n2. اقسم F على q: (${f} ÷ ${q}) ثم ارفع 10⁻⁶ للبسط لتصبح 10⁺⁶.\n\n(تحقق من حلك: E = ${f / q} × 10⁶ N/C).`;
    }
    case 'current': {
      const min = rand([1, 2, 3]);
      const q = min * 60 * rand([0.5, 1, 2]);
      return `مسألة تدريبية (الفصل 3 — شدة التيار):\nيمر خلال مقطع عرضي من موصل شحنة كهربائية مقدارها (${q} C) في زمن قدره (${min} دقيقة). احسب مقدار التيار المنساب.\n\nخطة الحل:\n1. حوّل الزمن للثواني: t = ${min} × 60 = ${min * 60} s.\n2. طبّق: I = q / t.\n\n(تحقق من حلك: I = ${fmtNum(q / (min * 60))} A).`;
    }
    case 'ohm': {
      const r = rand([3, 4, 6, 8]);
      const i = rand([2, 3, 4]);
      const v = r * i;
      return `مسألة تدريبية (الفصل 3 — قانون أوم):\nربط مصباح مقاومته (${r} Ω) مع بطارية فرق جهدها (${v} V). احسب مقدار التيار المنساب في المصباح.\n\nخطة الحل:\n1. استخدم المثلث: غطِّ I فيتبقى V / R.\n2. عوّض: ${v} ÷ ${r}.\n\n(تحقق من حلك: I = ${i} A).`;
    }
    case 'resistors': {
      const isSeries = ctx.inputs.connection === 'series';
      if (isSeries) {
        const a = rand([2, 4, 5]);
        const b = rand([4, 6, 7]);
        const req = a + b;
        const v = req * rand([2, 3]);
        return `مسألة تدريبية (الفصل 3 — ربط التوالي):\nمقاومتان R₁ = ${a} Ω و R₂ = ${b} Ω ربطتا على التوالي مع مصدر جهد (${v} V). احسب المقاومة المكافئة والتيار الكلي.\n\nخطة الحل:\n1. اجمع المقاومات: Req = ${a} + ${b}.\n2. احسب التيار: I = V / Req.\n\n(تحقق من حلك: Req = ${req} Ω و I = ${v / req} A).`;
      }
      const pairs = [
        [6, 12, 4],
        [6, 3, 2],
        [9, 18, 6],
        [4, 12, 3],
      ];
      const [a, b, req] = pairs[Math.floor(Math.random() * pairs.length)];
      const v = req * rand([2, 3, 4]);
      return `مسألة تدريبية (الفصل 3 — ربط التوازي):\nمقاومتان R₁ = ${a} Ω و R₂ = ${b} Ω ربطتا على التوازي عبر مصدر (${v} V). احسب المقاومة المكافئة والتيار الكلي.\n\nخطة الحل:\n1. 1/Req = 1/${a} + 1/${b}، أو بالخدعة السريعة: (${a}×${b}) ÷ (${a}+${b}).\n2. احسب I_total = V / Req.\n\n(تحقق من حلك: Req = ${req} Ω و I_total = ${v / req} A).`;
    }
    case 'emf': {
      const q = rand([5, 10, 15]);
      const emf = rand([1.5, 6, 12]);
      const w = q * emf;
      return `مسألة تدريبية (الفصل 4 — القوة الدافعة emf):\nانسابت كمية شحنة مقدارها (${q} C) خلال بطارية فاكتسبت طاقة مقدارها (${w} J). احسب القوة الدافعة الكهربائية للبطارية.\n\nخطة الحل:\n1. طبّق القانون: emf = W / q.\n2. اقسم ${w} ÷ ${q}.\n\n(تحقق من حلك: emf = ${emf} V).`;
    }
    case 'power': {
      const pW = rand([500, 1000, 1500, 2000]);
      const h = rand([2, 3, 4]);
      const price = 100;
      const cost = (pW / 1000) * h * price;
      return `مسألة تدريبية (الفصل 5 — القدرة وكلفة الطاقة):\nسخان كهربائي قدرته (${pW} W) استُعمل لمدة (${h} ساعات). ما كلفة الطاقة المستهلكة إذا كان سعر الوحدة (${price} دينار/kWh)؟\n\nخطة الحل:\n1. حوّل القدرة للكيلوواط: ${pW} ÷ 1000 = ${pW / 1000} kW.\n2. اضرب: E = P(kW) × t(h) × ${price}.\n\n(تحقق من حلك: الكلفة = ${cost} دينار).`;
    }
    case 'transformer': {
      const n1 = rand([500, 1000, 2000]);
      const n2 = n1 / 2;
      const v1 = 220;
      return `مسألة تدريبية (الفصل 7 — المحولة الكهربائية):\nمحولة كهربائية مثالية عدد لفات ملفها الابتدائي (${n1} لفة) والثانوي (${n2} لفة)، فإذا كانت الفولطية المطبقة على الابتدائي (${v1} V) احسب الفولطية الخارجة (V₂) ونوع المحولة.\n\nخطة الحل:\n1. طبّق: V₂ / V₁ = N₂ / N₁.\n2. بسط النسبة (${n2} ÷ ${n1} = 0.5) ثم اضرب في ${v1}.\n\n(تحقق من حلك: V₂ = ${v1 * 0.5} V، محولة خافضة للفولطية).`;
    }
  }
}
