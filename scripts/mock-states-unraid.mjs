// Mock Home Assistant registries and states shaped like the Unraid Management Agent integration: a server and its
// containers, all on the server's device, told apart by their name. Their statistics, restart button and image update
// are disabled by default: some containers only have their switch.
import { mockRegistry } from "./mock-states.mjs";

const { states, entities, devices, device, entity } = mockRegistry("unraid_management_agent");
export { devices, entities, states };

device("tower", "tower", "Unraid 7.2.0");
Object.assign(devices.tower, { sw_version: "7.2.0", configuration_url: "http://192.168.1.20", primary_config_entry: "uma" });
const add = (id, key, name, state, attributes) => {
  entity(id, "tower", key, state, attributes);
  entities[id].name = name;
};
add("sensor.tower_cpu_usage", "cpu_usage", "CPU Usage", "18.4", { unit_of_measurement: "%" });
add("sensor.tower_ram_usage", "ram_usage", "RAM Usage", "46.3", { unit_of_measurement: "%" });
add("binary_sensor.tower_container_updates_available", "container_updates_available", "Container Updates Available", "on");

// [name, running, image, cpu %, memory MB, update (null: no update entity)]
for (const [name, on, image, cpu, mem, upd] of [
  ["home-automation", true, "example/home-automation:stable", 6.2, 740, false],
  ["media-server", true, "example/media-server:latest", 41.7, 2400, true],
  ["photos", true, "example/photos:release", 12.8, 1650, false],
  ["postgres", true, "postgres:16", null, null, false],
  ["reverse-proxy", true, "example/reverse-proxy:latest", null, null, null],
  ["backup", false, "example/backup:2.1", null, null, null],
]) {
  const slug = name.replace(/-/g, "_");
  add(`switch.tower_container_${slug}`, "container", `Container ${name}`, on ? "on" : "off", { status: on ? "running" : "stopped", container_image: image });
  add(`button.tower_restart_${slug}`, "container_restart", `Restart ${name}`, "unknown");
  if (cpu !== null) add(`sensor.tower_${slug}_cpu`, "container_cpu", `${name} CPU`, cpu, { unit_of_measurement: "%" });
  if (mem !== null) add(`sensor.tower_${slug}_memory`, "container_memory", `${name} Memory`, mem, { unit_of_measurement: "MB" });
  if (upd !== null) add(`update.tower_container_${slug}_image`, "container_image", `Container ${name} Image`, upd ? "on" : "off", { supported_features: 5 });
}
