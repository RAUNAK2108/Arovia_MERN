import { env } from '../config/env.js';
import { ExternalProviderError } from '../utils/errors.js';

async function callAiService(path, { method = 'POST', body, isMultipart = false } = {}) {
  const headers = { 'X-Internal-Token': env.AI_SERVICE_TOKEN };
  let requestBody = body;
  if (!isMultipart && body !== undefined) {
    headers['Content-Type'] = 'application/json';
    requestBody = JSON.stringify(body);
  }

  let res;
  try {
    res = await fetch(`${env.AI_SERVICE_URL}${path}`, { method, headers, body: requestBody });
  } catch (err) {
    throw new ExternalProviderError(`Could not reach the AI service at ${env.AI_SERVICE_URL}: ${err.message}`);
  }

  if (!res.ok) {
    const detail = await res.text().catch(() => res.statusText);
    throw new ExternalProviderError(`AI service returned ${res.status}: ${detail}`);
  }
  return res.json();
}

export async function ocrExtract(fileBuffer, filename, contentType) {
  const form = new FormData();
  form.append('file', new Blob([fileBuffer], { type: contentType }), filename);
  return callAiService('/ocr/extract', { body: form, isMultipart: true });
}

export async function extractPrescriptionData(ocrText, documentType, catalogNames) {
  return callAiService('/extraction/prescription', { body: { ocr_text: ocrText, document_type: documentType, catalog_names: catalogNames } });
}

export async function triageAssess(symptoms, vitals, history) {
  return callAiService('/triage/assess', { body: { symptoms, vitals, history } });
}

export async function chatbotReply(message, context) {
  return callAiService('/chatbot/reply', { body: { message, context } });
}
