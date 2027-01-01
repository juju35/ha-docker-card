// The README captures rendered by scripts/screenshots.mjs: one entry per PNG (`shots`) and per GIF (`gifs`).
// Kept apart from the renderer so the tests can check them without a browser.
import { states as monitorDocker } from "./mock-states-monitor-docker.mjs";
import * as portainer from "./mock-states-portainer.mjs";
import * as unraid from "./mock-states-unraid.mjs";

// Monitor Docker scenes: its own states (scripts/mock-states-monitor-docker.mjs), environment pinned.
const md = { states: monitorDocker };
const mdEnv = { environment: "monitor_docker.docker" };
// Portainer scenes: its own registries and states (scripts/mock-states-portainer.mjs).
const pt = { states: portainer.states, entities: portainer.entities, devices: portainer.devices };
// Unraid scenes (scripts/mock-states-unraid.mjs).
const ur = { states: unraid.states, entities: unraid.entities, devices: unraid.devices };

// Every capture is rendered in both themes: each light shot gets a `-dark` twin with the exact same setup,
// so a light/dark pair only differs by its theme.
const lightShots = [
  { file: "card", type: "docker-card", theme: "light", width: 460, config: {} },
  { file: "card-problems", type: "docker-card", theme: "light", width: 460, config: { show_containers: true, only_problems: true, expand_stacks: true, expand_containers: true } },
  { file: "card-containers", type: "docker-card", theme: "light", width: 460, config: { show_stats: false, show_counts: false, show_stacks: false, show_containers: true, expand_containers: true } },
  { file: "mini-card", type: "docker-mini-card", theme: "light", width: 380, config: {} },
  { file: "mini-card-zoom", type: "docker-mini-card", theme: "light", width: 460, config: {}, zoom: true },
  { file: "card-monitor-docker", type: "docker-card", theme: "light", width: 460, config: { ...mdEnv, expand_containers: true }, ...md },
  { file: "mini-card-monitor-docker", type: "docker-mini-card", theme: "light", width: 380, config: mdEnv, ...md },
  { file: "card-portainer", type: "docker-card", theme: "light", width: 460, config: { show_containers: true, expand_stacks: true, expand_containers: true }, ...pt },
  { file: "mini-card-portainer", type: "docker-mini-card", theme: "light", width: 380, config: {}, ...pt },
  { file: "card-unraid", type: "docker-card", theme: "light", width: 460, config: { expand_containers: true }, ...ur },
  { file: "mini-card-unraid", type: "docker-mini-card", theme: "light", width: 380, config: {}, ...ur },
];
const withDarkTwins = (light) => [...light, ...light.map((s) => ({ ...s, file: `${s.file}-dark`, theme: "dark" }))];
export const shots = withDarkTwins(lightShots);

// One looping GIF per animation. Each scenario replays `events` (a click on a card element, or a state
// update) at fixed times; every animation is paused and stepped frame by frame from the event that started
// it, so the GIF is identical whatever the machine's speed. `measure` is clicked once beforehand to size
// the frame on the tallest state of the card. Every animation is recorded in both themes: each light GIF
// gets a `-dark` twin with the exact same setup.
const lightGifs = [
  {
    file: "card-sections",
    type: "docker-card",
    theme: "light",
    width: 460,
    config: {},
    seconds: 4,
    measure: ['[data-section="stacks"]'],
    events: [
      { at: 0.5, click: '[data-section="stacks"]' },
      { at: 2.9, click: '[data-section="stacks"]' },
    ],
  },
  {
    file: "card-gauges",
    type: "docker-card",
    theme: "light",
    width: 460,
    config: { show_stacks: false, show_containers: false },
    seconds: 4,
    events: [
      {
        at: 0.5,
        states: {
          "sensor.host_utilisation_cpu": { state: "67.3" },
          "sensor.host_utilisation_memoire": { state: "82.6" },
          "sensor.host_memoire_utilisee": { state: "51.66" },
        },
      },
      {
        at: 2.2,
        states: {
          "sensor.host_utilisation_cpu": { state: "12.4" },
          "sensor.host_utilisation_memoire": { state: "38.2" },
          "sensor.host_memoire_utilisee": { state: "23.89" },
        },
      },
    ],
  },
  {
    file: "mini-card-zoom",
    type: "docker-mini-card",
    theme: "light",
    width: 460,
    config: {},
    seconds: 4,
    measure: [".zoom"],
    events: [
      { at: 0.6, click: ".zoom" },
      { at: 2.9, click: ".zoom" },
    ],
  },
  {
    // The illustrated header through the host's states: all running, some stopped, a container unhealthy.
    file: "card-header",
    type: "docker-card",
    theme: "light",
    width: 460,
    config: { show_system: false, show_counts: false, show_stacks: false },
    seconds: 6,
    events: [
      { at: 0, states: { "sensor.host_conteneurs_en_cours": { state: "11" }, "sensor.host_conteneurs_arretes": { state: "0" }, "sensor.host_conteneurs_defaillants": { state: "0" } } },
      { at: 2, states: { "sensor.host_conteneurs_en_cours": { state: "9" }, "sensor.host_conteneurs_arretes": { state: "2" }, "sensor.host_conteneurs_defaillants": { state: "0" } } },
      { at: 4, states: { "sensor.host_conteneurs_en_cours": { state: "11" }, "sensor.host_conteneurs_arretes": { state: "0" }, "sensor.host_conteneurs_defaillants": { state: "1" } } },
    ],
  },
];
export const gifs = withDarkTwins(lightGifs);
