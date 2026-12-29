import '@geeth.io/theme/plugin';
import { bootstrapApplication } from '@angular/platform-browser';

import { App } from './app/app.ts';
import { CONFIG } from './app/config.ts';

bootstrapApplication(App, CONFIG).catch((e) => console.error(e));
