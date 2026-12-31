import ActivityKit
import Foundation

@available(iOS 16.2, *)
public struct EBikeRideAttributes: ActivityAttributes {
  public struct ContentState: Codable, Hashable {
    public var speedText: String
    public var unit: String
    public var assistMode: String
    public var assistLevel: String
    public var accentHex: String
    public var distanceText: String
    public var distanceUnit: String
    public var durationText: String
    public var elevationGainM: Int
    public var batterySoc: Int
    public var paused: Bool

    public init(
      speedText: String,
      unit: String,
      assistMode: String,
      assistLevel: String,
      accentHex: String,
      distanceText: String,
      distanceUnit: String,
      durationText: String,
      elevationGainM: Int,
      batterySoc: Int,
      paused: Bool
    ) {
      self.speedText = speedText
      self.unit = unit
      self.assistMode = assistMode
      self.assistLevel = assistLevel
      self.accentHex = accentHex
      self.distanceText = distanceText
      self.distanceUnit = distanceUnit
      self.durationText = durationText
      self.elevationGainM = elevationGainM
      self.batterySoc = batterySoc
      self.paused = paused
    }
  }

  public var vehicleName: String

  public init(vehicleName: String) {
    self.vehicleName = vehicleName
  }
}
