import { QuestionType, QuizQuestion } from './quizzesAndProblems';

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export interface InfiniteGeneratedQuestion extends Omit<QuizQuestion, 'pageBook'> {
  pageBook?: number | null;
  isInfiniteParametric?: boolean;
  isAiGenerated?: boolean;
  signature?: string;
}

export type InfiniteQuestionTypeFilter = 'all' | 'problem' | 'mcq' | 'tf' | 'fill' | 'explain';

export interface GenerateInfiniteOptions {
  questionType?: InfiniteQuestionTypeFilter;
  avoidSignatures?: string[];
}

interface GeneratorTemplate {
  key: string;
  chapterId: number;
  type: QuestionType;
  build: (uid: string) => InfiniteGeneratedQuestion;
}

function buildMcqOptions(correct: string, distractors: string[]): string[] {
  const unique = Array.from(new Set([correct, ...distractors])).filter(Boolean);
  while (unique.length < 4) {
    unique.push(`${unique.length + 1} وحدة`);
  }
  return shuffle(unique.slice(0, 4));
}

function normalizeAnswerList(val: string | number): string[] {
  const s = String(val);
  const alt = s.endsWith('.0') ? s.slice(0, -2) : s;
  return Array.from(new Set([s, alt]));
}

const GRADE3_TEMPLATES: GeneratorTemplate[] = [
  // ── الفصل 1: الكهربائية الساكنة ──
  {
    key: 'g3-c1-electrons',
    chapterId: 1,
    type: 'problem',
    build: (uid) => {
      const nMult = randInt(2, 18);
      const qMicro = Number((nMult * 1.6).toFixed(1));
      return {
        id: uid,
        chapterId: 1,
        type: 'problem',
        prompt: `فقد جسم موصل معزول شحنة كهربائية مقدارها (${qMicro} µC). احسب عدد الإلكترونات المفقودة بوحدة (×10¹³ إلكترون) علماً أن (e = 1.6×10⁻¹⁹ C).`,
        correctAnswer: String(nMult),
        acceptedAliases: [String(nMult), `${nMult}.0`, `${nMult}e13`, `${nMult}×10¹³`],
        hint: 'استخدم قانون تكمية الشحنة n = q / e بعد ضرب المايكروكولوم في 10⁻⁶.',
        explanation: `n = (${qMicro} × 10⁻⁶) / (1.6 × 10⁻¹⁹) = ${nMult} × 10¹³ إلكترون.`,
        signature: `g3-c1-electrons-${nMult}`,
        isInfiniteParametric: true,
      };
    },
  },
  {
    key: 'g3-c1-coulomb',
    chapterId: 1,
    type: 'fill',
    build: (uid) => {
      const q1 = pick([2, 3, 4, 6, 8]);
      const q2 = pick([2, 4, 5, 9]);
      const rCm = pick([3, 6, 10]);
      const rM = rCm / 100;
      const force = Number(((9e9 * (q1 * 1e-6) * (q2 * 1e-6)) / (rM * rM)).toFixed(1));
      return {
        id: uid,
        chapterId: 1,
        type: 'fill',
        prompt: `شحنتان نقطيتان (+${q1} µC) و(+${q2} µC) البعد بينهما (${rCm} cm) في الفراغ. احسب مقدار قوة التنافر المتبادلة بالنيوتن (N) علماً أن (k = 9×10⁹ N·m²/C²).`,
        correctAnswer: String(force),
        acceptedAliases: [...normalizeAnswerList(force), `${force} N`],
        hint: 'حوّل المسافة إلى متر r = cm/100 ثم طبق قانون كولوم F = k·q₁·q₂ / r².',
        explanation: `F = 9×10⁹ × (${q1}×10⁻⁶ × ${q2}×10⁻⁶) / (${rM})² = ${force} N.`,
        signature: `g3-c1-coulomb-${q1}-${q2}-${rCm}`,
        isInfiniteParametric: true,
      };
    },
  },
  {
    key: 'g3-c1-efield',
    chapterId: 1,
    type: 'mcq',
    build: (uid) => {
      const qNano = pick([2, 3, 4, 5]);
      const eCoeff = pick([2, 3, 4, 6, 8]);
      const fMicro = qNano * eCoeff;
      const correct = `${eCoeff}×10³ N/C`;
      return {
        id: uid,
        chapterId: 1,
        type: 'mcq',
        prompt: `شحنة اختبارية مقدارها (+${qNano} nC) وُضعت في نقطة فتأثرت بقوة (${fMicro} µN). ما مقدار المجال الكهربائي في تلك النقطة؟`,
        options: buildMcqOptions(correct, [
          `${eCoeff * 2}×10³ N/C`,
          `${(eCoeff / 2).toFixed(1)}×10³ N/C`,
          `${fMicro * qNano} N/C`,
        ]),
        correctAnswer: correct,
        hint: 'E = F / q′ مع تحويل النانو (10⁻⁹) والمايكرو (10⁻⁶).',
        explanation: `E = (${fMicro}×10⁻⁶) / (${qNano}×10⁻⁹) = ${eCoeff}×10³ N/C.`,
        signature: `g3-c1-efield-${qNano}-${eCoeff}`,
        isInfiniteParametric: true,
      };
    },
  },
  {
    key: 'g3-c1-charging-tf',
    chapterId: 1,
    type: 'tf',
    build: (uid) => {
      const scenario = pick([
        {
          prompt: 'عند شحن الكشاف الكهربائي بطريقة التماس بساق مطاط مدلوكة بالصوف، يكتسب الكشاف شحنة موجبة.',
          correct: 'خطأ',
          exp: 'التماس ينقل شحنة مماثلة لشحنة الساق، وساق المطاط المدلوكة بالصوف سالبة الشحنة.',
        },
        {
          prompt: 'عند شحن الكشاف الكهربائي بطريقة الحث، ينشحن الكشاف بشحنة مخالفة لشحنة الجسم المؤثر.',
          correct: 'صح',
          exp: 'في الشحن بالحث تبقى الشحنة المقيدة المخالفة لشحنة المؤثر بعد رفع التأريض ثم إبعاد المؤثر.',
        },
        {
          prompt: 'تزداد سرعة تفريغ شحنة الجسم المعزول في الهواء عندما تزداد رطوبة الجو.',
          correct: 'صح',
          exp: 'الهواء الرطب يحتوي بخار ماء يساعد على تسرب الشحنات الكهربائية.',
        },
      ]);
      return {
        id: uid,
        chapterId: 1,
        type: 'tf',
        prompt: scenario.prompt,
        options: ['صح', 'خطأ'],
        correctAnswer: scenario.correct,
        hint: 'راجع طرائق شحن الأجسام بالكهربائية الساكنة (الدلك، التماس، الحث).',
        explanation: scenario.exp,
        signature: `g3-c1-tf-${scenario.prompt.slice(0, 28)}`,
        isInfiniteParametric: true,
      };
    },
  },
  {
    key: 'g3-c1-explain',
    chapterId: 1,
    type: 'explain',
    build: (uid) => {
      const item = pick([
        {
          prompt: 'علل: تُجهز سيارات نقل الوقود بسلاسل معدنية في مؤخرتها تلامس الأرض.',
          ans: 'لتفريغ الشحنات الكهربائية الساكنة المتولدة من احتكاك الوقود بجدران الخزان إلى الأرض ومنع حدوث شرارة.',
          exp: 'التفريغ الأرضي يمنع تراكم الشحنات واشتعال الوقود.',
        },
        {
          prompt: 'علل: إذا أمسكت بيدك ساق نحاس ودلكتها بالصوف دون عازل لا تنجذب قصاصات الورق إليها.',
          ans: 'لأن النحاس موصل، فتتسرب الشحنات المتولدة عبر جسمك إلى الأرض مباشرة.',
          exp: 'لعزلها يجب مسكها بمقبض عازل أو ارتداء كف مطاطي.',
        },
      ]);
      return {
        id: uid,
        chapterId: 1,
        type: 'explain',
        prompt: item.prompt,
        correctAnswer: item.ans,
        hint: 'تذكّر الفرق بين الموصلات والعوازل ودور التأريض.',
        explanation: item.exp,
        signature: `g3-c1-exp-${item.prompt.slice(0, 25)}`,
        isInfiniteParametric: true,
      };
    },
  },

  // ── الفصل 2: المغناطيسية ──
  {
    key: 'g3-c2-materials-mcq',
    chapterId: 2,
    type: 'mcq',
    build: (uid) => {
      const item = pick([
        {
          mat: pick(['البزموث', 'النحاس', 'الفضة', 'السيليكون']),
          cls: 'الدايامغناطيسية',
          others: ['البارامغناطيسية', 'الفيرومغناطيسية', 'العازلة حرارياً'],
          exp: 'المواد الدايامغناطيسية تتنافر مع المغناطيس القوي تنافراً ضعيفاً.',
        },
        {
          mat: pick(['الألمنيوم', 'الكالسيوم', 'الصوديوم', 'التيتانيوم']),
          cls: 'البارامغناطيسية',
          others: ['الدايامغناطيسية', 'الفيرومغناطيسية', 'شبه الموصلة'],
          exp: 'المواد البارامغناطيسية تنجذب نحو المغناطيس القوي تجاذباً ضعيفاً.',
        },
        {
          mat: pick(['الحديد', 'الفولاذ', 'النيكل', 'الكوبلت']),
          cls: 'الفيرومغناطيسية',
          others: ['الدايامغناطيسية', 'البارامغناطيسية', 'غير المغناطيسية'],
          exp: 'المواد الفيرومغناطيسية تنجذب بقوة للمغناطيس الاعتيادي ولها قابلية تمغنط عالية.',
        },
      ]);
      return {
        id: uid,
        chapterId: 2,
        type: 'mcq',
        prompt: `تصنف مادة (${item.mat}) وفقاً لخواصها المغناطيسية ضمن المواد:`,
        options: buildMcqOptions(item.cls, item.others),
        correctAnswer: item.cls,
        hint: 'تذكّر تصنيف المواد الثلاث: دايا، بارا، وفيرومغناطيسية.',
        explanation: item.exp,
        signature: `g3-c2-mat-${item.mat}`,
        isInfiniteParametric: true,
      };
    },
  },
  {
    key: 'g3-c2-cut-tf',
    chapterId: 2,
    type: 'tf',
    build: (uid) => {
      const pieces = pick([2, 3, 4, 5, 8]);
      const scenario = pick([
        {
          prompt: `عند تقطيع ساق مغناطيسية إلى (${pieces}) قطع صغيرة، تصبح كل قطعة تمتلك قطباً واحداً فقط.`,
          correct: 'خطأ',
          exp: 'الأقطاب المغناطيسية لا توجد منفردة؛ كل قطعة تصبح مغناطيساً يمتلك قطباً شمالياً وآخر جنوبياً.',
        },
        {
          prompt: 'خطوط المجال المغناطيسي خطوط مقفلة غير مرئية تتجه خارج المغناطيس من القطب الشمالي إلى الجنوبي.',
          correct: 'صح',
          exp: 'تتجه خارج المغناطيس من N إلى S وتكمل دورتها داخله من S إلى N.',
        },
        {
          prompt: 'يمكن للمجال المغناطيسي النفاذ خلال جسم الإنسان، الورق المقوى، الزجاج، والماء.',
          correct: 'صح',
          exp: 'تثبت تجارب الفصل الثاني نفاذ خطوط المجال المغناطيسي عبر هذه المواد غير المغناطيسية.',
        },
      ]);
      return {
        id: uid,
        chapterId: 2,
        type: 'tf',
        prompt: scenario.prompt,
        options: ['صح', 'خطأ'],
        correctAnswer: scenario.correct,
        hint: 'تذكّر خصائص الأقطاب وخطوط المجال المغناطيسي.',
        explanation: scenario.exp,
        signature: `g3-c2-tf-${pieces}-${scenario.correct}`,
        isInfiniteParametric: true,
      };
    },
  },
  {
    key: 'g3-c2-magnetize-fill',
    chapterId: 2,
    type: 'fill',
    build: (uid) => {
      const pole = pick([
        { dalk: 'الشمالي', opp: 'الجنوبي' },
        { dalk: 'الجنوبي', opp: 'الشمالي' },
      ]);
      return {
        id: uid,
        chapterId: 2,
        type: 'fill',
        prompt: `عند دلك إبرة فولاذية بالقطب (${pole.dalk}) لساق مغناطيسية باتجاه واحد، فإن الطرف الذي ينتهي عنده الدلك يصير قطباً نوعه ______.`,
        correctAnswer: pole.opp,
        acceptedAliases: [pole.opp, pole.opp.replace('ال', '')],
        hint: 'تكون قطبية نهاية جهة الدلك مخالفة دائماً لقطب الساق الدالكة.',
        explanation: `في التمغنط بالدلك يظهر في نهاية جهة الدلك قطب مخالف للقطب الدالك (${pole.opp}).`,
        signature: `g3-c2-dalk-${pole.dalk}`,
        isInfiniteParametric: true,
      };
    },
  },
  {
    key: 'g3-c2-explain',
    chapterId: 2,
    type: 'explain',
    build: (uid) => ({
      id: uid,
      chapterId: 2,
      type: 'explain',
      prompt: 'اذكر طريقتين يمكن بهما إفقاد المغناطيس الدائمي لمغناطيسيته أو إضعافها.',
      correctAnswer: '1- الطرق القوي. 2- التسخين الشديد.',
      hint: 'الحرارة العالية والاهتزازات الشديدة تبعثر اصطفاف الجزيئات المغناطيسية.',
      explanation: 'الطرق القوي والتسخين الشديد يبعثران ترتيب الأقطاب المغناطيسية داخل المادة (ص 43).',
      signature: 'g3-c2-demag-explain',
      isInfiniteParametric: true,
    }),
  },

  // ── الفصل 3: التيار الكهربائي ──
  {
    key: 'g3-c3-ohm',
    chapterId: 3,
    type: 'problem',
    build: (uid) => {
      const r = pick([3, 4, 5, 6, 8, 10, 12, 15]);
      const i = pick([2, 3, 4, 5, 6]);
      const v = r * i;
      return {
        id: uid,
        chapterId: 3,
        type: 'problem',
        prompt: `مقاومة مقدارها (${r} Ω) ينساب فيها تيار كهربائي مستمر شدته (${i} A). احسب فرق الجهد الكهربائي بين طرفيها بالفولط (V).`,
        correctAnswer: String(v),
        acceptedAliases: [String(v), `${v} V`, `${v}v`],
        hint: 'طبّق قانون أوم: V = I × R.',
        explanation: `V = ${i} × ${r} = ${v} V.`,
        signature: `g3-c3-ohm-${r}-${i}`,
        isInfiniteParametric: true,
      };
    },
  },
  {
    key: 'g3-c3-current-q',
    chapterId: 3,
    type: 'fill',
    build: (uid) => {
      const i = pick([0.2, 0.4, 0.5, 0.8, 1.5, 2]);
      const min = pick([1, 2, 3, 4]);
      const t = min * 60;
      const q = Number((i * t).toFixed(1));
      return {
        id: uid,
        chapterId: 3,
        type: 'fill',
        prompt: `يمر تيار كهربائي مقداره (${i} A) في موصل لمدة (${min}) دقيقة. احسب كمية الشحنة الكهربائية (q) بالكولوم.`,
        correctAnswer: String(q),
        acceptedAliases: [...normalizeAnswerList(q), `${q} C`],
        hint: 'حوّل الدقائق إلى ثوانٍ (t = min × 60) ثم احسب q = I × t.',
        explanation: `t = ${min}×60 = ${t} s ، ومنه q = ${i} × ${t} = ${q} C.`,
        signature: `g3-c3-q-${i}-${min}`,
        isInfiniteParametric: true,
      };
    },
  },
  {
    key: 'g3-c3-series-parallel',
    chapterId: 3,
    type: 'mcq',
    build: (uid) => {
      const pair = pick([
        [6, 3],
        [6, 6],
        [12, 4],
        [10, 10],
        [18, 9],
      ]);
      const [r1, r2] = pair;
      const reqPar = Number(((r1 * r2) / (r1 + r2)).toFixed(1));
      const v = reqPar * pick([2, 3, 4]);
      const iTot = Number((v / reqPar).toFixed(1));
      const correct = `${reqPar} Ω وتيارها الكلي ${iTot} A`;
      return {
        id: uid,
        chapterId: 3,
        type: 'mcq',
        prompt: `مقاومتان (${r1} Ω) و(${r2} Ω) رُبطتا على التوازي مع مصدر فرق جهده (${v} V). ما مقدار المقاومة المكافئة والتيار الكلي؟`,
        options: buildMcqOptions(correct, [
          `${r1 + r2} Ω وتيارها الكلي ${(v / (r1 + r2)).toFixed(1)} A`,
          `${reqPar} Ω وتيارها الكلي ${(iTot + 2).toFixed(1)} A`,
          `${Math.max(1, r1 - r2)} Ω وتيارها الكلي ${iTot} A`,
        ]),
        correctAnswer: correct,
        hint: '1/Req = 1/R₁ + 1/R₂ ثم I_total = V / Req.',
        explanation: `Req = (${r1}×${r2})/(${r1}+${r2}) = ${reqPar} Ω ، و I = ${v}/${reqPar} = ${iTot} A.`,
        signature: `g3-c3-par-${r1}-${r2}-${v}`,
        isInfiniteParametric: true,
      };
    },
  },
  {
    key: 'g3-c3-explain',
    chapterId: 3,
    type: 'explain',
    build: (uid) => {
      const item = pick([
        {
          prompt: 'علل: يُفضّل ربط المصابيح والأجهزة الكهربائية في المنازل على التوازي.',
          ans: 'لأن كل جهاز يرتبط مباشرة بفرق الجهد نفسه، وإذا تلف أحد الأجهزة تبقى بقية الأجهزة تعمل دون انطفاء.',
          exp: 'التوازي يوفر مسارب متعددة للتيار وفرق جهد متساوياً (220V).',
        },
        {
          prompt: 'علل: عند تسخين سلك النحاس المربوط على التوالي مع مصباح يقل توهج المصباح تدريجياً.',
          ans: 'لأن مقاومة النحاس تزداد بارتفاع درجة حرارته فيقل التيار المنساب في الدائرة.',
          exp: 'تزداد تصادمات الإلكترونات مع ذرات الموصل الساخن فتزداد المقاومة.',
        },
      ]);
      return {
        id: uid,
        chapterId: 3,
        type: 'explain',
        prompt: item.prompt,
        correctAnswer: item.ans,
        hint: 'تذكّر خصائص ربط التوازي وعوامل المقاومة.',
        explanation: item.exp,
        signature: `g3-c3-exp-${item.prompt.slice(0, 22)}`,
        isInfiniteParametric: true,
      };
    },
  },

  // ── الفصل 4: البطارية والقوة الدافعة الكهربائية ──
  {
    key: 'g3-c4-emf-calc',
    chapterId: 4,
    type: 'problem',
    build: (uid) => {
      const q = pick([4, 5, 8, 10, 12, 15]);
      const emf = pick([1.5, 2, 3, 6, 9, 12]);
      const w = Number((q * emf).toFixed(1));
      return {
        id: uid,
        chapterId: 4,
        type: 'problem',
        prompt: `تزوّد بطارية شحنة مقدارها (${q} C) بطاقة (شغل) قدرها (${w} J) لتحريكها في الدائرة. احسب القوة الدافعة الكهربائية (emf) للبطارية بالفولط.`,
        correctAnswer: String(emf),
        acceptedAliases: [...normalizeAnswerList(emf), `${emf} V`],
        hint: 'استخدم العلاقة: emf = W / q.',
        explanation: `emf = W / q = ${w} / ${q} = ${emf} V.`,
        signature: `g3-c4-emf-${q}-${emf}`,
        isInfiniteParametric: true,
      };
    },
  },
  {
    key: 'g3-c4-battery-mcq',
    chapterId: 4,
    type: 'mcq',
    build: (uid) => {
      const item = pick([
        {
          prompt: 'بطارية السيارة الرصاصية الحامضية ذات الفولطية (12 V) تتكون من:',
          correct: '6 خلايا مربوطة على التوالي',
          others: ['6 خلايا مربوطة على التوازي', '4 خلايا على التوالي', '3 خلايا على التوالي و3 على التوازي'],
          exp: 'كل خلية تعطي 2V، لذا 6 خلايا على التوالي تعطي 12V.',
        },
        {
          prompt: 'عند شحن بطارية السيارة (12 V) يجب أن تكون فولطية المصدر الشاحن:',
          correct: 'أكبر بقليل من emf للبطارية (نحو 14 V)',
          others: ['أقل من 12 V', 'مساوية تماماً لـ 12 V', 'أكبر بكثير (220 V)'],
          exp: 'لتغلب على القوة الدافعة العكسية والجهد الضائع في المقاومة الداخلية.',
        },
        {
          prompt: 'في بطارية (الليمون) البسيطة يمثل لوح النحاس القطب ____ بينما المسمار المغلون يمثل القطب ____.',
          correct: 'الموجب (+) ، السالب (−)',
          others: ['السالب (−) ، الموجب (+)', 'المتعادل ، الموجب', 'الأرضي ، الحار'],
          exp: 'جهد النحاس أعلى من جهد الخارصين فينشأ بينهما فرق جهد كهربائي.',
        },
      ]);
      return {
        id: uid,
        chapterId: 4,
        type: 'mcq',
        prompt: item.prompt,
        options: buildMcqOptions(item.correct, item.others),
        correctAnswer: item.correct,
        hint: 'تذكّر مكونات البطارية الثانوية والأولية.',
        explanation: item.exp,
        signature: `g3-c4-mcq-${item.prompt.slice(0, 26)}`,
        isInfiniteParametric: true,
      };
    },
  },
  {
    key: 'g3-c4-fuel-tf',
    chapterId: 4,
    type: 'tf',
    build: (uid) => ({
      id: uid,
      chapterId: 4,
      type: 'tf',
      prompt: 'تعمل خلية وقود الهيدروجين على تحويل الطاقة الكيميائية إلى طاقة كهربائية مباشرة دون تلويث للبيئة.',
      options: ['صح', 'خطأ'],
      correctAnswer: 'صح',
      hint: 'ناتج تفاعل الهيدروجين والأكسجين في الخلية هو الماء والطاقة الكهربائية.',
      explanation: 'صح؛ تمتاز بكفاءتها العالية وعدم تلويثها للبيئة وعمرها الطويل.',
      signature: 'g3-c4-tf-fuelcell',
      isInfiniteParametric: true,
    }),
  },

  // ── الفصل 5: الطاقة والقدرة الكهربائية ──
  {
    key: 'g3-c5-power-energy',
    chapterId: 5,
    type: 'problem',
    build: (uid) => {
      const v = pick([110, 220]);
      const i = pick([2, 3, 4, 5, 8, 10]);
      const min = pick([5, 10, 15, 20]);
      const p = v * i;
      const eKj = Math.round((p * min * 60) / 1000);
      return {
        id: uid,
        chapterId: 5,
        type: 'problem',
        prompt: `جهاز كهربائي يعمل على فرق جهد (${v} V) ويمر فيه تيار (${i} A) لمدة (${min}) دقائق. احسب الطاقة المستثمرة بالكيلوجول (kJ).`,
        correctAnswer: String(eKj),
        acceptedAliases: [String(eKj), `${eKj} kJ`],
        hint: 'احسب أولاً P = I×V ثم E = P×t بالثواني واقسم على 1000.',
        explanation: `P = ${i}×${v} = ${p} W ، t = ${min}×60 = ${min * 60} s ، E = ${p}×${min * 60} = ${eKj} kJ.`,
        signature: `g3-c5-ekj-${v}-${i}-${min}`,
        isInfiniteParametric: true,
      };
    },
  },
  {
    key: 'g3-c5-cost',
    chapterId: 5,
    type: 'fill',
    build: (uid) => {
      const kw = pick([1, 2, 3, 4]);
      const hours = pick([2, 3, 4, 5, 6]);
      const price = pick([50, 100, 150]);
      const cost = kw * hours * price;
      return {
        id: uid,
        chapterId: 5,
        type: 'fill',
        prompt: `سخان كهربائي قدرته (${kw} kW) شُغّل لمدة (${hours}) ساعات، وكان ثمن الوحدة الكهربائية (${price} دينار / kW·h). كم ديناراً كلفة الطاقة المستهلكة؟`,
        correctAnswer: String(cost),
        acceptedAliases: [String(cost), `${cost} دينار`],
        hint: 'الكلفة = القدرة (kW) × الزمن (h) × ثمن الوحدة.',
        explanation: `Cost = ${kw} × ${hours} × ${price} = ${cost} دينار.`,
        signature: `g3-c5-cost-${kw}-${hours}-${price}`,
        isInfiniteParametric: true,
      };
    },
  },
  {
    key: 'g3-c5-safety-mcq',
    chapterId: 5,
    type: 'mcq',
    build: (uid) => ({
      id: uid,
      chapterId: 5,
      type: 'mcq',
      prompt: 'يُربط الفاصم الكهربائي (Fuse) وقاطع الدورة في الدائرة المنزلية:',
      options: buildMcqOptions('على التوالي مع السلك الحي (الحار)', [
        'على التوالي مع السلك المتعادل',
        'على التوازي مع السلك الحي',
        'مع سلك التأريض فقط',
      ]),
      correctAnswer: 'على التوالي مع السلك الحي (الحار)',
      hint: 'يجب قطع التيار قبل دخوله إلى الجهاز عند تجاوز الحد المسموح.',
      explanation: 'يربط الفاصم على التوالي مع السلك الحي ليقطع الدائرة فوراً إذا ازداد التيار عن الحد المقرر.',
      signature: 'g3-c5-fuse-mcq',
      isInfiniteParametric: true,
    }),
  },

  // ── الفصل 6: الكهربائية والمغناطيسية ──
  {
    key: 'g3-c6-oersted-tf',
    chapterId: 6,
    type: 'tf',
    build: (uid) => {
      const scenario = pick([
        {
          prompt: 'في تجربة أورستد، انسياب تيار كهربائي مستمر في سلك موصل يولد حوله مجالاً مغناطيسياً.',
          correct: 'صح',
          exp: 'تثبت تجربة أورستد الترابط بين الكهرباء والمغناطيسية بانحراف إبرة البوصلة.',
        },
        {
          prompt: 'يتولد تيار كهربائي محتث في سلك يتحرك بموازاة خطوط المجال المغناطيسي.',
          correct: 'خطأ',
          exp: 'لا يتولد تيار محتث عند الحركة الموازية لعدم حدوث تغير في الفيض المغناطيسي القاطع للسلك.',
        },
      ]);
      return {
        id: uid,
        chapterId: 6,
        type: 'tf',
        prompt: scenario.prompt,
        options: ['صح', 'خطأ'],
        correctAnswer: scenario.correct,
        hint: 'تذكّر شروط توليد المجال والتيار المحتث.',
        explanation: scenario.exp,
        signature: `g3-c6-tf-${scenario.correct}`,
        isInfiniteParametric: true,
      };
    },
  },
  {
    key: 'g3-c6-motor-gen-mcq',
    chapterId: 6,
    type: 'mcq',
    build: (uid) => {
      const item = pick([
        {
          prompt: 'لتحويل مولد التيار المتناوب (AC) إلى مولد تيار مستمر (DC) نستبدل حلقتي الزلق بـ:',
          correct: 'نصفَي حلقة معدنية معزولين (المبادل)',
          others: ['ملف حديد مطاوع فقط', 'مقاومة متغيرة', 'مغناطيس أضعف'],
          exp: 'المبادل يعكس توصيل طرفي الملف كل نصف دورة فيبقى التيار الخارجي باتجاه واحد.',
        },
        {
          prompt: 'يعتمد مقدار القوة المغناطيسية للمغناطيس الكهربائي على كل مما يأتي ما عدا:',
          correct: 'إدخال ساق نحاس داخل جوف الملف',
          others: ['إدخال قلب حديد مطاوع', 'زيادة عدد اللفات لوحدة الطول', 'زيادة مقدار التيار المستمر'],
          exp: 'النحاس مادة دايامغناطيسية لا تزيد شدة المجال مثل الحديد المطاوع.',
        },
      ]);
      return {
        id: uid,
        chapterId: 6,
        type: 'mcq',
        prompt: item.prompt,
        options: buildMcqOptions(item.correct, item.others),
        correctAnswer: item.correct,
        hint: 'راجع أجزاء المولد والمحرك والمغناطيس الكهربائي.',
        explanation: item.exp,
        signature: `g3-c6-mcq-${item.prompt.slice(0, 22)}`,
        isInfiniteParametric: true,
      };
    },
  },
  {
    key: 'g3-c6-explain',
    chapterId: 6,
    type: 'explain',
    build: (uid) => ({
      id: uid,
      chapterId: 6,
      type: 'explain',
      prompt: 'في تجربة أورستد، لماذا يُفضّل استخدام سلك غليظ وغلق الدائرة لبرهة قصيرة من الزمن؟',
      correctAnswer: 'السلك الغليظ مقاومته صغيرة فيسمح بمرور تيار كبير يولد مجالاً مغناطيسياً قوياً، وغلقها لبرهة يمنع سخونة السلك واستنزاف البطارية.',
      hint: 'اربط بين مساحة مقطع السلك ومقاومته وبين الطاقة الحرارية.',
      explanation: 'تقليل المقاومة يزيد التيار (I=V/R) مما يعطي انحرافاً واضحاً للبوصلة دون استنزاف البطارية.',
      signature: 'g3-c6-oersted-explain',
      isInfiniteParametric: true,
    }),
  },

  // ── الفصل 7: المحولة الكهربائية ──
  {
    key: 'g3-c7-turns-ratio',
    chapterId: 7,
    type: 'problem',
    build: (uid) => {
      const n1 = pick([200, 400, 500, 800, 1000]);
      const ratio = pick([0.25, 0.5, 2, 3, 4]);
      const n2 = Math.round(n1 * ratio);
      const v1 = pick([120, 220, 240]);
      const v2 = Math.round(v1 * ratio);
      return {
        id: uid,
        chapterId: 7,
        type: 'problem',
        prompt: `محولة مثالية عدد لفات ملفها الابتدائي (${n1}) لفة والثانوي (${n2}) لفة، رُبط الابتدائي بمصدر متناوب (${v1} V). احسب الفولطية الخارجة من الثانوي (V₂).`,
        correctAnswer: String(v2),
        acceptedAliases: [String(v2), `${v2} V`],
        hint: 'استعمل العلاقة V₂ / V₁ = N₂ / N₁.',
        explanation: `V₂ = ${v1} × (${n2} / ${n1}) = ${v2} V.`,
        signature: `g3-c7-turns-${n1}-${n2}-${v1}`,
        isInfiniteParametric: true,
      };
    },
  },
  {
    key: 'g3-c7-efficiency',
    chapterId: 7,
    type: 'fill',
    build: (uid) => {
      const p1 = pick([200, 400, 500, 1000]);
      const eff = pick([80, 85, 90, 95]);
      const p2 = Math.round((p1 * eff) / 100);
      return {
        id: uid,
        chapterId: 7,
        type: 'fill',
        prompt: `محولة كهربائية القدرة الداخلة في ملفها الابتدائي (${p1} W) والقدرة الخارجة من ملفها الثانوي (${p2} W). احسب كفاءة المحولة (η) بالمئة (%).`,
        correctAnswer: String(eff),
        acceptedAliases: [String(eff), `${eff}%`],
        hint: 'الكفاءة η = (P₂ / P₁) × 100%.',
        explanation: `η = (${p2} / ${p1}) × 100% = ${eff}%.`,
        signature: `g3-c7-eff-${p1}-${eff}`,
        isInfiniteParametric: true,
      };
    },
  },
  {
    key: 'g3-c7-explain',
    chapterId: 7,
    type: 'explain',
    build: (uid) => ({
      id: uid,
      chapterId: 7,
      type: 'explain',
      prompt: 'علل: لا تعمل المحولة الكهربائية إذا رُبط ملفها الابتدائي بمصدر تيار مستمر (بطارية).',
      correctAnswer: 'لأن التيار المستمر ثابت المقدار والاتجاه فلا يولد تغيراً في الفيض المغناطيسي خلال القلب الحديدي، وبالتالي لا يتولد تيار محتث في الثانوي.',
      hint: 'الحث المتبادل يتطلب تغيراً مستمراً في الفيض المغناطيسي.',
      explanation: 'المحولة تعد من أجهزة التيار المتناوب (AC) لضرورة تغير الفيض في وحدة الزمن.',
      signature: 'g3-c7-dc-explain',
      isInfiniteParametric: true,
    }),
  },

  // ── الفصل 8: تكنولوجيا مصادر الطاقة ──
  {
    key: 'g3-c8-sources-mcq',
    chapterId: 8,
    type: 'mcq',
    build: (uid) => {
      const item = pick([
        {
          prompt: 'أي من الآتي يُعد من مصادر الطاقة المتجددة النظيفة؟',
          correct: 'طاقة الخلايا الشمسية والرياح',
          others: ['الفحم الحجري', 'النفط الخام', 'الغاز الطبيعي'],
          exp: 'الطاقة الشمسية والرياح والمد والجزر والوقود الحيوي طاقات متجددة لا تنفد.',
        },
        {
          prompt: 'الوقود المستعمل لإحداث الانشطار في المفاعلات النووية هو عنصر:',
          correct: 'اليورانيوم (U-235)',
          others: ['النحاس', 'الألمنيوم', 'الكادميوم فقط'],
          exp: 'يستثمر انشطار نوى اليورانيوم-235 لتوليد حرارة هائلة تدير التوربينات البخارية.',
        },
        {
          prompt: 'لكي تولّد توربينات الرياح طاقة كهربائية مجدية يجب ألا تقل سرعة الرياح عن:',
          correct: '5.4 m/s',
          others: ['0.5 m/s', '1.2 m/s', '50 m/s'],
          exp: 'تشير بيانات الكتاب المدرسي إلى أن سرعة الرياح اللازمة لا تقل عن 5.4 m/s.',
        },
      ]);
      return {
        id: uid,
        chapterId: 8,
        type: 'mcq',
        prompt: item.prompt,
        options: buildMcqOptions(item.correct, item.others),
        correctAnswer: item.correct,
        hint: 'راجع تصنيف مصادر الطاقة الحالية والبديلة في الفصل الثامن.',
        explanation: item.exp,
        signature: `g3-c8-mcq-${item.prompt.slice(0, 22)}`,
        isInfiniteParametric: true,
      };
    },
  },
  {
    key: 'g3-c8-solar-tf',
    chapterId: 8,
    type: 'tf',
    build: (uid) => ({
      id: uid,
      chapterId: 8,
      type: 'tf',
      prompt: 'تحول الخلية الشمسية الطاقة الضوئية إلى طاقة كهربائية مباشرة، وتُغطى بلوح زجاجي لحمايتها من التأثيرات الجوية.',
      options: ['صح', 'خطأ'],
      correctAnswer: 'صح',
      hint: 'تذكّر مبدأ عمل الخلية الشمسية.',
      explanation: 'صح؛ الخلية الشمسية تحول طاقة ضوء الشمس إلى كهرباء مباشرة.',
      signature: 'g3-c8-solar-tf',
      isInfiniteParametric: true,
    }),
  },

  // ── الفصل 9: فيزياء الجو والاتصالات ──
  {
    key: 'g3-c9-lapse-rate',
    chapterId: 9,
    type: 'problem',
    build: (uid) => {
      const h = pick([2, 3, 4, 5, 6, 8, 10]);
      const t0 = pick([20, 25, 30, 35, 40]);
      const tH = Number((t0 - h * 6.5).toFixed(1));
      return {
        id: uid,
        chapterId: 9,
        type: 'problem',
        prompt: `إذا كانت درجة حرارة الهواء عند سطح الأرض (${t0} °C)، فكم تصبح عند ارتفاع (${h} km) في طبقة التروبوسفير؟ (ثابت التناقص 6.5°C/km).`,
        correctAnswer: String(tH),
        acceptedAliases: [...normalizeAnswerList(tH), `${tH} °C`, `${tH}°C`],
        hint: 'T = T₀ − (6.5 × الارتفاع بالكيلومتر).',
        explanation: `T = ${t0} − (${h} × 6.5) = ${tH} °C.`,
        signature: `g3-c9-temp-${h}-${t0}`,
        isInfiniteParametric: true,
      };
    },
  },
  {
    key: 'g3-c9-layers-mcq',
    chapterId: 9,
    type: 'mcq',
    build: (uid) => {
      const item = pick([
        {
          prompt: 'طبقة الغلاف الجوي التي تحتوي على طبقة الأوزون (O₃) وتقع بين 14 و 50 km هي:',
          correct: 'الستراتوسفير',
          others: ['التروبوسفير', 'الميزوسفير', 'الإكسوسفير'],
          exp: 'الستراتوسفير تحوي طبقة الأوزون الواقية من أشعة UV-C.',
        },
        {
          prompt: 'الطبقة المسؤولة عن عكس الموجات الراديوية السماوية لتغطية مسافات بعيدة هي:',
          correct: 'الثرموسفير (الأيونوسفير)',
          others: ['التروبوسفير', 'الميزوسفير', 'الستراتوسفير'],
          exp: 'تحتوي الثرموسفير على إلكترونات حرة وأيونات تعكس الموجات الراديوية.',
        },
        {
          prompt: 'تستعمل الموجات المايكروية في اتصالات الأقمار الصناعية لأنها:',
          correct: 'تخترق طبقة الأيونوسفير وتنفذ للفضاء الخارجي',
          others: ['تنعكس دائماً عن التروبوسفير', 'تنتشر فقط عبر الأسلاك', 'ترددها أقل من 300 kHz'],
          exp: 'الموجات المايكروية ذات التردد العالي تنفذ عبر الأيونوسفير للقمر الصناعي.',
        },
      ]);
      return {
        id: uid,
        chapterId: 9,
        type: 'mcq',
        prompt: item.prompt,
        options: buildMcqOptions(item.correct, item.others),
        correctAnswer: item.correct,
        hint: 'تذكّر ترتيب طبقات الجو الخمس وخصائص كل منها.',
        explanation: item.exp,
        signature: `g3-c9-mcq-${item.prompt.slice(0, 24)}`,
        isInfiniteParametric: true,
      };
    },
  },
];

