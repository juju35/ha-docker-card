import assert from "node:assert/strict";
import { test } from "node:test";
import { load } from "./load.mjs";

// Dockhand integration 2.0+ (#92): the containers' counts and the host memory are their own sensors, the
// Containers sensor only carries the total; before, they were attributes of Containers / Memory usage.
const { DockerCard, DockerMiniCard } = load("docker-card.js", ["DockerCard", "DockerMiniCard"]);

const devices = { env: { id: "env", name: "Docker host", model: "Environment", via_device_id: null } };
const KEYS = ["containers", "containers_running", "containers_stopped", "containers_unhealthy", "pending_updates", "memory_usage", "memory_used", "memory_total"];
const registry = (keys) =>
  Object.fromEntries(keys.map((k) => [`sensor.host_${k}`, { entity_id: `sensor.host_${k}`, device_id: "env", platform: "dockhand", translation_key: k }]));
const st = (k, state, attributes = {}) => [`sensor.host_${k}`, { entity_id: `sensor.host_${k}`, state: String(state), attributes }];

const v21 = (over = {}) =>
  Object.fromEntries([
    st("containers", 12),
    st("containers_running", over.running ?? 12),
    st("containers_stopped", 12 - (over.running ?? 12)),
    st("containers_unhealthy", over.unhealthy ?? 0),
    st("pending_updates", over.updates ?? 3),
    st("memory_usage", 50, { unit_of_measurement: "%" }),
    st("memory_used", 2048, { unit_of_measurement: "MiB" }),
    st("memory_total", 4096, { unit_of_measurement: "MiB" }),
  ]);
const legacy = (a) => Object.fromEntries([st("containers", 12, { running: 12, unhealthy: 0, pending_updates_total: 3, ...a }), st("memory_usage", 50, { memory_used_bytes: 2 ** 31, memory_total_bytes: 2 ** 32 })]);

const make = (Cls, states, keys = KEYS) => {
  const el = new Cls();
  el._config = {};
  el._hass = { states, entities: registry(keys), devices, language: "en" };
  return el;
};
test("Dockhand 2.0+: running, unhealthy and updates come from their own sensors", () => {
  const el = make(DockerCard, v21({ running: 10, unhealthy: 1, updates: 3 }));
  const html = el._render();
  assert.match(html, /<b>10\/12<\/b>/);
  assert.doesNotMatch(html, /\?\/12/);
  // Unhealthy: the header turns red; the updates tile opens the Pending updates sensor.
  assert.match(html, /class="logo-link logo crit"/);
  assert.match(html, /data-entity="sensor\.host_pending_updates"><div class="top">[\s\S]*?<span class="v">3<\/span>/);
  // Memory used / total from their sensors.
  assert.match(html, /RAM<small>2 \/ 4 GiB<\/small>/);
});

test("Dockhand 2.0+: some containers stopped turn the header amber, all running green", () => {
  assert.match(make(DockerCard, v21({ running: 9 }))._render(), /class="dk-scene dk-stopped"/);
  assert.match(make(DockerCard, v21())._render(), /class="dk-scene dk-running"/);
});

test("Dockhand 2.0+: the mini card reads the same sensors", () => {
  const html = make(DockerMiniCard, v21({ running: 11, updates: 2 }))._render();
  assert.match(html, /11\/12/);
  assert.match(html, /class="clickable upd" role="button" tabindex="0" data-key="sensor\.host_pending_updates"[^>]*>[\s\S]*?2 updates/);
});

test("Dockhand 2.0+: an unknown count stays unknown, never 0", () => {
  const states = v21();
  states["sensor.host_containers_running"].state = "unavailable";
  states["sensor.host_pending_updates"].state = "unknown";
  const html = make(DockerCard, states)._render();
  assert.match(html, /<b>\?\/12<\/b>/);
  assert.match(html, /data-entity="sensor\.host_pending_updates"><div class="top">[\s\S]*?<span class="v">—<\/span>/);
});

test("older Dockhand: the Containers and Memory usage attributes are still read", () => {
  const keys = ["containers", "memory_usage"];
  let html = make(DockerCard, legacy({ running: 10, unhealthy: 1 }), keys)._render();
  assert.match(html, /<b>10\/12<\/b>/);
  assert.match(html, /class="logo-link logo crit"/);
  assert.match(html, /data-entity="sensor\.host_containers"><div class="top">[\s\S]*?<span class="v">3<\/span>/);
  assert.match(html, /RAM<small>2 \/ 4 GiB<\/small>/);
  html = make(DockerMiniCard, legacy({}), keys)._render();
  assert.match(html, /12\/12/);
  assert.match(html, /data-key="sensor\.host_containers"[^>]*>[\s\S]*?3 updates/);
});
