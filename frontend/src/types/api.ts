export type Role='ADMIN'|'FACILITY_ADMIN'|'DOCTOR'|'HEALTH_WORKER'|'PATIENT';
export interface User{ id:string; email:string; phone:string|null; full_name:string; role:Role; facility_id:string|null; is_active:boolean; is_verified:boolean }
// refresh_token is deliberately absent: the backend now sets it as an
// HttpOnly cookie (see arovia-mern's src/utils/authCookies.js) and never
// returns it in the response body — page JS can't read it at all.
export interface Tokens{access_token:string;token_type:string}
export interface Facility{id:string;name:string;facility_type:string;code:string;address:string|null;district:string|null;state:string|null;phone:string|null;is_active:boolean;created_at:string}
export interface Patient{id:string;user_id:string|null;home_facility_id:string;registered_by_user_id:string|null;full_name:string;date_of_birth:string|null;gender:string|null;phone:string|null;address:string|null;village_or_ward:string|null;blood_group:string|null;known_allergies:string|null;known_conditions:string|null;status:string;created_at:string;updated_at:string}
export interface Appointment{id:string;patient_id:string;facility_id:string;doctor_user_id:string|null;booked_by_user_id:string|null;scheduled_at:string;appointment_type:string;reason:string|null;status:string;created_at:string}
export interface TimelineEntry{id:string;record_type?:string;recorded_at?:string;title?:string;summary?:string;content?:string;created_at?:string;[key:string]:unknown}
export interface Dashboard{facility_id:string;total_patients:number;appointments_today:number;completed_appointments_today:number;active_queue_length:number;pending_incoming_referrals:number;pending_triage_reviews:number;generated_at:string}
export interface ChatMessage{id:string;conversation_id:string;role:string;content:string;created_at:string}
export interface Conversation{id:string;user_id:string;patient_id:string|null;created_at:string;messages:ChatMessage[]}
