import { defineFeature } from '../../core/features.js';
import './sandbox.js';
export default defineFeature({
  id: 'housing',
  name: '海风小筑',
  systems: ['09'],
  status: 'sandbox',
  deps: ['base'],
  desc: '独立室内和自由装修',
});
