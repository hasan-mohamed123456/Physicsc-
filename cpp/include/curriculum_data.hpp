#pragma once

#include <string>
#include <vector>

namespace physics_lab {

enum class CurriculumGrade { Grade3, Grade6 };

struct FormulaInfo {
  std::string name;
  std::string expression;
  std::string variables;
  int pageBook;
};

struct ChapterSummary {
  int id;
  CurriculumGrade grade;
  std::string title;
  std::string subtitle;
  std::string summary;
  std::vector<FormulaInfo> formulas;
};

struct PhysicistInfo {
  std::string id;
  std::string name;
  std::string englishName;
  std::string era;
  std::string nationality;
  std::string category;
  std::string unitOrLaw;
  std::string summary;
};

struct GeneratedQuestion {
  std::string id;
  int chapterId;
  std::string type; // problem | mcq | tf | fill | explain
  std::string prompt;
  std::vector<std::string> options;
  std::string correctAnswer;
  std::string hint;
  std::string explanation;
};

const std::vector<ChapterSummary>& getGrade3Chapters();
const std::vector<ChapterSummary>& getGrade6Chapters();
const std::vector<PhysicistInfo>& getPhysicists();
std::vector<PhysicistInfo> filterPhysicistsByCategory(const std::string& category);

GeneratedQuestion generateInfiniteQuestion(CurriculumGrade grade, int chapterId = 0);

} // namespace physics_lab
