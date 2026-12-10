import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';
import { captureInstallPrompt } from './app/core/install.service';

captureInstallPrompt();

bootstrapApplication(App, appConfig).catch((err) => console.error(err));
