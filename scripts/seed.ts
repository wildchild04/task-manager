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
  const added = await seed(services, (at) => (time = at));
  console.log(added.length > 0 ? `Seeded:\n${added.map((name) => `- ${name}`).join("\n")}` : "Nothing to add: all the sample data is there.");
} finally {
  services.close();
}
