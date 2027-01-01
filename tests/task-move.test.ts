import { createInMemoryServices, createServices } from "~/composition";

import { taskMoveContract } from "./contract/task-move.contract";

taskMoveContract("memory", (options) => createInMemoryServices(options));
taskMoveContract("sqlite", (options) => createServices(":memory:", options));
