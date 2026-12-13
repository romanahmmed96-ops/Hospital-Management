export type Page =
  | "dashboard" | "emergency" | "map" | "hospitals" | "doctors"
  | "blood" | "ambulance" | "chat" | "ai" | "health" | "clinical" | "admin" | "region";

export type Role = "Public" | "Patient" | "Doctor" | "Hospital" | "Ambulance Operator" | "Admin";

export interface Hospital {
  id: string;
  name: string;
  lat: number;
  lon: number;
  address: string;
  distanceKm?: number;
  phone?: string;
  source: "OpenStreetMap";
}
