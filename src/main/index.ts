// The desktop app's window: Electron's main process, which shows X-Books and leaves the work to this computer's daemon
// or to another daemon at its https address, chosen under Daemon settings.

import * as electron from "electron";
import { run_desktop } from "@x-tech-laboratories/x-app/app/desktop";

import { app } from "../shared/store.ts";

run_desktop(app, electron, { main_dir: import.meta.dirname });