// ═══════════════════════════════════════════════════════════════════════════════
// Grade 6 Scientific Physics Templates (Chapters 1–9)
// ═══════════════════════════════════════════════════════════════════════════════
const GRADE6_TEMPLATES: GeneratorTemplate[] = [
  // ── الفصل 1: المتسعات ──
  {
    key: 'g6-c1-charge-energy',
    chapterId: 1,
    type: 'problem',
    build: (uid) => {
      const c = pick([2, 4, 5, 6, 8, 10, 12]);
      const v = pick([10, 12, 20, 30, 50]);
      const q = c * v;
      return {
        id: uid,
        chapterId: 1,
        type: 'problem',
        prompt: `متسعة ذات صفيحتين متوازيتين سعتها (${c} µF) رُبطت بين قطبي بطارية فرق جهدها (${v} V). احسب مقدار الشحنة المختزنة في أي من صفيحتيها بوحدة (µC).`,
        correctAnswer: String(q),
        acceptedAliases: [String(q), `${q} µC`],
        hint: 'تذكّر القانون الأساسي للمتسعة: q = C × ΔV.',
        explanation: `q = ${c} × ${v} = ${q} µC.`,
        signature: `g6-c1-q-${c}-${v}`,
        isInfiniteParametric: true,
      };
    },
  },
  {
    key: 'g6-c1-pe',
    chapterId: 1,
    type: 'fill',
    build: (uid) => {
      const cMicro = pick([2, 4, 8, 10]);
      const v = pick([10, 20, 40, 100]);
      const peMj = Number((0.5 * cMicro * 1e-6 * v * v * 1e3).toFixed(2));
      return {
        id: uid,
        chapterId: 1,
        type: 'fill',
        prompt: `متسعة سعتها (${cMicro} µF) شُحنت بفرق جهد (${v} V). احسب الطاقة الكهربائية المختزنة في مجالها الكهربائي بوحدة الملي جول (mJ).`,
        correctAnswer: String(peMj),
        acceptedAliases: [...normalizeAnswerList(peMj), `${peMj} mJ`],
        hint: 'استخدم العلاقة PE = ½ C (ΔV)² واضرب الناتج في 10³ للتحويل إلى mJ.',
        explanation: `PE = 0.5 × ${cMicro}×10⁻⁶ × ${v}² = ${peMj} mJ.`,
        signature: `g6-c1-pe-${cMicro}-${v}`,
        isInfiniteParametric: true,
      };
    },
  },
  {
    key: 'g6-c1-dielectric-mcq',
    chapterId: 1,
    type: 'mcq',
    build: (uid) => {
      const c = pick([4, 6, 8, 10]);
      const k = pick([2, 3, 4, 6]);
      const ck = c * k;
      const correct = `${ck} µF`;
      return {
        id: uid,
        chapterId: 1,
        type: 'mcq',
        prompt: `متسعة هوائية سعتها (${c} µF) أُدخل لوح عازل ثابت عزله (k = ${k}) بين صفيحتيها وهي مفصولة عن المصدر. ما مقدار سعتها الجديدة؟`,
        options: buildMcqOptions(correct, [`${(c / k).toFixed(1)} µF`, `${c + k} µF`, `${ck + 4} µF`]),
        correctAnswer: correct,
        hint: 'تزداد السعة دائماً بنسبة ثابت العزل k: Ck = k · C.',
        explanation: `Ck = ${k} × ${c} = ${ck} µF (ويقل فرق الجهد إلى ΔV/k إذا كانت مفصولة).`,
        signature: `g6-c1-die-${c}-${k}`,
        isInfiniteParametric: true,
      };
    },
  },
  {
    key: 'g6-c1-explain',
    chapterId: 1,
    type: 'explain',
    build: (uid) => ({
      id: uid,
      chapterId: 1,
      type: 'explain',
      prompt: 'علل: يقل مقدار فرق الجهد الكهربائي بين صفيحتي متسعة مشحونة ومفصولة عن البطارية عند إدخال مادة عازلة بين صفيحتيها.',
      correctAnswer: 'بسبب تولد مجال كهربائي داخل العازل يعاكس اتجاه المجال المؤثر فيقل المجال المحصل E_k = E/k، ولأن ΔV = E·d وبقاء الشحنة ثابتة يقل فرق الجهد إلى ΔV/k.',
      hint: 'تذكّر استقطاب جزيئات العازل والمجال الكهربائي المحصل.',
      explanation: 'ثابت العزل k يقلل المجال الكهربائي المحصل مما يخفض ΔV وترتفع السعة Ck = kC.',
      signature: 'g6-c1-explain-dielectric',
      isInfiniteParametric: true,
    }),
  },

  // ── الفصل 2: الحث الكهرومغناطيسي ──
  {
    key: 'g6-c2-faraday',
    chapterId: 2,
    type: 'problem',
    build: (uid) => {
      const n = pick([50, 100, 200, 400, 500]);
      const dPhi = pick([0.02, 0.04, 0.05, 0.08, 0.1]);
      const dt = pick([0.1, 0.2, 0.4, 0.5]);
      const emf = Number(((n * dPhi) / dt).toFixed(1));
      return {
        id: uid,
        chapterId: 2,
        type: 'problem',
        prompt: `ملف عدد لفاته (${n}) لفة، تغير الفيض المغناطيسي الذي يخترقه بمقدار (${dPhi} Wb) خلال زمن قدره (${dt} s). احسب مقدار القوة الدافعة الكهربائية المحتثة |εind| بالفولط.`,
        correctAnswer: String(emf),
        acceptedAliases: [...normalizeAnswerList(emf), `${emf} V`],
        hint: 'استخدم قانون فاراداي: |εind| = N × (ΔΦB / Δt).',
        explanation: `|εind| = ${n} × (${dPhi} / ${dt}) = ${emf} V.`,
        signature: `g6-c2-faraday-${n}-${dPhi}-${dt}`,
        isInfiniteParametric: true,
      };
    },
  },
  {
    key: 'g6-c2-self-ind',
    chapterId: 2,
    type: 'fill',
    build: (uid) => {
      const lMh = pick([2, 4, 5, 10]);
      const dI = pick([4, 6, 8, 10]);
      const dt = pick([0.01, 0.02, 0.05]);
      const eind = Number(((lMh * 1e-3 * dI) / dt).toFixed(2));
      return {
        id: uid,
        chapterId: 2,
        type: 'fill',
        prompt: `ملف معامل حثه الذاتي (${lMh} mH) تغير التيار المنساب فيه بمقدار (${dI} A) خلال زمن (${dt} s). احسب مقدار القوة الدافعة المحتثة الذاتية بالفولط.`,
        correctAnswer: String(eind),
        acceptedAliases: [...normalizeAnswerList(eind), `${eind} V`],
        hint: 'طبّق قانون الحث الذاتي |εind| = L × (ΔI / Δt).',
        explanation: `|εind| = (${lMh}×10⁻³) × (${dI} / ${dt}) = ${eind} V.`,
        signature: `g6-c2-self-${lMh}-${dI}-${dt}`,
        isInfiniteParametric: true,
      };
    },
  },
  {
    key: 'g6-c2-lenz-tf',
    chapterId: 2,
    type: 'tf',
    build: (uid) => ({
      id: uid,
      chapterId: 2,
      type: 'tf',
      prompt: 'يُعد قانون لنز في الحث الكهرومغناطيسي تطبيقاً لقانون حفظ الطاقة لأن التيار المحتث يعاكس التغير في الفيض المسبب له.',
      options: ['صح', 'خطأ'],
      correctAnswer: 'صح',
      hint: 'تذكّر بذل شغل ميكانيكي للتغلب على قوة التنافر أو التجاذب لتحويله إلى طاقة كهربائية.',
      explanation: 'صح؛ لأن الشغل المنجز لتحريك المغناطيس يتحول إلى طاقة كهربائية في الدائرة.',
      signature: 'g6-c2-lenz-tf',
      isInfiniteParametric: true,
    }),
  },

  // ── الفصل 3: دوائر التيار المتناوب ──
  {
    key: 'g6-c3-xl',
    chapterId: 3,
    type: 'problem',
    build: (uid) => {
      const f = pick([50, 100, 150, 200]);
      const l = pick([0.1, 0.2, 0.4, 0.5]);
      const coeff = Number((2 * f * l).toFixed(1));
      return {
        id: uid,
        chapterId: 3,
        type: 'problem',
        prompt: `محث صرف معامل حثه الذاتي (${l} H) وُصل إلى مصدر تيار متناوب تردده (${f} Hz). احسب رادة الحث (XL) بدلالة π (اكتب المعامل العددي قبل π فقط).`,
        correctAnswer: String(coeff),
        acceptedAliases: [...normalizeAnswerList(coeff), `${coeff}π`],
        hint: 'XL = 2π f L.',
        explanation: `XL = 2π × ${f} × ${l} = ${coeff}π Ω.`,
        signature: `g6-c3-xl-${f}-${l}`,
        isInfiniteParametric: true,
      };
    },
  },
  {
    key: 'g6-c3-resonance-mcq',
    chapterId: 3,
    type: 'mcq',
    build: (uid) => {
      const r = pick([10, 20, 30, 50]);
      const xl = pick([40, 60, 80]);
      const correct = `القدرة الظاهرية، وتساوي ممانعتها ${r} Ω`;
      return {
        id: uid,
        chapterId: 3,
        type: 'mcq',
        prompt: `دائرة رنين متوالية (RLC) مقاومتها (R = ${r} Ω) ورادتها الحثية (XL = ${xl} Ω) وعند الرنين (XL = XC). تكون القدرة الحقيقية مساوية لـ:`,
        options: buildMcqOptions(correct, [
          `صفراً، وتساوي ممانعتها ${xl} Ω`,
          `نصف القدرة الظاهرية، وممانعتها ${r + xl} Ω`,
          `ضعف القدرة الظاهرية، وممانعتها ${xl} Ω`,
        ]),
        correctAnswer: correct,
        hint: 'في الرنين Z = R وزاوية فرق الطور φ = 0° وعامل القدرة Pf = 1.',
        explanation: `عند الرنين تنعدم الردة المحصلة X = XL − XC = 0 فتصبح الممانعة Z = R = ${r} Ω و Pf = 1.`,
        signature: `g6-c3-res-${r}-${xl}`,
        isInfiniteParametric: true,
      };
    },
  },

  // ── الفصل 4: الموجات الكهرومغناطيسية ──
  {
    key: 'g6-c4-wave-eq',
    chapterId: 4,
    type: 'fill',
    build: (uid) => {
      const lambdaM = pick([2, 3, 5, 6, 10, 15, 30]);
      const freqMhz = Number((300 / lambdaM).toFixed(1));
      return {
        id: uid,
        chapterId: 4,
        type: 'fill',
        prompt: `موجة كهرومغناطيسية طولها الموجي في الفراغ (${lambdaM} m). احسب ترددها بوحدة الميغاهيرتز (MHz) علماً أن سرعة الضوء (c = 3×10⁸ m/s).`,
        correctAnswer: String(freqMhz),
        acceptedAliases: [...normalizeAnswerList(freqMhz), `${freqMhz} MHz`],
        hint: 'f = c / λ ثم اقسم على 10⁶ للتحويل إلى MHz.',
        explanation: `f = (3×10⁸) / ${lambdaM} = ${freqMhz} × 10⁶ Hz = ${freqMhz} MHz.`,
        signature: `g6-c4-wave-${lambdaM}`,
        isInfiniteParametric: true,
      };
    },
  },
  {
    key: 'g6-c4-em-mcq',
    chapterId: 4,
    type: 'mcq',
    build: (uid) => ({
      id: uid,
      chapterId: 4,
      type: 'mcq',
      prompt: 'تتذبذب مركبتا المجال الكهربائي (E) والمجال المغناطيسي (B) في الموجة الكهرومغناطيسية بحيث تكونان:',
      options: buildMcqOptions('متعامدتين مع بعضهما وعموديتين على خط انتشار الموجة', [
        'متوازيتين مع خط انتشار الموجة',
        'بطورين متعاكسين دائماً (فرق الطور 180°)',
        'موجات طولية تحتاج إلى وسط مادي',
      ]),
      correctAnswer: 'متعامدتين مع بعضهما وعموديتين على خط انتشار الموجة',
      hint: 'الموجات الكهرومغناطيسية مستعرضة وتنتشر في الفراغ بسرعة c.',
      explanation: 'الموجات الكهرومغناطيسية مستعرضة، تتعامد فيها E و B معاً وبطور واحد وعمودياً على اتجاه الانتشار.',
      signature: 'g6-c4-transverse-mcq',
      isInfiniteParametric: true,
    }),
  },

  // ── الفصل 5: البصريات الفيزيائية ──
  {
    key: 'g6-c5-young',
    chapterId: 5,
    type: 'problem',
    build: (uid) => {
      const dMm = pick([0.2, 0.4, 0.5]);
      const dyMm = pick([1.0, 1.2, 1.5, 2.0, 2.5]);
      const lM = pick([1, 2]);
      const lambdaNm = Math.round(((dyMm * 1e-3 * dMm * 1e-3) / lM) * 1e9);
      return {
        id: uid,
        chapterId: 5,
        type: 'problem',
        prompt: `في تجربة شقي يونغ كان البعد بين الشقين (${dMm} mm) وبعد الشاشة (${lM} m) وفاصلة الهدب (Δy = ${dyMm} mm). احسب الطول الموجي للضوء المستعمل بالنانومتر (nm).`,
        correctAnswer: String(lambdaNm),
        acceptedAliases: [String(lambdaNm), `${lambdaNm} nm`],
        hint: 'λ = (Δy · d) / L مع تحويل mm → m (×10⁻³) والناتج إلى nm (×10⁹).',
        explanation: `λ = (${dyMm}×10⁻³ × ${dMm}×10⁻³) / ${lM} = ${lambdaNm} nm.`,
        signature: `g6-c5-young-${dMm}-${dyMm}-${lM}`,
        isInfiniteParametric: true,
      };
    },
  },
  {
    key: 'g6-c5-polar-tf',
    chapterId: 5,
    type: 'tf',
    build: (uid) => ({
      id: uid,
      chapterId: 5,
      type: 'tf',
      prompt: 'عند سقوط الضوء غير المستقطب على سطح عاكس بزاوية بروستر، يكون الشعاع المنعكس والشعاع المنكسر متعامدين والزاوية بينهما 90°.',
      options: ['صح', 'خطأ'],
      correctAnswer: 'صح',
      hint: 'تذكّر قانون بروستر tan θp = n.',
      explanation: 'صح؛ عند زاوية الاستقطاب يكون الشعاع المنعكس مستقطباً استوائياً كلياً وعمودياً على المنكسر.',
      signature: 'g6-c5-brewster-tf',
      isInfiniteParametric: true,
    }),
  },

  // ── الفصل 6: الفيزياء الحديثة ──
  {
    key: 'g6-c6-photoelectric',
    chapterId: 6,
    type: 'problem',
    build: (uid) => {
      const ePhoton = pick([3.8, 4.2, 4.8, 5.5, 6.4, 7.2]);
      const phi = pick([2.0, 2.2, 2.5, 3.0]);
      const kmax = Number((ePhoton - phi).toFixed(1));
      return {
        id: uid,
        chapterId: 6,
        type: 'problem',
        prompt: `سقط ضوء طاقة فوتونه (${ePhoton} eV) على سطح فلز دالة شغله (${phi} eV). احسب الطاقة الحركية العظمى للإلكترونات الضوئية المنبعثة بوحدة (eV).`,
        correctAnswer: String(kmax),
        acceptedAliases: [...normalizeAnswerList(kmax), `${kmax} eV`],
        hint: 'معادلة أينشتاين الكهروضوئية: Kmax = E − Φ.',
        explanation: `Kmax = ${ePhoton} − ${phi} = ${kmax} eV.`,
        signature: `g6-c6-kmax-${ePhoton}-${phi}`,
        isInfiniteParametric: true,
      };
    },
  },
  {
    key: 'g6-c6-quantum-mcq',
    chapterId: 6,
    type: 'mcq',
    build: (uid) => ({
      id: uid,
      chapterId: 6,
      type: 'mcq',
      prompt: 'يتوقف انبعاث الإلكترونات الضوئية في الظاهرة الكهروضوئية عندما يكون تردد الضوء الساقط:',
      options: buildMcqOptions('أقل من تردد العتبة للفلز مهما زادت الشدة', [
        'أكبر من تردد العتبة مهما قلت الشدة',
        'مساوياً لتردد العتبة عند شدة عالية',
        'في المنطقة فوق البنفسجية دائماً',
      ]),
      correctAnswer: 'أقل من تردد العتبة للفلز مهما زادت الشدة',
      hint: 'تذكّر تفسير أينشتاين الكمي: طاقة الفوتون تعتمد على التردد.',
      explanation: 'إذا كان f < f₀ تكون طاقة الفوتون أصغر من دالة الشغل Φ فلا تتحرر الإلكترونات.',
      signature: 'g6-c6-thresh-mcq',
      isInfiniteParametric: true,
    }),
  },

  // ── الفصل 7: إلكترونيات الحالة الصلبة ──
  {
    key: 'g6-c7-transistor',
    chapterId: 7,
    type: 'problem',
    build: (uid) => {
      const ibMa = pick([0.05, 0.1, 0.2, 0.25]);
      const beta = pick([40, 50, 80, 100]);
      const icMa = Number((beta * ibMa).toFixed(2));
      return {
        id: uid,
        chapterId: 7,
        type: 'problem',
        prompt: `ترانزستور (NPN) ربح التيار فيه (α/β: ربح الباعث المشترك β = ${beta})، وتيار القاعدة (IB = ${ibMa} mA). احسب تيار الجامع (IC) بوحدة الملي أمبير (mA).`,
        correctAnswer: String(icMa),
        acceptedAliases: [...normalizeAnswerList(icMa), `${icMa} mA`],
        hint: 'استخدم العلاقة IC = β × IB.',
        explanation: `IC = ${beta} × ${ibMa} = ${icMa} mA.`,
        signature: `g6-c7-beta-${beta}-${ibMa}`,
        isInfiniteParametric: true,
      };
    },
  },
  {
    key: 'g6-c7-diode-mcq',
    chapterId: 7,
    type: 'mcq',
    build: (uid) => ({
      id: uid,
      chapterId: 7,
      type: 'mcq',
      prompt: 'عند ربط الثنائي البلوري (PN) بطريقة الانحياز الأمامي مع البطارية فإن:',
      options: buildMcqOptions('يضيق حاجز الجهد وتقل مقاومة الملتقى فينساب تيار كبير', [
        'يتسع حاجز الجهد وينعدم التيار تقريباً',
        'يرتبط القطب الموجب مع البلورة السالبة N',
        'يتحول الثنائي إلى عازل تام',
      ]),
      correctAnswer: 'يضيق حاجز الجهد وتقل مقاومة الملتقى فينساب تيار كبير',
      hint: 'في الانحياز الأمامي يتصل P بالموجب و N بالسالب.',
      explanation: 'تندفع حاملات الشحنة الأغلبية نحو الملتقى فيضيق حاجز الاستنزاف ويمر التيار.',
      signature: 'g6-c7-diode-forward',
      isInfiniteParametric: true,
    }),
  },

  // ── الفصل 8: الأطياف الذرية والليزر ──
  {
    key: 'g6-c8-energy-gap',
    chapterId: 8,
    type: 'fill',
    build: (uid) => {
      const e2 = pick([-1.5, -0.85, -0.54]);
      const e1 = -3.4;
      const dE = Number((e2 - e1).toFixed(2));
      return {
        id: uid,
        chapterId: 8,
        type: 'fill',
        prompt: `انتقل إلكترون ذرة الهيدروجين من مستوى طاقته (${e2} eV) إلى مستوى طاقته (${e1} eV). احسب طاقة الفوتون المنبعث بوحدة (eV).`,
        correctAnswer: String(dE),
        acceptedAliases: [...normalizeAnswerList(dE), `${dE} eV`],
        hint: 'طاقة الفوتون المنبعث ΔE = E_high − E_low.',
        explanation: `ΔE = (${e2}) − (${e1}) = ${dE} eV (ضمن سلسلة بالمر المرئية).`,
        signature: `g6-c8-bohr-${e2}`,
        isInfiniteParametric: true,
      };
    },
  },
  {
    key: 'g6-c8-laser-mcq',
    chapterId: 8,
    type: 'mcq',
    build: (uid) => ({
      id: uid,
      chapterId: 8,
      type: 'mcq',
      prompt: 'يحدث التضخيم وإنتاج حزمة الليزر عندما يتحقق شرط:',
      options: buildMcqOptions('التوزيع المعكوس والانبعاث المحفّز', [
        'الامتصاص التلقائي فقط',
        'الانبعاث التلقائي العشوائي',
        'تساوي عدد الذرات في المستوى الأرضي والمهيج',
      ]),
      correctAnswer: 'التوزيع المعكوس والانبعاث المحفّز',
      hint: 'تذكّر شروط الليزر: ضخ طاقة، توزيع معكوس، مرنان بصري.',
      explanation: 'الليزر يعتمد على جعل عدد الذرات في المستوى شبه المستقر أكبر من الأرضي (توزيع معكوس) لتحفيز انبعاث فوتونات متشاكهة.',
      signature: 'g6-c8-laser-mcq',
      isInfiniteParametric: true,
    }),
  },

  // ── الفصل 9: الفيزياء النووية ──
  {
    key: 'g6-c9-halflife',
    chapterId: 9,
    type: 'problem',
    build: (uid) => {
      const n0 = pick([80, 160, 240, 320, 480, 640]);
      const halves = pick([1, 2, 3, 4]);
      const remaining = n0 / Math.pow(2, halves);
      return {
        id: uid,
        chapterId: 9,
        type: 'problem',
        prompt: `عينة من نظير مشع كتلتها الابتدائية (${n0} g). احسب الكتلة المتبقية دون انحلال بعد مرور (${halves}) فترات من عمر النصف.`,
        correctAnswer: String(remaining),
        acceptedAliases: [String(remaining), `${remaining} g`],
        hint: 'تُقسم الكتلة على 2 بعد كل فترة عمر نصف: N = N₀ / 2ⁿ.',
        explanation: `N = ${n0} / 2^${halves} = ${remaining} g.`,
        signature: `g6-c9-half-${n0}-${halves}`,
        isInfiniteParametric: true,
      };
    },
  },
  {
    key: 'g6-c9-radiation-mcq',
    chapterId: 9,
    type: 'mcq',
    build: (uid) => ({
      id: uid,
      chapterId: 9,
      type: 'mcq',
      prompt: 'أكثر الإشعاعات النووية قدرة على النفاذ عبر المواد وتحتاج لسمك كبير من الرصاص لإيقافها هي:',
      options: buildMcqOptions('أشعة كاما (γ)', [
        'دقائق ألفا (α)',
        'دقائق بيتا (β)',
        'جسيمات البروتون منخفضة الطاقة',
      ]),
      correctAnswer: 'أشعة كاما (γ)',
      hint: 'ألفا تُوقف بورقة، بيتا بصفيحة ألمنيوم، أما الثالثة فهي موجات كهرومغناطيسية عالية الطاقة.',
      explanation: 'أشعة كاما غير مشحونة وطاقتها عالية جداً لذلك تمتلك أعلى قدرة اختراق.',
      signature: 'g6-c9-rad-mcq',
      isInfiniteParametric: true,
    }),
  },
];

