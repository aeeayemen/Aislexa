/**
 * Worldwide Agentic Web (MVP Profile 0.3)
 * TypeScript Type Definitions — Anas Fashion Store
 */

import type { Product, ProductCategory } from '../data/catalog';

// 1. E-Commerce Cart, Store & Filter Types
export interface CartItem {
  id: string;
  product: Product;
  size: 'S' | 'M' | 'L' | 'XL' | 'One Size';
  quantity: number;
  addedAt: string;
}

export interface ShippingTierOption {
  id: 'standard' | 'express' | 'sameday';
  name: string;
  price: number;
  sla: string;
  carrier: string;
  isFree?: boolean;
}

export interface TrackingCheckpoint {
  time: string;
  location: string;
  description: string;
  completed: boolean;
  active: boolean;
}

export interface CustomerAddress {
  recipientName: string;
  phone: string;
  street: string;
  city: string;
  postalCode?: string;
  country: string;
  isDefault?: boolean;
}

export interface CustomerUser {
  id: string; // e.g. "usr-sarah-demo"
  name: string; // e.g. "Sarah Al-Mansoor"
  email: string; // e.g. "sarah.mansoor@example.com"
  phone: string; // e.g. "+1 (512) 555-0194"
  isDemo?: boolean;
  avatarUrl?: string;
  address: CustomerAddress;
  createdAt: string;
}

export interface AislexaOrder {
  id: string; // e.g. "ALX-2026-8491"
  userId?: string;
  timestamp: string;
  items: CartItem[];
  subtotal: number;
  shippingTier: ShippingTierOption;
  shippingCost: number;
  total: number;
  destinationCity: string;
  shippingAddress?: CustomerAddress;
  trackingNumber: string; // e.g. "SVX-77419-RYD"
  status: 'Confirmed' | 'In Transit' | 'Out for Delivery' | 'Delivered';
  currentStep: number; // 1 to 5
  carrierPartner: string;
  estimatedDelivery?: string;
  lastCheckpoint?: string;
  checkpoints?: TrackingCheckpoint[];
  lastUpdated?: string;
}

export interface CatalogFilterState {
  category: ProductCategory;
  searchQuery: string;
  maxPrice?: number;
  sortBy: 'featured' | 'price-asc' | 'price-desc' | 'rating';
}

// 2. Manifest Specification
export interface PublishedNetwork {
  front_man: string;
  hocon: string; // URL path to resolved network JSON
  description: string;
  version?: string;
  author?: string;
  capabilities?: string[];
}

export interface SiteInference {
  recommended_router?: string;
  recommended_model?: string;
  context_window_limit?: number;
  temperature_range?: [number, number];
}

export interface PeerPolicy {
  allow_outbound_links: boolean;
  default_sly_data_boundary: 'deny-all' | 'allow-permitted';
  allowed_schemes?: string[];
  require_user_consent: boolean;
  max_execution_hops?: number;
  invocation_timeout_ms?: number;
}

export interface AgentManifest {
  spec_version: '0.3';
  site_id: string;
  name: string;
  description: string;
  canonical_origin?: string;
  published_at?: string;
  networks: Record<string, PublishedNetwork>;
  site_inference?: SiteInference;
  peer_policy: PeerPolicy;
}

// 3. Neuro SAN Network Definition
export interface SlyDataAccess {
  read?: string[];
  write?: string[];
}

export interface AgentNode {
  agent_id: string;
  role: string;
  instruction: string;
  delegates?: string[]; // IDs of agents or symbolic peer names
  actions?: string[];   // names of registered site actions
  sly_data_access?: SlyDataAccess;
}

export interface SlyDataRules {
  default_boundary: 'deny' | 'allow';
  allowed_fields: string[];
  strictly_blocked_patterns: string[];
}

export interface ExecutionConstraints {
  max_hops: number;
  max_agent_invocations: number;
  timeout_ms: number;
}

export interface NeuroSanNetwork {
  network_id: string;
  version: string;
  name: string;
  description: string;
  front_man: string;
  agents: Record<string, AgentNode>;
  sly_data_rules: SlyDataRules;
  execution_constraints?: ExecutionConstraints;
}

// 4. Peer Links
export interface PeerLink {
  target_network: string;
  url: string;
  manifest_url?: string;
  symbolic_name: string;
  description: string;
  requires_consent: boolean;
  sly_data_permitted_fields?: string[];
}

export interface PeerLinkRegistry {
  version: string;
  comment?: string;
  links: Record<string, PeerLink>;
}

// 5. Site Actions
export type SiteActionEffect = 'read' | 'write';

export interface SiteActionParameterSchema {
  type: string;
  properties?: Record<string, {
    type: string;
    description?: string;
    enum?: string[];
  }>;
  required?: string[];
  description?: string;
}

export interface SiteAction {
  name: string;
  description: string;
  effect: SiteActionEffect;
  parameters: SiteActionParameterSchema;
  handler: (args: Record<string, unknown>, context: SiteActionContext) => Promise<SiteActionResult>;
}

export interface SiteActionContext {
  origin: string;
  networkId: string;
  agentId: string;
  sessionId: string;
}

export interface SiteActionResult {
  success: boolean;
  message: string;
  data?: unknown;
}

// 6. Consent & Security
export type ConsentDecision = 'allow_once' | 'allow_session' | 'deny';

export interface ConsentRecord {
  origin: string;
  purpose: string;
  decision: ConsentDecision;
  timestamp: string;
  targetNetwork?: string;
}

export interface ConsentRequest {
  id: string;
  origin: string;
  url: string;
  networkName: string;
  purpose: string;
  resolve: (decision: ConsentDecision) => void;
}

export interface ActionConfirmationRequest {
  id: string;
  actionName: string;
  effect: SiteActionEffect;
  targetDestination: string;
  payload: Record<string, unknown>;
  resolve: (confirmed: boolean) => void;
}

// 7. Observability & Traces
export type TraceEventType =
  | 'hop_started'
  | 'hop_completed'
  | 'agent_delegated'
  | 'peer_resolved'
  | 'consent_requested'
  | 'consent_granted'
  | 'consent_denied'
  | 'sly_data_filtered'
  | 'action_requested'
  | 'action_confirmed'
  | 'action_executed'
  | 'synthesis_completed'
  | 'error';

export interface ExecutionHop {
  hopNumber: number;
  sourceAgent: string;
  targetAgent: string;
  isPeer: boolean;
  peerOrigin?: string;
  timestamp: string;
  status: 'active' | 'success' | 'failed' | 'blocked';
  inputSummary: string;
  outputSummary?: string;
}

export interface TraceEvent {
  id: string;
  timestamp: string;
  type: TraceEventType;
  agentId: string;
  networkId: string;
  details: string;
  metadata?: Record<string, unknown>;
}

export interface ExecutionBudget {
  maxHops: number;
  usedHops: number;
  maxInvocations: number;
  usedInvocations: number;
  timeoutMs: number;
  elapsedMs: number;
}

// 8. Inference & BYOK
export type InferenceMode = 'demo' | 'byok';

export interface BYOKConfig {
  routerUrl: string; // e.g. https://api.openai.com/v1
  apiKey: string;
  model: string;
  customHeaders?: Record<string, string>;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system' | 'agent';
  agentId?: string;
  content: string;
  timestamp: string;
  toolCalls?: Array<{
    name: string;
    args: Record<string, unknown>;
    result?: unknown;
  }>;
  structuredOutput?: unknown;
}
