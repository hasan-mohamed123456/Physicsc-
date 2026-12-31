#pragma once

#include "physics_engine.hpp"

#include <string>
#include <vector>

namespace physics_lab {

enum class LawCalcTab {
  Electrons,
  Coulomb,
  Field,
  Current,
  Ohm,
  Resistors,
  Emf,
  Power,
  Transformer
};

struct LawInputContext {
  LawCalcTab tab = LawCalcTab::Ohm;
  PhysicsSolution solution;

  // Common numeric/enum inputs depending on tab
  double q = 1.6;
  ChargeUnit qUnit = ChargeUnit::uC;
  double q1 = 4.0;
  double q2 = -6.0;
  ChargeUnit q1Unit = ChargeUnit::uC;
  ChargeUnit q2Unit = ChargeUnit::uC;
  double rDist = 10.0;
  LengthUnit rUnit = LengthUnit::cm;
  double forceN = 12.0;
  double timeVal = 4.0;
  TimeUnit timeUnit = TimeUnit::s;
  OhmSolveMode ohmMode = OhmSolveMode::I;
  double voltage = 12.0;
  double current = 2.0;
  double resistance = 6.0;
  ConnectionType connection = ConnectionType::Parallel;
  std::vector<double> rValues = {6.0, 12.0};
  double workJ = 20.0;
  double hours = 2.0;
  double priceDinar = 100.0;
  double n1 = 6000.0;
  double n2 = 300.0;
  double efficiencyPct = 95.0;
};

struct SelfCheckItem {
  std::string question;
  std::string answer;
  std::string reason;
};

struct LawTutorBreakdown {
  std::string physicalIdea;
  std::vector<std::string> mathTricks;
  std::vector<std::string> unitWhy;
  std::vector<std::string> commonMistakes;
  SelfCheckItem selfCheck;
};

LawTutorBreakdown buildLawBreakdown(const LawInputContext& ctx);
std::string generateLocalLawTutorReply(const std::string& question, const LawInputContext& ctx);
std::string buildPracticeProblem(const LawInputContext& ctx);

} // namespace physics_lab