export function generateInfiniteProblem(
  grade: 'grade3' | 'grade6',
  chapterFilter: number | 'all' = 'all',
  optionsOrType: InfiniteQuestionTypeFilter | GenerateInfiniteOptions = 'all'
): InfiniteGeneratedQuestion {
  const opts: GenerateInfiniteOptions =
    typeof optionsOrType === 'string' ? { questionType: optionsOrType } : optionsOrType;
  const requestedType = opts.questionType ?? 'all';
  const avoid = new Set(opts.avoidSignatures ?? []);

  const catalog = grade === 'grade3' ? GRADE3_TEMPLATES : GRADE6_TEMPLATES;

  // 1. Filter by chapter
  let candidates =
    chapterFilter === 'all' ? catalog : catalog.filter((t) => t.chapterId === chapterFilter);
  if (candidates.length === 0) candidates = catalog;

  // 2. Filter by requested question type if available for that slice
  if (requestedType !== 'all') {
    const typed = candidates.filter((t) => t.type === requestedType);
    if (typed.length > 0) candidates = typed;
  }

  // 3. Generate up to 16 attempts to avoid repeating recent exact signatures
  let best: InfiniteGeneratedQuestion | null = null;
  for (let attempt = 0; attempt < 16; attempt++) {
    const uid = `inf-${Date.now()}-${Math.floor(Math.random() * 1000000)}-${attempt}`;
    const tpl = pick(candidates);
    const q = tpl.build(uid);
    if (!best) best = q;
    if (q.signature && !avoid.has(q.signature)) {
      return q;
    }
  }

  return best!;
}
