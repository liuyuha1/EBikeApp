import ActivityKit
import ExpoModulesCore

private struct RidePayload: Record {
  @Field var vehicleName: String = ""
  @Field var speedText: String = "0.0"
  @Field var unit: String = "km/h"
  @Field var assistMode: String = "OFF"
  @Field var assistLevel: String = "L0"
  @Field var accentHex: String = "#64748B"
  @Field var distanceText: String = "0.00"
  @Field var distanceUnit: String = "km"
  @Field var durationText: String = "00:00:00"
  @Field var elevationGainM: Int = 0
  @Field var batterySoc: Int = 0
  @Field var paused: Bool = false

  @available(iOS 16.2, *)
  var content: ActivityContent<EBikeRideAttributes.ContentState> {
    let state = EBikeRideAttributes.ContentState(
      speedText: speedText, unit: unit, assistMode: assistMode, assistLevel: assistLevel,
      accentHex: accentHex, distanceText: distanceText, distanceUnit: distanceUnit,
      durationText: durationText, elevationGainM: elevationGainM, batterySoc: batterySoc, paused: paused
    )
    return ActivityContent(state: state, staleDate: nil)
  }
}

public final class EBikeLiveActivityModule: Module {
  public func definition() -> ModuleDefinition {
    Name("EBikeLiveActivity")

    Function("isSupported") { () -> Bool in
      guard #available(iOS 16.2, *) else { return false }
      return ActivityAuthorizationInfo().areActivitiesEnabled
    }

    AsyncFunction("start") { (payload: RidePayload) async -> String? in
      guard #available(iOS 16.2, *), ActivityAuthorizationInfo().areActivitiesEnabled else { return nil }
      for activity in Activity<EBikeRideAttributes>.activities {
        await activity.end(nil, dismissalPolicy: .immediate)
      }
      let activity = try? Activity<EBikeRideAttributes>.request(
        attributes: EBikeRideAttributes(vehicleName: payload.vehicleName),
        content: payload.content,
        pushType: nil
      )
      return activity?.id
    }

    AsyncFunction("update") { (payload: RidePayload) async -> Bool in
      guard #available(iOS 16.2, *) else { return false }
      let activities = Activity<EBikeRideAttributes>.activities
      for activity in activities {
        await activity.update(payload.content)
      }
      return !activities.isEmpty
    }

    AsyncFunction("end") { (payload: RidePayload?) async -> Bool in
      guard #available(iOS 16.2, *) else { return false }
      let activities = Activity<EBikeRideAttributes>.activities
      for activity in activities {
        await activity.end(payload?.content, dismissalPolicy: .immediate)
      }
      return !activities.isEmpty
    }
  }
}
