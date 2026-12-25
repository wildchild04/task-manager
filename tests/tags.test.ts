import { createInMemoryServices, createServices } from "~/composition";

import { tagContract } from "./contract/tag.contract";

tagContract("memory", (options) => createInMemoryServices(options));
tagContract("sqlite", (options) => createServices(":memory:", options));
