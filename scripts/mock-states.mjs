// Mock Home Assistant registries and states shaped like the Dockhand integration,
// used to render screenshots. Entity ids are in French on purpose: the cards never rely on them.
// Registries and states of one integration, with helpers adding a device and an entity to them (also used by
// scripts/mock-states-portainer.mjs).
export const mockRegistry = (platform) => {
  const r = { states: {}, entities: {}, devices: {} };
  r.device = (id, name, model, via) => (r.devices[id] = { id, name, model, via_device_id: via || null, name_by_user: null });
  r.entity = (entity_id, device_id, translation_key, state, attributes = {}) => {
    r.entities[entity_id] = { entity_id, device_id, platform, translation_key: translation_key || null };
    r.states[entity_id] = { entity_id, state: String(state), attributes };
  };
  return r;
};

const { states, entities, devices, device, entity } = mockRegistry("dockhand");
export { devices, entities, states };

device("env", "Docker host", "Environment");
devices.env.configuration_url = "http://192.168.1.10:3000/settings?tab=environments&edit=1";
device("grp_c", "Docker host – Containers", "Environment Group", "env");
device("grp_s", "Docker host – Stacks", "Environment Group", "env");

entity("binary_sensor.host_en_ligne", "env", "online", "on", { name: "Docker host", device_class: "connectivity" });
entity("sensor.host_utilisation_cpu", "env", "cpu_usage", "12.4", { cpu_count: 12, unit_of_measurement: "%" });
// Dockhand integration 2.0+ layout: the host memory and the container counts are sensors of their own (the
// attributes of older versions are covered by the unit tests).
entity("sensor.host_utilisation_memoire", "env", "memory_usage", "38.2", { unit_of_measurement: "%" });
entity("sensor.host_memoire_utilisee", "env", "memory_used", "23.89", { unit_of_measurement: "GiB" });
entity("sensor.host_memoire_totale", "env", "memory_total", "62.54", { unit_of_measurement: "GiB" });
entity("sensor.host_conteneurs", "env", "containers", "11");
entity("sensor.host_conteneurs_en_cours", "env", "containers_running", "10");
entity("sensor.host_conteneurs_arretes", "env", "containers_stopped", "1");
entity("sensor.host_conteneurs_defaillants", "env", "containers_unhealthy", "1");
entity("sensor.host_mises_a_jour_en_attente", "env", "pending_updates", "2");
entity("sensor.host_stacks", "env", "stacks", "7", { running: 6, partial: 0, stopped: 1 });
entity("sensor.host_nombre_d_images", "env", "image_count", "13");
entity("sensor.host_nombre_de_volumes", "env", "volume_count", "6");
entity("sensor.host_nombre_de_reseaux", "env", "network_count", "10");
entity("sensor.host_version_de_docker", "env", "host_docker_version", "27.5.1");
entity("sensor.host_type_de_connexion", "env", "connection_type", "socket");

const stacks = [
  ["auth", "Git Stack", "running", ["auth-server", "auth-worker", "auth-db", "auth-cache"], false],
  ["monitoring", "Git Stack", "running", ["grafana", "prometheus"], false],
  ["dashboard", "Git Stack", "running", ["dashboard"], false],
  ["media", "Git Stack", "running", ["media-server"], true],
  ["status-page", "Git Stack", "stopped", ["status-page"], false],
  ["proxy", "Git Stack", "running", ["reverse-proxy"], false],
  ["dockhand", "Untracked Stack", "running", ["dockhand"], false],
];
for (const [name, model, status, containers, upd] of stacks) {
  const id = `stack_${name}`;
  const slug = name.replace(/-/g, "_");
  device(id, `Docker host – Stacks – ${name}`, model, "grp_s");
  entity(`sensor.host_stacks_${slug}_statut`, id, "status", status, { name, container_count: containers.length, container_names: containers });
  entity(`sensor.host_stacks_${slug}_conteneurs`, id, "containers_in_stack", containers.length);
  entity(`binary_sensor.host_stacks_${slug}_mises_a_jour_disponibles`, id, "stack_updates_available", upd ? "on" : "off");
  entity(`button.host_stacks_${slug}_redemarrer`, id, "restart", "unknown");
  entity(`switch.host_stacks_${slug}`, id, null, status === "running" ? "on" : "off");
  for (const c of containers) {
    const cid = `ct_${c}`;
    const cslug = c.toLowerCase().replace(/-/g, "_");
    const stopped = status === "stopped";
    device(cid, `Docker host – Containers – ${c}`, "Container", "grp_c");
    entity(`sensor.host_containers_${cslug}_etat`, cid, "state", stopped ? "exited" : "running", {
      name: c,
      status: stopped ? "Exited (0) 2 hours ago" : "Up 10 days",
      image: `example/${c}:latest`,
    });
    if (!stopped) entity(`sensor.host_containers_${cslug}_sante`, cid, "health", c === "auth-cache" ? "unhealthy" : "healthy");
    entity(`button.host_containers_${cslug}_redemarrer`, cid, "restart", "unknown");
    entity(`switch.host_containers_${cslug}`, cid, null, stopped ? "off" : "on");
    entity(`update.host_containers_${cslug}`, cid, null, c === "media-server" || c === "dockhand" ? "on" : "off");
  }
}
