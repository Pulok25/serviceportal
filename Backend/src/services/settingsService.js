import SystemSettings from "../models/SystemSettings.js";

export async function getSystemSettings() {
  let settings = await SystemSettings.findOne({ singletonKey: "global" });
  if (!settings) {
    settings = await SystemSettings.create({ singletonKey: "global" });
  }
  return settings;
}
