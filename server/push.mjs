import {createHmac} from 'node:crypto';

/**
 * External generic push delivery adapter (D-08 / P-15).
 * Sends only generic event metadata ("A family summary is ready") — never source text, images, or category labels.
 */
export async function deliverPush({subscription, item}, config = {}) {
  const fetchImpl = config.fetch ?? fetch;
  const channel = subscription?.channel || 'in_app';
  const payload = {
    eventType: 'SUMMARY_READY',
    message: 'A family summary is ready',
    summaryId: item.summary_id,
    familyId: item.family_id,
    created: item.created
  };

  if (channel === 'in_app') {
    return {delivered: true, provider: 'in_app'};
  }

  if (channel === 'webhook') {
    const url = config.webhookUrl ?? process.env.PUSH_WEBHOOK_URL ?? '';
    if (!url) return {delivered: false, retryable: false, reason: 'webhook_unconfigured'};
    const body = JSON.stringify(payload);
    const secret = config.webhookSecret ?? process.env.PUSH_WEBHOOK_SECRET ?? '';
    const headers = {'Content-Type': 'application/json'};
    if (secret) {
      headers['X-Kavach-Signature'] = createHmac('sha256', secret).update(body).digest('hex');
    }
    const res = await fetchImpl(url, {
      method: 'POST',
      headers,
      body,
      signal: AbortSignal.timeout(10000)
    });
    if (!res.ok) return {delivered: false, retryable: res.status >= 500 || res.status === 429, reason: `webhook_${res.status}`};
    return {delivered: true, provider: 'webhook'};
  }

  if (channel === 'fcm_v1') {
    const projectId = config.fcmProjectId ?? process.env.FCM_PROJECT_ID ?? '';
    const accessToken = config.fcmAccessToken ?? process.env.FCM_ACCESS_TOKEN ?? '';
    const pushToken = subscription?.push_token || '';
    if (!projectId || !accessToken || !pushToken || !/^[a-zA-Z0-9_-]{1,64}$/.test(projectId)) {
      return {delivered: false, retryable: false, reason: 'fcm_unconfigured'};
    }
    const fcmBody = {
      message: {
        token: pushToken,
        notification: {
          title: 'Kavach',
          body: 'A family summary is ready'
        },
        data: {
          eventType: 'SUMMARY_READY',
          summaryId: String(item.summary_id)
        }
      }
    };
    const res = await fetchImpl(`https://fcm.googleapis.com/v1/projects/${projectId}/messages:send`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`
      },
      body: JSON.stringify(fcmBody),
      signal: AbortSignal.timeout(10000)
    });
    if (!res.ok) return {delivered: false, retryable: res.status >= 500 || res.status === 429, reason: `fcm_${res.status}`};
    return {delivered: true, provider: 'fcm_v1'};
  }

  return {delivered: false, retryable: false, reason: 'unsupported_channel'};
}

