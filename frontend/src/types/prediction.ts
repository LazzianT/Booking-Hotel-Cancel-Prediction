export interface PredictionRequest {
  lead_time: number;
  adr: number;
  total_guests: number;
  total_nights: number;
  previous_cancellations: number;
  booking_changes: number;
  previous_bookings_not_canceled: number;
  is_repeated_guest: number;
  is_high_lead: number;
  is_frequent_canceler: number;
  "deposit_type_No Deposit": number;
}

export interface PredictionResponse {
  prediction: string;
  probability: number;
  risk_level: string;
}