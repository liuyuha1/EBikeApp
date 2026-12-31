export interface LiveActivityPayload {
  vehicleName: string;
  speedText: string;
  unit: string;
  assistMode: string;
  assistLevel: string;
  accentHex: string;
  distanceText: string;
  distanceUnit: string;
  durationText: string;
  elevationGainM: number;
  batterySoc: number;
  paused: boolean;
}
