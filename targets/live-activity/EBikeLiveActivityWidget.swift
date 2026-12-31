import ActivityKit
import SwiftUI
import WidgetKit

@main
struct EBikeLiveActivityBundle: WidgetBundle {
  var body: some Widget {
    EBikeLiveActivityWidget()
  }
}

private extension Color {
  init(hex: String) {
    let rgb = UInt32(hex.drop(while: { $0 == "#" }), radix: 16) ?? 0x64748B
    self.init(red: Double((rgb >> 16) & 255) / 255,
              green: Double((rgb >> 8) & 255) / 255,
              blue: Double(rgb & 255) / 255)
  }
}

private typealias RideState = EBikeRideAttributes.ContentState

private extension EBikeRideAttributes.ContentState {
  var accent: Color { Color(hex: accentHex) }
  var badge: String { paused ? "已暂停" : "\(assistMode) · \(assistLevel)" }
  var distance: String { "\(distanceText) \(distanceUnit)" }
  var climb: String { "+\(elevationGainM) m" }
  var charge: String { "\(batterySoc)%" }
}

private struct Speed: View {
  let state: RideState
  let size: CGFloat

  var body: some View {
    HStack(alignment: .firstTextBaseline, spacing: size > 20 ? 5 : 2) {
      Text(state.speedText)
        .font(.system(size: size, weight: .bold, design: .rounded))
        .monospacedDigit()
      Text(state.unit)
        .font(.system(size: size > 20 ? 13 : 9, weight: .medium))
        .foregroundStyle(.white.opacity(0.72))
    }
    .lineLimit(1)
    .minimumScaleFactor(0.68)
  }
}

private struct RideBanner: View {
  let name: String
  let state: RideState

  private func metric(_ title: String, _ value: String) -> some View {
    VStack(alignment: .leading, spacing: 3) {
      Text(title).font(.caption2).foregroundStyle(.white.opacity(0.68))
      Text(value).font(.system(size: 14, weight: .semibold, design: .rounded)).monospacedDigit()
    }
    .lineLimit(1)
    .minimumScaleFactor(0.72)
  }

  var body: some View {
    HStack(spacing: 12) {
      Capsule().fill(state.accent).frame(width: 4)
      VStack(alignment: .leading, spacing: 5) {
        HStack {
          Text(name).font(.subheadline.bold()).lineLimit(1)
          Spacer()
          Text(state.badge)
            .font(.caption.bold())
            .padding(.horizontal, 10).padding(.vertical, 5)
            .background(state.accent.opacity(0.29), in: Capsule())
            .fixedSize()
        }
        Speed(state: state, size: 39)
        HStack(spacing: 6) {
          metric("距离", state.distance)
          Spacer(minLength: 0)
          metric("时长", state.durationText)
          Spacer(minLength: 0)
          metric("爬升", state.climb)
          Spacer(minLength: 0)
          metric("电量", state.charge)
        }
      }
    }
    .foregroundStyle(.white)
    .padding(15)
    .activityBackgroundTint(Color(red: 0.06, green: 0.10, blue: 0.18).opacity(0.96))
    .activitySystemActionForegroundColor(.white)
  }
}

struct EBikeLiveActivityWidget: Widget {
  var body: some WidgetConfiguration {
    ActivityConfiguration(for: EBikeRideAttributes.self) { context in
      RideBanner(name: context.attributes.vehicleName, state: context.state)
    } dynamicIsland: { context in
      let state = context.state
      return DynamicIsland {
        DynamicIslandExpandedRegion(.leading) {
          VStack(alignment: .leading, spacing: 5) {
            HStack(spacing: 5) {
              Circle().fill(state.accent).frame(width: 8, height: 8)
              Text(state.badge).font(.caption.bold())
            }
            Text(context.attributes.vehicleName).foregroundStyle(.secondary).font(.caption)
          }.lineLimit(1).minimumScaleFactor(0.75)
        }
        DynamicIslandExpandedRegion(.trailing) {
          VStack(alignment: .trailing, spacing: 5) {
            Label(state.charge, systemImage: "bolt.fill")
            Label(state.climb, systemImage: "mountain.2.fill")
          }.font(.caption.bold()).monospacedDigit()
        }
        DynamicIslandExpandedRegion(.bottom) {
          HStack(alignment: .center) {
            Speed(state: state, size: 36)
            Spacer()
            VStack(alignment: .trailing, spacing: 4) {
              Text(state.distance).font(.subheadline.bold())
              Text(state.durationText).font(.caption).foregroundStyle(.secondary)
            }.monospacedDigit()
          }.padding(.top, 6)
        }
      } compactLeading: {
        HStack(spacing: 4) {
          Circle().fill(state.accent).frame(width: 7, height: 7)
          Text(state.paused ? "暂停" : state.assistMode)
            .font(.system(size: 11, weight: .bold)).lineLimit(1).minimumScaleFactor(0.7)
        }
      } compactTrailing: {
        Speed(state: state, size: 15)
      } minimal: {
        ZStack {
          Circle().strokeBorder(state.accent, lineWidth: 2)
          Text(state.paused ? "Ⅱ" : state.speedText)
            .font(.system(size: 10, weight: .bold)).monospacedDigit()
            .lineLimit(1).minimumScaleFactor(0.6).padding(3)
        }
      }
      .keylineTint(state.accent)
    }
  }
}
