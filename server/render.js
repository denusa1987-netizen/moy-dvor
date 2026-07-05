// Hero-render provider. ONE personalized photoreal render per hot player.
//
// Interface: renderHero({styleId}) -> { imageUrl, mock }
//   MOCK (default)                 -> cached catalog render for the style (instant, free).
//   REAL (creds + base image set)  -> Higgsfield Cloud image-edit of the base apartment photo.
//
// ---- Higgsfield Cloud contract (verified 2026-07-05) ----
//   Base:     https://platform.higgsfield.ai
//   Auth:     header  Authorization: Key {API_KEY}:{API_SECRET}
//   Generate: POST /{model_id}   body: { prompt, image_url, ... }   -> { request_id }
//   Poll:     the official SDK polls /requests/{id}/status until completed
//   Edit model that takes a source photo:  reve/edit   (body needs prompt + image_url)
//   (also available: higgsfield-ai/soul/reference)
//   Result:   jobSet.jobs[0].results.raw.url   (SDK maps images[0].url here)
//
// NOTE: needs a funded Higgsfield **Cloud** account (cloud.higgsfield.ai billing) —
// separate wallet from the Higgsfield app/MCP subscription.

import { higgsfield, config as hfConfig, InputImage } from '@higgsfield/client/v2';

const HF_KEY    = process.env.HIGGSFIELD_API_KEY || '';
const HF_SECRET = process.env.HIGGSFIELD_API_SECRET || '';
const HF_MODEL  = process.env.HF_MODEL || 'reve/edit';     // image-edit model (prompt + image_url)
const HF_BASE_IMAGE = process.env.HF_BASE_IMAGE_URL || ''; // public URL of the base "as-is" apartment photo

let hfReady = false;
function ensureHf(){
  if (hfReady) return;
  hfConfig({ credentials: HF_KEY + ':' + HF_SECRET });
  hfReady = true;
}

// Prompt per style — same scaffolding as the cached catalog so the fresh render matches the preview.
export const STYLE_PROMPTS = {
  scandi:  'bright modern Scandinavian: light oak floor, smooth light walls, grey sofa, plants, warm daylight',
  loft:    'warm loft keeping exposed brick as a feature, walnut floor, caramel leather sofa, Edison bulbs',
  minimal: 'clean minimalist: matte white walls, pale porcelain tile, low white sofa, hidden linear light',
  classic: 'warm contemporary classic: beige molding walls, herringbone oak, crystal chandelier, caramel velvet sofa'
};
function stylePromptFor(styleId){
  const s = STYLE_PROMPTS[styleId] || 'a tasteful finished renovation';
  return 'Take this exact apartment room and show it fully RENOVATED and furnished in ' + s +
    '. KEEP the identical room: same windows, same doorway, same camera angle, same layout and proportions. ' +
    'Photorealistic interior real-estate photography, high detail.';
}

function mockRender(styleId){
  return { imageUrl: '/assets/real/web_remont_' + styleId + '.png', mock: true };
}

async function higgsfieldRender(styleId){
  ensureHf();
  const jobSet = await higgsfield.subscribe(HF_MODEL, {
    input: {
      prompt: stylePromptFor(styleId),
      image_url: HF_BASE_IMAGE,        // reve/edit source photo
      aspect_ratio: '3:2'
    },
    withPolling: true
  });
  if (!jobSet.isCompleted) throw new Error('higgsfield: status ' + jobSet.status);
  const url = jobSet.jobs?.[0]?.results?.raw?.url
    || jobSet.images?.[0]?.url;
  if (!url) throw new Error('higgsfield: completed without url');
  return { imageUrl: url, mock: false };
}

export async function renderHero({ styleId }) {
  if (!styleId) throw new Error('styleId required');
  if (HF_KEY && HF_SECRET && HF_BASE_IMAGE) {
    try { return await higgsfieldRender(styleId); }
    catch (e) { console.error('hero render (real) failed, falling back to cached:', e.message); }
  }
  return mockRender(styleId);
}
