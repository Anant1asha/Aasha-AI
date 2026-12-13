import * as fs from 'node:fs';
import * as path from 'node:path';
import * as crypto from 'node:crypto';
import { classifyResourceLayer, type ResourceLayer } from '../packages/llm-router/laya_classifier.ts';

export interface PersonalPrototypeBaseline {
  id: string;
  name: string;
  source_path: string;
  sha256: string;
  size_bytes: number;
  within_20mib_budget: boolean;
  resource_layer: ResourceLayer;
  category: 'Arena' | 'Learning' | 'Cricket' | 'Fighter' | 'PhET_Standalone' | 'Other';
  capabilities: {
    has_wordpanel_or_wm: boolean;
    has_tts_speech_synthesis: boolean;
    has_canvas: boolean;
    has_phet_chipper: boolean;
    has_devanagari: boolean;
  };
}

const DEFAULT_PROTOTYPE_DIRS = [
  'H:\\My Drive\\HTML prototype learning',
];

const MAX_BUNDLE_BYTES = 20_971_520;

function detectCategory(fileName: string): PersonalPrototypeBaseline['category'] {
  if (/_en\.html$/i.test(fileName)) return 'PhET_Standalone';
  if (/arena/i.test(fileName)) return 'Arena';
  if (/cricket/i.test(fileName)) return 'Cricket';
  if (/fighter/i.test(fileName)) return 'Fighter';
  if (/learning/i.test(fileName)) return 'Learning';
  return 'Other';
}

export function ingestPersonalPrototypes(
  prototypeDirs: string[] = DEFAULT_PROTOTYPE_DIRS,
  registryPath = path.resolve(__dirname, '../experience_registry/registry.json')
): { count: number; summary: Record<string, number> } {
  const baselines: PersonalPrototypeBaseline[] = [];
  const summary: Record<string, number> = {
    total: 0,
    with_wordpanel: 0,
    with_tts: 0,
    with_canvas: 0,
    phet_standalone: 0,
    layer_1_sim: 0,
    layer_2_2d_game_physics: 0,
    layer_3_3d_webgl: 0,
    layer_4_diagram_animation: 0,
    none: 0,
  };

  for (const dir of prototypeDirs) {
    if (!fs.existsSync(dir)) {
      console.warn(`[ingest_personal_prototypes] Skipping missing directory: ${dir}`);
      continue;
    }

    const entries = fs.readdirSync(dir, { withFileTypes: true })
      .filter((e) => e.isFile() && /\.html$/i.test(e.name))
      .sort((a, b) => a.name.localeCompare(b.name));

    for (let idx = 0; idx < entries.length; idx++) {
      const fullPath = path.join(dir, entries[idx].name);
      const buf = fs.readFileSync(fullPath);
      const html = buf.toString('utf8');
      const sha256 = crypto.createHash('sha256').update(buf).digest('hex');

      const hasWordPanel = /wordpanel|window\.WM\b|\bWM\s*=/i.test(html);
      const hasTts = /speechSynthesis/i.test(html);
      const hasCanvas = /<canvas\b/i.test(html);
      const hasPhet = /phetsims|phet-io|scenery|chipper/i.test(html) || /_en\.html$/i.test(entries[idx].name);
      const hasDevanagari = /[\u0900-\u097F]/.test(html);

      const category = detectCategory(entries[idx].name);
      const layerHint = `${entries[idx].name} ${category} ${hasPhet ? 'phet simulation' : ''} ${hasCanvas ? '2d game canvas' : ''}`;
      const resourceLayer = classifyResourceLayer(layerHint);

      const baseline: PersonalPrototypeBaseline = {
        id: `PROTO-${String(baselines.length + 1).padStart(3, '0')}`,
        name: entries[idx].name.replace(/\.html$/i, ''),
        source_path: fullPath,
        sha256,
        size_bytes: buf.length,
        within_20mib_budget: buf.length <= MAX_BUNDLE_BYTES,
        resource_layer: resourceLayer,
        category,
        capabilities: {
          has_wordpanel_or_wm: hasWordPanel,
          has_tts_speech_synthesis: hasTts,
          has_canvas: hasCanvas,
          has_phet_chipper: hasPhet,
          has_devanagari: hasDevanagari,
        },
      };

      baselines.push(baseline);
      summary.total += 1;
      if (hasWordPanel) summary.with_wordpanel += 1;
      if (hasTts) summary.with_tts += 1;
      if (hasCanvas) summary.with_canvas += 1;
      if (hasPhet) summary.phet_standalone += 1;
      summary[resourceLayer] = (summary[resourceLayer] || 0) + 1;
    }
  }

  if (fs.existsSync(registryPath)) {
    const registry = JSON.parse(fs.readFileSync(registryPath, 'utf8'));
    registry.personal_prototype_baselines = {
      ingested_at: new Date().toISOString(),
      source_dirs: prototypeDirs,
      summary,
      items: baselines,
    };
    registry.last_updated = new Date().toISOString();
    fs.writeFileSync(registryPath, JSON.stringify(registry, null, 2), 'utf8');
  }

  return { count: baselines.length, summary };
}

if (typeof require !== 'undefined' && require.main === module) {
  const extraDirs = process.argv.slice(2).filter(Boolean);
  const dirs = extraDirs.length > 0 ? extraDirs : DEFAULT_PROTOTYPE_DIRS;
  const result = ingestPersonalPrototypes(dirs);
  console.log('✅ Personal Prototype Ingestion Complete:', JSON.stringify(result.summary, null, 2));
}
