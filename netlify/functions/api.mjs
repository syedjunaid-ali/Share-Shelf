import serverless from 'serverless-http';
import { createApp } from '../../backend/src/app.js';

const app = createApp();

export const handler = serverless(app, {
  binary: ['multipart/form-data', 'image/*', 'application/octet-stream'],
});
