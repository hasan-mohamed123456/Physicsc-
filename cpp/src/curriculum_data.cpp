#include "curriculum_data.hpp"
#include "physics_engine.hpp"

#include <algorithm>
#include <random>

namespace physics_lab {

namespace {
int randInt(int minVal, int maxVal) {
  static thread_local std::mt19937 rng(std::random_device{}());
  std::uniform_int_distribution<int> dist(minVal, maxVal);
  return dist(rng);
}

template <typename T>
T pickOne(const std::vector<T>& items) {
  return items[static_cast<std::size_t>(randInt(0, static_cast<int>(items.size()) - 1))];
}
} // namespace

const std::vector<ChapterSummary>& getGrade3Chapters() {
  static const std::vector<ChapterSummary> chapters = {
      {1, CurriculumGrade::Grade3, "الفصل الأول: الكهربائية الساكنة",
       "الشحنات، طرائق الشحن، الكشاف الكهربائي، قانون كولوم والمجال الكهربائي",
       "ظاهرة تجمع الشحنات على السطوح، تكمية الشحنة، الدلك والتماس والحث، قانون كولوم والمجال الكهربائي.",
       {{"تكمية الشحنة", "n = q / e", "e = 1.6×10⁻¹⁹ C", 7},
        {"قانون كولوم", "F = k · (q₁ · q₂) / r²", "k = 9×10⁹ N·m²/C²", 24},
        {"المجال الكهربائي", "E = F / q", "E (N/C), F (N), q (C)", 29}}},
      {2, CurriculumGrade::Grade3, "الفصل الثاني: المغناطيسية",
       "المواد المغناطيسية، الأقطاب، خطوط المجال، التمغنط وفقدان المغناطيسية",
       "تصنيف المواد (دايا/بارا/فيرو)، خصائص الأقطاب وخطوط المجال وطرائق التمغنط.",
       {}},
      {3, CurriculumGrade::Grade3, "الفصل الثالث: التيار الكهربائي",
       "الأميتر، الفولتميتر، قانون أوم، ربط التوالي والتوازي، الدائرة القصيرة",
       "شدة التيار، قانون أوم، العوامل المؤثرة في المقاومة، ربط التوالي والتوازي.",
       {{"شدة التيار الكهربائي", "I = q / t", "I (A), q (C), t (s)", 59},
        {"قانون أوم", "R = V / I", "R (Ω), V (V), I (A)", 70},
        {"ربط التوالي", "Req = R₁ + R₂ + R₃", "I ثابت، V يُجمع", 74},
        {"ربط التوازي", "1/Req = 1/R₁ + 1/R₂ + 1/R₃", "V ثابت، I يُجمع", 77}}},
      {4, CurriculumGrade::Grade3, "الفصل الرابع: البطارية والقوة الدافعة الكهربائية",
       "بطارية الليمون، الخلية البسيطة، البطاريات الأولية والثانوية والوقود، emf",
       "تحويل الطاقة الكيميائية إلى كهربائية، تصنيف البطاريات وقانون emf.",
       {{"القوة الدافعة الكهربائية", "emf = W / q", "emf (V), W (J), q (C)", 102}}},
      {5, CurriculumGrade::Grade3, "الفصل الخامس: الطاقة والقدرة الكهربائية",
       "القدرة الكهربائية، كلفة الطاقة، السلامة الكهربائية والفاصم والتأريض",
       "حساب القدرة الكهربائية والطاقة المستثمرة وكلفة الكهرباء وقواعد الأمان.",
       {{"القدرة الكهربائية", "P = I · V = I²·R = V²/R", "P (W)", 109},
        {"الطاقة والكلفة", "E = P(kW)·t(h) | Cost = E × Price", "kW·h", 123}}},
      {6, CurriculumGrade::Grade3, "الفصل السادس: الكهربائية والمغناطيسية",
       "تجربة أورستد، المغناطيس الكهربائي، الحث الكهرومغناطيسي، المولد والمحرك",
       "الأثر المغناطيسي للتيار، الحث الكهرومغناطيسي، مبدأ المولد والمحرك.",
       {}},
      {7, CurriculumGrade::Grade3, "الفصل السابع: المحولة الكهربائية",
       "المحولة الرافعة والخافضة، نسبة التحويل وكفاءة المحولة",
       "الحث المتبادل بين ملفين وعلاقة عدد اللفات بالفولطية والتيار والكفاءة.",
       {{"معادلة المحولة", "V₂ / V₁ = N₂ / N₁", "V (V), N (turns)", 158},
        {"كفاءة المحولة", "η = (P₂ / P₁) × 100%", "η (%)", 160}}},
      {8, CurriculumGrade::Grade3, "الفصل الثامن: تكنولوجيا مصادر الطاقة",
       "الطاقة الأحفورية، المائية، النووية، الشمسية، الرياح والوقود الحيوي",
       "مصادر الطاقة الحالية والبديلة المتجددة وتطبيقات الخلايا الشمسية.",
       {}},
      {9, CurriculumGrade::Grade3, "الفصل التاسع: فيزياء الجو والاتصالات",
       "طبقات الغلاف الجوي الخمس، ثابت التناقص، الأوزون والموجات الراديوية",
       "تركيب الغلاف الجوي وانتشار الموجات الأرضية والسماوية والمايكروية.",
       {{"تناقص الحرارة بالتروبوسفير", "T = T₀ - 6.5 × h(km)", "6.5°C / km", 180}}},
  };
  return chapters;
}

const std::vector<ChapterSummary>& getGrade6Chapters() {
  static const std::vector<ChapterSummary> chapters = {
      {1, CurriculumGrade::Grade6, "الفصل الأول: المتسعات",
       "السعة الكهربائية، العوازل، ربط التوالي والتوازي، الطاقة المختزنة ودوائر RC",
       "تخزين الشحنة والطاقة في المتسعات وتأثير العازل وربط المتسعات.",
       {{"السعة الكهربائية", "C = q / ΔV", "C (F), q (C), ΔV (V)", 12},
        {"الطاقة المختزنة", "PE = ½ C (ΔV)² = ½ q ΔV", "PE (J)", 28}}},
      {2, CurriculumGrade::Grade6, "الفصل الثاني: الحث الكهرومغناطيسي",
       "قانون فاراداي، قانون لنز، الحث الذاتي والمتبادل والمولد الكهربائي",
       "توليد القوة الدافعة المحتثة والتيارات الدوامة والمولد.",
       {{"قانون فاراداي", "εind = -N · ΔΦB / Δt", "ε (V), Φ (Wb)", 56},
        {"الحث الذاتي", "εind = -L · ΔI / Δt", "L (H)", 66}}},
      {3, CurriculumGrade::Grade6, "الفصل الثالث: دوائر التيار المتناوب",
       "المقاومة الصرف، المحث الصرف، المتسعة الصرف، دائرة RLC والرنين وعامل القدرة",
       "الرادة الحثية والسعوية والممانعة الكلية ودوائر الرنين.",
       {{"رادة الحث", "XL = 2π f L", "Ω", 92},
        {"رادة السعة", "XC = 1 / (2π f C)", "Ω", 96},
        {"الممانعة الكلية", "Z = √(R² + (XL - XC)²)", "Ω", 104}}},
      {4, CurriculumGrade::Grade6, "الفصل الرابع: الموجات الكهرومغناطيسية",
       "معادلات ماكسويل، توليد الموجات، الطيف الكهرومغناطيسي والاتصالات",
       "خصائص الموجات الكهرومغناطيسية وتطبيقات الرادار والاتصالات.",
       {{"سرعة الموجة", "c = λ · f = 3×10⁸ m/s", "m/s", 132}}},
      {5, CurriculumGrade::Grade6, "الفصل الخامس: البصريات الفيزيائية",
       "تداخل الضوء، تجربة شقي يونغ، محزز الحيود، الاستقطاب وقانون بروستر",
       "الطبيعة الموجية للضوء والتداخل البناء والهدام والاستقطاب.",
       {{"شرط يونغ", "Δl = d sin θ = m λ", "m", 156},
        {"قانون بروستر", "tan(θp) = n", "درجة", 172}}},
      {6, CurriculumGrade::Grade6, "الفصل السادس: الفيزياء الحديثة",
       "إشعاع الجسم الأسود، الظاهرة الكهروضوئية، موجات دي برولي ومبدأ اللادقة",
       "كمات بلانك وتفسير أينشتاين الكهروضوئي والميكانيك الكمي.",
       {{"معادلة أينشتاين الكهروضوئية", "Kmax = h f - Φ", "J أو eV", 196},
        {"موجة دي برولي", "λ = h / (m v)", "m", 204}}},
      {7, CurriculumGrade::Grade6, "الفصل السابع: إلكترونيات الحالة الصلبة",
       "حزم الطاقة، أشباه الموصلات (n-type, p-type)، الثنائي البلوري والترانزستور",
       "التوصيل في أشباه الموصلات وتقويم التيار والتكبير.",
       {}},
      {8, CurriculumGrade::Grade6, "الفصل الثامن: الأطياف الذرية والليزر",
       "نموذج بور، الأطياف الخطية، الأشعة السينية، الانبعاث المحفز والليزر",
       "تحولات الطاقة في الذرة وإنتاج الليزر والأشعة السينية.",
       {{"طاقة الفوتون المنبعث", "h f = E₂ - E₁", "J أو eV", 242}}},
      {9, CurriculumGrade::Grade6, "الفصل التاسع: الفيزياء النووية",
       "بنية النواة، طاقة الربط النووية، النشاط الإشعاعي، الانشطار والاندماج",
       "الاستقرار النووي ومعادلات التحلل والانشطار والاندماج.",
       {{"طاقة الربط النووية", "Eb = Δm · c²", "MeV", 274}}},
  };
  return chapters;
}

const std::vector<PhysicistInfo>& getPhysicists() {
  static const std::vector<PhysicistInfo> list = {
      {"ibn_al_haytham", "الحسن بن الهيثم", "Ibn al-Haytham", "965 – 1040 م", "عربي (البصرة — العراق)", "arab", "كتاب المناظر والمنهج التجريبي", "مؤسس علم البصريات الحديث ورائد المنهج العلمي التجريبي."},
      {"al_biruni", "أبو الريحان البيروني", "Al-Biruni", "973 – 1048 م", "عالم مسلم", "arab", "قياس الكثافة النوعية ومحيط الأرض", "ابتكر طرقاً دقيقة لقياس الكثافة النوعية للمعادن."},
      {"ohm", "جورج سيمون أوم", "Georg Simon Ohm", "1789 – 1854 م", "ألماني", "electricity", "قانون أوم (R = V / I)", "اكتشف العلاقة بين فرق الجهد والتيار والمقاومة."},
      {"coulomb", "شارل أوغستان دي كولوم", "Charles-Augustin de Coulomb", "1736 – 1806 م", "فرنسي", "electricity", "قانون كولوم · وحدة الكولوم (C)", "قاس القوة المتبادلة بين الشحنات الكهربائية."},
      {"volta", "أليساندرو فولتا", "Alessandro Volta", "1745 – 1827 م", "إيطالي", "electricity", "البطارية الأولى · وحدة الفولط (V)", "مخترع أول عمود كهربائي ينتج تياراً مستمراً."},
      {"ampere", "أندريه ماري أمبير", "André-Marie Ampère", "1775 – 1836 م", "فرنسي", "electricity", "وحدة الأمبير (A)", "أسس الكهروديناميكا ودرس القوى بين التيارات."},
      {"joule", "جيمس بريسكوت جول", "James Prescott Joule", "1818 – 1889 م", "بريطاني", "electricity", "وحدة الجول (J)", "درس العلاقة بين الطاقة الكهربائية والحرارة المتولدة."},
      {"oersted", "هانز كريستيان أورستد", "Hans Christian Ørsted", "1777 – 1851 م", "دنماركي", "magnetism", "تجربة أورستد", "اكتشف أن التيار الكهربائي يولد مجالاً مغناطيسياً."},
      {"faraday", "مايكل فاراداي", "Michael Faraday", "1791 – 1867 م", "بريطاني", "magnetism", "قانون فاراداي للحث · الفاراد (F)", "مكتشف الحث الكهرومغناطيسي ومبدأ المولد والمحولة."},
      {"lenz", "هاينريش لينز", "Heinrich Lenz", "1804 – 1865 م", "روسي من أصل ألماني", "magnetism", "قانون لينز", "حدد اتجاه التيار المحتث تطبيقاً لحفظ الطاقة."},
      {"henry", "جوزيف هنري", "Joseph Henry", "1797 – 1878 م", "أمريكي", "magnetism", "الحث الذاتي · الهنري (H)", "اكتشف ظاهرة الحث الذاتي."},
      {"maxwell", "جيمس كليرك ماكسويل", "James Clerk Maxwell", "1831 – 1879 م", "اسكتلندي", "magnetism", "معادلات ماكسويل", "وحّد الكهرباء والمغناطيسية والضوء."},
      {"tesla", "نيكولا تسلا", "Nikola Tesla", "1856 – 1943 م", "صربي – أمريكي", "magnetism", "التيار المتناوب · التسلا (T)", "رائد نظام التيار المتناوب والمحركات الحثية."},
      {"hertz", "هاينريش هيرتز", "Heinrich Hertz", "1857 – 1894 م", "ألماني", "optics", "تجربة هيرتز · الهيرتز (Hz)", "أول من ولّد واستقبل الموجات الكهرومغناطيسية عملياً."},
      {"young", "توماس يونغ", "Thomas Young", "1773 – 1829 م", "بريطاني", "optics", "تجربة شقي يونغ", "أثبت الطبيعة الموجية للضوء بالتداخل."},
      {"brewster", "ديفيد بروستر", "David Brewster", "1781 – 1868 م", "اسكتلندي", "optics", "قانون بروستر", "اكتشف زاوية الاستقطاب بالانعكاس."},
      {"planck", "ماكس بلانك", "Max Planck", "1858 – 1947 م", "ألماني", "modern", "فرضية الكم (E = h f)", "مؤسس نظرية الكم."},
      {"einstein", "ألبرت أينشتاين", "Albert Einstein", "1879 – 1955 م", "ألماني – سويسري – أمريكي", "modern", "الظاهرة الكهروضوئية والنسبية", "فسّر الظاهرة الكهروضوئية بالفوتونات."},
      {"de_broglie", "لويس دي برولي", "Louis de Broglie", "1892 – 1987 م", "فرنسي", "modern", "موجات دي برولي (λ = h / mv)", "اقترح الطبيعة المزدوجة للجسيمات المادية."},
      {"heisenberg", "فيرنر هايزنبرغ", "Werner Heisenberg", "1901 – 1976 م", "ألماني", "modern", "مبدأ اللادقة", "صاغ مبدأ اللادقة للكميات المقترنة."},
      {"bohr", "نيلز بور", "Niels Bohr", "1885 – 1962 م", "دنماركي", "modern", "نموذج بور الذري", "فسّر الأطياف الخطية بمستويات الطاقة المكمّاة."},
      {"compton", "آرثر كومبتون", "Arthur Compton", "1892 – 1962 م", "أمريكي", "modern", "تأثير كومبتون", "أثبت السلوك الجسيمي للفوتون."},
      {"thomson", "جوزيف طومسون", "J. J. Thomson", "1856 – 1940 م", "بريطاني", "modern", "اكتشاف الإلكترون", "اكتشف الإلكترون وقاس نسبة شحنته لكتلته."},
      {"millikan", "روبرت ميليكان", "Robert Millikan", "1868 – 1953 م", "أمريكي", "electricity", "شحنة الإلكترون (1.6×10⁻¹⁹ C)", "قاس شحنة الإلكترون بتجربة قطرة الزيت."}
  };
  return list;
}

std::vector<PhysicistInfo> filterPhysicistsByCategory(const std::string& category) {
  const auto& all = getPhysicists();
  if (category.empty() || category == "all") return all;
  std::vector<PhysicistInfo> out;
  for (const auto& p : all) {
    if (p.category == category) out.push_back(p);
  }
  return out;
}

GeneratedQuestion generateInfiniteQuestion(CurriculumGrade grade, int chapterId) {
  if (grade == CurriculumGrade::Grade3) {
    int ch = (chapterId >= 1 && chapterId <= 9) ? chapterId : pickOne<int>({1, 3, 4, 5, 7, 9});
    if (ch == 1) {
      int nMult = randInt(2, 18);
      double qMicro = nMult * 1.6;
      return {
          "g3-c1-electrons-" + std::to_string(nMult), 1, "problem",
          "فقد جسم موصل معزول شحنة كهربائية مقدارها (" + fmtNumber(qMicro, 1) + " µC). احسب عدد الإلكترونات المفقودة بوحدة (×10¹³ إلكترون) علماً أن (e = 1.6×10⁻¹⁹ C).",
          {}, std::to_string(nMult),
          "استخدم قانون تكمية الشحنة n = q / e بعد ضرب المايكروكولوم في 10⁻⁶.",
          "n = (" + fmtNumber(qMicro, 1) + " × 10⁻⁶) / (1.6 × 10⁻¹⁹) = " + std::to_string(nMult) + " × 10¹³ إلكترون."
      };
    }
    if (ch == 4) {
      int q = pickOne<int>({4, 5, 8, 10, 12});
      double emf = pickOne<double>({1.5, 3.0, 6.0, 9.0, 12.0});
      double w = q * emf;
      return {
          "g3-c4-emf-" + std::to_string(q), 4, "problem",
          "تزوّد بطارية شحنة مقدارها (" + std::to_string(q) + " C) بطاقة قدرها (" + fmtNumber(w, 1) + " J). احسب القوة الدافعة الكهربائية (emf) بالفولط.",
          {}, fmtNumber(emf, 1),
          "استخدم العلاقة: emf = W / q.",
          "emf = " + fmtNumber(w, 1) + " / " + std::to_string(q) + " = " + fmtNumber(emf, 1) + " V."
      };
    }
    if (ch == 5) {
      int kw = pickOne<int>({1, 2, 3, 4});
      int hours = pickOne<int>({2, 3, 4, 5});
      int price = pickOne<int>({50, 100, 150});
      int cost = kw * hours * price;
      return {
          "g3-c5-cost-" + std::to_string(cost), 5, "fill",
          "سخان كهربائي قدرته (" + std::to_string(kw) + " kW) شُغّل لمدة (" + std::to_string(hours) + " ساعات) بسعر (" + std::to_string(price) + " دينار/kWh). كم ديناراً كلفة الطاقة؟",
          {}, std::to_string(cost),
          "الكلفة = القدرة (kW) × الزمن (h) × ثمن الوحدة.",
          "Cost = " + std::to_string(kw) + " × " + std::to_string(hours) + " × " + std::to_string(price) + " = " + std::to_string(cost) + " دينار."
      };
    }
    if (ch == 7) {
      int n1 = pickOne<int>({200, 400, 500, 1000});
      double ratio = pickOne<double>({0.5, 2.0, 3.0});
      int n2 = static_cast<int>(n1 * ratio);
      int v1 = pickOne<int>({120, 220, 240});
      int v2 = static_cast<int>(v1 * ratio);
      return {
          "g3-c7-turns-" + std::to_string(v2), 7, "problem",
          "محولة مثالية N₁ = " + std::to_string(n1) + " و N₂ = " + std::to_string(n2) + "، رُبط الابتدائي بمصدر (" + std::to_string(v1) + " V). احسب V₂.",
          {}, std::to_string(v2),
          "استعمل العلاقة V₂ / V₁ = N₂ / N₁.",
          "V₂ = " + std::to_string(v1) + " × (" + std::to_string(n2) + "/" + std::to_string(n1) + ") = " + std::to_string(v2) + " V."
      };
    }
    if (ch == 9) {
      int h = pickOne<int>({2, 4, 6, 8});
      int t0 = pickOne<int>({20, 25, 30, 35});
      double tH = t0 - h * 6.5;
      return {
          "g3-c9-temp-" + std::to_string(h), 9, "problem",
          "إذا كانت درجة حرارة الهواء عند سطح الأرض (" + std::to_string(t0) + " °C)، فكم تصبح عند ارتفاع (" + std::to_string(h) + " km) في التروبوسفير؟",
          {}, fmtNumber(tH, 1),
          "T = T₀ − (6.5 × الارتفاع بالكيلومتر).",
          "T = " + std::to_string(t0) + " − (" + std::to_string(h) + " × 6.5) = " + fmtNumber(tH, 1) + " °C."
      };
    }
    int r = pickOne<int>({3, 4, 6, 8, 10});
    int i = pickOne<int>({2, 3, 4, 5});
    int v = r * i;
    return {
        "g3-c3-ohm-" + std::to_string(v), 3, "problem",
        "مقاومة مقدارها (" + std::to_string(r) + " Ω) ينساب فيها تيار شدته (" + std::to_string(i) + " A). احسب فرق الجهد بالفولط.",
        {}, std::to_string(v),
        "طبّق قانون أوم: V = I × R.",
        "V = " + std::to_string(i) + " × " + std::to_string(r) + " = " + std::to_string(v) + " V."
    };
  }

  // Grade 6
  int ch = (chapterId >= 1 && chapterId <= 9) ? chapterId : pickOne<int>({1, 2, 3});
  if (ch == 2) {
    int n = pickOne<int>({50, 100, 200, 400});
    double dPhi = pickOne<double>({0.02, 0.04, 0.08, 0.1});
    double dt = pickOne<double>({0.1, 0.2, 0.5});
    double emf = (n * dPhi) / dt;
    return {
        "g6-c2-faraday-" + std::to_string(n), 2, "problem",
        "ملف عدد لفاته (" + std::to_string(n) + ") تغير الفيض الذي يخترقه بمقدار (" + fmtNumber(dPhi, 2) + " Wb) خلال (" + fmtNumber(dt, 1) + " s). احسب |εind| بالفولط.",
        {}, fmtNumber(emf, 1),
        "استخدم قانون فاراداي: |εind| = N × (ΔΦB / Δt).",
        "|εind| = " + std::to_string(n) + " × (" + fmtNumber(dPhi, 2) + " / " + fmtNumber(dt, 1) + ") = " + fmtNumber(emf, 1) + " V."
    };
  }
  if (ch == 3) {
    int f = pickOne<int>({50, 100, 150, 200});
    double l = pickOne<double>({0.1, 0.2, 0.4, 0.5});
    double coeff = 2.0 * f * l;
    return {
        "g6-c3-xl-" + std::to_string(f), 3, "problem",
        "محث صرف معامل حثه الذاتي (" + fmtNumber(l, 1) + " H) وتردده (" + std::to_string(f) + " Hz). احسب رادة الحث بدلالة π (المعامل العددي فقط).",
        {}, fmtNumber(coeff, 1),
        "XL = 2π f L.",
        "XL = 2π × " + std::to_string(f) + " × " + fmtNumber(l, 1) + " = " + fmtNumber(coeff, 1) + "π Ω."
    };
  }
  int c = pickOne<int>({2, 4, 5, 6, 8, 10});
  int v = pickOne<int>({10, 12, 20, 30, 50});
  int q = c * v;
  return {
      "g6-c1-q-" + std::to_string(q), 1, "problem",
      "متسعة سعتها (" + std::to_string(c) + " µF) رُبطت ببطارية فرق جهدها (" + std::to_string(v) + " V). احسب الشحنة المختزنة بوحدة (µC).",
      {}, std::to_string(q),
      "تذكّر القانون الأساسي للمتسعة: q = C × ΔV.",
      "q = " + std::to_string(c) + " × " + std::to_string(v) + " = " + std::to_string(q) + " µC."
  };
}

} // namespace physics_lab
