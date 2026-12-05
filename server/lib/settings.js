import mongoose from 'mongoose';
import { DEFAULTS } from '../../src/engine/defaults.js';

/** One document per top-level key of DEFAULTS, holding the value an Admin changed (SRS C.3). */
export const Setting = mongoose.model(
  'Setting',
  new mongoose.Schema(
    {
      key: { type: String, required: true, unique: true },
      value: { type: mongoose.Schema.Types.Mixed, required: true },
      updatedBy: String,
      updatedAt: Date,
    },
    { versionKey: false },
  ),
);

/** DEFAULTS from src/engine/defaults.js with the stored settings laid over them. */
export async function getSettings() {
  const settings = structuredClone(DEFAULTS);
  for (const { key, value } of await Setting.find().lean()) {
    settings[key] = typeof value === 'object' ? { ...settings[key], ...value } : value;
  }
  return settings;
}
