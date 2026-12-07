/**
 * Launch feature switches.
 *
 * Phase 1 launches free: Pro subscriptions, coupons and payments are Phase 2.
 * While payments are off, every feature is unlocked for everyone and no upgrade
 * prompts are shown.
 */
export const PAYMENTS_ENABLED = false;

/** Sign-in methods offered in Phase 1. Phone OTP is off (SMS is billed). */
export const PHONE_AUTH_ENABLED = false;
