/**
 * Recovery delivery boundary (P1-DEC-02).
 * Production email/SMS provider is not yet selected in docs/infra-plan.md.
 * This adapter isolates delivery and ensures recovery tokens are never logged in production.
 */
export function createRecoveryDeliveryAdapter({ logger, nodeEnv, onDeliver } = {}) {
  return {
    async sendPasswordReset({ email, token, expiresAt }) {
      if (typeof onDeliver === 'function') {
        await onDeliver({ email, token, expiresAt });
        return;
      }

      logger?.info('auth.recovery.delivery_deferred', {
        nodeEnv,
        expiresAt: expiresAt.toISOString(),
        channelConfigured: false,
      });
    },
  };
}
