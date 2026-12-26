import { createServices } from "~/composition";

import { seed } from "./seed-data";

const services = createServices();
try {
  const added = seed(services);
  console.log(added.pages ? "Seeded the Welcome and Block showcase pages." : "Sample pages already exist.");
  console.log(added.reading ? "Seeded the Long read page." : "The Long read page already exists.");
  console.log(added.suggestions ? "Seeded the Suggestions page." : "The Suggestions page already exists.");
  console.log(added.project ? "Seeded the sample project." : "Sample project already exists.");
} finally {
  services.close();
}
