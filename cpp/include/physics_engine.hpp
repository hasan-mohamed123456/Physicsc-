#pragma once

#include <string>
#include <vector>

namespace physics_lab {

struct PhysicsConstants {
  static constexpr double ELECTRON_CHARGE = 1.6e-19;      // C
  static constexpr double COULOMB_K = 9.0e9;            // N·m²/C²
  static constexpr double ELECTRONS_PER_COULOMB = 6.25e18;
  static constexpr double STANDARD_MAINS_VOLTAGE = 220.0; // V
};

enum class ChargeUnit { C, mC, uC, nC, pC };
enum class LengthUnit { m, cm, mm };
enum class TimeUnit { s, min, h };
enum class OhmSolveMode { R, V, I };
enum class ConnectionType { Series, Parallel };
enum class RcMode { Charge, Discharge, Off };
enum class WireMaterial { Silver, Copper, Iron, Nichrome };
enum class CircuitMode { Single, Series, Parallel, Short };

struct UnitMultiplier {
  double factor;
  std::string label;
};

struct StepLine {
  std::string label;
  std::string formula;
  std::string detail;
};

struct PhysicsSolution {
  std::string lawName;
  std::string lawFormula;
  std::vector<std::string> givens;
  std::vector<std::string> conversions;
  std::vector<StepLine> steps;
  std::string resultValue;
  std::string resultUnit;
  std::string note;
};

struct RcState {
  double vc;
  double currentA;
  double tau;
  double chargeC;
};

struct WireResistanceResult {
  double resistanceOhm;
  double resistivity;
  std::string tempNote;
};

struct AtmosphereCondition {
  std::string layerName;
  double tempC;
  double pressurePct;
  std::string description;
};

struct OhmsCircuitResult {
  double reqOhm;
  double totalCurrentA;
  double branch1CurrentA;
  double branch2CurrentA;
  double vDrop1V;
  double vDrop2V;
  double totalPowerW;
};

struct CoulombForceResult {
  double forceN;
  bool repulsive;
  double eFieldAtQ2NC;
  double distanceM;
};

struct FaradayParams {
  double turnsN = 100.0;
  double deltaFluxWb = 0.05;
  double deltaTSec = 0.2;
  double coilAreaM2 = 0.015;
  double magneticFieldT = 0.45;
  double rpm = 0.0;
  double coilResistanceOhm = 4.0;
};

struct FaradayResult {
  double inducedEmfV;
  double inducedCurrentA;
  double generatorPeakEmfV;
  double generatorRmsEmfV;
  double omegaRadS;
  double freqHz;
};

struct AcImpedanceParams {
  double voltageRms = 220.0;
  double freqHz = 50.0;
  double resistanceOhm = 30.0;
  double inductanceH = 0.2;
  double capacitanceF = 100e-6;
};

struct AcImpedanceResult {
  double xlOhm;
  double xcOhm;
  double netReactanceOhm;
  double impedanceZOhm;
  double currentRmsA;
  double powerFactor;
  double realPowerW;
};

struct TransformerRealtimeResult {
  double ratio;
  double v2;
  double i2;
  double i1;
  double p2W;
  double p1W;
};

struct PhotoelectricResult {
  double photonEnergyEv;
  double kMaxEv;
  bool emitted;
  double photocurrentUa;
};

std::string fmtNumber(double val, int maxDecimals = 4);
std::string chargeUnitToString(ChargeUnit unit);
std::string lengthUnitToString(LengthUnit unit);
std::string timeUnitToString(TimeUnit unit);

UnitMultiplier unitMultiplierCharge(ChargeUnit unit);
UnitMultiplier unitMultiplierLength(LengthUnit unit);

// 1-9: Iraqi Curriculum Solvers
PhysicsSolution solveElectronCount(double q, ChargeUnit unit);
PhysicsSolution solveCoulomb(double q1, ChargeUnit q1Unit, double q2, ChargeUnit q2Unit, double r, LengthUnit rUnit);
PhysicsSolution solveElectricField(double F, double q, ChargeUnit qUnit);
PhysicsSolution solveCurrent(double q, ChargeUnit qUnit, double t, TimeUnit tUnit);
PhysicsSolution solveOhmsLaw(OhmSolveMode mode, double v, double i, double r);
PhysicsSolution solveResistors(ConnectionType connection, const std::vector<double>& rValues, double vTotal);
PhysicsSolution solveEmf(double w, double q);
PhysicsSolution solvePower(double v, double i, double hours, double unitPriceDinar);
PhysicsSolution solveTransformer(double n1, double n2, double v1, double i1, double efficiencyPct);

// 10-18: Real-Time Virtual Lab Simulation Models
RcState calculateRcState(double vs, double rOhm, double cFarad, double tSec, RcMode mode, double vStart);
WireResistanceResult calculateWireResistance(WireMaterial material, double lengthM, double areaMm2, double tempC);
AtmosphereCondition calculateTroposphereConditions(double altitudeKm);
OhmsCircuitResult simulateOhmsLawCircuit(CircuitMode mode, double voltageV, double r1Ohm, double r2Ohm, bool switchClosed, bool wrongAmmeterParallel = false);
CoulombForceResult calculateCoulombForce(double q1MicroC, double q2MicroC, double distanceCm);
FaradayResult calculateFaradayInduction(const FaradayParams& params);
AcImpedanceResult calculateAcImpedance(const AcImpedanceParams& params);
TransformerRealtimeResult calculateTransformerRealtime(double v1, double n1, double n2, double efficiencyPct, bool isAc, double loadOhm = 100.0);
PhotoelectricResult calculatePhotoelectricRealtime(double wavelengthNm, double stoppingVoltageV, double intensityPct, double workFunctionEv = 2.2);

} // namespace physics_lab
