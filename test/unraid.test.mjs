import assert from "node:assert/strict";
import { test } from "node:test";
import { devices, entities, states } from "../scripts/mock-states-unraid.mjs";
import { load } from "./load.mjs";

const { DockerCard, DockerMiniCard, resolve } = load("docker-card.js", ["DockerCard", "DockerMiniCard", "resolve"]);
const plain = (x) => JSON.parse(JSON.stringify(x));
const make = (hass, config = {}, Cls = DockerCard) => {
  const el = new Cls();
  el._config = config;
  el._hass = { language: "en", ...hass };
  return el;
};
const text = (html) => html.replace(/<style>[\s\S]*?<\/style>/g, "").replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

test("the containers of the server's device are told apart by their name (#115)", () => {
  const { envs } = plain(resolve({ states, entities, devices }));
  assert.equal(envs.length, 1);
  const [env] = envs;
  assert.deepEqual([env.id, env.name, env.source, env.stacks.length], ["tower", "tower", "unraid_management_agent", 0]);
  assert.deepEqual(env.containers.map((c) => c.name), ["backup", "home-automation", "media-server", "photos", "postgres", "reverse-proxy"]);
  const e = Object.fromEntries(env.containers.map((c) => [c.name, c.entities]));
  assert.deepEqual(e["media-server"], {
    _switch: "switch.tower_container_media_server",
    restart: "button.tower_restart_media_server",
    _cpu: "sensor.tower_media_server_cpu",
    _memory: "sensor.tower_media_server_memory",
    _update: "update.tower_container_media_server_image",
    state: "switch.tower_container_media_server",
  });
  assert.deepEqual(Object.keys(e.backup).sort(), ["_switch", "restart", "state"], "no statistics: listed all the same");
});

test("the card: the server's gauges, the containers counted, their state, image and buttons", () => {
  const html = make({ states, entities, devices }, { expand_containers: true })._render();
  const out = text(html);
  assert.match(out, /Unraid 7\.2\.0/);
  assert.match(out, /18%/);
  assert.match(out, /46%/);
  assert.match(out, /5\/6/);
  assert.match(out, /backup Stopped · example\/backup:2\.1/);
  assert.match(out, /postgres Running · postgres:16/);
  assert.match(html, /data-action="toggle" data-entity="switch\.tower_container_backup"/);
  assert.match(html, /data-action="install" data-entity="update\.tower_container_media_server_image"/);
  assert.match(html, /class="count-tile clickable has-updates"[^>]*data-entity="binary_sensor\.tower_container_updates_available"/);
  assert.match(text(make({ states, entities, devices }, {}, DockerMiniCard)._render()), /5\/6.* 1 update/);
  // No list, asked not to
  assert.doesNotMatch(make({ states, entities, devices }, { show_containers: false, expand_containers: true })._render(), /postgres/);
});

test("nothing answers: the count of running containers is unknown, never zero", () => {
  const gone = Object.fromEntries(Object.entries(states).map(([id, s]) => [id, { ...s, state: "unavailable", attributes: {} }]));
  assert.match(text(make({ states: gone, entities, devices })._render()), /\?\/6/);
});

test("a device each (an option of Unraid Management Agent), behind the server's Docker device", () => {
  const dev = {
    srv: { id: "srv", name: "tower", model: "Unraid 7.2.0", sw_version: "7.2.0", via_device_id: null, primary_config_entry: "a" },
    docker: { id: "docker", name: "tower Docker", model: "Docker", via_device_id: "srv", primary_config_entry: "a" },
    web: { id: "web", name: "web", name_by_user: "My <b>web</b>", model: null, via_device_id: null, parent_device_id: "docker", primary_config_entry: "a" },
  };
  const ent = {};
  const st = {};
  for (const [id, device_id, translation_key, state] of [
    ["sensor.tower_cpu", "srv", "cpu_usage", "5"],
    ["switch.web_running", "web", "container_device_running", "on"],
    ["switch.web_autostart", "web", "container_device_autostart", "off"],
    ["button.web_restart", "web", "container_device_restart", "unknown"],
    ["sensor.web_cpu", "web", "container_device_cpu", "3"],
  ]) {
    ent[id] = { entity_id: id, device_id, platform: "unraid_management_agent", translation_key, name: "x" };
    st[id] = { entity_id: id, state, attributes: {} };
  }
  const { envs } = plain(resolve({ states: st, entities: ent, devices: dev }));
  assert.deepEqual([envs.length, envs[0].id, envs[0].containers.length], [1, "srv", 1]);
  assert.deepEqual(envs[0].containers[0].entities, { _switch: "switch.web_running", restart: "button.web_restart", _cpu: "sensor.web_cpu", state: "switch.web_running" });
  const html = make({ states: st, entities: ent, devices: dev }, { expand_containers: true })._render();
  assert.match(html, /My &lt;b&gt;web&lt;\/b&gt;/);
  assert.doesNotMatch(html, /<b>web<\/b>/);
});

test("the Unraid integration: a paused container, an entity renamed, and the other sources first", () => {
  const dev = {
    srv: { id: "srv", name: "nas", sw_version: "7.1", via_device_id: null, config_entries: ["u"] },
    env: { id: "env", name: "Zulu", model: "Environment", via_device_id: null },
  };
  const ent = {};
  const st = {};
  const add = (id, translation_key, name, state, attributes = {}, platform = "unraid", device_id = "srv") => {
    ent[id] = { entity_id: id, device_id, platform, translation_key, name };
    st[id] = { entity_id: id, state, attributes };
  };
  add("switch.nas_container_web", "docker_container", "My website", "on", { status: "PAUSED", image: "nginx" });
  add("sensor.nas_container_web_cpu", "container_cpu", "How busy", "2");
  add("switch.nas_container_web_db", "docker_container", "Container web-db", "on", { status: "RUNNING" });
  add("sensor.nas_container_web_db_cpu", "container_cpu", null, "7");
  add("sensor.nas_container_web_db_memory_used", "container_memory_used", "Container web-db memory used", "1048576", { unit_of_measurement: "B" });
  add("switch.nas_vm", "vm", "VM", "on");
  add("sensor.zulu_cpu", "cpu_usage", "CPU", "1", {}, "dockhand", "env");
  const { envs } = plain(resolve({ states: st, entities: ent, devices: dev }));
  assert.deepEqual(envs.map((e) => e.name), ["Zulu", "nas"], "the environment shown by default does not change");
  assert.deepEqual(envs[1].containers.map((c) => [c.name, c.entities._cpu]), [["My website", "sensor.nas_container_web_cpu"], ["web-db", "sensor.nas_container_web_db_cpu"]]);
  const out = text(make({ states: st, entities: ent, devices: dev }, { environment: "nas", expand_containers: true })._render());
  assert.match(out, /1\/2/);
  assert.match(out, /My website Paused · nginx/);
  assert.match(out, /web-db Running/);
});

test("a server whose containers are not in Home Assistant is no Docker environment", () => {
  const only = Object.fromEntries(Object.entries(entities).filter(([id]) => /usage$/.test(id)));
  assert.equal(resolve({ states, entities: only, devices }).envs.length, 0);
});

test("the editor shows the containers list on by default, as the card does", () => {
  const { DockerCardEditor } = load("docker-card.js", ["DockerCardEditor"]);
  const ed = new DockerCardEditor();
  ed._hass = { states, entities, devices, language: "en" };
  assert.equal(Object.fromEntries(ed._toggles("tower")).show_containers, true);
  assert.equal(Object.fromEntries(ed._toggles("nothing")).show_containers, false);
});
