// ---------------------------------------------------------------------------
// Unraid servers: the Unraid and Unraid Management Agent integrations
// ---------------------------------------------------------------------------

// The containers are entities of the server's own device, told apart by their name; Unraid Management Agent also gives
// each its device, as an option. Per platform and translation key: the key the cards read, and the name the entity has
// on the server's device (both integrations name their entities in English only).
const UNRAID_HOST = { cpu_usage: "cpu_usage", ram_usage: "memory_usage" };
const UNRAID_CONTAINERS = {
  unraid_management_agent: {
    container: ["_switch", /^Container (.+)$/],
    container_restart: ["restart", /^Restart (.+)$/],
    container_cpu: ["_cpu", /^(.+) CPU$/],
    container_memory: ["_memory", /^(.+) Memory$/],
    container_image: ["_update", /^Container (.+) Image$/],
    container_device_running: ["_switch"],
    container_device_restart: ["restart"],
    container_device_cpu: ["_cpu"],
    container_device_memory: ["_memory"],
    container_device_image: ["_update"],
  },
  unraid: {
    docker_container: ["_switch", /^Container (.+)$/],
    docker_container_restart: ["restart", /^Restart container (.+)$/],
    container_cpu: ["_cpu", /^Container (.+) CPU$/],
    container_memory_used: ["_memory", /^Container (.+) memory used$/],
    docker_container_update: ["_update", /^Container (.+) update$/],
  },
};
// How many of them have an update, for the details of the updates count
const UNRAID_UPDATES = { container_updates_available: "_updates", container_updates_count: "_updates" };

const unraidSlug = (name) =>
  String(name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");

// Unraid environments: one per server with containers. A container without its statistics, disabled by default, is listed
// all the same; one without its switch is not.
export const resolveUnraid = (hass) => {
  const servers = new Map();
  const entryOf = (d) => d.primary_config_entry ?? d.config_entries?.[0] ?? null;
  // The server's device: not behind another one of the integration, which the Docker device and the containers' are
  const rootOf = (d) => {
    let cur = d;
    for (let i = 0; i < 4; i++) {
      const next = hass.devices[cur.via_device_id ?? cur.parent_device_id];
      if (!next || entryOf(next) !== entryOf(d)) break;
      cur = next;
    }
    return cur;
  };
  const late = [];
  for (const e of Object.values(hass.entities)) {
    const keys = UNRAID_CONTAINERS[e.platform];
    const d = keys && hass.devices[e.device_id];
    if (!d) continue;
    const root = rootOf(d);
    const own = d !== root;
    let env = servers.get(root.id);
    if (!env) servers.set(root.id, (env = { id: root.id, name: root.name_by_user || root.name || "", source: e.platform, entities: {}, stacks: [], containers: new Map() }));
    const host = UNRAID_HOST[e.translation_key] ?? UNRAID_UPDATES[e.translation_key];
    if (host) env.entities[host] ??= e.entity_id;
    const [key, pattern] = keys[e.translation_key] ?? [];
    if (!key) continue;
    const add = (id, name) => {
      const ct = env.containers.get(id) ?? { id: `${root.id}.${id}`, name, entities: {} };
      if (name && key === "_switch") ct.name = name;
      ct.entities[key] ??= e.entity_id;
      env.containers.set(id, ct);
    };
    const name = own && !pattern ? d.name_by_user || d.name : pattern && e.name?.match(pattern)?.[1];
    if (own && !pattern) add(d.id, name);
    else if (name) add(unraidSlug(name), name);
    else late.push({ env, e, key, add });
  }
  // Renamed by the user: a switch keeps the name given, the others are told by the entity id, which has the container's
  late.sort((a, b) => Number(b.key === "_switch") - Number(a.key === "_switch"));
  for (const { env, e, key, add } of late) {
    const id = e.entity_id.split(".")[1];
    if (key === "_switch") {
      add(id.match(/container_(.+)$/)?.[1] ?? id, e.name || id);
      continue;
    }
    const slug = [...env.containers.keys()].filter((s) => `_${id}_`.includes(`_${s}_`)).sort((a, b) => b.length - a.length)[0];
    if (slug) add(slug);
  }
  const byName = (a, b) => a.name.localeCompare(b.name);
  return [...servers.values()]
    .map((env) => ({
      ...env,
      containers: [...env.containers.values()]
        .filter((ct) => ct.entities._switch)
        // Its state is its switch's (see _ctState)
        .map((ct) => ({ ...ct, entities: { ...ct.entities, state: ct.entities._switch } }))
        .sort(byName),
    }))
    .filter((env) => env.containers.length)
    .sort(byName);
};
