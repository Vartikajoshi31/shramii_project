/**
 * SyncEngine Domain Types & Discriminated Unions
 * Strictly enforced TypeScript interfaces without implicit 'any'
 */

export type OutboxItemType = 
  | 'PUNCH_IN' 
  | 'PUNCH_OUT' 
  | 'INCIDENT' 
  | 'INCIDENT_PHOTO' 
  | 'PATROL_CHECKPOINT';

export type OutboxItemStatus = 
  | 'queued' 
  | 'syncing' 
  | 'synced' 
  | 'rejected' 
  | 'dead_letter';

export interface PunchPayload {
  shift_id: string;
  type: 'PUNCH_IN' | 'PUNCH_OUT';
  timestamp: string;
  latitude: number;
  longitude: number;
  accuracy: number;
  is_mock: boolean;
  selfie_uri: string;
  idempotency_key: string;
}

export interface IncidentPayload {
  id: string;
  category: string;
  description: string;
  severity: 'Low' | 'Medium' | 'High' | 'Critical';
  timestamp: string;
  site_id: string;
  idempotency_key: string;
}

export interface IncidentPhotoPayload {
  incident_id: string;
  photo_index: number;
  photo_uri: string;
  idempotency_key: string;
}

export interface PatrolCheckpointPayload {
  token: string;
  site_id: string;
  timestamp: string;
  idempotency_key: string;
}

export type OutboxPayload = 
  | PunchPayload 
  | IncidentPayload 
  | IncidentPhotoPayload 
  | PatrolCheckpointPayload;

export interface OutboxItem {
  id: string;
  type: OutboxItemType;
  payload: OutboxPayload;
  idempotency_key: string;
  parent_id?: string | null; // Causal dependency target (e.g. Incident text ID for photo)
  status: OutboxItemStatus;
  attempts: number;
  max_attempts: number;
  last_error?: string | null;
  error_type?: 'RETRYABLE' | 'TERMINAL' | null;
  next_retry_at?: number | null; // Timestamp in epoch ms
  created_at: string;
  updated_at: string;
}

export interface SyncEngineConfig {
  baseBackoffMs: number;
  maxBackoffMs: number;
  maxAttempts: number;
  apiBaseUrl: string;
}

export type SyncStateListener = (items: OutboxItem[]) => void;
