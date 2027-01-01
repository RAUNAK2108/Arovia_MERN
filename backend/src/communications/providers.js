/**
 * SMS and outbound voice providers. Twilio credentials are read only from
 * environment variables; never pass credentials from a client request.
 */
import { env } from '../config/env.js';

function assertTwilioConfigured() {
  if (!env.TWILIO_ACCOUNT_SID || !env.TWILIO_AUTH_TOKEN || !env.TWILIO_FROM_NUMBER) {
    throw new Error('Twilio is selected but TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, or TWILIO_FROM_NUMBER is missing.');
  }
}

function assertE164(to) {
  if (typeof to !== 'string' || !/^\+[1-9]\d{7,14}$/.test(to)) {
    throw new Error('Recipient phone number must be in E.164 format, for example +919876543210.');
  }
}

async function twilioPost(resource, fields) {
  assertTwilioConfigured();
  const auth = Buffer.from(`${env.TWILIO_ACCOUNT_SID}:${env.TWILIO_AUTH_TOKEN}`).toString('base64');
  const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${env.TWILIO_ACCOUNT_SID}/${resource}.json`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams(fields),
    signal: AbortSignal.timeout(15000),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    // Do not log auth headers or credentials. Twilio's message is surfaced
    // as a generic provider error to avoid leaking provider details to clients.
    const error = new Error(`Twilio request failed with HTTP ${response.status}${data.code ? ` (code ${data.code})` : ''}.`);
    error.statusCode = response.status;
    throw error;
  }
  return data;
}

class UnconfiguredSmsProvider {
  async send() {
    return { provider: 'unconfigured', status: 'NOT_SENT', message: 'SMS provider is not configured.' };
  }
}

class UnconfiguredVoiceProvider {
  async call() {
    return { provider: 'unconfigured', status: 'NOT_SENT', message: 'Voice provider is not configured.' };
  }
}

class TwilioSmsProvider {
  async send({ to, body }) {
    assertE164(to);
    if (!body || !String(body).trim()) throw new Error('SMS body cannot be empty.');
    const data = await twilioPost('Messages', { To: to, From: env.TWILIO_FROM_NUMBER, Body: String(body).slice(0, 1500) });
    return { provider: 'twilio', status: data.status || 'queued', providerMessageId: data.sid || null };
  }
}

class TwilioVoiceProvider {
  async call({ to, message }) {
    assertE164(to);
    const spoken = String(message || 'This is Arovia calling with a care-team notification. Please open the Arovia app or contact your healthcare provider.').slice(0, 900);
    // TwiML is supplied inline, so no publicly reachable webhook is needed
    // for this one-way announcement. Interactive AI voice conversations
    // require a separate Twilio Media Streams/WebSocket integration.
    const xmlEscape = (value) => value.replace(/[&<>\"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '\"': '&quot;', "'": '&apos;' })[ch]);
    const twiml = `<Response><Say language="${xmlEscape(env.TWILIO_VOICE_LANGUAGE)}">${xmlEscape(spoken)}</Say></Response>`;
    const data = await twilioPost('Calls', { To: to, From: env.TWILIO_FROM_NUMBER, Twiml: twiml });
    return { provider: 'twilio', status: data.status || 'queued', providerCallId: data.sid || null };
  }
}

export function getSmsProvider() {
  if (env.SMS_PROVIDER === 'unconfigured') return new UnconfiguredSmsProvider();
  if (env.SMS_PROVIDER === 'twilio') return new TwilioSmsProvider();
  throw new Error(`Unsupported SMS_PROVIDER: ${env.SMS_PROVIDER}`);
}

export function getVoiceProvider() {
  if (env.VOICE_PROVIDER === 'unconfigured') return new UnconfiguredVoiceProvider();
  if (env.VOICE_PROVIDER === 'twilio') return new TwilioVoiceProvider();
  throw new Error(`Unsupported VOICE_PROVIDER: ${env.VOICE_PROVIDER}`);
}

export function getWhatsAppProvider() {
  if (env.WHATSAPP_PROVIDER === 'unconfigured') {
    return { async send() { return { provider: 'unconfigured', status: 'NOT_SENT', message: 'WhatsApp provider is not configured.' }; } };
  }
  throw new Error(`Unsupported WHATSAPP_PROVIDER: ${env.WHATSAPP_PROVIDER}`);
}
