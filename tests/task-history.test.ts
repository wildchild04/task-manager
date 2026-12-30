import { createInMemoryServices, createServices } from "~/composition";

import { taskHistoryContract } from "./contract/task-history.contract";

taskHistoryContract("memory", (options) => createInMemoryServices(options));
taskHistoryContract("sqlite", (options) => createServices(":memory:", options));
