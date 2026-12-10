/**
 * Shared operational constants for rate limiting, caching, routing, and agent thresholds.
 */
export const API_RATE_LIMIT = {
  WINDOW_MS: 60 * 1000,
  MAX_REQUESTS: 240,
  AUTH_WINDOW_MS: 15 * 60 * 1000,
  AUTH_MAX_ATTEMPTS: 20,
} as const;

export const CACHE_TTL = {
  WEATHER_MS: 3 * 60 * 1000,
  ROUTING_MS: 2 * 60 * 1000,
} as const;

export const AGENT_LIMITS = {
  ORCHESTRATOR_DEBOUNCE_MS: 4000,
  LLM_MIN_INTERVAL_MS: 1200,
  SOCKET_EMIT_THROTTLE_MS: 1800,
  MAX_ORDERS_PER_CYCLE: 2,
  SUPPLY_SEARCH_RADIUS_KM: 55,
  DETOUR_OFFSET_DEG: 0.032,
} as const;

export const VEHICLE_DYNAMICS = {
  STEP_DRONE: 0.12,
  STEP_BOAT: 0.07,
  STEP_GROUND: 0.08,
  SPEED_DRONE_KMH: 58,
  SPEED_BOAT_KMH: 20,
  SPEED_GROUND_KMH: 38,
  FUEL_BURN_PER_TICK: 0.35,
  MIN_FUEL_PCT: 8,
} as const;

