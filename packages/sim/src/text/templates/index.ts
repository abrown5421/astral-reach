// Every template version (AR-0064, 0093). Each galaxy renders with the version it pinned at
// creation; a version's templates are frozen once any galaxy uses it.

import { defineTemplateVersions } from '../template.js';
import { TEMPLATES_V1 } from './v1.js';
import { TEMPLATES_V2 } from './v2.js';
import { TEMPLATES_V3 } from './v3.js';
import { TEMPLATES_V4 } from './v4.js';
import { TEMPLATES_V5 } from './v5.js';
import { TEMPLATES_V6 } from './v6.js';

export const TEMPLATE_SOURCES: Readonly<Record<number, Readonly<Record<string, string>>>> = {
  1: TEMPLATES_V1,
  2: TEMPLATES_V2,
  3: TEMPLATES_V3,
  4: TEMPLATES_V4,
  5: TEMPLATES_V5,
  6: TEMPLATES_V6,
};

export const TEMPLATES = defineTemplateVersions(TEMPLATE_SOURCES);
