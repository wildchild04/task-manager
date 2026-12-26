import { createInMemoryServices, createServices } from "~/composition";

import { templateContract } from "./contract/template.contract";

templateContract("memory", (options) => createInMemoryServices(options));
templateContract("sqlite", (options) => createServices(":memory:", options));
