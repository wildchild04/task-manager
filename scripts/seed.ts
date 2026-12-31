import { createServices } from "~/composition";

import { seed } from "./seed-data";

// The clock moves back while the tasks with a history are made.
let time: string | undefined;
const services = createServices(undefined, {
  timeZone: process.env.TIME_ZONE || undefined,
  secretKey: process.env.SECRET_KEY || undefined,
  now: () => time ?? new Date().toISOString(),
});
try {
  const added = seed(services, (at) => (time = at));
  console.log(added.pages ? "Seeded the Welcome and Block showcase pages." : "Sample pages already exist.");
  console.log(added.reading ? "Seeded the Long read page." : "The Long read page already exists.");
  console.log(added.suggestions ? "Seeded the Suggestions page." : "The Suggestions page already exists.");
  console.log(added.project ? "Seeded the sample project." : "Sample project already exists.");
  console.log(added.history ? "Seeded the sample tasks with a history." : "The sample tasks with a history already exist.");
} finally {
  services.close();
}
